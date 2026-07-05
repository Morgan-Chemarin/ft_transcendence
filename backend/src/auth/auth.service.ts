import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RegisterRequestDTO } from './dto/register-req.dto';
import { LoginRequestDTO } from './dto/login-req.dto';
import { LoginResponseDTO } from './dto/login-res.dto';
import * as bcrypt from 'bcryptjs';
import { MailService } from '../mail/mail.service';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private mailService: MailService,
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

    const saltRounds = 12; // determines how many times the hashing algorithm runs
    const hashedPassword = await bcrypt.hash(dto.password, saltRounds);

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        passwordHash: hashedPassword,
      },
    });

    // Creating validation token for mail
    const verifyToken = crypto.randomBytes(32).toString('hex');

    const hashedVerifyToken = await bcrypt.hash(verifyToken, 12);

    await this.prisma.verificationToken.create({
      data: {
        tokenHash: hashedVerifyToken,
        type: 'ACCOUNT_VALIDATION',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
        userId: user.id,
      },
    });

    // 'user.mail!' means user.mail cant be null
    await this.mailService.sendVerificationEmail(user.email!, verifyToken);

    const { passwordHash, ...safeUser } = user;

    return {
      message: `Welcome, ${user.username}! Please check your email to verify your account.`,
      user: safeUser,
    };
  }

  // -- VERIFY EMAIL --
  async verifyEmail(token: string) {
    const validTokens = await this.prisma.verificationToken.findMany({
      where: { type: 'ACCOUNT_VALIDATION', expiresAt: { gt: new Date() } }, // gt: greater than
      include: { user: true },
    });

    type VerificationTokenWithUser = (typeof validTokens)[number];
    let tokenRecord: VerificationTokenWithUser | null = null;

    for (const t of validTokens) {
      const match = await bcrypt.compare(token, t.tokenHash);
      if (match) {
        tokenRecord = t;
        break;
      }
    }

    if (!tokenRecord) {
      throw new BadRequestException('Invalid or expired verification token.');
    }

    // Prisma's 'update' returns the updated record.
    await this.prisma.user.update({
      where: { id: tokenRecord.userId },
      data: { emailVerified: true },
    });

    // Delete the used token so it can't be reused.
    await this.prisma.verificationToken.delete({
      where: { id: tokenRecord.id },
    });

    return { message: 'Email successfully verified! You can now log in.' };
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

    if (user.anonymized) {
      throw new ForbiddenException('This account has been deleted.');
    }

    if (!user.emailVerified) {
      throw new UnauthorizedException('Please verify your email first');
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
    };
  }

  // -- REQUEST PASSWORD RESET --
  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user && !user.anonymized && user.email) {
      // Delete all old tokens to be sure the used one is the latest
      await this.prisma.verificationToken.deleteMany({
        where: { userId: user.id, type: 'PASSWORD_RESET' },
      });

      const resetToken = crypto.randomBytes(32).toString('hex');

      const hashedResetToken = await bcrypt.hash(resetToken, 12);

      await this.prisma.verificationToken.create({
        data: {
          tokenHash: hashedResetToken,
          type: 'PASSWORD_RESET',
          expiresAt: new Date(Date.now() + 3600000), // 1h
          userId: user.id,
        },
      });

      await this.mailService.sendPasswordResetEmail(
        user.email,
        resetToken,
      );
    }

    return {
      message:
        'If an account with this email exists, a reset link has been sent.',
    };
  }

  // -- RESET PASSWORD --
  async resetPassword(token: string, newPassword: string) {
    const validTokens = await this.prisma.verificationToken.findMany({
      where: { type: 'PASSWORD_RESET', expiresAt: { gt: new Date() } },
      include: { user: true },
    });

    let tokenRecord: (typeof validTokens)[number] | null = null;

    for (const t of validTokens) {
      const match = await bcrypt.compare(token, t.tokenHash);
      if (match) {
        tokenRecord = t;
        break;
      }
    }
  
    if (!tokenRecord) {
      throw new BadRequestException('Invalid or expired reset token.');
    }
  
    if (tokenRecord.user.anonymized) {
      throw new ForbiddenException('This account has been deleted.');
    }
  
    const hashedPassword = await bcrypt.hash(newPassword, 12);
  
    try {
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: tokenRecord.userId },
          data: { passwordHash: hashedPassword },
        }),
        this.prisma.verificationToken.delete({
          where: { id: tokenRecord.id },
        }),
        this.prisma.refreshToken.deleteMany({
          where: { userId: tokenRecord.userId },
        }),
      ]);
  
    } catch (error) {
      console.error('TRANSACTION ERROR:', error);
      throw error;
    }
  
    return {
      message: 'Password has been successfully reset. Please log in.',
    };
  }

  // -- REFRESH TOKEN --
  async refreshToken(refreshToken: string) {
    try {
      /* Verify token signature and expiration */
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub }, // 'sub' is standard JWT claim for "subject" (user ID)
        include: { refreshTokens: true },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      let matchedTokenId: number | null = null;

      /* Here we loop to check if one token in base correspond to send token */
      for (const rt of user.refreshTokens) {
        const isMatch = await bcrypt.compare(refreshToken, rt.tokenHash);
        if (isMatch) {
          matchedTokenId = rt.id;
          break;
        }
      }

      /* If the token isn't in the database, it means:
       1. It was already used (and deleted) - possible replay attack
       2. It was revoked (logout)
       3. It was never issued by us (forged) */
      if (!matchedTokenId) {
        await this.prisma.refreshToken.deleteMany({
          // disconnect from ALL devices
          where: { userId: payload.sub },
        });

        throw new UnauthorizedException('Reused or invalid refresh token');
      }

      /* ROTATION: Delete it because a refresh token can only be used ONCE. */
      await this.prisma.refreshToken.delete({
        where: { id: matchedTokenId },
      });

      const tokens = await this.generateTokens(user.id, user.email || '');
      await this.saveRefreshToken(user.id, tokens.refreshToken);

      return tokens;
    } catch {
      throw new UnauthorizedException('Expired or invalid refresh token');
    }
  }

  // -- LOGOUT ONE DEVICE --
  async logoutDevice(userId: number, refreshToken: string) {
    const storedTokens = await this.prisma.refreshToken.findMany({
      where: { userId: userId },
    });

    for (const t of storedTokens) {
      const isMatch = await bcrypt.compare(refreshToken, t.tokenHash);
      if (isMatch) {
        await this.prisma.refreshToken.delete({ where: { id: t.id } });
        return;
      }
    }
  }

  // -- LOGOUT ALL DEVICES --
  async logoutAll(userId: number) {
    await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
  }

  async validateGoogleUser(googleUser: {
    googleId: string;
    email: string;
    name: string;
  }) {
    const byGoogleId = await this.prisma.user.findUnique({
      where: { googleId: googleUser.googleId },
    });
    if (byGoogleId) {
      if (byGoogleId.anonymized) {
        throw new ForbiddenException('This account has been deleted.');
      }
      return byGoogleId;
    }

    if (googleUser.email) {
      const byEmail = await this.prisma.user.findUnique({
        where: { email: googleUser.email },
      });
      if (byEmail) {
        if (byEmail.anonymized) {
          throw new ForbiddenException('This account has been deleted.');
        }
        return this.prisma.user.update({
          where: { id: byEmail.id },
          data: { googleId: googleUser.googleId, emailVerified: true },
        });
      }
    }

    const username = await this.generateUniqueUsername(
      googleUser.email,
      googleUser.name,
    );
    return this.prisma.user.create({
      data: {
        googleId: googleUser.googleId,
        email: googleUser.email,
        username,
        emailVerified: true,
      },
    });
  }

  async issueSession(userId: number, email: string) {
    const tokens = await this.generateTokens(userId, email);
    await this.saveRefreshToken(userId, tokens.refreshToken);
    return tokens;
  }

  private async generateUniqueUsername(
    email: string,
    name?: string,
  ): Promise<string> {
    const raw = (name?.replace(/\s+/g, '') || email.split('@')[0] || 'player')
      .replace(/[^a-zA-Z0-9_]/g, '')
      .slice(0, 20);
    const base = raw.length >= 3 ? raw : `${raw}player`.slice(0, 20);

    let candidate = base;
    let suffix = 0;
    while (await this.prisma.user.findUnique({ where: { username: candidate } })) {
      suffix += 1;
      candidate = `${base}_${suffix}`;
    }
    return candidate;
  }

  // -- GENERATE TOKENS --
  /* 'private' - This method can only be called from within this class.
  It's an internal helper, not part of the public API. */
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
