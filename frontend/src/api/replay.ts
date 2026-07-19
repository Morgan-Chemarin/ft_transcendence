// Replay API — fetch the archived FEN/moves history of a finished or ongoing game.
// Auth = Bearer header (see backend jwt.strategy).

export interface ReplayData {
  fen: string[];
  moves: string[];
  whiteUsername: string;
  blackUsername: string;
  result: string;
}

export async function getReplay(
  gameId: number,
  token: string,
): Promise<ReplayData> {
  const res = await fetch(`/replay/${gameId}`, {
    headers: { Authorization: "Bearer " + token },
  });

  if (!res.ok) {
    if (res.status === 401)
      throw new Error("Session expired, please log in again");
    if (res.status === 404) throw new Error("Game not found");
    const body = await res.json().catch(() => null);
    const msg = body?.message;
    throw new Error(
      Array.isArray(msg) ? msg.join(", ") : msg || `Error ${res.status}`,
    );
  }

  return (await res.json()) as ReplayData;
}
