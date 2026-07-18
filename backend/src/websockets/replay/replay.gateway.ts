import {
	WebSocketGateway,
	WebSocketServer,
	SubscribeMessage,
	ConnectedSocket,
	MessageBody,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ReplayService } from './replay.service';

@WebSocketGateway({
	cors: {
		origin: 'http://localhost:5173',
		credentials: true,
	},
})
export class ReplayGateway {
	@WebSocketServer()
	server: Server;
	private readonly logger = new Logger(ReplayGateway.name);

	constructor(private replayService: ReplayService) {}

	@SubscribeMessage('game.replay_request')
	async handleReplayRequest(
		@ConnectedSocket() client: Socket,
		@MessageBody() data: { gameId: number | string },
	) {
		try {
			const gameIdNum =
				typeof data.gameId === 'string' ? parseInt(data.gameId, 10) : data.gameId;
			const userId = Number(client.data.user?.id);
			const replayData = await this.replayService.getReplayData(gameIdNum, userId);

			client.emit('game.replay_data', replayData);
		} catch (error) {
			const message = error instanceof Error ? error.message : 'Replay unavailable';
			this.logger.error(`[WS] Replay failed for gameId=${data.gameId}: ${message}`);
			client.emit('game.replay_error', { message });
		}
	}
}
