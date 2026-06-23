import React, { useState } from "react";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { GamePage } from "./pages/GamePage";
import { ProfilePage } from "./pages/ProfilePage";
import { NavBar } from "./components/NavBar";

// Placeholder router: view switch via useState (no dependency, no real URL).
// Migrate to react-router if this front becomes the real base.
type View = "login" | "register" | "game" | "profile";

export function App(): JSX.Element {
  const [view, setView] = useState<View>("login");
  // Kept in state so the NavBar updates live after a profile rename.
  const [username, setUsername] = useState<string | null>(
    localStorage.getItem("username"),
  );

  // A token in localStorage = logged-in user (vs guest via "Play as guest").
  const authed = !!localStorage.getItem("accessToken");

  const logout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("username");
    setUsername(null);
    setView("login");
  };

  // Full-screen views, outside the shell (not logged in yet).
  if (view === "login") {
    return (
      <LoginPage
        onLoggedIn={() => {
          setUsername(localStorage.getItem("username"));
          setView("game");
        }}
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

  // App views: shell with NavBar when the user is logged in.
  const page =
    view === "profile" ? (
      <ProfilePage onRenamed={setUsername} />
    ) : (
      <GamePage onBack={() => setView(authed ? "profile" : "login")} />
    );

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      {authed && (
        <NavBar
          current={view}
          username={username}
          onNavigate={setView}
          onLogout={logout}
        />
      )}
      <div style={{ flex: 1, minHeight: 0, overflow: "auto" }}>{page}</div>
    </div>
  );
}
