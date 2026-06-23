import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto.js';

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
    // Explicit select (whitelist) rather than include + spread: we return ONLY
    // the chosen fields, so a future sensitive column (token, 2FA secret...)
    // won't leak by default. The internal surrogate id is intentionally omitted.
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
}
