import React, { useEffect, useState } from "react";
import { getMyProfile, updateProfile, uploadAvatar } from "../api/profile";
import type {
  MyProfile,
  ProfileFields,
  UpdateProfileInput,
} from "../api/profile";
// import { fetchAvatar } from "../api/auth";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { getFriends, type Friend } from "../api/friends";
import { useNavigate } from "react-router-dom";
import { showToast } from "../lib/toast";

// Profile page — a read-only view of the authenticated user's account details
// plus an edit form (PATCH /users/me).
export function ProfilePage(): JSX.Element {
  const { user, login: setAuthUser, accessToken } = useAuth();
  const { socket } = useSocket();
  const [profile, setProfile] = useState<MyProfile | null>(null);
  // const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [friends, setFriends] = useState<Friend[]>([]);
  // Cache-busting: changing this value forces the browser to reload the avatar
  // image after an upload, since its URL is otherwise identical.
  const [avatarVersion, setAvatarVersion] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    if (!accessToken) {
      showToast("Not authenticated", "error");
      setLoading(false);
      return;
    }

    setLoading(true);

    // On lance les deux requêtes
    const p1 = getMyProfile(accessToken)
      .then((d) => {
        if (!cancelled) setProfile(d);
      })
      .catch((e) => {
        if (!cancelled) showToast("Err Profile: " + e.message, "error");
      });

    const p2 = getFriends(accessToken)
      .then((f) => {
        if (!cancelled) setFriends(f);
      })
      .catch((e) => {
        if (!cancelled) showToast("Err Friends: " + e.message, "error");
      });

    // On attend que les deux soient finies (bien ou mal)
    Promise.allSettled([p1, p2]).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => {
    if (!socket) return;

    const handleUsernameChanged = (data: { userId: number; username: string }) => {
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              gamesAsWhite: prev.gamesAsWhite.map((g) =>
                g.blackId === data.userId
                  ? { ...g, black: { username: data.username } }
                  : g
              ),
              gamesAsBlack: prev.gamesAsBlack.map((g) =>
                g.whiteId === data.userId
                  ? { ...g, white: { username: data.username } }
                  : g
              ),
            }
          : prev
      );

      setFriends((prev) =>
        prev.map((f) =>
          f.id === data.userId ? { ...f, username: data.username } : f
        )
      );
    };

    socket.on("user_username_changed", handleUsernameChanged);
    return () => {
      socket.off("user_username_changed", handleUsernameChanged);
    };
  }, [socket]);

  const handleSaved = (updated: ProfileFields) => {
    setProfile((prev) => (prev ? { ...prev, ...updated } : prev));

    if (user) {
      setAuthUser({
        ...user,
        username: updated.username,
        email: updated.email ?? user.email,
      });
    }
  };

  return (
    <div className="min-h-full flex flex-col items-center gap-4 px-4 sm:px-6 pt-6 md:pt-12 pb-10">
      <h1 className="text-3xl md:text-4xl font-bold text-center">Profile</h1>

      <section className="w-full max-w-2xl rounded-xl border border-tavern-divider/40 bg-tavern-ink/40 p-5">
        <h2 className="mb-1 text-lg font-semibold text-tavern-gold">Account</h2>
        <p className="mt-0 text-tavern-gold-light">Your account details.</p>

        {loading && <p className="text-tavern-gold-light">Loading...</p>}
        {profile && (
          <>
            <DataView
              profile={profile}
              avatarUrl={`/users/${profile.id}/avatar?v=${avatarVersion}`}
              friends={friends}
              accessToken={accessToken}
              onAvatarChange={() => setAvatarVersion(Date.now())}
              onAvatarUploaded={(avatarUrl) => {
                if (user) setAuthUser({ ...user, avatarUrl });
              }}
            />
            <EditProfile
              current={{ username: profile.username, email: profile.email }}
              onSaved={handleSaved}
              accessToken={accessToken}
            />
          </>
        )}
      </section>
    </div>
  );
}

function DataView({
  profile,
  avatarUrl,
  friends,
  accessToken,
  onAvatarChange,
  onAvatarUploaded,
}: {
  profile: MyProfile;
  avatarUrl: string | null;
  friends: Friend[];
  accessToken: string | null;
  onAvatarChange: () => void;
  onAvatarUploaded: (avatarUrl: string) => void;
}): JSX.Element {
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // Reset so selecting the same file again re-triggers.
    if (!file || !accessToken) return;

    const MAX_SIZE_MO = 1;
    const fileSizeInMo = file.size / (1024 * 1024);

    if (fileSizeInMo > MAX_SIZE_MO) {
      showToast(`File is too big (Max ${MAX_SIZE_MO} Mo).`, "error");
      return;
    }

    setUploading(true);
    try {
      const updatedUser = await uploadAvatar(file, accessToken);
      onAvatarChange();
      if (updatedUser?.avatarUrl) {
        onAvatarUploaded(updatedUser.avatarUrl);
      }
      showToast("Avatar updated.", "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Image upload failed.";
      showToast(msg, "error");
    } finally {
      setUploading(false);
    }
  };

  // Match history: finished PvP games only (bot games — where the opponent is
  // ourselves — are excluded).
  const matches = [
    ...profile.gamesAsWhite.map((g) => ({
      id: g.id,
      createdAt: g.createdAt,
      moves: g.moves.length,
      opponentId: g.blackId ?? null,
      opponentName: g.black?.username ?? null,
      outcome:
        g.result === "DRAW" ? "Draw" : g.result === "WHITE_WIN" ? "Win" : "Loss",
      finished: g.result !== "ONGOING",
    })),
    ...profile.gamesAsBlack.map((g) => ({
      id: g.id,
      createdAt: g.createdAt,
      moves: g.moves.length,
      opponentId: g.whiteId ?? null,
      opponentName: g.white?.username ?? null,
      outcome:
        g.result === "DRAW" ? "Draw" : g.result === "BLACK_WIN" ? "Win" : "Loss",
      finished: g.result !== "ONGOING",
    })),
  ]
    .filter((m) => m.finished && m.opponentId !== null && m.opponentId !== profile.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const wins = matches.filter((m) => m.outcome === "Win").length;
  const losses = matches.filter((m) => m.outcome === "Loss").length;
  const draws = matches.filter((m) => m.outcome === "Draw").length;

  return (
    <>
      <div className="mb-3 flex items-center gap-4">
        <img
          src={avatarUrl}
          alt="Profile avatar"
          className="h-[72px] w-[72px] rounded-full border border-tavern-divider/40 bg-tavern-bg object-cover"
        />
        <div>
          <div className="font-bold text-tavern-cream">{profile.username}</div>
          <div className="text-[13px] text-tavern-gold-light">{profile.email}</div>
          <label className="mt-1.5 inline-block cursor-pointer rounded-md border border-tavern-gold-light/30 bg-tavern-bg px-2.5 py-1 text-xs text-tavern-gold-light hover:bg-tavern-ink/60">
            {uploading ? "Uploading..." : "Change avatar"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onFile}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <h3 className="mt-4 mb-2 text-[15px] text-tavern-gold-light">Identity</h3>
      <dl className="m-0 flex flex-col gap-1.5">
        <Row label="Username" value={profile.username} />
        <Row label="Email" value={profile.email} />
        <Row label="Member since" value={fmtDate(profile.createdAt)} />
      </dl>

      <h3 className="mt-4 mb-2 text-[15px] text-tavern-gold-light">
        Match history ({matches.length})
      </h3>
      {matches.length === 0 ? (
        <p className="m-0 text-tavern-gold-light">No games played yet.</p>
      ) : (
        <>
          <div className="mb-2 text-[13px] text-tavern-gold-light">
            {wins}W · {losses}L · {draws}D
          </div>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {matches.map((m) => (
              <li
                key={m.id}
                className="grid grid-cols-[auto_auto_1fr_auto_auto] items-center gap-3 border-b border-tavern-divider/20 py-1.5 text-sm"
              >
                <span className="text-tavern-gold-light/70">{fmtDay(m.createdAt)}</span>
                <span className={outcomeClass(m.outcome)}>{m.outcome}</span>
                <span>vs {m.opponentName ?? "Unknown"}</span>
                <span className="text-tavern-gold-light/70">
                  {Math.ceil(m.moves / 2)} moves
                </span>
                <button
                  className="rounded-md border border-tavern-divider/40 bg-tavern-ink/60 px-2.5 py-[3px] text-xs text-tavern-gold-light hover:bg-tavern-ink"
                  onClick={() => navigate(`/game/${m.id}/replay`)}
                >
                  ▶ Replay
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function EditProfile({
  current,
  onSaved,
  accessToken,
}: {
  current: { username: string; email: string };
  onSaved: (p: ProfileFields) => void;
  accessToken: string | null;
}): JSX.Element {
  const [username, setUsername] = useState(current.username);
  const [email, setEmail] = useState(current.email);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!accessToken) {
      showToast("Not authenticated", "error");
      return;
    }

    // Send only the fields that actually changed.
    const input: UpdateProfileInput = {};
    if (username !== current.username) input.username = username;
    if (email !== current.email) input.email = email;
    if (Object.keys(input).length === 0) return;

    setSaving(true);
    try {
      const updated = await updateProfile(input, accessToken);
      onSaved(updated);
      showToast("Profile updated.", "success");
    } catch (err) {
      const apiMsg = err?.response?.data?.message;
      let msg = "Updating error";

      if (Array.isArray(apiMsg) && apiMsg.length > 0) {
        msg = apiMsg.join("\n");
      } else if (typeof apiMsg === "string") {
        msg = apiMsg;
      } else if (err instanceof Error) {
        msg = err.message;
      }
      showToast(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-2 flex max-w-xs flex-col gap-2.5">
      <h3 className="mt-4 mb-2 text-[15px] text-tavern-gold-light">Edit profile</h3>
      <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Username"
        className="rounded-md border border-tavern-gold-light/30 bg-tavern-bg px-3 py-2.5 text-tavern-cream outline-none focus:border-tavern-gold"
      />
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        className="rounded-md border border-tavern-gold-light/30 bg-tavern-bg px-3 py-2.5 text-tavern-cream outline-none focus:border-tavern-gold"
      />
      <button
        type="submit"
        disabled={saving}
        className="self-start rounded-md border-2 border-tavern-gold bg-tavern-ink px-3.5 py-2 font-semibold text-tavern-cream transition hover:bg-tavern-gold hover:text-tavern-black disabled:opacity-60"
      >
        {saving ? "..." : "Save changes"}
      </button>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="flex gap-3">
      <dt className="min-w-[160px] text-tavern-gold-light">{label}</dt>
      <dd className="m-0">{value}</dd>
    </div>
  );
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB");
}

function fmtDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB");
}

function outcomeClass(outcome: string): string {
  const color =
    outcome === "Win"
      ? "text-tavern-success-light"
      : outcome === "Loss"
        ? "text-tavern-danger-light"
        : "text-tavern-gold-light";
  return `${color} min-w-[38px] font-bold`;
}
