import React, { useState } from "react";
import { register } from "../../api/auth";

import { AuthLayout } from "../../components/layout/AuthLayout";
import { AuthButton } from "../../components/auth/AuthButton";
import { AuthInput } from "../../components/auth/AuthInput";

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
    <AuthLayout
      title="Inscription"
      subtitle="inscrit-toi pour pouvoir jouer."
    >

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthInput
          label="Username"
          name="username"
          type="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />

        <AuthInput
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <AuthInput
          label="Password"
          name="password"
          type="password"
          autoComplete="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error ? (
          <p className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        ) : null}

        <AuthButton type="submit" disabled={loading}>
          {loading ? "Connexion..." : "Se connecter"}
        </AuthButton>

        <div className="flex flex-wrap justify-center items-center justify-between text-sm">
          <button type="button" onClick={onGoToLogin} className="text-secondary-foreground hover:text-white p-4">
            Deja un compte ? Se connecter
          </button>
        </div>
      </form>
    
    </AuthLayout>
  );
}