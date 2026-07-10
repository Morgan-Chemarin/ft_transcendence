async function extractError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) return body.message.join(", ");
    if (body.message) return body.message;
  } catch {
    // corps non-JSON, on ignore
  }
  return `Erreur ${res.status}`;
}

export interface Friend {
  id: number;
  username: string;
  avatarUrl: string;
  status: "ONLINE" | "OFFLINE";
}

export interface PendingFriendRequest {
  requesterId: number;
  username: string;
  avatarUrl?: string;
  status?: "ONLINE" | "OFFLINE";
}

type PendingFriendRequestApiRow = {
  id: number;
  requester: {
    id: number;
    username: string;
    avatarUrl: string | null;
    status: "ONLINE" | "OFFLINE";
  };
};

export async function getFriends(token: string): Promise<Friend[]> {
  const res = await fetch("/friends/list", {
    headers: {
      Authorization: "Bearer " + token,
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Pragma": "no-cache",
      "Expires": "0",
    },
  });

  if (!res.ok) throw new Error(await extractError(res));

  const data = (await res.json()) as Friend[];
  return data;
}

export async function getPendingFriendRequests(token: string): Promise<PendingFriendRequest[]> {
  const res = await fetch("/friends/pending", {
    headers: {
      Authorization: "Bearer " + token,
      "Cache-Control": "no-cache, no-store, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });

  if (!res.ok) throw new Error(await extractError(res));

  const data = (await res.json()) as PendingFriendRequestApiRow[];
  if (!Array.isArray(data)) return [];

  return data.map((row) => ({
    requesterId: row.requester.id,
    username: row.requester.username,
    avatarUrl: row.requester.avatarUrl ?? undefined,
    status: row.requester.status,
  }));
}

export async function sendFriendRequest(token: string, receiverId: number): Promise<void> {
  const res = await fetch("/friends/request", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
    body: JSON.stringify({ receiverId }),
  });

  if (!res.ok) throw new Error(await extractError(res));
}

export async function acceptFriendRequest(token: string, requesterId: number): Promise<void> {
  const res = await fetch(`/friends/accept/${requesterId}`, {
    method: "PATCH",
    headers: {
      Authorization: "Bearer " + token,
      "Cache-Control": "no-cache, no-store, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });

  if (!res.ok) throw new Error(await extractError(res));
}