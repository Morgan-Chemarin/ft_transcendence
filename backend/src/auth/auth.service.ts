import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
  Logger,
  InternalServerErrorException,
  ConflictException,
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
import { getRequestId } from '../common/context/request.context';
import { Prisma } from '@prisma/client';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private mailService: MailService,
  ) {}

  private hashToken(data: string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  // -- REGISTER --
  async register(dto: RegisterRequestDTO) {
    // '12', determines how many times the hashing algorithm runs
    const hashedPassword = await bcrypt.hash(dto.password, 12);

    // Creating validation token for mail
    const verifyToken = crypto.randomBytes(32).toString('hex');
    const hashedVerifyToken = this.hashToken(verifyToken);

    try {
      // Create user and token in a transaction
      const user = await this.prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            username: dto.username,
            email: dto.email,
            passwordHash: hashedPassword,
          },
        });

        await tx.verificationToken.create({
          data: {
            tokenHash: hashedVerifyToken,
            type: 'ACCOUNT_VALIDATION',
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
            userId: newUser.id,
          },
        });

        return newUser;
      });

      // Send the email. If it fails, we rollback the user creation manually
      try {
        // 'user.mail!' means user.mail cant be null
        await this.mailService.sendVerificationEmail(user.email!, verifyToken);
      } catch (mailError) {
        this.logger.error(
          `[${getRequestId()}] Email sending failed for userId=${user.id}. Rolling back user creation.`,
          mailError instanceof Error ? mailError.stack : String(mailError),
        );
        // Clean up the user and token if email fails to avoid an orphan account
        await this.prisma.user.delete({ where: { id: user.id } });
        throw new InternalServerErrorException(
          'Failed to send verification email. Please try registering again.',
        );
      }

      const { passwordHash, ...safeUser } = user;

      this.logger.log(
        `[${getRequestId()}] User registered successfully userId=${user.id}`,
      );

      return {
        message: `Welcome, ${user.username}! Please check your email to verify your account.`,
        user: safeUser,
      };
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException('Username or email already taken');
      }
      throw e;
    }
  }

  // -- VERIFY EMAIL --
  async verifyEmail(token: string) {
    const tokenHash = this.hashToken(token);

    const tokenRecord = await this.prisma.verificationToken.findFirst({
      where: {
        tokenHash: tokenHash,
        type: 'ACCOUNT_VALIDATION',
        expiresAt: { gt: new Date() },
      },
    });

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

    this.logger.log(
      `[${getRequestId()}] Email verified successfully userId=${tokenRecord.userId}`,
    );

    return { message: 'Email successfully verified! You can now log in.' };
  }

  // -- LOGIN --
  async login(dto: LoginRequestDTO): Promise<LoginResponseDTO> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    /* Check if user exists and has a password (Google users do not) */
    if (!user || !user.passwordHash) {
      throw new NotFoundException('Invalid ids');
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

    const tokens = await this.generateTokens(
      user.id,
      user.email || '',
      user.username,
    );

    /* Save the hashed refresh token. This allows us to revoke individual sessions. */
    await this.saveRefreshToken(user.id, tokens.refreshToken);

    this.logger.log(`[${getRequestId()}] Login successful userId=${user.id}`);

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

    if (!user?.passwordHash) {
      throw new UnauthorizedException(
        'Password reset is not available for OAuth accounts.',
      );
    }

    if (user && user.email) {
      // Delete all old tokens to be sure the used one is the latest
      await this.prisma.verificationToken.deleteMany({
        where: { userId: user.id, type: 'PASSWORD_RESET' },
      });

      const resetToken = crypto.randomBytes(32).toString('hex');

      const hashedResetToken = this.hashToken(resetToken);

      await this.prisma.verificationToken.create({
        data: {
          tokenHash: hashedResetToken,
          type: 'PASSWORD_RESET',
          expiresAt: new Date(Date.now() + 3600000), // 1h
          userId: user.id,
        },
      });

      await this.mailService.sendPasswordResetEmail(user.email, resetToken);

      this.logger.log(
        `[${getRequestId()}] Password reset requested for userId=${user.id}`,
      );
    }

    return {
      message:
        'If an account with this email exists, a reset link has been sent.',
    };
  }

  // -- RESET PASSWORD --
  async resetPassword(token: string, newPassword: string) {
    const tokenHash = this.hashToken(token);

    const tokenRecord = await this.prisma.verificationToken.findFirst({
      where: {
        tokenHash: tokenHash,
        type: 'PASSWORD_RESET',
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!tokenRecord) {
      throw new BadRequestException('Invalid or expired reset token.');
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
      this.logger.error(
        `[${getRequestId()}] Transaction failed during password reset userId=${tokenRecord.userId}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException('Password reset failed');
    }

    this.logger.log(
      `[${getRequestId()}] Password reset successful userId=${tokenRecord.userId}`,
    );

    return {
      message: 'Password has been successfully reset. Please log in.',
    };
  }

  // -- REQUEST EMAIL CHANGE --
  async requestEmailChange(
    userId: number,
    newEmail: string,
    currentPassword: string,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.passwordHash) {
      throw new BadRequestException(
        'Email change is not available for OAuth accounts.',
      );
    }

    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid password');
    }

    const email = newEmail.trim().toLowerCase();

    if (email === user.email?.toLowerCase()) {
      throw new BadRequestException('This is already your email address.');
    }

    const taken = await this.prisma.user.findUnique({ where: { email } });

    if (taken) {
      throw new ConflictException('Email already in use');
    }

    const changeToken = crypto.randomBytes(32).toString('hex');
    const hashedChangeToken = this.hashToken(changeToken);

    await this.prisma.$transaction([
      this.prisma.verificationToken.deleteMany({
        where: { userId: user.id, type: 'EMAIL_CHANGE' },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { pendingEmail: email },
      }),
      this.prisma.verificationToken.create({
        data: {
          tokenHash: hashedChangeToken,
          type: 'EMAIL_CHANGE',
          expiresAt: new Date(Date.now() + 3600000), // 1h
          userId: user.id,
        },
      }),
    ]);

    await this.mailService.sendEmailChangeConfirmation(email, changeToken);

    this.logger.log(
      `[${getRequestId()}] Email change requested userId=${user.id}`,
    );

    return {
      message:
        'A confirmation link has been sent to your new address. The change takes effect once you click it.',
    };
  }

  // -- CONFIRM EMAIL CHANGE --
  async confirmEmailChange(token: string) {
    const tokenHash = this.hashToken(token);

    const tokenRecord = await this.prisma.verificationToken.findFirst({
      where: {
        tokenHash: tokenHash,
        type: 'EMAIL_CHANGE',
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!tokenRecord) {
      throw new BadRequestException('Invalid or expired token.');
    }

    const pendingEmail = tokenRecord.user.pendingEmail;

    if (!pendingEmail) {
      throw new BadRequestException('No pending email change.');
    }

    try {
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: tokenRecord.userId },
          data: {
            email: pendingEmail,
            pendingEmail: null,
            emailVerified: true,
          },
        }),
        this.prisma.verificationToken.deleteMany({
          where: { userId: tokenRecord.userId, type: 'EMAIL_CHANGE' },
        }),
        this.prisma.refreshToken.deleteMany({
          where: { userId: tokenRecord.userId },
        }),
      ]);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException('Email already in use');
      }
      this.logger.error(
        `[${getRequestId()}] Transaction failed during email change userId=${tokenRecord.userId}`,
        e instanceof Error ? e.stack : String(e),
      );
      throw new InternalServerErrorException('Email change failed');
    }

    this.logger.log(
      `[${getRequestId()}] Email changed successfully userId=${tokenRecord.userId}`,
    );

    return {
      message: 'Your email has been updated. Please log in again.',
    };
  }

  async refreshToken(
    refreshToken: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    // Verify token signature and expiration
    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });

      const tokenHash = this.hashToken(refreshToken);

      const matchedToken = await this.prisma.refreshToken.findFirst({
        where: {
          tokenHash: tokenHash,
          userId: payload.sub,
        },
      });

      //  If the token isn't in the database, means attack or disconnected:
      if (!matchedToken) {
        // disconnect from ALL devices
        await this.prisma.refreshToken.deleteMany({
          where: { userId: payload.sub },
        });
        throw new UnauthorizedException('Reused or invalid refresh token');
      }

      // rotation: Delete it because a refresh token can only be used ONCE.
      await this.prisma.refreshToken.delete({
        where: { id: matchedToken.id },
      });

      // Delete every expired tokens in db
      await this.prisma.refreshToken.deleteMany({
        where: { expiresAt: { lt: new Date() } },
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user) throw new UnauthorizedException('User not found');

      const tokens = await this.generateTokens(
        user.id,
        user.email || '',
        user.username,
      );
      await this.saveRefreshToken(user.id, tokens.refreshToken);

      this.logger.log(
        `[${getRequestId()}] Token refreshed successfully userId=${user.id}`,
      );

      return tokens;
    } catch (error) {
      // Important : on relance l'erreur custom si c'est celle qu'on vient de throw
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Expired or invalid refresh token');
    }
  }

  // -- LOGOUT ONE DEVICE --
  async logoutDevice(refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);

    const result = await this.prisma.refreshToken.deleteMany({
      where: { tokenHash: tokenHash },
    });

    if (result.count > 0) {
      this.logger.log(`[${getRequestId()}] Device logged out`);
    }
  }

  // -- LOGOUT ALL DEVICES --
  async logoutAll(userId: number) {
    await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });

    this.logger.log(
      `[${getRequestId()}] All devices logged out userId=${userId}`,
    );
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
      return byGoogleId;
    }

    if (googleUser.email) {
      const byEmail = await this.prisma.user.findUnique({
        where: { email: googleUser.email },
      });
      if (byEmail) {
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

  async issueSession(userId: number, email: string, username: string) {
    const tokens = await this.generateTokens(userId, email, username);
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
    while (
      await this.prisma.user.findUnique({ where: { username: candidate } })
    ) {
      suffix += 1;
      candidate = `${base}_${suffix}`;
    }
    return candidate;
  }

  // -- GENERATE TOKENS --
  /* 'private' - This method can only be called from within this class.
  It's an internal helper, not part of the public API. */
  private async generateTokens(
    userId: number,
    email: string,
    username: string,
  ) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, email, username },
        {
          secret: this.configService.get<string>('JWT_SECRET'),
          expiresIn: this.configService.get('JWT_EXPIRATION'),
        },
      ),
      this.jwtService.signAsync(
        { sub: userId, email, username },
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
    /* hash token before saving to the DB. */
    const hashedToken = this.hashToken(token);

    const duration = this.configService.getOrThrow<number>(
      'JWT_REFRESH_EXPIRATION_IN_DAYS',
    );

    await this.prisma.refreshToken.create({
      data: {
        tokenHash: hashedToken,
        userId: userId,
        expiresAt: new Date(Date.now() + duration * 24 * 60 * 60 * 1000),
      },
    });
  }
}
