import React, { useEffect, useState } from "react";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { GamePage } from "./pages/GamePage";
import { ProfilePage } from "./pages/ProfilePage";
import { VerifyEmailPage } from "./pages/VerifyEmailPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { BotTrainingPage } from "./pages/BotTrainingPage";
import { NavBar } from "./components/NavBar";
import { useRef } from "react";                 // TEST WS
import { io, Socket } from "socket.io-client";  // TEST WS
import { completeOAuthLogin } from "./api/auth";

// Placeholder router: view switch via useState (no dependency, no real URL).
// Migrate to react-router if this front becomes the real base.
type View = "login" | "register" | "game" | "verify-email" | "forgot" | "reset" | "profile" | "bot-training";

export function App(): JSX.Element {
  const [view, setView] = useState<View>(() => {
    const path = window.location.pathname;

    if (path === "/verify-email") return "verify-email";
    if (path === "/reset-password") return "reset";
    return "login";
  });

  // Kept in state so the NavBar updates live after a profile rename.
  const [username, setUsername] = useState<string | null>(null);

  // Reset token extracted from the URL when coming from the email link.
  const [resetToken, setResetToken] = useState<string | null>(null);

  // In a cookie-based auth flow, the frontend should ask the backend if the user is logged in.
  const [authed, setAuthed] = useState<boolean>(false);

  // =================================================================================
  // TEST WS
  // =================================================================================
  
  // Store the socket without re-render React
  const socketRef = useRef<Socket | null>(null);
  
  useEffect(() => {
    if (authed) {
      const MY_TEST_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjMsImVtYWlsIjoic2VldEBzZWV0LmNvbSIsImlhdCI6MTc4Mjc1NDUyMiwiZXhwIjoxNzgyNzU1NDIyfQ.lIS14Q7-HJhmfTQ_Pxbdsc_2RlHJKWqWqbo-NXeug1M";

      // Connexion with WebSocket
      socketRef.current = io("http://localhost:3000", {
        auth: { token: MY_TEST_TOKEN },
      });

      socketRef.current.on("connect", () => {
        console.log("✅ [React] WebSocket connecté !");
      });

      socketRef.current.on("disconnect", () => {
        console.log("🔴 [React] WebSocket déconnecté");
      });

    } else {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    }

    // 5. Nettoyage (sécurité si le composant est démonté brutalement)
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [authed]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("oauth") !== "success") {
      return;
    }
    completeOAuthLogin().then((result) => {
      if (result) {
        setUsername(result.username);
        setAuthed(true);
        setView("game");
      }
      window.history.replaceState({}, "", "/");
    });
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("oauth") === "success") {
      return;
    }
    fetch("/auth/me", {
      credentials: "include",
    })
      .then((res) => setAuthed(res.ok))
      .catch(() => setAuthed(false));
  }, []);

  useEffect(() => {
    if (view === "reset") {
      const params = new URLSearchParams(window.location.search);
      setResetToken(params.get("token"));
    }
  }, [view]);

  const goToLogin = () => {
    window.history.pushState({}, "", "/");
    setView("login");
  };

  const logout = async () => {
    try {
      await fetch("/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setUsername(null);
      setAuthed(false);
      setView("login");
      window.history.pushState({}, "", "/");
    }
  };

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
    return (
      <RegisterPage
        onRegistered={() => setView("login")}
        onGoToLogin={goToLogin}
      />
    );
  }

  if (view === "verify-email") {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";

    return <VerifyEmailPage token={token} onGoToLogin={goToLogin} />;
  }

  if (view === "forgot") {
    return <ForgotPasswordPage onBackToLogin={goToLogin} />;
  }

  if (view === "reset") {
    return (
      <ResetPasswordPage
        token={resetToken ?? ""}
        onPasswordChanged={goToLogin}
      />
    );
  }

  // App views: shell with NavBar when the user is logged in.
  const page =
    view === "profile" ? (
      <ProfilePage onRenamed={setUsername} />
    ) : view === "bot-training" ? (
      <BotTrainingPage />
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