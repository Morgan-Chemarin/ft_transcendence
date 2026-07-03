import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class GameService {
  constructor(private prisma: PrismaService) {}

  async createMatch(requesterId: number, accepterId: number) {
    return await this.prisma.$transaction(async (tx) => {
      const users = await tx.user.findMany({
        where: { id: { in: [requesterId, accepterId] } },
        select: { id: true, status: true },
      });

      if (users.length !== 2) {
        throw new BadRequestException('User not found');
      }

      for (const user of users) {
        if (user.status === 'in_game') {
          throw new BadRequestException(
            'One of the players is already in a game',
          );
        }
      }

      const game = await tx.game.create({
        data: {
          whiteId: requesterId,
          blackId: accepterId,
          result: 'ongoing',
          fen: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'],
          moves: [],
        },
      });

      await tx.user.updateMany({
        where: { id: { in: [requesterId, accepterId] } },
        data: { status: 'in_game' },
      });

      return game;
    });
  }

  async cancelMatch(gameId: number, playersIds: number[]) {
    await this.prisma.$transaction([
      this.prisma.game.delete({
        where: { id: gameId },
      }),
      this.prisma.user.updateMany({
        where: { id: { in: playersIds } },
        data: {
          status: 'online', // TODO: Check if it works, cuz if user is dc, we want to update to dc
        },
      }),
    ]);
  }

  async handlePlayerDisconnection(userId: number) {
    const game = await this.prisma.game.findFirst({
      where: {
        OR: [{ whiteId: userId }, { blackId: userId }],
        result: 'ongoing',
      },
    });

    if (!game) return; // ok because nothing to leave

    const winnerId = game.whiteId === userId ? game.blackId : game.whiteId;
    const resultString = game.whiteId === userId ? 'black_win' : 'white_win';

    const updateResult = await this.prisma.game.updateMany({ // UpdateMany allows us to use '.count'
      where: { 
        id: game.id, 
        result: 'ongoing' // 'result' allows to modify ONLY IF it's 'ongoing'
      },
      data: { result: resultString },
    });

    // if count === 0: case where other player updated db faster.
    if (updateResult.count === 0) {
      console.log(`[GAME] Race condition won by your opponent on game: ${game.id}. Abort.`);
      return null; 
    }

    await this.prisma.user.updateMany({
      where: { id: { in: [userId, winnerId] } },
      data: { status: 'online' },
    });

	return {
      gameId: game.id,
      winnerId: winnerId,
      loserId: userId,
    };
  }
}
