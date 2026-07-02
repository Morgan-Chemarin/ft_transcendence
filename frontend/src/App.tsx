import React, { useEffect, useState } from "react";
import { useAuth } from "./context/AuthContext";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { GamePage } from "./pages/GamePage";
import { ProfilePage } from "./pages/ProfilePage";
import { VerifyEmailPage } from "./pages/VerifyEmailPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { BotTrainingPage } from "./pages/BotTrainingPage";
import { NavBar } from "./components/NavBar";

// Placeholder router: view switch via useState (no dependency, no real URL).
// Migrate to react-router if this front becomes the real base.
type View = "login" | "register" | "game" | "verify-email" | "forgot" | "reset" | "profile" | "bot-training";

export function App(): JSX.Element {
  const { authed, user, loading, logout, login: setAuthUser } = useAuth();
  const [view, setView] = useState<View>("login");

  const [resetToken, setResetToken] = useState<string | null>(null);

  useEffect(() => {
    const path = window.location.pathname;
    const params = new URLSearchParams(window.location.search);

    if (path === "/verify-email") {
      setView("verify-email");
    }
    if (path === "/reset-password") {
      setView("reset");
      setResetToken(params.get("token")); // On extrait et sauvegarde le token ici
    }
  }, []);

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-slate-900 text-white">Chargement...</div>;
  }
  
  //! Public view
  if (!authed) {
    // Full-screen views, outside the shell (not logged in yet).
    if (view === "login") {
      return (
        <LoginPage
          onLoggedIn={() => {
            // Optional: reload username from a profile endpoint if needed.
            setView("game");
            setAuthed(true);
          }}
          onGoToRegister={() => setView("register")}
          onPlayAsGuest={() => setView("game")}
          onGoToForgotPassword={() => setView("forgot")}
        />
      );
    }

    if (view === "register") {
      return <RegisterPage 
        onRegistered={() => setView("login")}
        onGoToLogin={() => setView("login")}
      />;
    }

    if (view === "verify-email") {
      const token = new URLSearchParams(window.location.search).get("token") ?? "";
      return <VerifyEmailPage token={token} onGoToLogin={() => setView("login")} />;
    }

    if (view === "forgot") {
      return <ForgotPasswordPage onBackToLogin={() => setView("login")} />;
    }

    if (view === "reset") {
      return (
        <ResetPasswordPage
          token={resetToken ?? ""}
          onPasswordChanged={() => setView("login")}
        />
      );
    }
  
  }

  // App views: shell with NavBar when the user is logged in.
  const page = 
    view === "profile" ? <ProfilePage onRenamed={setUsername} /> :
    view === "bot-training" ? <BotTrainingPage /> :
    <GamePage onBack={() => setView(authed ? "profile" : "login")} />;


  return (
    <div className="flex h-screen flex-col bg-slate-900 text-white">
      <NavBar current={view} username={user?.username ?? null} onNavigate={setView} onLogout={logout} />
      <div className="flex-1 overflow-auto p-4">{page}</div>
    </div>
  );
}