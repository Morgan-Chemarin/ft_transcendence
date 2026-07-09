import { Injectable } from '@nestjs/common';

@Injectable()
export class PresenceService {
	private connectedUsers: Map<number, Set<string>> = new Map();

	addUser(userId: number, socketId: string)
	{
		if (!this.connectedUsers.has(userId))
			this.connectedUsers.set(userId, new Set());
		this.connectedUsers.get(userId)!.add(socketId);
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