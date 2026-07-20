import {
	WebSocketGateway,
	WebSocketServer,
	SubscribeMessage,
	ConnectedSocket,
	MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { UtilsService } from './utils.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') ?? [
      'http://localhost:5173',
      'https://localhost:8443',
    ],
    credentials: true,
  },
})
export class UtilsGateway {
	@WebSocketServer()
	server: Server;

	constructor(private utilsService: UtilsService) {}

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
		const state = await this.utilsService.getReconnectState(gameId, userId);
		if (!state) {
			/*
				A game that is over or cancelled must never be re-joined: staying silent
				here leaves a client that refreshed the end screen waiting forever for an
				opponent who is never coming. Answer with the ending instead.
			*/
			const closed = await this.utilsService.getClosedGameInfo(gameId, userId);
			if (!closed) return;
			if (closed.status === 'gone') {
				client.emit('game_cancelled', { reason: 'game_gone' });
			} else {
				client.emit('game_over', {
					reason: closed.isDraw ? 'draw' : 'game_finished',
					winnerId: closed.winnerId,
					whiteId: closed.whiteId,
				});
			}
			return;
		}
		this.utilsService.cancelDisconnectTimer(userId);
		const roomId = `game_${gameId}`;
		client.join(roomId);
		// inConnectionStage tells a reconnecting client whether game_ready is still
		// coming, or whether the game already started while it was away.
		client.emit('game_reconnected', {
			...state,
			inConnectionStage: this.utilsService.isInReadyStage(gameId),
			readyMsLeft: this.utilsService.readyMsLeft(gameId),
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

		if (this.utilsService.markReady(gameId, userId) === 'both') {
			this.server.to(`game_${gameId}`).emit('game_ready');
		}
	}
}
