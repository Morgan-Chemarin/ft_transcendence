import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { unlink } from 'fs/promises';
import path from 'path';
import { PrismaService } from 'src/prisma/prisma.service';
import { MailService } from 'src/mail/mail.service';

// service for GDPR : we provide GET (export, art. 15/20) and DELETE (art. 17).
// Rectification (art. 16 / PATCH /users/me) is served by UsersService.updateProfile.

// the shared default avatar : we must never unlink this one on erasure
const DEFAULT_AVATAR = 'default_avatar.png';

@Injectable()
export class GdprService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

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
        emailVerified: true,
        googleId: true,
        avatarUrl: true,
        status: true,
        anonymized: true,
        createdAt: true,
        gamesAsWhite: {
          select: { id: true, result: true, createdAt: true, blackId: true, moves: true, black: { select: { username: true } },},
        },
        gamesAsBlack: {
          select: { id: true, result: true, createdAt: true, whiteId: true, moves: true, white: { select: { username: true } },
          },
        },
        friendsSent: { select: { receiverId: true, status: true } },
        friendsReceived: { select: { requesterId: true, status: true } },
        // if we add personal data (messages, stats...), extend this select
      },
    });
    if (!user) throw new NotFoundException(`User ${id} not found`);

    if (user.email) {
      await this.mail.sendDataExportEmail(user.email);
    }

    return {
      exportedAt: new Date().toISOString(),
      user,
    };
  }

  //to satisfy article 17 / right to deletion, we anonymize the User instead of deleting it
  //we keep the row and its id as a technical FK so opponents games stay intact (see schema.prisma)
  //keeping the games is justified by legitimate interest -> other players integrity (see docs/Back-end/gdpr.md)
  async anonymize(id: number) {
    const user = await this.getUserOr404(id);

    //if we already anonymized nothing todo
    if (user.anonymized) {
      return { status: 'already_anonymized', id };
    }

    const email = user.email;

    //random name, not derived from the id anymore : still unique but leaks nothing about the account
    const anonUsername = `deleted_${randomUUID()}`;

    // we need a transaction cause we update the User AND wipe everything still tied to the id,
    // both must succeed, or be rolled back. If we update user but crashed before wiping tokens ..
    // note : these tables are onDelete: Cascade, but we DONT delete the User, so we clear them by hand
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: {
          username: anonUsername,
          email: null,
          passwordHash: null,
          avatarUrl: 'default_avatar.png',
          status: 'OFFLINE',
          anonymized: true,
        },
      }),
      this.prisma.game.updateMany({
        where: {
          status: 'FINISHED',
          OR: [{ whiteId: id }, { blackId: id }],
        },
        data: { moves: [], fen: [] },
      }),
      //we shutdown all active sessions -> the confirmation might be done by mail ?
      this.prisma.refreshToken.deleteMany({ where: { userId: id } }),
      //old mail verif / password reset tokens, they carry our userId too
      this.prisma.verificationToken.deleteMany({ where: { userId: id } }),
      //the friend graph is personal data as well, drop every relation of this user
      this.prisma.friendship.deleteMany({
        where: { OR: [{ requesterId: id }, { receiverId: id }] },
      }),
    ]);

    //the avatar file lives on disk, the update above only nulled the column
    //cant go in the transaction (fs isnt transactional), so best-effort after, and we skip the shared default
    if (user.avatarUrl && user.avatarUrl !== DEFAULT_AVATAR) {
      const avatarPath = path.join(process.cwd(), 'uploads', user.avatarUrl);
      try {
        await unlink(avatarPath);
      } catch (err) {
        console.error('Failed to delete avatar on anonymisation:', err);
      }
    }

    if (email) {
      await this.mail.sendAccountDeletedEmail(email);
    }

    return { status: 'anonymized', id };
  }
}
