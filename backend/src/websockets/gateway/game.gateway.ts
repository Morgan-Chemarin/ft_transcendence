import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../../prisma/prisma.service';
import { PresenceService } from '../presence/presence.service';

@WebSocketGateway({
  cors: {
    origin: 'http://localhost:5173',
    credentials: true,
  },
})
export class GameGateway {
  @WebSocketServer()
  server: Server;

  constructor(
    private prisma: PrismaService,
    private presenceService: PresenceService,
  ) {}

  // Invite to play
  @SubscribeMessage('invite_game')
  async handleInvite(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { opponentId: number },
  ) {
    const requesterId = client.data.userId;
    const opponentSocketId = this.presenceService.getSocketId(
      payload.opponentId,
    );

    if (!opponentSocketId) {
      return client.emit('error', 'This user is offline');
    }

    // Notify ONLY the opponent
    this.server.to(opponentSocketId).emit('game_invitation', {
      fromUserId: requesterId,
    });
  }

  // Accept game (room creation + in_game status)
  @SubscribeMessage('accept_game')
  async handleAccept(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { opponentId: number },
  ) {
    const accepterId = client.data.userId;
    const requesterId = payload.opponentId;
    const requesterSocketId = this.presenceService.getSocketId(requesterId);

    // debug: to delete
    console.log({
      requesterId,
      accepterId,
      requesterSocketId,
    });

    if (!requesterSocketId) {
      return client.emit(
        'error',
        'Player who sent you invitation is now offline',
      );
    }

    // Creates the game
    const game = await this.prisma.game.create({
      data: {
        whiteId: requesterId,
        blackId: accepterId,
        result: 'ongoing',
        fen: ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'],
        moves: [],
      },
    });

    const roomId = `game_${game.id}`;

    // Both players join the room
    client.join(roomId);
    this.server.sockets.sockets.get(requesterSocketId)?.join(roomId);

    // Status -> 'in_game'
    await this.prisma.user.updateMany({
      where: { id: { in: [requesterId, accepterId] } },
      data: { status: 'in_game' },
    });

    // Settings to start the game
    const startPayload = {
      gameId: game.id,
      whiteId: requesterId,
      blackId: accepterId,
    };

    client.emit('game_start', startPayload);
    this.server.to(requesterSocketId).emit('game_start', startPayload);
  }
}
