import React, { useState, useEffect } from "react";
import { LoginPage } from "./pages/LoginPage.tsx";
import { RegisterPage } from "./pages/RegisterPage.tsx";
import { GamePage } from "./pages/GamePage.tsx";
import { VerifyEmailPage } from "./pages/VerifyEmailPage.tsx";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage.tsx";
import { ResetPasswordPage } from "./pages/ResetPasswordPage.tsx";

// Routeur placeholder : bascule de vue via useState (0 dépendance, pas d'URL réelle).
// A migrer vers react-router si ce front devient la vraie base.
type View = "login" | "register" | "game" | "verify-email" | "forgot" | "reset";

export function App(): JSX.Element {
  const [view, setView] = useState<View>(() => {
    // Initialisation au chargement
    const path = window.location.pathname;
    if (path === "/verify-email") return "verify-email";
    if (path === "/reset-password") return "reset"; // Gère le lien venu par email
    return "login";
  });

  // Stocke le token de reset s'il est présent dans l'URL
  const [resetToken, setResetToken] = useState<string | null>(null);

  // Au chargement, vérifie si on vient d'un lien de reset (ex: ?token=xxx)
  useEffect(() => {
    if (view === "reset") {
      const params = new URLSearchParams(window.location.search);
      const token = params.get("token");
      setResetToken(token);
    }
  }, [view]);

  const goToLogin = () => {
    window.history.pushState({}, "", "/");
    setView("login");
  };

  switch (view) {
    case "verify-email": {
      const token = new URLSearchParams(window.location.search).get("token") ?? "";
      return <VerifyEmailPage token={token} onGoToLogin={goToLogin} />;
    }

    case "forgot":
      return (
        <ForgotPasswordPage
          onBackToLogin={goToLogin}
        />
      );

    case "reset":
      return (
        <ResetPasswordPage
          token={resetToken ?? ""}
          onPasswordChanged={goToLogin}
        />
      );

    case "register":
      return (
        <RegisterPage
          onRegistered={() => setView("login")}
          onGoToLogin={goToLogin}
        />
      );

    case "game":
      return <GamePage onBack={() => setView("login")} />;

    case "login":
    default:
      return (
        <LoginPage
          onLoggedIn={() => setView("game")}
          onGoToRegister={() => setView("register")}
          onPlayAsGuest={() => setView("game")}
          onGoToForgotPassword={() => setView("forgot")}
        />
      );
  }
}