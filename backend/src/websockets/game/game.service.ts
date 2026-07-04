import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class GameService {
  constructor(private prisma: PrismaService) {}

  async createMatch(requesterId: number, receiverId: number) {
    return await this.prisma.$transaction(async (tx) => {
      const users = await tx.user.findMany({
        where: { id: { in: [requesterId, receiverId] } },
        select: { id: true, activity: true, username: true },
      });

      if (users.length !== 2) {
        throw new BadRequestException('User not found');
      }

      for (const user of users) {
        if (user.activity === 'IN_GAME') {
          throw new BadRequestException(
            'Player ' + user.username + ' is already in a game',
          );
        }
      }

      const game = await tx.game.create({
        data: {
          whiteId: requesterId,
          blackId: receiverId,
          result: 'ongoing',
          fen: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'],
          moves: [],
        },
      });

      await tx.user.updateMany({
        where: { id: { in: [requesterId, receiverId] } },
        data: { activity: 'IN_GAME' },
      });

      return game;
    });
  }

  async cancelMatch(gameId: number) {
    // try to delete ONLY IF game is ongoing
    // Usage of 'Many' allows us to to this
    const deleted = await this.prisma.game.deleteMany({
      where: { id: gameId, result: 'ongoing' },
    });

    // Case where other user updated db faster
    if (deleted.count === 0) {
      // Everything already handled, no need to modify db
      return false;
    }
    // Need to modify db
    return true;
  }

  async handlePlayerDisconnection(userId: number) {
    const game = await this.prisma.game.findFirst({
      where: {
        OR: [{ whiteId: userId }, { blackId: userId }],
        result: 'ongoing',
      },
    });

    if (!game) return; // Nothing happens because user isnt playing

    const winnerId = game.whiteId === userId ? game.blackId : game.whiteId;
    const resultString = game.whiteId === userId ? 'black_win' : 'white_win';

    // 'Many' like updateMany, deleteMany... allows us to use '.count'
    const updateResult = await this.prisma.game.updateMany({
      where: { id: game.id, result: 'ongoing' },
      data: { result: resultString },
    });

    if (updateResult.count === 0) return null; // Race condition lost

    return { gameId: game.id, winnerId, loserId: userId };
  }
}
