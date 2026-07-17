import { Injectable, BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { GameResult } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { FENToGameState, UCIToMove } from '../../validation-moove/utils';
import { processMove, evaluateGameStatus } from '../../validation-moove/game-manager';

@Injectable()
export class GameService {
  private readonly logger = new Logger(GameService.name);

  constructor(private prisma: PrismaService) {}
  private disconnectionTimers = new Map<number, NodeJS.Timeout>();

  async createPendingMatch(requesterId: number, receiverId: number) {
    return this.prisma.game.create({
      data: {
        whiteId: requesterId,
        blackId: receiverId,
        result: 'ONGOING',
        status: 'PENDING',
        fen: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'],
        moves: [],
        initialTimeSecs: 600,
        whiteTimeMs: 600000,
        blackTimeMs: 600000,
        activeColor: 'WHITE',
        turnStartedAt: new Date(),
      },
    });
  }

  async getGameById(gameId: number) {
    return this.prisma.game.findUnique({
      where: { id: gameId },
    });
  }

  async acceptPendingMatch(gameId: number, accepterId: number) {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
    });

    if (!game) {
      throw new Error('Game not found');
    }

    if (game.status !== 'PENDING') {
      throw new Error('Game is no longer available');
    }

    if (game.blackId !== accepterId) {
      throw new Error('You are not invited to this game');
    }

    return await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: {
          id: { in: [game.whiteId, game.blackId] },
          activity: { not: 'IN_GAME' },
        },
        data: { activity: 'IN_GAME' },
      });

      if (updated.count !== 2) {
        throw new Error('One player is already in a game');
      }

      const game = await tx.game.create({
        data: {
          whiteId: requesterId,
          blackId: receiverId,
          result: 'ONGOING',
          fen: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'],
          moves: [],
          initialTimeSecs: 600, // 10 minutes
          whiteTimeMs: 600000, // 600 * 1000
          blackTimeMs: 600000,
          activeColor: 'WHITE',
          turnStartedAt: new Date(0),
        },
      });

      this.logger.log(
        `Pending match accepted gameId=${gameId} white=${game.whiteId} black=${game.blackId}`,
      );

      return updatedGame;
    });
  }

  async getUserGames(userId: number) {
    return this.prisma.game.findMany({
      where: {
        result: 'ONGOING',
        OR: [{ whiteId: userId }, { blackId: userId }],
      },
    });
  }

  async getPendingGameByUsers(user1Id: number, user2Id: number) {
    return this.prisma.game.findFirst({
      where: {
        status: 'PENDING',
        OR: [
          { whiteId: user1Id, blackId: user2Id },
          { whiteId: user2Id, blackId: user1Id },
        ],
      },
    });
  }

  async getPendingGamesByUser(userId: number) {
    return this.prisma.game.findMany({
      where: {
        status: 'PENDING',
        OR: [{ whiteId: userId }, { blackId: userId }],
      },
    });
  }

  async cancelMatch(gameId: number) {
    // try to delete ONLY IF game is ongoing
    // Usage of 'Many' allows us to to this
    const deleted = await this.prisma.game.deleteMany({
      where: { id: gameId, status: 'PENDING' },
    });

    // Case where other user updated db faster
    if (deleted.count === 0) {
      // Everything already handled, no need to modify db
      return false;
    }

    this.logger.log(`Match cancelled gameId=${gameId}`);

    // Need to modify db
    return true;
  }


  cancelDisconnectTimer(userID: number): void {
    if (this.disconnectionTimers.has(userID)) {
      clearTimeout(this.disconnectionTimers.get(userID)!);
      this.disconnectionTimers.delete(userID);
      this.logger.log(
        `[WS] Disconnection timer cancelled for the user. ${userID}`,
      );
    }
  }

  // Whether a disconnection grace timer is already ticking for this user (so we
  // don't keep restarting it every time presence is reported).
  hasDisconnectTimer(userID: number): boolean {
    return this.disconnectionTimers.has(userID);
  }

  // The user's current live PvP game (null if none, or if it's a bot game).
  async findOngoingPvpGame(userId: number) {
    const game = await this.prisma.game.findFirst({
      where: { result: 'ONGOING', OR: [{ whiteId: userId }, { blackId: userId }] },
      select: { id: true, whiteId: true, blackId: true },
    });
    if (!game || game.whiteId === game.blackId) return null;
    return { id: game.id };
  }

  async handlePlayerDisconnection(userId: number, onForfeit: (res: { gameId: number, winnerId: number, loserId: number }) => void) {
    const game = await this.prisma.game.findFirst({
      where: {
        result: 'ONGOING',
        status: 'ACTIVE',
        OR: [{ whiteId: userId }, { blackId: userId }],
      },
    });

    if (!game) return null;

    const now = new Date();
    const isWhite = game.whiteId === userId;

    await this.prisma.game.updateMany({
      where: { id: game.id, result: 'ONGOING' },
      data: {
        ...(isWhite
          ? { whiteDisconnectedAt: now }
          : { blackDisconnectedAt: now }),
      },
    });

    this.cancelDisconnectTimer(userId);
    const timer = setTimeout(async () => {
      this.disconnectionTimers.delete(userId);

      const winnerId = isWhite ? game.blackId : game.whiteId;
      const resultColor = isWhite ? 'BLACK_WIN' : 'WHITE_WIN';

      const forfeitUpdate = await this.prisma.game.updateMany({
        where: { id: game.id, result: 'ONGOING' },
        data: { result: resultColor },
      });
      if (forfeitUpdate.count > 0) {
        await this.prisma.user.updateMany({
          where: { id: { in: [game.whiteId, game.blackId] } },
          data: { activity: 'AVAILABLE' },
        });

        this.logger.log(`[WS] Forfeit confirmed for game id=${game.id}`);
        onForfeit({ gameId: game.id, winnerId, loserId: userId });
      }
    }, 30000);

    this.disconnectionTimers.set(userId, timer);
    return { gameId: game.id };
  }

  /*
    TEMPORARY bot game: same shape as a real game, but both sides are the same
    user (there is no bot account). It is deleted with deleteBotGame when the
    game ends or the player leaves. The clock is set huge so playMove's timeout
    logic never fires (bot games are untimed).
  */
  async createBotGame(userId: number) {
    const BOT_CLOCK_MS = 86_400_000; // 1 day, effectively untimed
    const game = await this.prisma.game.create({
      data: {
        whiteId: userId,
        blackId: userId,
        result: 'ONGOING',
        fen: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'],
        moves: [],
        initialTimeSecs: BOT_CLOCK_MS / 1000,
        whiteTimeMs: BOT_CLOCK_MS,
        blackTimeMs: BOT_CLOCK_MS,
        activeColor: 'WHITE',
        turnStartedAt: new Date(),
      },
    });

    this.logger.log(`Bot game created gameId=${game.id} user=${userId}`);
    return game;
  }

  // A bot game is identified by both sides being the same user.
  async deleteBotGame(gameId: number) {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      select: { whiteId: true, blackId: true },
    });

    if (!game || game.whiteId !== game.blackId) {
      return false;
    }

    await this.prisma.game.delete({ where: { id: gameId } });
    this.logger.log(`Bot game deleted gameId=${gameId}`);
    return true;
  }

  // Cleanup for orphaned bot games (e.g. the player closed the tab / reloaded).
  async deleteUserBotGames(userId: number) {
    const result = await this.prisma.game.deleteMany({
      where: { whiteId: userId, blackId: userId },
    });

    if (result.count > 0) {
      this.logger.log(
        `Deleted ${result.count} orphaned bot game(s) for userId=${userId}`,
      );
    }
    return result.count;
  }

  async getReconnectState(gameId: number, userId: number) {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      include: {
        white: { select: { username: true } },
        black: { select: { username: true } },
      },
    });
    if (!game || game.result !== 'ONGOING') return null;
    if (game.whiteId === game.blackId) return null;
    if (game.whiteId !== userId && game.blackId !== userId) return null;

    if (game.status === 'PENDING') {
      return {
        gameId: game.id,
        status: 'PENDING',
        whiteId: game.whiteId,
        blackId: game.blackId,
      };
    }

    return {
      gameId: game.id,
      status: 'ACTIVE',
      fen: game.fen[game.fen.length - 1],
      moves: game.moves,
      whiteId: game.whiteId,
      blackId: game.blackId,
      whiteName: game.white.username,
      blackName: game.black.username,
      whiteTimeMs: game.whiteTimeMs,
      blackTimeMs: game.blackTimeMs,
      turnStartedAt: game.turnStartedAt,
      activeColor: game.activeColor,
    };
  }

  /*
  It acts as the ultimate arbiter by linking your chess engine to Prisma,
  it validates the legality of the move, determines whether the game has ended (checkmate/stalemate),
  and archives the complete history (FEN and UCI) in the database.
*/

  async playMove(gameId: number, uciMove: string) {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
    });

    if (!game)
      throw new BadRequestException('Game not found');
    if (game.result !== 'ONGOING')
      throw new BadRequestException('Game is over.');

    const now = new Date();
    const isWhiteTurn = game.activeColor === 'WHITE';
    let elapsedMs = 0;

    if (game.moves.length === 0)
      elapsedMs = 0;
    else
      elapsedMs = now.getTime() - game.turnStartedAt.getTime();

    let newWhiteTime = game.whiteTimeMs;
    let newBlackTime = game.blackTimeMs;

    if (isWhiteTurn) newWhiteTime -= elapsedMs;
    else newBlackTime -= elapsedMs;

    if (isWhiteTurn && newWhiteTime <= 0) {
      await this.prisma.game.update({
        where: { id: gameId },
        data: { result: 'BLACK_WIN', whiteTimeMs: 0 },
      });
      await this.prisma.user.updateMany({
        where: { id: { in: [game.whiteId, game.blackId] } },
        data: { activity: 'AVAILABLE' },
      });
      return { status: 'timeout', winnerId: game.blackId };
    } else if (!isWhiteTurn && newBlackTime <= 0) {
      await this.prisma.game.update({
        where: { id: gameId },
        data: { result: 'WHITE_WIN', blackTimeMs: 0 },
      });
      await this.prisma.user.updateMany({
        where: { id: { in: [game.whiteId, game.blackId] } },
        data: { activity: 'AVAILABLE' },
      });
      return { status: 'timeout', winnerId: game.whiteId };
    }

    const currentFEN = game.fen[game.fen.length - 1];
    const gameState = FENToGameState(currentFEN);
    const moveAction = UCIToMove(uciMove);
    const response = processMove(gameState, moveAction, game.fen);

    if (response.status === 'invalid') {
      throw new BadRequestException('ilegal move');
    }

    const incrementMS = 3000;
    if (game.moves.length >= 2)
    {
      if (isWhiteTurn)
        newWhiteTime += incrementMS;
      else
        newBlackTime += incrementMS;
    }

    let newResult: GameResult = 'ONGOING';
    if (response.status === 'mate')
      newResult = gameState.turn === 'w' ? 'WHITE_WIN' : 'BLACK_WIN';
    else if (response.status === 'stalemate' || response.status === 'draw')
      newResult = 'DRAW';

    await this.prisma.game.update({
      where: { id: gameId },
      data: {
        fen: { push: response.fen },
        moves: { push: response.uci },
        result: newResult,
        whiteTimeMs: newWhiteTime,
        blackTimeMs: newBlackTime,
        turnStartedAt: now,
        activeColor: isWhiteTurn ? 'BLACK' : 'WHITE',
      },
    });

    if (newResult !== 'ONGOING') {
      await this.prisma.user.updateMany({
        where: { id: { in: [game.whiteId, game.blackId] } },
        data: { activity: 'AVAILABLE' },
      });
    }

    this.logger.log(
      `Move played: ${uciMove} in gameId=${gameId}, status=${response.status}`,
    );
    return { ...response, gameId, whiteTimeMs: newWhiteTime, blackTimeMs: newBlackTime, turnStartedAt: now, activeColor: isWhiteTurn ? 'BLACK' : 'WHITE' };
  }

  async claimTimeout(gameId: number, claimerId: number) {
    const game = await this.prisma.game.findUnique({ where: { id: gameId } });
    if (!game) throw new BadRequestException('Game not found');
    if (game.result !== 'ONGOING')
      throw new BadRequestException('Game is over.');
    if (claimerId !== game.whiteId && claimerId !== game.blackId)
      throw new BadRequestException();
    const now = new Date();
    const isWhiteTurn = game.activeColor === 'WHITE';
    const elapsedMs = now.getTime() - game.turnStartedAt.getTime();

    if (isWhiteTurn && game.whiteTimeMs - elapsedMs <= 0) {
      await this.prisma.game.update({
        where: { id: gameId },
        data: { result: 'BLACK_WIN', whiteTimeMs: 0 },
      });
      await this.prisma.user.updateMany({
        where: { id: { in: [game.whiteId, game.blackId] } },
        data: { activity: 'AVAILABLE' },
      });
      return { success: true, winnerId: game.blackId };
    } 
    
    if (!isWhiteTurn && game.blackTimeMs - elapsedMs <= 0) {
      await this.prisma.game.update({
        where: { id: gameId },
        data: { result: 'WHITE_WIN', blackTimeMs: 0 },
      });
      await this.prisma.user.updateMany({
        where: { id: { in: [game.whiteId, game.blackId] } },
        data: { activity: 'AVAILABLE' },
      });
      return { success: true, winnerId: game.whiteId };
    }

    throw new BadRequestException("Opponent's time is not exhausted yet.");
  }

  async resignGame(gameId: number, resigningUserId: number) {
    const game = await this.prisma.game.findUnique({ where: { id: gameId } });

    if (!game) throw new BadRequestException('Game not found');
    if (game.result !== 'ONGOING')
      throw new BadRequestException('Game is already over');

    if (resigningUserId !== game.whiteId && resigningUserId !== game.blackId)
      throw new BadRequestException('You are not a player in this game');

    const resultColor =
      resigningUserId === game.whiteId ? 'BLACK_WIN' : 'WHITE_WIN';
    const winnerId =
      resigningUserId === game.whiteId ? game.blackId : game.whiteId;

    await this.prisma.game.update({
      where: { id: gameId },
      data: { result: resultColor },
    });
    await this.prisma.user.updateMany({
      where: { id: { in: [game.whiteId, game.blackId] } },
      data: { activity: 'AVAILABLE' },
    });

    this.logger.log(`[WS] Player ${resigningUserId} resigned gameId=${gameId}`);
    return { winnerId };
  }

  async acceptDraw(gameId: number, acceptingUserId: number) {
    const game = await this.prisma.game.findUnique({ where: { id: gameId } });

    if (!game) throw new BadRequestException('Game not found');
    if (game.result !== 'ONGOING')
      throw new BadRequestException('Game is already over');

    if (acceptingUserId !== game.whiteId && acceptingUserId !== game.blackId)
      throw new BadRequestException('You are not a player in this game');
    await this.prisma.game.update({
      where: { id: gameId },
      data: { result: 'DRAW' },
    });
    await this.prisma.user.updateMany({
      where: { id: { in: [game.whiteId, game.blackId] } },
      data: { activity: 'AVAILABLE' },
    });
    this.logger.log(`[WS] Players agreed to a draw for gameId=${gameId}`);
    return { success: true };
  }

  // Takeback (bot games only): pop the last (player, bot) pair of plies and
  // rewind the board to the previous position. The backend stays the arbiter.
  async undoMove(gameId: number) {
    const game = await this.prisma.game.findUnique({ where: { id: gameId } });

    if (!game) throw new BadRequestException('Game not found');
    // Takeback is a single-player convenience: only for bot games.
    if (game.whiteId !== game.blackId)
      throw new BadRequestException('Takeback is only available against the bot');
    if (game.result !== 'ONGOING')
      throw new BadRequestException('Game is over.');
    // Need the initial FEN + at least 2 plies to take back a (player, bot) pair.
    if (game.fen.length < 3) throw new BadRequestException('Nothing to take back');

    const n = game.fen.length;
    const m = game.moves.length;
    const fen = game.fen.slice(0, -2);
    const moves = game.moves.slice(0, -2);
    const currentFEN = fen[fen.length - 1];
    const status = evaluateGameStatus(FENToGameState(currentFEN));

    // Reverse-animation steps for the front, most-recent ply first:
    const undone = [
      { uci: game.moves[m - 1], toFen: game.fen[n - 2] },
      { uci: game.moves[m - 2], toFen: game.fen[n - 3] },
    ];

    await this.prisma.game.update({
      where: { id: gameId },
      data: {
        fen: { set: fen },
        moves: { set: moves },
        result: 'ONGOING',
      },
    });
    this.logger.log(
      `Takeback in gameId=${gameId}, back to ply ${moves.length} (status=${status})`,
    );
    return { gameId, fen: currentFEN, status, undone };
  }

  async getReplayData(gameId: number, userId?: number) {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      include: {
        white: { select: { username: true } },
        black: { select: { username: true } },
      },
    });

    if (!game)
      throw new NotFoundException('Game not found');
    if (userId && game.whiteId !== userId && game.blackId !== userId)
      throw new BadRequestException('Not authorized to view this game replay');

    return {
      fen: game.fen,
      moves: game.moves,
      whiteUsername: game.white?.username ?? 'Unknown',
      blackUsername: game.black?.username ?? 'Unknown',
      result: game.result,
    };
  }
}
