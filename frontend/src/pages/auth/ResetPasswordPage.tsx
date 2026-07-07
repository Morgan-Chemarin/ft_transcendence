import React, { useState } from "react";
import { resetPassword } from "../../api/auth";

import { AuthLayout } from "../../components/layout/AuthLayout";
import { AuthButton } from "../../components/auth/AuthButton";
import { AuthInput } from "../../components/auth/AuthInput";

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
    <AuthLayout
      title="Nouveau mot de passe" 
      subtitle="Choisissez votre nouveau mot de passe."
    >

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthInput
          label="Password"
          name="password"
          type="password"
          autoComplete="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
        />

        <AuthInput
          label="Confirm password"
          name="password"
          type="password"
          autoComplete="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={8}
        />

        {error ? (
          <p className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        ) : null} 

        <AuthButton type="submit" disabled={loading}>
          {loading ? "..." : "Réinitialiser le mot de passe"}
        </AuthButton>
      </form>
    </AuthLayout>
  );
}