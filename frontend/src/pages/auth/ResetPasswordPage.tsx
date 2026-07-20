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
          label="Nouveau mot de passe"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <AuthInput
          label="Confirmer le mot de passe"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        {error ? (
          <p className="rounded-md border border-tavern-danger/40 bg-tavern-danger/10 px-3 py-2 text-sm text-tavern-danger-light">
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