import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RegisterRequestDTO } from './dto/register-req.dto';
import { LoginRequestDTO } from './dto/login-req.dto';
import { LoginResponseDTO } from './dto/login-res.dto';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  // -- REGISTER --
  async register(dto: RegisterRequestDTO) {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.email }, { username: dto.username }],
      },
    });

    if (existing) {
      throw new BadRequestException('Username or email already taken');
    }

    const saltRounds = 12; /* Actual norm */
    const hashedPassword = await bcrypt.hash(dto.password, saltRounds);

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        passwordHash: hashedPassword,
      },
    });

    const { passwordHash, ...safeUser } = user;

    return {
      message: `Welcome to the game ${user.username}! (Acc created)`,
      user: safeUser,
    };
  }

  // -- LOGIN --
  async login(dto: LoginRequestDTO): Promise<LoginResponseDTO> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    /* Check if user exists and has a password (anonymized users do not) */
    if (!user || !user.passwordHash) {
      throw new NotFoundException('Invalid ids');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid ids');
    }

    const tokens = await this.generateTokens(user.id, user.email || '');

    /* Save the hashed refresh token. This allows us to revoke individual sessions. */
    await this.saveRefreshToken(user.id, tokens.refreshToken);

    return {
      id: user.id,
      username: user.username,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      message: `Welcome back, ${user.username}!`,
    }
  }

  // -- REFRESH TOKEN --
  async refreshToken(refreshToken: string) {
    try {
      /* Verify token signature and expiration */
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: { refreshTokens: true },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      let isValidTokenFound = false;
      let matchedTokenId: number | null = null;

      /* Here we loop to check if one token in base correspond to send token */
      for (const rt of user.refreshTokens) {
        const isMatch = await bcrypt.compare(refreshToken, rt.tokenHash);
        if (isMatch) {
          matchedTokenId = rt.id;
          break;
        }
      }

      /* If a token is found, we delete it to prevent reuse attacks */
      if (matchedTokenId) {
        await this.prisma.refreshToken.delete({
          where: { id: matchedTokenId },
        });
      }

      const tokens = await this.generateTokens(user.id, user.email || '');
      await this.saveRefreshToken(user.id, tokens.refreshToken);

      return tokens;
    } catch {
      throw new UnauthorizedException('Expired or invalid refresh token');
    }
  }

  // -- LOGOUT --
  async logout(userId: number) {
    await this.prisma.refreshToken.deleteMany({
      where: { userId: userId },
    });
  }

  // -- GENERATE TOKENS --
  private async generateTokens(userId: number, email: string) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, email },
        {
          secret: this.configService.get<string>('JWT_SECRET'),
          expiresIn: this.configService.get('JWT_EXPIRATION'),
        },
      ),
      this.jwtService.signAsync(
        { sub: userId, email },
        {
          secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
          expiresIn: this.configService.get('JWT_REFRESH_EXPIRATION'),
        },
      ),
    ]);

    return { accessToken, refreshToken };
  }

  // -- SAVE REFRESH TOKEN --
  private async saveRefreshToken(userId: number, token: string) {
    /* hashed token before saving to the DB. */
    const hashedToken = await bcrypt.hash(token, 12);

    /* Create new entry in RefreshToken table */
    await this.prisma.refreshToken.create({
      data: {
        tokenHash: hashedToken,
        userId: userId,
      },
    });
  }
}
