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

  // Connection stage : now we have game_start but also a "finished loading 3d" from the clients. So a game in map not started yet is cancelled instead of forfeit
  private readyStages = new Map<
    number,
    { expected: Set<number>; ready: Set<number>; deadline: number }
  >();
  private readyTimers = new Map<number, NodeJS.Timeout>();
  private static readonly READY_TIMEOUT_MS = 30000;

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
      throw new NotFoundException('Game not found');
    }

    if (game.status !== 'PENDING') {
      throw new BadRequestException('Game is no longer available');
    }

    if (game.blackId !== accepterId) {
      throw new BadRequestException('You are not invited to this game');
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
        // Race condition 2nd user rollback
        throw new BadRequestException('One player is already in a game');
      }

      // Start the pending game: flip it to ACTIVE and (re)start the clock now,
      // not at invite time. The game row already exists from createPendingMatch.
      const updatedGame = await tx.game.update({
        where: { id: gameId },
        data: {
          status: 'ACTIVE',
          turnStartedAt: new Date(),
        },
      });

      this.logger.log(
        `Pending match accepted gameId=${gameId} white=${updatedGame.whiteId} black=${updatedGame.blackId}`,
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
    return await this.prisma.$transaction(async (tx) => {
      const game = await tx.game.findUnique({
        where: { id: gameId },
        select: { whiteId: true, blackId: true },
      });

      if (!game) {
        return false;
      }

      // try to delete ONLY IF game is ongoing
      // Usage of 'Many' allows us to to this
      const deleted = await tx.game.deleteMany({
        where: { id: gameId, result: 'ONGOING' },
      });

      // Case where other user updated db faster
      if (deleted.count === 0) {
        // Everything already handled, no need to modify db
        return false;
      }

      // createMatch flipped both players to IN_GAME: release them, otherwise
      // they stay stuck and can never start another game.
      await tx.user.updateMany({
        where: { id: { in: [game.whiteId, game.blackId] } },
        data: { activity: 'AVAILABLE' },
      });

      this.logger.log(`Match cancelled gameId=${gameId}`);

      // Need to modify db
      return true;
    });
  }

  /*
    Opens the connection stage for a freshly created match. onExpire fires if
    the two clients have not both reported their scene loaded in time.
  */
  openReadyStage(
    gameId: number,
    playerIds: number[],
    onExpire: () => void,
  ): void {
    this.readyStages.set(gameId, {
      expected: new Set(playerIds),
      ready: new Set(),
      deadline: Date.now() + GameService.READY_TIMEOUT_MS,
    });

    const timer = setTimeout(() => {
      this.readyTimers.delete(gameId);
      this.readyStages.delete(gameId);
      this.logger.warn(`[WS] Connection stage timed out gameId=${gameId}`);
      onExpire();
    }, GameService.READY_TIMEOUT_MS);

    this.readyTimers.set(gameId, timer);
  }

  /*
    'ignored' covers both the unknown/foreign player and the already-started
    game: once the stage is closed it can never be reopened, so a client
    re-announcing itself after an F5 cannot replay the stage.
  */
  markReady(gameId: number, userId: number): 'waiting' | 'both' | 'ignored' {
    const stage = this.readyStages.get(gameId);
    if (!stage || !stage.expected.has(userId)) {
      return 'ignored';
    }

    stage.ready.add(userId);
    if (stage.ready.size < stage.expected.size) {
      this.logger.log(`[WS] Player ${userId} ready gameId=${gameId}`);
      return 'waiting';
    }

    this.closeReadyStage(gameId);
    this.logger.log(`[WS] Both players ready gameId=${gameId}`);
    return 'both';
  }

  closeReadyStage(gameId: number): void {
    const timer = this.readyTimers.get(gameId);
    if (timer) {
      clearTimeout(timer);
      this.readyTimers.delete(gameId);
    }
    this.readyStages.delete(gameId);
  }

  isInReadyStage(gameId: number): boolean {
    return this.readyStages.has(gameId);
  }

  // Time left before the stage cancels the match. The deadline runs from
  // game_start, not from a client's own load, so only the server can tell.
  readyMsLeft(gameId: number): number | null {
    const stage = this.readyStages.get(gameId);
    if (!stage) return null;
    return Math.max(0, stage.deadline - Date.now());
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

  async handlePlayerDisconnection(
    userId: number,
    onForfeit: (res: {
      gameId: number;
      winnerId: number;
      loserId: number;
    }) => void,
    onCancel: (res: { gameId: number }) => void,
  ) {
    const game = await this.prisma.game.findFirst({
      where: {
        result: 'ONGOING',
        status: 'ACTIVE',
        OR: [{ whiteId: userId }, { blackId: userId }],
      },
    });

    if (!game) return null;

    /*
      Still in the connection stage: cancel right away rather than granting a
      grace period, since the stage timer already bounds how long the other
      player waits. Past the stage, the grace period below applies.
    */
    if (this.isInReadyStage(game.id)) {
      this.closeReadyStage(game.id);
      await this.cancelMatch(game.id);
      this.logger.log(
        `[WS] Player ${userId} left during connection stage, match cancelled gameId=${game.id}`,
      );
      return { gameId: game.id, cancelled: true };
    }

    const now = new Date();
    const isWhite = game.whiteId === userId;

    /*
      A forfeit needs both players to have proved they are really playing, which
      only a move does: white's first move brings moves to 1, black's answer to
      2. Below that, the grace period ends in a cancel instead.
      The outcome is frozen here, at disconnection time: reading moves when the
      timer fires would let the opponent turn a cancel into a forfeit just by
      moving while the other is away.
    */
    const outcome: 'cancel' | 'forfeit' =
      game.moves.length < 2 ? 'cancel' : 'forfeit';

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

      if (outcome === 'cancel') {
        if (await this.cancelMatch(game.id)) {
          this.logger.log(
            `[WS] Player ${userId} never came back before both had moved, match cancelled gameId=${game.id}`,
          );
          onCancel({ gameId: game.id });
        }
        return;
      }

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
    return { gameId: game.id, cancelled: false, outcome };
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

  /*
    Why getReconnectState refused: a finished game must send the player to its
    end screen, a vanished one to the unavailable screen. Returns null when the
    caller has no business here at all (bot game, not a player, or a game that
    is still live).
  */
  async getClosedGameInfo(gameId: number, userId: number) {
    const game = await this.prisma.game.findUnique({ where: { id: gameId } });

    /*
      No row. Either cancelMatch deleted it, or the id never existed: once the
      delete is through the two are indistinguishable, so 'gone' is deliberately
      the weaker claim that holds for both. Do not report it as a cancellation.
    */
    if (!game) return { status: 'gone' as const };

    if (game.whiteId === game.blackId) return null;
    if (game.whiteId !== userId && game.blackId !== userId) return null;
    if (game.result === 'ONGOING') return null;

    return {
      status: 'finished' as const,
      whiteId: game.whiteId,
      // The row only keeps the outcome, not how it was reached, so the client
      // can say who won but not whether it was a mate, a resign or a timeout.
      winnerId:
        game.result === 'WHITE_WIN'
          ? game.whiteId
          : game.result === 'BLACK_WIN'
            ? game.blackId
            : null,
      isDraw: game.result === 'DRAW',
    };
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

    if (game.moves.length <= 1)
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
    return { ...response, gameId, whiteTimeMs: newWhiteTime, blackTimeMs: newBlackTime, turnStartedAt: now, activeColor: isWhiteTurn ? 'BLACK' : 'WHITE', moveCount: game.moves.length + 1 };
  }

  async claimTimeout(gameId: number, claimerId: number) {
    const game = await this.prisma.game.findUnique({ where: { id: gameId } });
    if (!game) throw new BadRequestException('Game not found');
    if (game.result !== 'ONGOING')
      throw new BadRequestException('Game is over.');
    if (claimerId !== game.whiteId && claimerId !== game.blackId)
      throw new BadRequestException();
    if (game.moves.length <= 1)
      throw new BadRequestException('Timers have not started yet.');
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
