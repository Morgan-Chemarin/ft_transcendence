import React, { useEffect, useState } from "react";
import { getMyData, updateProfile } from "../api/gdpr";
import type { MyData, ProfileFields, UpdateProfileInput } from "../api/gdpr";
// import { fetchAvatar } from "../api/auth";
import { useAuth } from "../context/AuthContext";
import { getFriends, type Friend } from "../api/friends";
import { useNavigate } from "react-router-dom";

// Profile page — Privacy section: human-readable view of personal data (GDPR, right of access)
// plus an edit form (GDPR Art. 16, rectification).
// Source: GET /users/me/gdpr (the same JSON feeds the download / portability).
export function ProfilePage(): JSX.Element {
  const { user, login: setAuthUser, accessToken } = useAuth();
  const [data, setData] = useState<MyData | null>(null);
  // const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [friends, setFriends] = useState<Friend[]>([]);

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
    const p1 = getMyData(accessToken)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((e) => { if (!cancelled) setError("Err MyData: " + e.message); });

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

    return () => { cancelled = true; };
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

  const handleSaved = (updated: ProfileFields) => {
    setData((prev) =>
      prev ? { ...prev, user: { ...prev.user, ...updated } } : prev,
    );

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
        <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Privacy</h2>
        <p style={{ color: "#aaa", marginTop: 0 }}>
          The personal data we store about you.
        </p>

        {loading && <p style={{ color: "#aaa" }}>Loading...</p>}
        {error && <p style={{ color: "#ff6b6b" }}>{error}</p>}
        {data && (
          <>
            <DataView
              data={data}
              avatarUrl={`/users/${data.user.id}/avatar`}
              friends={friends}
            />
            <EditProfile
              current={{ username: data.user.username, email: data.user.email }}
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
  data,
  avatarUrl,
  friends,
}: {
  data: MyData;
  avatarUrl: string | null;
  friends: Friend[],
}): JSX.Element {
  const { user } = data;
  const navigate = useNavigate();
  // Match history: finished PvP games only (bot games — where the opponent is
  // ourselves are excluded).
  const matches = [
    ...user.gamesAsWhite.map((g) => ({
      id: g.id,
      createdAt: g.createdAt,
      moves: g.moves.length,
      opponentId: g.blackId ?? null,
      opponentName: g.black?.username ?? null,
      outcome:
        g.result === "DRAW" ? "Draw" : g.result === "WHITE_WIN" ? "Win" : "Loss",
      finished: g.result !== "ONGOING",
    })),
    ...user.gamesAsBlack.map((g) => ({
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
    .filter((m) => m.finished && m.opponentId !== null && m.opponentId !== user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const wins = matches.filter((m) => m.outcome === "Win").length;
  const losses = matches.filter((m) => m.outcome === "Loss").length;
  const draws = matches.filter((m) => m.outcome === "Draw").length;

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 12 }}>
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
          <div style={{ fontWeight: 700 }}>{user.username}</div>
          <div style={{ color: "#aaa", fontSize: 13 }}>{user.email ?? "—"}</div>
        </div>
      </div>

      <button onClick={() => downloadJson(data)} style={downloadBtnStyle}>
        Download (JSON)
      </button>

      <h3 style={subTitleStyle}>Identity</h3>
      <dl style={dlStyle}>
        <Row label="Username" value={user.username} />
        <Row label="Email" value={user.email ?? "—"} />
        <Row label="Member since" value={fmtDate(user.createdAt)} />
        {user.anonymized && <Row label="Status" value="Anonymized account" />}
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
                <span style={{ color: "#888" }}>
                  {Math.ceil(m.moves / 2)} moves
                </span>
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

      <p style={{ color: "#666", fontSize: 12, marginBottom: 0 }}>
        Exported on {fmtDate(data.exportedAt)}.
      </p>
    </>
  );
}

function EditProfile({
  current,
  onSaved,
  accessToken,
}: {
  current: { username: string; email: string | null };
  onSaved: (p: ProfileFields) => void;
  accessToken: string | null;
}): JSX.Element {
  const [username, setUsername] = useState(current.username);
  const [email, setEmail] = useState(current.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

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
    if (email !== (current.email ?? "")) input.email = email;
    if (Object.keys(input).length === 0) return;

    setSaving(true);
    try {
      const updated = await updateProfile(input, accessToken);
      onSaved(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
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
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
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

// Portability (GDPR Art. 20): serialize the already-loaded export and trigger a
// download. No refetch — we reuse the data the page fetched on mount.
function downloadJson(data: MyData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "my-data.json";
  a.click();
  URL.revokeObjectURL(url);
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

const downloadBtnStyle: React.CSSProperties = {
  alignSelf: "flex-start",
  padding: "8px 14px",
  borderRadius: 6,
  border: "none",
  background: "#646cff",
  color: "#fff",
  cursor: "pointer",
  fontWeight: 600,
  marginBottom: 8,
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
