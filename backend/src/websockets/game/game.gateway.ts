import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { PresenceService } from '../connection/presence.service';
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

  constructor(
    private presenceService: PresenceService,
    private gameService: GameService,
  ) {}

  // Invite to play
  @SubscribeMessage('invite_game') // @SubscribeMessage decorator handle "invite_game" event
  async handleInvite(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { opponentId: number },
  ) {
    const requesterId = client.data.userId;
    const opponentSocketIds = this.presenceService.getSocketIds(
      payload.opponentId,
    );
    const requesterUsername = client.data.username;

    if (opponentSocketIds.length === 0) {
      this.logger.warn(
        `[WS] Invite failed: User ${payload.opponentId} is offline (requested by ${requesterId})`,
      );
      return client.emit('error', 'This user is offline');
    }

    // Notify ONLY the opponent
    opponentSocketIds.forEach((socketId) => {
      this.server.to(socketId).emit('game_invitation', {
        fromUserId: requesterId,
        fromUsername: requesterUsername,
      });
    });
  }

  // Accept game (room creation + in_game status)
  @SubscribeMessage('accept_game')
  async handleAccept(
    @ConnectedSocket() client: Socket, // give access to client datas
    @MessageBody() payload: { opponentId: number },
  ) {
    const accepterId = client.data.userId;
    const requesterId = payload.opponentId;
    const requesterSocketIds = this.presenceService.getSocketIds(requesterId);

    if (!requesterSocketIds) {
      this.logger.warn(
        `[WS] Accept failed: User ${requesterId} is offline (tried by ${accepterId})`,
      );
      return client.emit(
        'error',
        'Player who sent you invitation is now offline',
      );
    }

    try {
      const game = await this.gameService.createMatch(requesterId, accepterId);
      const roomId = `game_${game.id}`;

      client.join(roomId);

      let joinedTabsCount = 0;
      requesterSocketIds.forEach((socketId) => {
        const requesterSocket = this.server.sockets.sockets.get(socketId);
        if (requesterSocket) {
          requesterSocket.join(roomId);
          joinedTabsCount++;
        }
      });

      if (joinedTabsCount === 0) {
        client.leave(roomId);
        await this.gameService.cancelMatch(game.id);
        this.logger.warn(
          `[WS] Accept failed: User ${requesterId} crashed right before joining room`,
        );
        return client.emit(
          'error',
          'Opponent disconnected during room creation',
        );
      }

      const startPayload = {
        gameId: game.id,
        whiteId: requesterId,
        blackId: accepterId,
        whiteTimeMs: game.whiteTimeMs,
        blackTimeMs: game.blackTimeMs,
        turnStartedAt: game.turnStartedAt,
        activeColor: game.activeColor,
      };

      // Connection stage: both clients now load their 3D scene and answer with game.ready.
      // Open it before game_start so a very fast client cannot beat the stage into existence and get its game.ready ignored.
      this.gameService.openReadyStage(
        game.id,
        [requesterId, accepterId],
        () => {
          void this.gameService.cancelMatch(game.id).then(() => {
            this.server
              .to(roomId)
              .emit('game_cancelled', { reason: 'ready_timeout' });
            this.server.in(roomId).socketsLeave(roomId);
          });
        },
      );

      this.server.to(roomId).emit('game_start', startPayload);
    } catch (error) {
      this.logger.error(
        `[WS] Error accepting game between ${requesterId} and ${accepterId}`,
        error instanceof Error ? error.stack : String(error),
      );
      client.emit('error', error.message);
    }
  }

  // Create a TEMPORARY bot game and join its room so board_update reaches us.
  @SubscribeMessage('game.create')
  async handleCreateBotGame(@ConnectedSocket() client: Socket) {
    try {
      const userId = Number(client.data.userId);
      const game = await this.gameService.createBotGame(userId);
      client.join(`game_${game.id}`);
      client.emit('game_created', { gameId: game.id, fen: game.fen[0] });
    } catch (error) {
      this.logger.error(
        `[WS] Failed to create bot game for userId=${client.data?.userId}`,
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
    const userId = Number(client.data.userId);
    const state = await this.gameService.getReconnectState(gameId, userId);
    if (!state) {
      /*
        A game that is over or cancelled must never be re-joined: staying silent
        here leaves a client that refreshed the end screen waiting forever for an
        opponent who is never coming. Answer with the ending instead, and do not
        join the room.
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
    client.join(`game_${gameId}`);
    // inConnectionStage tells a reconnecting client whether game_ready is still
    // coming, or whether the game already started while it was away.
    client.emit('game_reconnected', {
      ...state,
      inConnectionStage: this.gameService.isInReadyStage(gameId),
      readyMsLeft: this.gameService.readyMsLeft(gameId),
    });
  }

  // connection stage: Client reports its 3D scene loaded. Once both sides answered, the game starts.
  @SubscribeMessage('game.ready')
  handleGameReady(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number | string },
  ) {
    const gameId =
      typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;
    const userId = Number(client.data.userId);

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
          winnerId: response.status === 'mate' ? client.data.userId : null,
        });
        this.server.in(roomId).socketsLeave(roomId);
      }
    } catch (error) {
      this.logger.warn(
        `[WS] Invalid move attempt by userId=${client.data?.userId} in gameId=${data.gameId}: ${error.message}`,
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
        `[WS] Undo failed by userId=${client.data?.userId} in gameId=${data.gameId}: ${error.message}`,
      );
      client.emit('move_rejected', { reason: error.message });
    }
  }

  @SubscribeMessage('decline_game')
  async handleDecline(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { requesterId: number },
  ) {
    const declinerId = client.data.userId;
    const requesterSocketIds = this.presenceService.getSocketIds(
      payload.requesterId,
    );

    this.logger.log(
      `[WS] User ${declinerId} declined invitation from ${payload.requesterId}`,
    );

    requesterSocketIds.forEach((socketId) => {
      this.server
        .to(socketId)
        .emit('invitation_declined', { byUserId: declinerId });
    });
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
        client.data.userId,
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
      const resigningUserId = client.data.userId;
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
      const acceptingUserId = client.data.userId;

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

    client.to(roomId).emit('draw_offered', { fromUserId: client.data.userId });
  }

  @SubscribeMessage('decline_draw')
  async handleDeclineDraw(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number },
  ) {
    const gameIdNum =
      typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;
    const roomId = `game_${gameIdNum}`;

    client.to(roomId).emit('draw_declined', { byUserId: client.data.userId });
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
