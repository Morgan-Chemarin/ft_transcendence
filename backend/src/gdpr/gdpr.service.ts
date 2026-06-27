import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateUserDto } from '../users/dto/update-user.dto.js';

// service for GDPR : we want to provide GET / PATCH / DELETE

@Injectable()
export class GdprService {
  constructor(private readonly prisma: PrismaService) {}

  //helper to get user or 404
  private async getUserOr404(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  // Export of all the personal data we hold about the authenticated user.
  async exportData(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        username: true,
        email: true,
        anonymized: true,
        createdAt: true,
        gamesAsWhite: {
          select: { id: true, result: true, createdAt: true, blackId: true },
        },
        gamesAsBlack: {
          select: { id: true, result: true, createdAt: true, whiteId: true },
        },
        // if we add personal data (messages, stats...), extend this select
      },
    });
    if (!user) throw new NotFoundException(`User ${id} not found`);

    return {
      exportedAt: new Date().toISOString(),
      user,
    };
  }

  // rectification (article 16): the user can edit his username, email, but only if not taken (@unique)
  async updateData(id: number, dto: UpdateUserDto) {
    await this.getUserOr404(id);

    try {
      return await this.prisma.user.update({
        where: { id },
        data: dto,
        select: {
          username: true,
          email: true,
          anonymized: true,
          createdAt: true,
        },
      });
    } catch (e) {
      //in case the user try to update to an already existing username / email
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const fields = Array.isArray(e.meta?.target)
          ? (e.meta.target as string[]).join(', ')
          : 'username or email';
        throw new ConflictException(`Already in use: ${fields}`);
      }
      throw e;
    }
  }

  //to satisfy article 17 / right to deletion, we anonymize the User
  async anonymize(id: number) {
    const user = await this.getUserOr404(id);

    //if we already anonymized nothing todo
    if (user.anonymized) {
      return { status: 'already_anonymized', id };
    }

    // we need a transaction cause we update the User AND delete active sessions,
    // both must succeed, or be rolled back. If we update user but crashed before wiping refresh token ..
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: {
          username: `deleted_user_${id}`,
          email: null,
          passwordHash: null,
          anonymized: true,
        },
      }),
      //we shutdown all active sessions -> the confirmation might be done by mail ?
      this.prisma.refreshToken.deleteMany({ where: { userId: id } }),
    ]);

    return { status: 'anonymized', id };
  }
}
