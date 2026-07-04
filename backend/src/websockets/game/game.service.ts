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

  async cancelMatch(
    gameId: number,
    disconnectingUserId: number,
    otherUserId: number,
  ) {
    await this.prisma.$transaction(async (tx) => {
      // 'Many' like deleteMany, updateMany... allows us to use '.count'
      // try to delete ONLY IF game is ongoing
      const deleted = await tx.game.deleteMany({
        where: {
          id: gameId,
          result: 'ongoing',
        },
      });

      // if count === 0: case where other user updated db faster.
      if (deleted.count === 0) {
        // Nothing happens, other user did it first, everything already handled.
        return;
      }

      // Update status (the first user)
      await tx.user.update({
        where: { id: disconnectingUserId },
        data: { status: 'OFFLINE', activity: 'AVAILABLE' },
      });

      await tx.user.update({
        where: { id: otherUserId },
        data: { status: 'ONLINE', activity: 'AVAILABLE' },
      });
    });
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

    const updateResult = await this.prisma.game.updateMany({
      where: {
        id: game.id,
        result: 'ongoing',
      },
      data: { result: resultString },
    });

    if (updateResult.count === 0) {
      return null;
    }

    // Disconnected user
    await this.prisma.user.update({
      where: { id: userId },
      data: { status: 'OFFLINE', activity: 'AVAILABLE' },
    });

    // Winner
    await this.prisma.user.update({
      where: { id: winnerId },
      data: { status: 'ONLINE', activity: 'AVAILABLE' },
    });

    return {
      gameId: game.id,
      winnerId: winnerId,
      loserId: userId,
    };
  }
}
