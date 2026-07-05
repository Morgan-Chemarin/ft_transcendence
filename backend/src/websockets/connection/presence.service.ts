import { Injectable } from '@nestjs/common';

@Injectable()
export class PresenceService {
  // Creer la map de (userID - WebSocket ID)
  private connectedUsers: Map<number, string> = new Map();

  // Quand un user se connecte
  addUser(userId: number, socketId: string) {
    this.connectedUsers.set(userId, socketId);
  }

  removeUser(userId: number) {
    this.connectedUsers.delete(userId);
  }

  getSocketId(userId: number): string | undefined {
    return this.connectedUsers.get(userId);
  }

  // Pour savoir si un user est pret a jouer
  isOnline(userId: number): boolean {
    return this.connectedUsers.has(userId);
  }
}