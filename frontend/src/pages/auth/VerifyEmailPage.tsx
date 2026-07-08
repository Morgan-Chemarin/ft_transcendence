import { useState } from "react";
import { AuthLayout } from "../../components/layout/AuthLayout";
import { AuthButton } from "../../components/auth/AuthButton";

interface Props {
  token: string;
  onGoToLogin: () => void;
}

export function VerifyEmailPage({ token, onGoToLogin }: Props) {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleVerify = async () => {
    setStatus("loading");

    try {
      const res = await fetch("/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const data = await res.json();

      if (res.ok) {
        setStatus("success");
        setMessage(data.message || "Email vérifié !");
      } else {
        setStatus("error");
        setMessage(data.message || "Token invalide ou expiré.");
      }
    } catch {
      setStatus("error");
      setMessage("Erreur réseau.");
    }
  };

  if (status === "success") {
    return (
      <AuthLayout title="Email vérifié !" subtitle={message}>
        <div className="space-y-4 text-center">
          <p className="text-4xl">✅</p>
          <AuthButton type="button" onClick={onGoToLogin}>
            Se connecter
          </AuthButton>
        </div>
      </AuthLayout>
    );
  }

  if (status === "error") {
    return (
      <AuthLayout title="Erreur de vérification">
        <div className="space-y-4 text-center">
          <p className="text-4xl">❌</p>
          <p className="text-sm text-secondary-foreground">{message}</p>
          <AuthButton type="button" variant="secondary" onClick={onGoToLogin}>
            Retour au login
          </AuthButton>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Vérification de l'email"
      subtitle="Cliquez sur le bouton pour activer votre compte."
    >
      <div className="space-y-4 text-center">
        
        <AuthButton type="button" disabled={status === "loading"} onClick={handleVerify}>
          {status === "loading" ? "Vérification..." : "Vérifier mon email"}
        </AuthButton>
        
      </div>
    </AuthLayout>
  );
}