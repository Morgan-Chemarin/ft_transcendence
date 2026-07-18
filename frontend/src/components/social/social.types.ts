export type GameInvitation = {
  gameId: number;
  fromUserId: number;
  fromUsername: string;
  initialTimeSecs?: number;
  incrementMs?: number;
};