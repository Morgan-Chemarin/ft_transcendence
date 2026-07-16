import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage
} from '@nestjs/websockets';
import { Server } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') ?? [
      'http://localhost:5173',
      'https://localhost',
    ],
    credentials: true,
  },
})
export class ChatGateway {
  @WebSocketServer() server: Server;

  constructor() {}

  @SubscribeMessage('new_message')
  emitNewMessage(recipientId: number, message: any) {
    this.server.to(`user_${recipientId}`).emit('new_message', message);
  }

  @SubscribeMessage('messages_read')
  emitMessagesRead(senderId: number, readerId: number) {
    this.server.to(`user_${senderId}`).emit('messages_read', {
      readerId,
      readAt: new Date().toISOString(),
    });
  }

  @SubscribeMessage('user_blocked')
  emitBlocked(blockedId: number, blockerId: number) {
    this.server.to(`user_${blockedId}`).emit('user_blocked', {
      blockedBy: blockerId,
    });
  }

  @SubscribeMessage('user_unblocked')
  emitUnblocked(unblockedId: number, unblockerId: number) {
    this.server.to(`user_${unblockedId}`).emit('user_unblocked', {
      unblockedBy: unblockerId,
    });
  }

  @SubscribeMessage('user_typing')
  emitTyping(recipientId: number, senderId: number) {
    this.server
      .to(`user_${recipientId}`)
      .emit('user_typing', { userId: senderId });
  }

  @SubscribeMessage('user_stop_typing')
  emitStopTyping(recipientId: number, senderId: number) {
    this.server
      .to(`user_${recipientId}`)
      .emit('user_stop_typing', { userId: senderId });
  }
}