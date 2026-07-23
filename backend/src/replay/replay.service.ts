import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class ReplayService {
  constructor(private prisma: PrismaService) {}

  async getReplayData(gameId: number, userId?: number) {
    if (!Number.isInteger(gameId) || gameId <= 0 || gameId > 2147483647) {
      throw new BadRequestException('Invalid game id');
    }

    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      include: {
        white: { select: { username: true } },
        black: { select: { username: true } },
      },
    });

    if (!game) {
      throw new NotFoundException('Game not found');
    }

    if (userId && game.whiteId !== userId && game.blackId !== userId) {
      throw new ForbiddenException('Not authorized to view this game replay');
    }

    return {
      fen: game.fen,
      moves: game.moves,
      whiteUsername: game.white?.username ?? 'Unknown',
      blackUsername: game.black?.username ?? 'Unknown',
      result: game.result,
    };
  }
}
