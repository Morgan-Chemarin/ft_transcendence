import React, { useState } from "react";
import { FcGoogle } from "react-icons/fc";
import { login } from "../../api/auth";
import type { User } from "../../context/AuthContext";

import { AuthLayout } from "../../components/layout/AuthLayout";
import { AuthButton } from "../../components/auth/AuthButton";
import { AuthInput } from "../../components/auth/AuthInput";

interface LoginPageProps {
  onLoggedIn: (userData: User, token: string) => void;
  onGoToRegister: () => void;
  onGoToForgotPassword: () => void;
}

export function LoginPage({
  onLoggedIn,
  onGoToRegister,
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
      const data = await login(email, password);
      onLoggedIn({ id: data.id, username: data.username, email }, data.accessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Echec de la connexion");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Connexion"
      subtitle="Connecte-toi pour accéder au dashboard."
    >

      <form onSubmit={handleSubmit} className="space-y-4">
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
          label="Mot de passe"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

         {error ? (
          <p className="rounded-md border border-tavern-danger/40 bg-tavern-danger/10 px-3 py-2 text-sm text-tavern-danger-light">
            {error}
          </p>
        ) : null}

        <AuthButton type="submit" disabled={loading}>
          {loading ? "Connexion..." : "Se connecter"}
        </AuthButton>

        <div className="flex items-center gap-3 text-xs text-tavern-gold-light">
          <span className="h-px flex-1 bg-tavern-gold-light/20" />
          ou
          <span className="h-px flex-1 bg-tavern-gold-light/20" />
        </div>

        <button
          type="button"
          onClick={() => {
            window.location.href = "/auth/google";
          }}
          className="flex cursor-pointer w-full items-center justify-center gap-2 rounded-md border border-tavern-gold-light/30 bg-parchment-light px-4 py-2 font-semibold text-tavern-black transition hover:opacity-90"
        >
          <FcGoogle size={18} />
          Se connecter avec Google
        </button>

        <div className="flex flex-wrap justify-center items-center justify-between text-sm">
          <button type="button" onClick={onGoToForgotPassword} className="text-tavern-gold-light hover:text-tavern-cream p-4">
            Mot de passe oublié ?
          </button>
          <button type="button" onClick={onGoToRegister} className="text-tavern-gold hover:opacity-90 p-4">
            Créer un compte
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}