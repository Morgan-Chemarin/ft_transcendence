// Replay API - fetch a finished game's moves/FEN history for playback (GET /replay/:gameId).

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
