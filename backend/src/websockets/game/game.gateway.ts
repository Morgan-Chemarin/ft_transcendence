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
  @SubscribeMessage('invite_game')
  async handleInvite(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { opponentId: number },
  ) {
    const requesterId = Number(client.data.user.id);
    const opponentId = Number(payload.opponentId);

    if (!requesterId || !opponentId) {
      this.logger.warn(`[WS] Invite failed: Invalid IDs`);
      return client.emit('error', 'Authentication error or invalid opponent');
    }

    const opponentSocketIds = this.presenceService.getSocketIds(opponentId);

    if (opponentSocketIds.length === 0) {
      this.logger.warn(`[WS] Invite failed: User ${opponentId} is offline`);
      return client.emit('error', 'This user is offline');
    }

    const existingPending = await this.gameService.getPendingGameByUsers(
      requesterId,
      opponentId,
    );
    if (existingPending) {
      return client.emit(
        'error',
        'You already have a pending invitation with this player',
      );
    }

    const game = await this.gameService.createPendingMatch(
      requesterId,
      opponentId,
    );

    this.server.to(opponentSocketIds).emit('game_invitation', {
      gameId: game.id,
      fromUserId: requesterId,
      fromUsername: client.data.user.username,
    });

    client.emit('game_invitation:sent', {
      gameId: game.id,
      fromUserId: game.whiteId,
      fromUsername: client.data.user.username,
    });
  }

  @SubscribeMessage('cancel_invitation')
  async handleCancelInvitation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { gameId: number },
  ) {
    const requesterId = Number(client.data.user.id);
    const gameId = payload?.gameId;

    if (!requesterId || !gameId) {
      return client.emit('error', 'Invalid payload');
    }

    try {
      const game = await this.gameService.getGameById(gameId);
      
      if (!game || game.status !== 'PENDING') {
        return client.emit('error', 'Invitation is no longer available');
      }
      if (game.whiteId !== requesterId) {
        return client.emit('error', 'Only the sender can cancel the invitation');
      }

      const deleted = await this.gameService.cancelMatch(gameId);

      if (!deleted) {
        return client.emit('error', 'Invitation was already handled');
      }

      const receiverId = game.blackId;
      const receiverSocketIds = this.presenceService.getSocketIds(receiverId);

      if (receiverSocketIds.length > 0) {
        this.server.to(receiverSocketIds).emit('invitation_cancelled', {
          gameId: gameId,
          byUserId: requesterId,
        });
      }

      this.logger.log(`[WS] User ${requesterId} cancelled invitation to ${receiverId}`);
    } catch (error) {
      this.logger.error(`[WS] Error cancelling invitation ${gameId}: ${error.message}`);
      client.emit('error', error.message);
    }
  }
  

  @SubscribeMessage('accept_game')
  async handleAccept(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { gameId: number },
  ) {
    const accepterId = Number(client.data.user.id);
    const gameId = payload?.gameId;

    if (!accepterId || !gameId) {
      this.logger.warn(`[WS] Accept failed: Invalid payload received`);
      return client.emit('error', 'Invalid payload: missing gameId');
    }

    try {
      const game = await this.gameService.getGameById(gameId);
      if (!game || game.status !== 'PENDING') {
        return client.emit('error', 'Game is no longer available');
      }
      if (game.blackId !== accepterId) {
        return client.emit('error', 'You are not invited to this game');
      }

      const requesterId = game.whiteId;
      const requesterSocketIds = this.presenceService.getSocketIds(requesterId);

      if (requesterSocketIds.length === 0) {
        await this.gameService.cancelMatch(gameId);
        return client.emit(
          'error',
          'Player who sent you invitation is now offline',
        );
      }

      const updatedGame = await this.gameService.acceptPendingMatch(
        gameId,
        accepterId,
      );

      const roomId = `game_${updatedGame.id}`;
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

      this.server.to(roomId).emit('game_start', startPayload);
    } catch (error) {
      this.logger.error(
        `[WS] Error accepting game ${gameId}: ${error.message}`,
      );
      client.emit('error', error.message);
    }
  }

  @SubscribeMessage('decline_game')
  async handleDecline(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { gameId: number },
  ) {
    const declinerId = Number(client.data.user.id);
    const gameId = payload.gameId;

    try {
      const game = await this.gameService.getGameById(gameId);

      if (!game || game.status !== 'PENDING') {
        return;
      }

      await this.gameService.cancelMatch(gameId);

      const requesterId =
        game.whiteId === declinerId ? game.blackId : game.whiteId;
      const requesterSocketIds = this.presenceService.getSocketIds(requesterId);

      this.logger.log(
        `[WS] User ${declinerId} declined invitation from ${requesterId}`,
      );

      if (requesterSocketIds.length > 0) {
        this.server.to(requesterSocketIds).emit('invitation_declined', {
          gameId: gameId,
          byUserId: declinerId,
        });
      }
    } catch (error) {
      this.logger.error(
        `[WS] Error declining game ${gameId}: ${error.message}`,
      );
    }
  }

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
    const userId = Number(client.data.user.id);
    const state = await this.gameService.getReconnectState(gameId, userId);
    if (!state) {
      // Finished game, not a player, or bot game: no access to this game view.
      client.emit('game_unavailable', { gameId });
      return;
    }
    this.gameService.cancelDisconnectTimer(userId);
    const roomId = `game_${gameId}`;
    client.join(roomId);
    client.emit('game_reconnected', state);
    // Tell the opponent we are back (the on-connect auto-reconnect was removed).
    client.broadcast.to(roomId).emit('opponent_reconnected', { userId });
  }

  @SubscribeMessage('presence_game')
  async handlePresence(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { gameId: number | string | null },
  ) {
    const userId = Number(client.data.userId);
    if (!userId) return;
    const viewing =
      data?.gameId == null
        ? null
        : typeof data.gameId === 'string'
          ? parseInt(data.gameId, 10)
          : data.gameId;

    const ongoing = await this.gameService.findOngoingPvpGame(userId);
    if (!ongoing) return;

    const roomId = `game_${ongoing.id}`;

    if (viewing === ongoing.id) {
      // On the game page: back in. game.sync restores the board.
      this.gameService.cancelDisconnectTimer(userId);
      return;
    }

    // Not on the game page → disconnected. Start the grace timer once.
    if (this.gameService.hasDisconnectTimer(userId)) return;

    const res = await this.gameService.handlePlayerDisconnection(
      userId,
      (forfeit) => {
        const room = `game_${forfeit.gameId}`;
        this.server.to(room).emit('game_over', {
          reason: 'opponent_disconnected_timeout',
          winnerId: forfeit.winnerId,
          loserId: forfeit.loserId,
        });
        this.server.in(room).socketsLeave(room);
      },
    );
    if (res) {
      client.leave(roomId);
      this.server.to(roomId).emit('opponent_disconnected', {
        userId,
        timeout: 30,
      });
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
    const requesterSocketIds = this.presenceService.getSocketIds(payload.requesterId);

    this.logger.log(`[WS] User ${declinerId} declined invitation from ${payload.requesterId}`);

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

  @SubscribeMessage('game_recover')
  async handleGameRecover(@ConnectedSocket() client: Socket) {
    const userId = Number(client.data.user.id);
    const games = await this.gameService.getUserGames(userId);

    for (const game of games) {
      if (game.status === 'PENDING') {
        if (game.whiteId === userId) {
          client.emit('invitation_pending', {
            gameId: game.id,
            opponentId: game.blackId,
          });
        } else {
          client.emit('game_invitation', {
            gameId: game.id,
            fromUserId: game.whiteId,
            fromUsername: 'Adversaire',
          });
        }
      } else if (game.status === 'ACTIVE') {
        const state = await this.gameService.getReconnectState(game.id, userId);
        if (state) {
          client.join(`game_${game.id}`);
          client.emit('game_reconnected', state);
        }
      }
    }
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
