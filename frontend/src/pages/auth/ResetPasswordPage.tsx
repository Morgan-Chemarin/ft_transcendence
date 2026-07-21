import React, { useState } from "react";
import { resetPassword } from "../../api/auth";

import { AuthLayout } from "../../components/layout/AuthLayout";
import { AuthButton } from "../../components/auth/AuthButton";
import { AuthInput } from "../../components/auth/AuthInput";
import { showToast } from "../../lib/toast";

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
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation côté client
    if (password.length < 8) {
      showToast("The password must be at least 8 characters long.", "error");
      return;
    }

    if (password !== confirmPassword) {
      showToast("The passwords don't match.", "error");
      return;
    }

    setLoading(true);
    try {
      await resetPassword(token, password);
      showToast("Password updated.", "success");
      onPasswordChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error during reset", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="New password" 
      subtitle="Choose new password."
    >

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthInput
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <AuthInput
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        <AuthButton type="submit" disabled={loading}>
          {loading ? "..." : "Reset password"}
        </AuthButton>
      </form>
    </AuthLayout>
  );
}