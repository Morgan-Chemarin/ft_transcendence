import React from "react";

// Page profil — coquille pour la rubrique Confidentialite (consultation RGPD).
// Stub : le contenu (consultation lisible du GET /users/me/gdpr) arrive au point 2.
export function ProfilePage(): JSX.Element {
  const username = localStorage.getItem("username");

  return (
    <div style={pageStyle}>
      <h1 style={{ margin: 0 }}>Profil</h1>
      {username && <p style={{ color: "#9aa0ff", margin: 0 }}>{username}</p>}

      <section style={sectionStyle}>
        <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Confidentialite</h2>
        <p style={{ color: "#aaa", margin: 0 }}>
          Consultation de tes donnees personnelles — a venir.
        </p>
      </section>
    </div>
  );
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
