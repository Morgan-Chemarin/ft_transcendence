import React, { useState } from "react";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { GamePage } from "./pages/GamePage";
import { ProfilePage } from "./pages/ProfilePage";
import { NavBar } from "./components/NavBar";

// Routeur placeholder : bascule de vue via useState (0 dependance, pas d'URL reelle).
// A migrer vers react-router si ce front devient la vraie base.
type View = "login" | "register" | "game" | "profile";

export function App(): JSX.Element {
  const [view, setView] = useState<View>("login");

  // Un token en localStorage = utilisateur connecte (vs invite via "Jouer sans compte").
  const authed = !!localStorage.getItem("accessToken");

  const logout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("username");
    setView("login");
  };

  // Vues plein ecran, hors coquille (pas encore connecte).
  if (view === "login") {
    return (
      <LoginPage
        onLoggedIn={() => setView("game")}
        onGoToRegister={() => setView("register")}
        onPlayAsGuest={() => setView("game")}
      />
    );
  }
  if (view === "register") {
    return (
      <RegisterPage
        onRegistered={() => setView("login")}
        onGoToLogin={() => setView("login")}
      />
    );
  }

  // Vues applicatives : coquille avec NavBar quand l'utilisateur est connecte.
  const page =
    view === "profile" ? (
      <ProfilePage />
    ) : (
      <GamePage onBack={() => setView(authed ? "profile" : "login")} />
    );

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {authed && (
        <NavBar
          current={view}
          username={localStorage.getItem("username")}
          onNavigate={setView}
          onLogout={logout}
        />
      )}
      <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>{page}</div>
    </div>
  );
}
