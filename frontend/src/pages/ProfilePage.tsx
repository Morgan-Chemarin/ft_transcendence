import React, { useEffect, useState } from "react";
import { getMyData } from "../api/gdpr";
import type { MyData } from "../api/gdpr";

// Profile page — Privacy section: human-readable view of personal data (GDPR, right of access).
// Source: GET /users/me/gdpr (the same JSON will later feed the download / portability).
export function ProfilePage(): JSX.Element {
  const username = localStorage.getItem("username");
  const [data, setData] = useState<MyData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getMyData()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div style={pageStyle}>
      <h1 style={{ margin: 0 }}>Profile</h1>
      {username && <p style={{ color: "#9aa0ff", margin: 0 }}>{username}</p>}

      <section style={sectionStyle}>
        <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Privacy</h2>
        <p style={{ color: "#aaa", marginTop: 0 }}>
          The personal data we store about you.
        </p>

        {loading && <p style={{ color: "#aaa" }}>Loading...</p>}
        {error && <p style={{ color: "#ff6b6b" }}>{error}</p>}
        {data && <DataView data={data} />}
      </section>
    </div>
  );
}

function DataView({ data }: { data: MyData }): JSX.Element {
  const { user } = data;

  // Unified view of games: merge both relations (white/black) into one list,
  // sorted most recent first.
  const games = [
    ...user.gamesAsWhite.map((g) => ({ ...g, color: "White" as const })),
    ...user.gamesAsBlack.map((g) => ({ ...g, color: "Black" as const })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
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

      <h3 style={subTitleStyle}>Games ({games.length})</h3>
      {games.length === 0 ? (
        <p style={{ color: "#aaa", margin: 0 }}>No games recorded.</p>
      ) : (
        <ul style={listStyle}>
          {games.map((g) => (
            <li key={`${g.color}-${g.id}`} style={itemStyle}>
              <span>{fmtDate(g.createdAt)}</span>
              <span>{g.color}</span>
              <span>{g.result}</span>
            </li>
          ))}
        </ul>
      )}

      <p style={{ color: "#666", fontSize: 12, marginBottom: 0 }}>
        Exported on {fmtDate(data.exportedAt)}.
      </p>
    </>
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

const itemStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr auto auto",
  gap: 12,
  padding: "6px 0",
  borderBottom: "1px solid #2e2e2e",
  fontSize: 14,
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
