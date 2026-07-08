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

export async function getFriends(token: string): Promise<Friend[]> {
  const res = await fetch("/friends/list", {
    headers: {
      Authorization: "Bearer " + token,
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Pragma": "no-cache",
      "Expires": "0",
    },
  });

  // On vérifie le texte brut AVANT de le parser en JSON
  const text = await res.text(); 
  console.log("TEXTE BRUT REÇU PAR LE FRONT :", text);

  // On parse manuellement
  try {
    const data = JSON.parse(text);
    console.log("ARRAY FINAL ENVOYÉ À REACT :", data, "Length:", data.length);
    return data;
  } catch (e) {
    console.error("CE N'EST PAS DU JSON VALIDE !", text);
    throw new Error("Invalid JSON response");
  }
}


function parseJsonOrThrow(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON response");
  }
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

  const text = await res.text();
  const data = parseJsonOrThrow(text);

  return (Array.isArray(data) ? data : []).map((item: any) => ({
    requesterId: Number(item.requesterId ?? item.id ?? item.requester?.id),
    username: item.username ?? item.requester?.username ?? `User #${item.requesterId ?? item.id}`,
    avatarUrl: item.avatarUrl ?? item.requester?.avatarUrl,
    status: item.status ?? item.requester?.status ?? "OFFLINE",
  }));
}

export async function sendFriendRequest(token: string, receiverId: number): Promise<any> {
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

  const text = await res.text();
  if (!text) return null;
  return parseJsonOrThrow(text);
}

export async function acceptFriendRequest(token: string, requesterId: number): Promise<any> {
  const res = await fetch(`/friends/accept/${requesterId}`, {
    method: "PATCH",
    headers: {
      Authorization: "Bearer " + token,
      "Cache-Control": "no-cache, no-store, must-revalidate",
      Pragma: "no-cache",
      Expires: "0",
    },
  });

  const text = await res.text();
  if (!text) return null;
  return parseJsonOrThrow(text);
}