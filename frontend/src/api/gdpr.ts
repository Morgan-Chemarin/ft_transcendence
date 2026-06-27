// GDPR calls. Auth = Bearer header (see backend jwt.strategy:
// ExtractJwt.fromAuthHeaderAsBearerToken). The token is stored at login in localStorage.

// A game as seen from the export. Depending on the color played, only the
// opponent's id is present (whiteId OR blackId) — see the backend select (gdpr.service).
export interface GameRecord {
  id: number;
  result: string;
  createdAt: string;
  whiteId?: number | null;
  blackId?: number | null;
}

// Type mirrors GdprService.exportData. Keep in sync if the select changes.
export interface MyData {
  exportedAt: string;
  user: {
    username: string;
    email: string | null;
    anonymized: boolean;
    createdAt: string;
    gamesAsWhite: GameRecord[];
    gamesAsBlack: GameRecord[];
  };
}

export async function getMyData(): Promise<MyData> {
  const token = localStorage.getItem("accessToken");
  if (!token) throw new Error("Not authenticated");

  const res = await fetch("/users/me/gdpr", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error("Session expired, please log in again");
    throw new Error(`Error ${res.status}`);
  }
  return (await res.json()) as MyData;
}

// Fields editable via PATCH (GDPR Art. 16, rectification).
export interface UpdateProfileInput {
  username?: string;
  email?: string;
}

// PATCH response: same whitelist as the export, without the games relations.
export type ProfileFields = Omit<MyData["user"], "gamesAsWhite" | "gamesAsBlack">;

export async function updateProfile(
  input: UpdateProfileInput,
): Promise<ProfileFields> {
  const token = localStorage.getItem("accessToken");
  if (!token) throw new Error("Not authenticated");

  const res = await fetch("/users/me", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error("Session expired, please log in again");
    if (res.status === 409) throw new Error("Username or email already in use");
    // 400 validation errors come back as { message: string[] }.
    const body = await res.json().catch(() => null);
    const msg = body?.message;
    throw new Error(
      Array.isArray(msg) ? msg.join(", ") : msg || `Error ${res.status}`,
    );
  }
  return (await res.json()) as ProfileFields;
}
