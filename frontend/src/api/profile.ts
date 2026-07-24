// Profile API — the authenticated user's own account (GET/PATCH /users/me).
// Auth = Bearer header (see backend jwt.strategy). The token is kept in memory (AuthContext), not persisted.

// A finished/ongoing game as seen from the profile.
export interface GameRecord {
  id: number;
  result: string;
  createdAt: string;
  moves: string[];
  whiteId?: number | null;
  blackId?: number | null;
  white?: { username: string } | null;
  black?: { username: string } | null;
}

// Mirrors UsersService.getMyProfile select. Keep in sync if the select changes.
export interface MyProfile {
  id: number;
  username: string;
  email: string;
  pendingEmail: string | null;
  hasPassword: boolean;
  avatarUrl: string;
  status: string;
  createdAt: string;
  gamesAsWhite: GameRecord[];
  gamesAsBlack: GameRecord[];
}

export async function getMyProfile(token: string): Promise<MyProfile> {
  const res = await fetch("/users/me", {
    headers: { Authorization: "Bearer " + token },
  });

  if (!res.ok) {
    if (res.status === 401)
      throw new Error("Session expired, please log in again");
    throw new Error("Error " + res.status);
  }

  return (await res.json()) as MyProfile;
}

// Fields editable via PATCH /users/me.
export interface UpdateProfileInput {
  username?: string;
}

// PATCH response: see UsersService.updateProfile select (scalar account fields only).
export interface ProfileFields {
  id: number;
  username: string;
  email: string;
  avatarUrl: string;
  status: string;
}

// Public profile of another user (GET /users/:username) — no email.
export interface PublicProfile {
  id: number;
  username: string;
  avatarUrl: string;
  status: string;
  createdAt: string;
  gamesAsWhite: GameRecord[];
  gamesAsBlack: GameRecord[];
}

export async function getUserProfile(
  username: string,
  token: string,
): Promise<PublicProfile> {
  const res = await fetch(`/users/${encodeURIComponent(username)}`, {
    headers: { Authorization: "Bearer " + token },
  });

  if (!res.ok) {
    if (res.status === 401)
      throw new Error("Session expired, please log in again");
    throw new Error("Error " + res.status);
  }

  const data = (await res.json()) as { user: PublicProfile | null };
  if (!data.user) throw new Error("User not found");
  return data.user;
}

export async function updateProfile(
  input: UpdateProfileInput,
  token: string,
): Promise<ProfileFields> {
  const res = await fetch("/users/me", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    if (res.status === 401)
      throw new Error("Session expired, please log in again");
    if (res.status === 409) throw new Error("Username already in use");
    const body = await res.json().catch(() => null);
    const msg = body?.message;
    throw new Error(
      Array.isArray(msg) ? msg.join(", ") : msg || `Error ${res.status}`,
    );
  }
  return (await res.json()) as ProfileFields;
}

// Response of POST /users/avatar (see AvatarService.uploadAvatar select).
export interface UploadedAvatar {
  id: number;
  username: string;
  avatarUrl: string;
}

export async function uploadAvatar(
  file: File,
  token: string,
): Promise<UploadedAvatar> {
  // Field must be named "avatar" to match FileInterceptor('avatar').
  const form = new FormData();
  form.append("avatar", file);

  const res = await fetch("/users/avatar", {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
    body: form,
  });

  if (!res.ok) {
    if (res.status === 401)
      throw new Error("Session expired, please log in again");

    if (res.status === 413)
      throw new Error("File is too big (Max 1 Mo).");

    const body = await res.json().catch(() => null);
    const msg = body?.message;
    throw new Error(
      Array.isArray(msg) ? msg.join(", ") : msg || `Error ${res.status}`,
    );
  }
  return (await res.json()) as UploadedAvatar;
}
