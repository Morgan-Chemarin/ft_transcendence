import {
  WebSocketGateway, // Point d'entrée WS
  OnGatewayConnection, // Interface qui cree "handleConnection"
  OnGatewayDisconnect, // Interface qui cree "handleDisconnect"
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { PresenceService } from '../presence/presence.service';
import { ConfigService } from '@nestjs/config';
import { GameService } from '../game/game.service';

// @WebSocketGateway() is like a @Controller.
// We can give options, like CORS, because port 5173 != port 3000
@WebSocketGateway({
  cors: {
    origin: 'http://localhost:5173',
    credentials: true,
  },
})
export class ConnectionGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server: Server;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private presenceService: PresenceService,
    private configService: ConfigService,
    private gameService: GameService,
  ) {}

  // When a client connect (automatically)
  async handleConnection(client: Socket) {
    try {
      // Client send a token (handshake)
      const token = client.handshake.auth?.token;

      if (!token) return client.disconnect();

      const payload = this.jwtService.verify(token, {
        secret: this.configService.get('JWT_SECRET'),
      });

      await this.prisma.user.update({
        where: { id: payload.sub },
        data: { status: 'online' },
      });

      client.data.userId = payload.sub; // Store ID in socket's memory to knows who disconnected
      this.presenceService.addUser(payload.sub, client.id); // Add user to the map (userID - WebSocket ID)

      console.log(`[WS] User ${payload.sub} is online`);
    } catch (error) {
      return client.disconnect();
    }
  }

  // when a client close tab, lost connection or manually disconnect
  async handleDisconnect(client: Socket) {
    const userId = client.data.userId;

    if (userId) {
      this.presenceService.removeUser(userId); // remove from map

      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { status: true },
      });

      if (user?.status === 'in_game') {
        const res = await this.gameService.handlePlayerDisconnection(userId);

        if (res) {
          const roomId = `game_${res.gameId}`;

          this.server.to(roomId).emit('game_over'),
            {
              reason: 'opponent_disconnected',
              winnerId: res.winnerId,
              loserId: res.loserId,
            };

          this.server.in(roomId).socketsLeave(roomId);
          console.log(
            `[WS] User ${userId} disconnected during game ${res.gameId}. ${res.winnerId} wins.`,
          );
        } else {
          await this.prisma.user.update({
            where: { id: userId },
            data: { status: 'offline' },
          });
        }} 
      }
      else {
        await this.prisma.user.update({
          where: { id: userId },
          data: { status: 'offline' },
        });
      console.log(`[WS] User ${userId} is offline`);
    }
  }
}
