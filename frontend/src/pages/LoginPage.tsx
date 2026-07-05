import React, { useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { login } from "../api/auth";

interface LoginPageProps {
  onLoggedIn: () => void;
  onGoToRegister: () => void;
  onPlayAsGuest: () => void;
  onGoToForgotPassword: () => void;
}

export function LoginPage({
  onLoggedIn,
  onGoToRegister,
  onPlayAsGuest,
  onGoToForgotPassword,
}: LoginPageProps): JSX.Element {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      onLoggedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Echec de la connexion");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={pageStyle}>
      <form onSubmit={handleSubmit} style={cardStyle}>
        <h1 style={{ margin: 0 }}>Connexion</h1>

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          style={inputStyle}
        />
        <input
          type="password"
          placeholder="Mot de passe"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          style={inputStyle}
        />

        {error && <p style={errorStyle}>{error}</p>}

        <button type="submit" disabled={loading} style={primaryBtnStyle}>
          {loading ? "..." : "Se connecter"}
        </button>

        <button
          type="button"
          onClick={() => {
            window.location.href = "/auth/google";
          }}
          style={googleBtnStyle}
        >
          <FcGoogle size={18} />
          Se connecter avec Google
        </button>

        <button
          type="button"
          onClick={onGoToForgotPassword}
          style={linkBtnStyle}
        >
          Mot de passe oublié ?
        </button>

        <button type="button" onClick={onGoToRegister} style={linkBtnStyle}>
          Pas de compte ? S'inscrire
        </button>
        <button type="button" onClick={onPlayAsGuest} style={linkBtnStyle}>
          Jouer sans compte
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
  width: 280,
  padding: 32,
  background: "#242424",
  borderRadius: 12,
  boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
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

const googleBtnStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  padding: "10px 12px",
  borderRadius: 6,
  border: "1px solid #555",
  background: "#fff",
  color: "#1a1a1a",
  cursor: "pointer",
  fontWeight: 600,
};

const errorStyle: React.CSSProperties = {
  color: "#ff6b6b",
  margin: 0,
  fontSize: 14,
};
