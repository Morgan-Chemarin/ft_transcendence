import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { GameService } from '../game/game.service';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: 'http://localhost:5173',
    credentials: true,
  },
})
export class GameGateway {
  @WebSocketServer()
  server: Server;
  private readonly logger = new Logger(GameGateway.name);

  constructor(private gameService: GameService) {}

  // Create a TEMPORARY bot game and join its room so board_update reaches us.
  @SubscribeMessage('game.create')
  async handleCreateBotGame(@ConnectedSocket() client: Socket) {
    try {
      const userId = Number(client.data.user.id);
      const game = await this.gameService.createBotGame(userId);
      client.join(`game_${game.id}`);
      client.emit('game_created', { gameId: game.id, fen: game.fen[0] });
    } catch (error) {
      this.logger.error(
        `[WS] Failed to create bot game for userId=${client.data?.user?.id}`,
        error instanceof Error ? error.stack : String(error),
      );
      client.emit(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  // Delete the temporary bot game (end of game or player leaving the page).
  @SubscribeMessage('game.end')
  async handleEndBotGame(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number | string },
  ) {
    const gameId =
      typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;
    await this.gameService.deleteBotGame(gameId);
    client.leave(`game_${gameId}`);
  }

  // Client (re)joining a PvP game asks for the live state (handles F5): re-join
  // the room, cancel any pending disconnect forfeit, and echo game_reconnected.
  @SubscribeMessage('game.sync')
  async handleGameSync(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number | string },
  ) {
    const gameId =
      typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;
    const userId = Number(client.data.user.id);
    const state = await this.gameService.getReconnectState(gameId, userId);
    if (!state) {
      /*
        A game that is over or cancelled must never be re-joined: staying silent
        here leaves a client that refreshed the end screen waiting forever for an
        opponent who is never coming. Answer with the ending instead.
      */
      const closed = await this.gameService.getClosedGameInfo(gameId, userId);
      if (!closed) return;
      if (closed.status === 'gone') {
        client.emit('game_cancelled', { reason: 'game_gone' });
      } else {
        client.emit('game_over', {
          reason: closed.isDraw ? 'draw' : 'game_finished',
          winnerId: closed.winnerId,
        });
      }
      return;
    }
    this.gameService.cancelDisconnectTimer(userId);
    const roomId = `game_${gameId}`;
    client.join(roomId);
    // inConnectionStage tells a reconnecting client whether game_ready is still
    // coming, or whether the game already started while it was away.
    client.emit('game_reconnected', {
      ...state,
      inConnectionStage: this.gameService.isInReadyStage(gameId),
      readyMsLeft: this.gameService.readyMsLeft(gameId),
    });
    // Tell the opponent we are back (the on-connect auto-reconnect was removed).
    client.broadcast.to(roomId).emit('opponent_reconnected', { userId });
  }

  // connection stage: Client reports its 3D scene loaded. Once both sides answered, the game starts.
  @SubscribeMessage('game.ready')
  handleGameReady(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number | string },
  ) {
    const gameId =
      typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;
    const userId = Number(client.data.user.id);

    if (this.gameService.markReady(gameId, userId) === 'both') {
      this.server.to(`game_${gameId}`).emit('game_ready');
    }
  }

  @SubscribeMessage('move.play')
  async handleMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number; uci: string },
  ) {
    try {
      const gameIdNum =
        typeof data.gameId === 'string'
          ? parseInt(data.gameId, 10)
          : data.gameId;

      const response = await this.gameService.playMove(gameIdNum, data.uci);

      const roomId = `game_${gameIdNum}`;
      if (response.status === 'timeout') {
        this.server.to(roomId).emit('game_over', {
          reason: 'timeout',
          winnerId: response.winnerId,
        });
        this.server.in(roomId).socketsLeave(roomId);
        return;
      }

      this.server.to(roomId).emit('board_update', response);
      if (response.status === 'mate' || response.status === 'stalemate') {
        this.server.to(roomId).emit('game_over', {
          reason: response.status,
          winnerId: response.status === 'mate' ? client.data.user.id : null,
        });
        this.server.in(roomId).socketsLeave(roomId);
      }
    } catch (error) {
      this.logger.warn(
        `[WS] Invalid move attempt by userId=${client.data?.user?.id} in gameId=${data.gameId}: ${error.message}`,
      );
      client.emit('move_rejected', { reason: error.message });
    }
  }

  // Takeback: undo the player's last move (and the bot's reply) in a bot game.
  @SubscribeMessage('move.undo')
  async handleUndo(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number | string },
  ) {
    try {
      const gameId =
        typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;

      const response = await this.gameService.undoMove(gameId);

      this.server.to(`game_${gameId}`).emit('board_rewind', response);
    } catch (error) {
      this.logger.warn(
        `[WS] Undo failed by userId=${client.data?.user?.id} in gameId=${data.gameId}: ${error.message}`,
      );
      client.emit('move_rejected', { reason: error.message });
    }
  }

  @SubscribeMessage('claim_timeout')
  async handleClaimTimeout(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number },
  ) {
    try {
      const gameIdNum =
        typeof data.gameId === 'string'
          ? parseInt(data.gameId, 10)
          : data.gameId;
      const response = await this.gameService.claimTimeout(
        gameIdNum,
        client.data.user.id,
      );

      if (response.success) {
        const roomId = `game_${gameIdNum}`;
        this.server.to(roomId).emit('game_over', {
          reason: 'timeout',
          winnerId: response.winnerId,
        });
        this.server.in(roomId).socketsLeave(roomId);
      }
    } catch (error) {
      client.emit('error', error.message);
    }
  }

  @SubscribeMessage('resign_game')
  async handleResign(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number },
  ) {
    try {
      const gameIdNum =
        typeof data.gameId === 'string'
          ? parseInt(data.gameId, 10)
          : data.gameId;
      const resigningUserId = client.data.user.id;
      const response = await this.gameService.resignGame(
        gameIdNum,
        resigningUserId,
      );
      const roomId = `game_${gameIdNum}`;

      this.server.to(roomId).emit('game_over', {
        reason: 'resign',
        winnerId: response.winnerId,
        loserId: resigningUserId,
      });
      this.server.in(roomId).socketsLeave(roomId);
    } catch (error) {
      this.logger.error(
        `[WS] Resign failed for gameId=${data.gameId}: ${error.message}`,
      );
      client.emit('error', error.message);
    }
  }

  @SubscribeMessage('accept_draw')
  async handleAcceptDraw(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number },
  ) {
    try {
      const gameIdNum =
        typeof data.gameId === 'string'
          ? parseInt(data.gameId, 10)
          : data.gameId;
      const acceptingUserId = client.data.user.id;

      await this.gameService.acceptDraw(gameIdNum, acceptingUserId);
      const roomId = `game_${gameIdNum}`;

      this.server.to(roomId).emit('game_over', {
        reason: 'draw',
        winnerId: null,
        loserId: null,
      });
      this.server.in(roomId).socketsLeave(roomId);
    } catch (error) {
      this.logger.error(
        `[WS] Accept draw failed for gameId=${data.gameId}: ${error.message}`,
      );
      client.emit('error', error.message);
    }
  }

  @SubscribeMessage('offer_draw')
  async handleOfferDraw(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number },
  ) {
    const gameIdNum =
      typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;
    const roomId = `game_${gameIdNum}`;

    client.to(roomId).emit('draw_offered', { fromUserId: client.data.user.id });
  }

  @SubscribeMessage('decline_draw')
  async handleDeclineDraw(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number },
  ) {
    const gameIdNum =
      typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;
    const roomId = `game_${gameIdNum}`;

    client.to(roomId).emit('draw_declined', { byUserId: client.data.user.id });
  }

  @SubscribeMessage('game.replay_request')
  async handleReplayRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number | string },
  ) {
    try {
      const gameIdNum = typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;
      const replayData = await this.gameService.getReplayData(gameIdNum);

      client.emit('game.replay_data', replayData);
    } catch (error) {
      this.logger.error(`[WS] Replay failed for gameId=${data.gameId}: ${error.message}`);
      client.emit('error', error.message);
    }
  }
}
