import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { RegisterRequestDTO } from './dto/register-req.dto';
import { LoginRequestDTO } from './dto/login-req.dto';
import { LoginResponseDTO } from './dto/login-res.dto';
import bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(dto: RegisterRequestDTO) {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.email }, { username: dto.username }],
      },
    });

    if (existing) {
      throw new BadRequestException('Username or email already taken');
    }

    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(dto.password, saltRounds);

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email: dto.email,
        passwordHash: hashedPassword 
      },
    });
    
    const { passwordHash, ...safeUser } = user;

    return {
      message: `${user.username} has been created`,
      user: safeUser,
    };
  }

  async login(dto: LoginRequestDTO): Promise<LoginResponseDTO> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || user.passwordHash !== dto.password) {
      throw new NotFoundException('Invalid ids');
    }

    return {
      id: user.id,
      username: user.username,
    };
  }
}
