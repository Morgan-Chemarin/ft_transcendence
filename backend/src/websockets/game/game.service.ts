import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { GameResult } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { FENToGameState, UCIToMove } from '../../validation-moove/utils';
import { processMove, evaluateGameStatus } from '../../validation-moove/game-manager';

@Injectable()
export class GameService {
  private readonly logger = new Logger(GameService.name);

  constructor(private prisma: PrismaService) {}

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

}
