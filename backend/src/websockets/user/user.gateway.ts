import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { PresenceService } from '../connection/presence.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') ?? [
      'http://localhost:5173',
      'https://localhost',
    ],
    credentials: true,
  },
})
export class UserGateway {
  @WebSocketServer() server: Server;

  constructor(private presenceService: PresenceService) {}

  emitUsernameChanged(userId: number, username: string) {
    for (const socketId of this.presenceService.getSocketIds(userId)) {
      const socket = this.server.sockets.sockets.get(socketId);
      if (socket) socket.data.user.username = username;
    }

    this.server.to(`user_${userId}`).emit('user_username_changed', {
      userId,
      username,
    });
  }
}
