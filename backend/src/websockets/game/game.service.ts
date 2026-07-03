import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class GameService {
  constructor(private prisma: PrismaService) {}

  async createMatch(requesterId: number, accepterId: number) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [requesterId, accepterId] } },
      select: { id: true, status: true },
    });

    for (const user of users) {
      if (user.status === 'in_game') {
        throw new BadRequestException(
          'One of the players is already in a game',
        );
      }
    }

    const game = await this.prisma.game.create({
      data: {
        whiteId: requesterId,
        blackId: accepterId,
        result: 'ongoing',
        fen: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'],
        moves: [],
      },
    });

    await this.prisma.user.updateMany({
      where: { id: { in: [requesterId, accepterId] } },
      data: { status: 'in_game' },
    });

    return game;
  }
}
