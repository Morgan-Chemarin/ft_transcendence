import React, { useState } from "react";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { GamePage } from "./pages/GamePage";

// Routeur placeholder : bascule de vue via useState (0 dependance, pas d'URL reelle).
// A migrer vers react-router si ce front devient la vraie base.
type View = "login" | "register" | "game";

export function App(): JSX.Element {
  const [view, setView] = useState<View>("login");

  switch (view) {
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
