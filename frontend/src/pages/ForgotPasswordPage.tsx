import React, { useState } from "react";
import { requestPasswordReset } from "../api/auth";

interface ForgotPasswordPageProps {
  onBackToLogin: () => void;
}

export function ForgotPasswordPage({
  onBackToLogin,
}: ForgotPasswordPageProps): JSX.Element {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'envoi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={pageStyle}>
      <form onSubmit={handleSubmit} style={cardStyle}>
        <h1 style={{ margin: 0 }}>🔑 Mot de passe oublié</h1>

        {!sent ? (
          <>
            <p style={subtitleStyle}>
              Entrez votre email, nous vous enverrons un lien de réinitialisation.
            </p>

            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={inputStyle}
            />

            {error && <p style={errorStyle}>{error}</p>}

            <button type="submit" disabled={loading} style={primaryBtnStyle}>
              {loading ? "..." : "Envoyer le lien"}
            </button>
          </>
        ) : (
          <div style={successBoxStyle}>
            <span style={{ fontSize: 40 }}>📧</span>
            <p style={{ margin: "12px 0 0", color: "#aaa", fontSize: 14 }}>
              Si un compte existe avec <strong style={{ color: "#fff" }}>{email}</strong>,
              vous recevrez un email avec le lien de réinitialisation.
            </p>
          </div>
        )}

        <button type="button" onClick={onBackToLogin} style={linkBtnStyle}>
          ← Retour à la connexion
        </button>
      </form>
    </div>
  );
}

const pageStyle: React.CSSProperties = {
  height: "100vh",
  background: "#1a1a1a",
  color: "#fff",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
};

const cardStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 12,
  width: 320,
  padding: 32,
  background: "#242424",
  borderRadius: 12,
  boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
};

const subtitleStyle: React.CSSProperties = {
  margin: 0,
  color: "#888",
  fontSize: 14,
  lineHeight: 1.5,
};

const inputStyle: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: 6,
  border: "1px solid #555",
  background: "#1a1a1a",
  color: "#fff",
};

const primaryBtnStyle: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: 6,
  border: "none",
  background: "#646cff",
  color: "#fff",
  cursor: "pointer",
  fontWeight: 600,
};

const linkBtnStyle: React.CSSProperties = {
  background: "transparent",
  border: "none",
  color: "#9aa0ff",
  cursor: "pointer",
  fontSize: 14,
};

const errorStyle: React.CSSProperties = {
  color: "#ff6b6b",
  margin: 0,
  fontSize: 14,
};

const successBoxStyle: React.CSSProperties = {
  textAlign: "center",
  padding: "16px 0",
};