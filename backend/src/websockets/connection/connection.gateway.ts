import {
  WebSocketGateway, // Point d'entrée WS
  OnGatewayConnection, // Interface qui cree "handleConnection"
  OnGatewayDisconnect, // Interface qui cree "handleDisconnect"
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { PresenceService } from './presence.service';
import { ConfigService } from '@nestjs/config';
import { GameService } from '../game/game.service';
import { Logger } from '@nestjs/common';
import { InvitationService } from '../invitation/invitation.service';
import { UtilsService } from '../utils/utils.service';

// @WebSocketGateway() is like a @Controller.
// CORS origin is driven by CORS_ORIGIN (comma-separated). In prod everything is
// same-origin behind nginx (https://...); in dev it is the Vite server (:5173).
@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') ?? [
      'http://localhost:5173',
      'https://localhost',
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
    private prisma: PrismaService,
    private jwtService: JwtService,
    private presenceService: PresenceService,
    private configService: ConfigService,
    private gameService: GameService,
    private invitationService: InvitationService,
    private utilsService: UtilsService,
  ) {}

  // When a client connect (automatically)
  async handleConnection(client: Socket) {
    try {
      // Client send a token (handshake)
      const token = client.handshake.auth?.token;

      if (!token) {
        this.logger.warn(
          `[WS] Connection rejected: No token provided (socketId=${client.id})`,
        );
        return client.disconnect();
      }

      const payload = this.jwtService.verify(token, {
        secret: this.configService.get('JWT_SECRET'),
      });

      client.data.user = {
        id: payload.sub,
        username: payload.username,
       }

       client.join(
        `user_${client.data.user.id}`
       );

      this.presenceService.addUser(payload.sub, client.id); // Add user to the map (userID - WebSocket ID)

      await this.prisma.user.update({
        where: { id: payload.sub },
        data: { status: 'ONLINE' },
      });

      const activeGame = await this.prisma.game.findFirst({
        where: {
          OR: [{ whiteId: client.data.user.id }, {blackId: client.data.user.id}],
          result: 'ONGOING',
        },
      });
      if (activeGame && activeGame.whiteId !== activeGame.blackId)
      {
        this.utilsService.cancelDisconnectTimer(client.data.user.id);
        const roomId = `game_${activeGame.id}`;
        client.join(roomId);
        const currentFEN = activeGame.fen[activeGame.fen.length - 1];
        client.emit('game_reconnected', {
          gameId: activeGame.id,
          fen: currentFEN,
          moves: activeGame.moves,
          whiteId: activeGame.whiteId,
          blackId: activeGame.blackId,
          whiteTimeMs: activeGame.whiteTimeMs,
          blackTimeMs: activeGame.blackTimeMs,
          turnStartedAt: activeGame.turnStartedAt,
          activeColor: activeGame.activeColor,
          inConnectionStage: this.utilsService.isInReadyStage(activeGame.id),
          readyMsLeft: this.utilsService.readyMsLeft(activeGame.id),
        });
        client.broadcast.to(roomId).emit('opponent_reconnected', { userId: client.data.user.id });
      }

      this.logger.log(
        `[WS] Connected userId=${payload.sub} socketId=${client.id}`,
      );
    } catch (error) {
      this.logger.warn(
        `[WS] Connection rejected: Invalid token (socketId=${client.id})`,
      );
      return client.disconnect();
    }
  }

  // when a client close tab, lost connection or manually disconnect
  async handleDisconnect(client: Socket) {
    const userId = client.data.user.id;
    if (!userId)
      return;

    const isOffline = this.presenceService.removeUser(userId, client.id); // remove from map
    if (!isOffline) {
      this.logger.log(`[WS] Closed socket for userId=${userId}.`);
      return;
    }

    this.logger.log(`[WS] Disconnected userId=${userId} socketId=${client.id}`);

    try {
      // Remove any temporary bot game left behind by this player.
      await this.gameService.deleteUserBotGames(userId);

      const pendingGames = await this.invitationService.getPendingGamesByUser(userId);
      
      for (const game of pendingGames) {
        const opponentId = game.whiteId === userId ? game.blackId : game.whiteId;
        const opponentSocketIds = this.presenceService.getSocketIds(opponentId);

        await this.invitationService.cancelMatch(game.id);

        if (opponentSocketIds.length > 0) {
          this.server.to(opponentSocketIds).emit('invitation_cancelled', {
            gameId: game.id,
            byUserId: userId,
          });
        }
      }

      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { activity: true },
      });

      if (user?.activity === 'IN_GAME') {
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

          await this.prisma.user.update({
            where: { id: userId },
            data: { status: 'OFFLINE' },
          });
          return;
        }
      }

      await this.prisma.user.update({
        where: { id: userId },
        data: { status: 'OFFLINE', activity: 'AVAILABLE' },
      });

    } catch (error) {
      this.logger.error(
        `[WS] Failed to update status on disconnect for userId=${userId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
