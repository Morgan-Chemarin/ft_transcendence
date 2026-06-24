import React, { useState } from "react";
import { resetPassword } from "../api/auth";

interface ResetPasswordPageProps {
  token: string;           // Le token vient de l'URL (?token=xxx)
  onPasswordChanged: () => void;
}

export function ResetPasswordPage({
  token,
  onPasswordChanged,
}: ResetPasswordPageProps): JSX.Element {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation côté client
    if (password.length < 8) {
      setError("Le mot de passe doit faire au moins 8 caractères");
      return;
    }

    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas");
      return;
    }

    setLoading(true);
    try {
      await resetPassword(token, password);
      onPasswordChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de la réinitialisation");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={pageStyle}>
      <form onSubmit={handleSubmit} style={cardStyle}>
        <h1 style={{ margin: 0 }}>🔐 Nouveau mot de passe</h1>

        <p style={subtitleStyle}>
          Choisissez votre nouveau mot de passe.
        </p>

        <input
          type="password"
          placeholder="Nouveau mot de passe"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          style={inputStyle}
        />

        <input
          type="password"
          placeholder="Confirmer le mot de passe"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={8}
          style={inputStyle}
        />

        {error && <p style={errorStyle}>{error}</p>}

        <button type="submit" disabled={loading} style={primaryBtnStyle}>
          {loading ? "..." : "Réinitialiser le mot de passe"}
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

const errorStyle: React.CSSProperties = {
  color: "#ff6b6b",
  margin: 0,
  fontSize: 14,
};

const strengthBarBackground: React.CSSProperties = {
  width: "100%",
  height: 4,
  background: "#333",
  borderRadius: 2,
  overflow: "hidden",
};

const strengthBarFill: React.CSSProperties = {
  height: "100%",
  borderRadius: 2,
  transition: "width 0.3s ease, background 0.3s ease",
};