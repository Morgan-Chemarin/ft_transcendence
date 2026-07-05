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
    @ConnectedSocket() client: Socket, // give access to client datas
    @MessageBody() payload: { opponentId: number },
  ) {
    const accepterId = client.data.userId;
    const requesterId = payload.opponentId;
    const requesterSocketId = this.presenceService.getSocketId(requesterId);

    if (!requesterSocketId) {
      return client.emit(
        'error',
        'Player who sent you invitation is now offline',
      );
    }

    try {
      const game = await this.gameService.createMatch(requesterId, accepterId);
      const roomId = `game_${game.id}`;

      client.join(roomId); // first user join

      // try to get sender
      const requesterSocket =
        this.server.sockets.sockets.get(requesterSocketId);

      // he disconnected right before
      if (!requesterSocket) {
        client.leave(roomId);
        await this.gameService.cancelMatch(game.id);
        return client.emit(
          'error',
          'Opponent disconnected during room creation',
        );
      }

      requesterSocket.join(roomId); // sender join

      const startPayload = {
        gameId: game.id,
        whiteId: requesterId,
        blackId: accepterId,
      };

      client.emit('game_start', startPayload);
      this.server.to(requesterSocketId).emit('game_start', startPayload);
    } catch (error) {
      client.emit('error', error.message);
    }
  }
}
