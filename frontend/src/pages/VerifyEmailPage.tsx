// Placeholder for verifying mail
import React, { useState } from "react";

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

  return (
    <div style={{ textAlign: "center", marginTop: "20vh", fontFamily: "sans-serif" }}>
      {status === "idle" && (
        <>
          <h2>Vérification de votre email</h2>
          <p>Cliquez sur le bouton pour activer votre compte.</p>
          <button onClick={handleVerify}>✅ Vérifier mon email</button>
        </>
      )}
      {status === "loading" && <p>⏳ Vérification en cours...</p>}
      {status === "success" && (
        <>
          <h2>✅ Email vérifié !</h2>
          <p>{message}</p>
          <button onClick={onGoToLogin}>Se connecter</button>
        </>
      )}
      {status === "error" && (
        <>
          <h2>❌ Erreur</h2>
          <p>{message}</p>
          <button onClick={onGoToLogin}>Retour au login</button>
        </>
      )}
    </div>
  );
}