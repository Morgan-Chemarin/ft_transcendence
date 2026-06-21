import React, { useState } from "react";
import { register } from "../api/auth";

interface RegisterPageProps {
  onRegistered: () => void;
  onGoToLogin: () => void;
}

export function RegisterPage({
  onRegistered,
  onGoToLogin,
}: RegisterPageProps): JSX.Element {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register(username, email, password);
      onRegistered();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Echec de l'inscription");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={pageStyle}>
      <form onSubmit={handleSubmit} style={cardStyle}>
        <h1 style={{ margin: 0 }}>Inscription</h1>

        <input
          type="text"
          placeholder="Nom d'utilisateur"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          style={inputStyle}
        />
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
          placeholder="Mot de passe (8 caracteres min.)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
          style={inputStyle}
        />

        {error && <p style={errorStyle}>{error}</p>}

        <button type="submit" disabled={loading} style={primaryBtnStyle}>
          {loading ? "..." : "Creer le compte"}
        </button>

        <button type="button" onClick={onGoToLogin} style={linkBtnStyle}>
          Deja un compte ? Se connecter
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

const errorStyle: React.CSSProperties = {
  color: "#ff6b6b",
  margin: 0,
  fontSize: 14,
};
