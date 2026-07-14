import {
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server } from 'socket.io';
import { Logger } from '@nestjs/common';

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
  private readonly logger = new Logger(ChatGateway.name);

  constructor() {}

  emitNewMessage(recipientId: number, message: any) {
    this.server.to(`user_${recipientId}`).emit('new_message', message);
  }

  emitMessagesRead(senderId: number, readerId: number) {
    this.server.to(`user_${senderId}`).emit('messages_read', {
      readerId,
      readAt: new Date().toISOString(),
    });
  }

  emitBlocked(blockedId: number, blockerId: number) {
    this.server.to(`user_${blockedId}`).emit('user_blocked', {
      blockedBy: blockerId,
    });
  }

  emitUnblocked(unblockedId: number, unblockerId: number) {
    this.server.to(`user_${unblockedId}`).emit('user_unblocked', {
      unblockedBy: unblockerId,
    });
  }

  emitTyping(recipientId: number, senderId: number) {
    this.server
      .to(`user_${recipientId}`)
      .emit('user_typing', { userId: senderId });
  }

  emitStopTyping(recipientId: number, senderId: number) {
    this.server
      .to(`user_${recipientId}`)
      .emit('user_stop_typing', { userId: senderId });
  }
}