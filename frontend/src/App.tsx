import React, { useState } from "react";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { GamePage } from "./pages/GamePage";
import { VerifyEmailPage } from "./pages/VerifyEmailPage";

// Routeur placeholder : bascule de vue via useState (0 dependance, pas d'URL reelle).
// A migrer vers react-router si ce front devient la vraie base.
type View = "login" | "register" | "game" | "verify-email";

export function App(): JSX.Element {
  const [view, setView] = useState<View>(() => {
    if (window.location.pathname === "/verify-email") return "verify-email";
    return "login";
  });

  const goToLogin = () => {
    window.history.pushState({}, "", "/");
    setView("login");
  };

  switch (view) {
    case "verify-email": {
      const token = new URLSearchParams(window.location.search).get("token") ?? "";
      return <VerifyEmailPage token={token} onGoToLogin={goToLogin} />;
    }
    case "register":
      return (
        <RegisterPage
          onRegistered={() => setView("login")}
          onGoToLogin={() => setView("login")}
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
        />
      );
  }
}