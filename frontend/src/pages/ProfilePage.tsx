import React, { useEffect, useState } from "react";
import { getMyProfile, updateProfile, uploadAvatar } from "../api/profile";
import type {
  MyProfile,
  ProfileFields,
  UpdateProfileInput,
} from "../api/profile";
import { requestEmailChange } from "../api/auth";
// import { fetchAvatar } from "../api/auth";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { getFriends, type Friend } from "../api/friends";
import { useNavigate } from "react-router-dom";
import { useToast } from "../lib/toast";

// Profile page — a read-only view of the authenticated user's account details
// plus an edit form (PATCH /users/me).
export function ProfilePage(): JSX.Element {
  const { user, login: setAuthUser, accessToken } = useAuth();
  const { socket } = useSocket();
  const [profile, setProfile] = useState<MyProfile | null>(null);
  // const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [friends, setFriends] = useState<Friend[]>([]);
  // Cache-busting: changing this value forces the browser to reload the avatar
  // image after an upload, since its URL is otherwise identical.
  const [avatarVersion, setAvatarVersion] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    if (!accessToken) {
      setError("Not authenticated");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    // On lance les deux requêtes
    const p1 = getMyProfile(accessToken)
      .then((d) => {
        if (!cancelled) setProfile(d);
      })
      .catch((e) => {
        if (!cancelled) setError("Err Profile: " + e.message);
      });

    const p2 = getFriends(accessToken)
      .then((f) => {
        console.log("✅ MISE A JOUR DU STATE FRIENDS AVEC :", f);
        if (!cancelled) setFriends(f);
      })
      .catch((e) => {
        console.error("❌ ERREUR GETFRIENDS :", e);
        if (!cancelled) setError("Err Friends: " + e.message);
      });

    // On attend que les deux soient finies (bien ou mal)
    Promise.allSettled([p1, p2]).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  // useEffect(() => {
  //   let cancelled = false;

  //   if (!data?.user?.id) {
  //     setAvatarUrl(null);
  //     return;
  //   }

  //   fetchAvatar(data.user.id)
  //     .then((res) => {
  //       if (cancelled) return;
  //       setAvatarUrl(
  //         res.avatarUrl ? `/uploads/avatars/${res.avatarUrl}` : null,
  //       );
  //     })
  //     .catch(() => {
  //       if (!cancelled) setAvatarUrl(null);
  //     });

  //   return () => {
  //     cancelled = true;
  //   };
  // }, [data?.user?.id]);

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
    <div style={pageStyle}>
      <h1 style={{ margin: 0 }}>Profile</h1>

      <section style={sectionStyle}>
        <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Account</h2>
        <p style={{ color: "#aaa", marginTop: 0 }}>Your account details.</p>

        {loading && <p style={{ color: "#aaa" }}>Loading...</p>}
        {error && <p style={{ color: "#ff6b6b" }}>{error}</p>}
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
              current={{ username: profile.username }}
              onSaved={handleSaved}
              accessToken={accessToken}
            />
            <ChangeEmail
              currentEmail={profile.email}
              pendingEmail={profile.pendingEmail}
              hasPassword={profile.hasPassword}
              accessToken={accessToken}
              onRequested={(pending) =>
                setProfile((prev) =>
                  prev ? { ...prev, pendingEmail: pending } : prev,
                )
              }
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
  const [uploadError, setUploadError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // Reset so selecting the same file again re-triggers.
    if (!file || !accessToken) return;

    const MAX_SIZE_MO = 1;
    const fileSizeInMo = file.size / (1024 * 1024);

    if (fileSizeInMo > MAX_SIZE_MO) {
      const msg = `File is too big (Max ${MAX_SIZE_MO} Mo).`;
      setUploadError(msg);
      showToast(msg);
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const updatedUser = await uploadAvatar(file, accessToken);
      onAvatarChange();
      if (updatedUser?.avatarUrl) {
        onAvatarUploaded(updatedUser.avatarUrl);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Image upload failed.";

      setUploadError(msg);
      showToast(msg);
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
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          marginBottom: 12,
        }}
      >
        <img
          src={avatarUrl}
          alt="Profile avatar"
          style={{
            width: 72,
            height: 72,
            borderRadius: "50%",
            objectFit: "cover",
            border: "1px solid #444",
            background: "#111",
          }}
        />
        <div>
          <div style={{ fontWeight: 700 }}>{profile.username}</div>
          <div style={{ color: "#aaa", fontSize: 13 }}>{profile.email}</div>
          <label style={uploadLabelStyle}>
            {uploading ? "Uploading..." : "Change avatar"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onFile}
              disabled={uploading}
              style={{ display: "none" }}
            />
          </label>
          {uploadError && (
            <div style={{ color: "#ff6b6b", fontSize: 13, marginTop: 4 }}>
              {uploadError}
            </div>
          )}
        </div>
      </div>

      <h3 style={subTitleStyle}>Identity</h3>
      <dl style={dlStyle}>
        <Row label="Username" value={profile.username} />
        <Row label="Email" value={profile.email} />
        {profile.pendingEmail && (
          <Row label="Pending email" value={profile.pendingEmail} />
        )}
        <Row label="Member since" value={fmtDate(profile.createdAt)} />
      </dl>

      <h3 style={subTitleStyle}>Match history ({matches.length})</h3>
      {matches.length === 0 ? (
        <p style={{ color: "#aaa", margin: 0 }}>No games played yet.</p>
      ) : (
        <>
          <div style={{ color: "#aaa", fontSize: 13, marginBottom: 8 }}>
            {wins}W · {losses}L · {draws}D
          </div>
          <ul style={listStyle}>
            {matches.map((m) => (
              <li key={m.id} style={matchItemStyle}>
                <span style={{ color: "#888" }}>{fmtDay(m.createdAt)}</span>
                <span style={outcomeStyle(m.outcome)}>{m.outcome}</span>
                <span>vs {m.opponentName ?? "Unknown"}</span>
                <span style={{ color: "#888" }}>{Math.ceil(m.moves / 2)} moves</span>
                <button
                  style={replayBtnStyle}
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
  current: { username: string };
  onSaved: (p: ProfileFields) => void;
  accessToken: string | null;
}): JSX.Element {
  const [username, setUsername] = useState(current.username);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const { showToast } = useToast();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (!accessToken) {
      setError("Not authenticated");
      return;
    }

    // Send only the fields that actually changed.
    const input: UpdateProfileInput = {};
    if (username !== current.username) input.username = username;
    if (Object.keys(input).length === 0) return;

    setSaving(true);
    try {
      const updated = await updateProfile(input, accessToken);
      onSaved(updated);
      setSaved(true);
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
      setError(msg);
      showToast(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} style={formStyle}>
      <h3 style={subTitleStyle}>Edit profile</h3>
      <input
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Username"
        style={inputStyle}
      />
      {error && <p style={{ color: "#ff6b6b", margin: 0 }}>{error}</p>}
      {saved && <p style={{ color: "#5cd67a", margin: 0 }}>Saved.</p>}
      <button type="submit" disabled={saving} style={saveBtnStyle}>
        {saving ? "..." : "Save changes"}
      </button>
    </form>
  );
}

function ChangeEmail({
  currentEmail,
  pendingEmail,
  hasPassword,
  accessToken,
  onRequested,
}: {
  currentEmail: string;
  pendingEmail: string | null;
  hasPassword: boolean;
  accessToken: string | null;
  onRequested: (pendingEmail: string) => void;
}): JSX.Element {
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const { showToast } = useToast();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!accessToken) {
      setError("Not authenticated");
      return;
    }

    const target = newEmail.trim().toLowerCase();
    if (target === currentEmail.toLowerCase()) {
      setError("This is already your email address.");
      return;
    }

    setSending(true);
    try {
      const { message } = await requestEmailChange(
        target,
        password,
        accessToken,
      );
      setInfo(message);
      setNewEmail("");
      setPassword("");
      onRequested(target);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Email change failed";
      setError(msg);
      showToast(msg);
    } finally {
      setSending(false);
    }
  };

  if (!hasPassword) {
    return (
      <>
        <h3 style={subTitleStyle}>Change email</h3>
        <p style={{ color: "#aaa", margin: 0, fontSize: 13 }}>
          Not available for accounts signed in with Google.
        </p>
      </>
    );
  }

  return (
    <form onSubmit={submit} style={formStyle}>
      <h3 style={subTitleStyle}>Change email</h3>
      {pendingEmail && (
        <p style={{ color: "#e0b64a", margin: 0, fontSize: 13 }}>
          Waiting for confirmation at {pendingEmail}. Your account still uses{" "}
          {currentEmail} until that link is opened.
        </p>
      )}
      <input
        type="email"
        value={newEmail}
        onChange={(e) => setNewEmail(e.target.value)}
        placeholder="New email"
        autoComplete="email"
        required
        style={inputStyle}
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Current password"
        autoComplete="current-password"
        required
        style={inputStyle}
      />
      {error && <p style={{ color: "#ff6b6b", margin: 0 }}>{error}</p>}
      {info && <p style={{ color: "#5cd67a", margin: 0 }}>{info}</p>}
      <button type="submit" disabled={sending} style={saveBtnStyle}>
        {sending ? "..." : "Send confirmation link"}
      </button>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div style={rowStyle}>
      <dt style={{ color: "#888", minWidth: 160 }}>{label}</dt>
      <dd style={{ margin: 0 }}>{value}</dd>
    </div>
  );
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB");
}

function fmtDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB");
}

function outcomeStyle(outcome: string): React.CSSProperties {
  const color =
    outcome === "Win" ? "#4ade80" : outcome === "Loss" ? "#f87171" : "#9ca3af";
  return { color, fontWeight: 700, minWidth: 38 };
}

const pageStyle: React.CSSProperties = {
  minHeight: "100%",
  background: "#1a1a1a",
  color: "#fff",
  display: "flex",
  flexDirection: "column",
  gap: 16,
  padding: 24,
};

const sectionStyle: React.CSSProperties = {
  background: "#242424",
  border: "1px solid #333",
  borderRadius: 12,
  padding: 20,
  maxWidth: 640,
};

const subTitleStyle: React.CSSProperties = {
  fontSize: 15,
  color: "#ccc",
  margin: "16px 0 8px",
};

const dlStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 6,
  margin: 0,
};

const rowStyle: React.CSSProperties = {
  display: "flex",
  gap: 12,
};

const formStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 10,
  maxWidth: 320,
  marginTop: 8,
};

const inputStyle: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: 6,
  border: "1px solid #555",
  background: "#1a1a1a",
  color: "#fff",
};

const listStyle: React.CSSProperties = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: 4,
};

const matchItemStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "auto auto 1fr auto auto",
  alignItems: "center",
  gap: 12,
  padding: "6px 0",
  borderBottom: "1px solid #2e2e2e",
  fontSize: 14,
};

const replayBtnStyle: React.CSSProperties = {
  padding: "3px 10px",
  borderRadius: 6,
  border: "1px solid #444",
  background: "#2a2a2a",
  color: "#888",
  fontSize: 12,
  cursor: "pointer",
};

const uploadLabelStyle: React.CSSProperties = {
  display: "inline-block",
  marginTop: 6,
  padding: "4px 10px",
  borderRadius: 6,
  border: "1px solid #555",
  background: "#1a1a1a",
  color: "#ccc",
  fontSize: 13,
  cursor: "pointer",
};

const saveBtnStyle: React.CSSProperties = {
  alignSelf: "flex-start",
  padding: "8px 14px",
  borderRadius: 6,
  border: "none",
  background: "#646cff",
  color: "#fff",
  cursor: "pointer",
  fontWeight: 600,
};
