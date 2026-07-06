import React, { useState } from "react";
import { requestPasswordReset } from "../../api/auth";

import { AuthLayout } from "../../components/layout/AuthLayout";
import { AuthButton } from "../../components/auth/AuthButton";
import { AuthInput } from "../../components/auth/AuthInput";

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

    <AuthLayout
          title="Mot de passe oublié"
          subtitle="Entrez votre email, nous vous enverrons un lien de réinitialisation."
    >
        
        {sent ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-secondary-foreground">
              Si un compte existe avec{" "}
              <span className="font-semibold text-white">{email}</span>,
              vous recevrez un email avec le lien.
            </p>
            <AuthButton type="button" variant="secondary" onClick={onBackToLogin}>
              Retour à la connexion
            </AuthButton>
          </div>
        ) : (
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

          {error ? (
            <p className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          ) : null}

          <AuthButton type="submit" disabled={loading}>
            {loading ? "Envoi..." : "Envoyer le lien"}
          </AuthButton>

          <AuthButton type="button" variant="secondary" onClick={onBackToLogin}>
            Retour à la connexion
          </AuthButton>
        </form>
      )}
    </AuthLayout>
  );
}