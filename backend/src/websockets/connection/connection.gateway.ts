import {
  WebSocketGateway, // Point d'entrée WS
  OnGatewayConnection, // Interface qui cree "handleConnection"
  OnGatewayDisconnect, // Interface qui cree "handleDisconnect"
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { ConnectionService } from './connection.service';
import { UtilsService } from '../utils/utils.service';
import { BotService } from '../bot/bot.service';

// @WebSocketGateway() is like a @Controller.
// CORS origin is driven by CORS_ORIGIN (comma-separated). In prod everything is
// same-origin behind nginx (https://...); in dev it is the Vite server (:5173).
@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') ?? [
      'http://localhost:5173',
      'https://localhost:8443',
    ],
    credentials: true,
  },
})
export class ConnectionGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(ConnectionGateway.name);

  constructor(
    private connectionService: ConnectionService,
    private utilsService: UtilsService,
    private botService: BotService,
  ) {}

  // When a client connect (automatically)
  async handleConnection(client: Socket) {
    // Client send a token (handshake)
    const user = this.connectionService.verifyToken(client.handshake.auth?.token);

    if (!user) {
      this.logger.warn(
        `[WS] Connection rejected: missing or invalid token (socketId=${client.id})`,
      );
      return client.disconnect();
    }

    try {
      client.data.user = user;
      client.join(`user_${user.id}`);

      await this.connectionService.registerConnection(user.id, client.id);

      this.server.emit('user_status_changed', {
        userId: user.id,
        status: 'ONLINE',
      });

      const reconnect = await this.connectionService.findReconnectableGame(
        user.id,
      );
      if (reconnect) {
        const roomId = `game_${reconnect.gameId}`;
        client.join(roomId);
        client.emit('game_reconnected', reconnect);
        client.broadcast
          .to(roomId)
          .emit('opponent_reconnected', { userId: user.id });
      }

      this.logger.log(`[WS] Connected userId=${user.id} socketId=${client.id}`);
    } catch (error) {
      this.logger.error(
        `[WS] Connection setup failed for userId=${user.id} socketId=${client.id}`,
        error instanceof Error ? error.stack : String(error),
      );
      return client.disconnect();
    }
  }

  // when a client close tab, lost connection or manually disconnect
  async handleDisconnect(client: Socket) {
    const user = client.data.user;

    if (!user)
      return;

    const userId = user.id;

    const isOffline = this.connectionService.unregisterConnection(
      userId,
      client.id,
    );
    if (!isOffline) {
      this.logger.log(`[WS] Closed socket for userId=${userId}.`);
      return;
    }

    this.logger.log(`[WS] Disconnected userId=${userId} socketId=${client.id}`);

    try {
      // Remove any temporary bot game left behind by this player.
      await this.botService.deleteUserBotGames(userId);

      if (await this.connectionService.isInGame(userId)) {
        const res = await this.utilsService.handlePlayerDisconnection(
          userId,
          (forfeitResult) => {
            const roomId = `game_${forfeitResult.gameId}`;
            this.server.to(roomId).emit('game_over', {
              reason: 'opponent_disconnected_timeout',
              winnerId: forfeitResult.winnerId,
              loserId: forfeitResult.loserId,
            });
            this.server.in(roomId).socketsLeave(roomId);
          },
          (cancelResult) => {
            const roomId = `game_${cancelResult.gameId}`;
            this.server
              .to(roomId)
              .emit('game_cancelled', { reason: 'opponent_left' });
            this.server.in(roomId).socketsLeave(roomId);
          },
        );

        if (res?.cancelled) {
          // Left during the connection stage: the match is gone, not forfeited.
          const roomId = `game_${res.gameId}`;
          this.server
            .to(roomId)
            .emit('game_cancelled', { reason: 'opponent_left' });
          this.server.in(roomId).socketsLeave(roomId);

          await this.prisma.user.update({
            where: { id: userId },
            data: { status: 'OFFLINE' },
          });
          await this.connectionService.setOffline(userId);

          this.server.emit('user_status_changed', {
            userId: userId,
            status: 'OFFLINE',
          });
          return;
        }

        if (res) {
          const roomId = `game_${res.gameId}`;
          // outcome tells the client what the countdown actually ends in.
          this.server.to(roomId).emit('opponent_disconnected', {
            userId: userId,
            timeout: 30,
            outcome: res.outcome,
          });

          await this.connectionService.setOffline(userId);
          return;
        }
      }

      await this.connectionService.setOffline(userId, true);

      this.server.emit('user_status_changed', {
        userId: userId,
        status: 'OFFLINE',
      });
    } catch (error) {
      this.logger.error(
        `[WS] Failed to update status on disconnect for userId=${userId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
