import { Logger } from '@nestjs/common';
import { SubscribeMessage } from '@nestjs/websockets';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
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
export class FriendshipGateway {
  @WebSocketServer()
  server: Server;
  private readonly logger = new Logger(FriendshipGateway.name);

  constructor() {}

  @SubscribeMessage('friend_request:new')
  emitNewRequest(
    receiverId: number,
    payload: {
      friendshipId: number;
      requesterId: number;
    },
  ) {
    this.logger.log(`[WS] friend_request:new receiver=${receiverId}`);

    this.server.to(`user_${receiverId}`).emit('friend_request:new', payload);
  }

  @SubscribeMessage('friend_request:accepted')
  emitRequestAccepted(
    requesterId: number,
    payload: {
      friendshipId: number;
      acceptedBy: number;
    },
  ) {
    this.logger.log(`[WS] friend_request:accepted requester=${requesterId}`);

    this.server
      .to(`user_${requesterId}`)
      .emit('friend_request:accepted', payload);
  }

  @SubscribeMessage('friend_request:rejected')
  emitRequestRejected(
    requesterId: number,
    payload: {
      friendshipId: number;
      rejectedBy: number;
    },
  ) {
    this.logger.log(`[WS] friend_request:rejected requester=${requesterId}`);

    this.server
      .to(`user_${requesterId}`)
      .emit('friend_request:rejected', payload);
  }

  @SubscribeMessage('friend:removed')
  emitFriendRemoved(
    friendId: number,
    payload: {
      removedBy: number;
    },
  ) {
    this.logger.log(`[WS] friend:removed user=${friendId}`);

    this.server.to(`user_${friendId}`).emit('friend:removed', payload);
  }
}
