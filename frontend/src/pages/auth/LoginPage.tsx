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
          <p className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        ) : null}

        <AuthButton type="submit" disabled={loading}>
          {loading ? "Connexion..." : "Se connecter"}
        </AuthButton>

        <div className="flex items-center gap-3 text-xs text-secondary-foreground">
          <span className="h-px flex-1 bg-white/15" />
          ou
          <span className="h-px flex-1 bg-white/15" />
        </div>

        <button
          type="button"
          onClick={() => {
            window.location.href = "/auth/google";
          }}
          className="flex cursor-pointer w-full items-center justify-center gap-2 rounded-md border border-white/20 bg-white px-4 py-2 font-semibold text-slate-800 transition hover:opacity-90"
        >
          <FcGoogle size={18} />
          Se connecter avec Google
        </button>

        <div className="flex flex-wrap justify-center items-center justify-between text-sm">
          <button type="button" onClick={onGoToForgotPassword} className="text-secondary-foreground hover:text-white p-4">
            Mot de passe oublié ?
          </button>
          <button type="button" onClick={onGoToRegister} className="text-primary-foreground hover:opacity-90 p-4">
            Créer un compte
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}