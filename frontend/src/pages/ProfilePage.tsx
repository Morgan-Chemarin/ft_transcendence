import React, { useEffect, useState } from "react";
import { getMyData } from "../api/gdpr";
import type { MyData } from "../api/gdpr";

// Page profil — rubrique Confidentialite : consultation lisible des donnees perso (RGPD, droit d'acces).
// Source : GET /users/me/gdpr (le meme JSON servira plus tard au telechargement / portabilite).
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
        if (!cancelled) setError(e instanceof Error ? e.message : "Erreur");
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
      <h1 style={{ margin: 0 }}>Profil</h1>
      {username && <p style={{ color: "#9aa0ff", margin: 0 }}>{username}</p>}

      <section style={sectionStyle}>
        <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Confidentialite</h2>
        <p style={{ color: "#aaa", marginTop: 0 }}>
          Les donnees personnelles que nous stockons sur toi.
        </p>

        {loading && <p style={{ color: "#aaa" }}>Chargement...</p>}
        {error && <p style={{ color: "#ff6b6b" }}>{error}</p>}
        {data && <DataView data={data} />}
      </section>
    </div>
  );
}

function DataView({ data }: { data: MyData }): JSX.Element {
  const { user } = data;

  // Vue unifiee des parties : on fusionne les deux relations (blanc/noir) en une
  // liste, triee du plus recent au plus ancien.
  const games = [
    ...user.gamesAsWhite.map((g) => ({ ...g, color: "Blancs" as const })),
    ...user.gamesAsBlack.map((g) => ({ ...g, color: "Noirs" as const })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <h3 style={subTitleStyle}>Identite</h3>
      <dl style={dlStyle}>
        <Row label="Identifiant" value={String(user.id)} />
        <Row label="Nom d'utilisateur" value={user.username} />
        <Row label="Email" value={user.email ?? "—"} />
        <Row label="Membre depuis" value={fmtDate(user.createdAt)} />
        {user.anonymized && <Row label="Statut" value="Compte anonymise" />}
      </dl>

      <h3 style={subTitleStyle}>Parties ({games.length})</h3>
      {games.length === 0 ? (
        <p style={{ color: "#aaa", margin: 0 }}>Aucune partie enregistree.</p>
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
        Export genere le {fmtDate(data.exportedAt)} (format v{data.schemaVersion}).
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
  return new Date(iso).toLocaleString("fr-FR");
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
