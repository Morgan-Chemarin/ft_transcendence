import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

// service for GDPR : we provide GET (export, art. 15/20) and DELETE (art. 17).
// Rectification (art. 16 / PATCH /users/me) is served by UsersService.updateProfile.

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
