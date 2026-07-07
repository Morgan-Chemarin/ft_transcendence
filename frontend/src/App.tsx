import { Routes, Route, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { HomePage } from "./pages/HomePage";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { RegisterPage } from "./pages/auth/RegisterPage";
import { GamePage } from "./pages/GamePage";
import { ProfilePage } from "./pages/ProfilePage";
import { VerifyEmailPage } from "./pages/auth/VerifyEmailPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/auth/ResetPasswordPage";
import { BotTrainingPage } from "./pages/BotTrainingPage";
import { NavBar } from "./components/NavBar";

import { useRef } from "react";                 // TEST WS
import { io, Socket } from "socket.io-client";  // TEST WS
import { completeOAuthLogin } from "./api/auth";

function PublicRoute({
  authed,
  children,
}: {
  authed: boolean;
  children: React.ReactNode;
}) {
  return authed ? <Navigate to="/dashboard" replace /> : <>{children}</>;
}

function PrivateRoute({
  authed,
  loading,
  children,
}: {
  authed: boolean;
  loading: boolean;
  children: React.ReactNode;
}) {
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-900 text-white">
        Chargement...
      </div>
    );
  }

  return authed ? <>{children}</> : <Navigate to="/" replace />;
}

function PrivateLayout({
  username,
  onLogout,
  children,
}: {
  username: string | null;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col text-white">
      <NavBar username={username} onLogout={onLogout} />
      <div className="flex-1 overflow-auto p-4">{children}</div>
    </div>
  );
}

export function App(): JSX.Element {
  const { authed, user, loading, logout, login: setAuthUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  if (loading)
    return <div className="flex h-screen items-center justify-center bg-primary text-white">Chargement...</div>;
  
  return (

    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10 flex items-center justify-center bg-primary">
        <img
          src="/bg-pion.webp"
          alt=""
          aria-hidden="true"
          className="w-[900px] max-w-none object-contain opacity-65 scale-150 translate-y-30 blur-xs"
        />
      </div>
    
      <Routes>

        <Route
          path="/"
          element={ authed ? <Navigate to="/dashboard" replace /> : <HomePage/>}
        />

        <Route
          path="/login"
          element={
            <PublicRoute authed={authed}>
              <LoginPage
                onLoggedIn={(u, token) => {
                  setAuthUser(u, token);
                  navigate("/dashboard");
                }}
                onGoToRegister={() => navigate("/register")}
                onGoToForgotPassword={() => navigate("/forgot")}
              />
            </PublicRoute>
          }
        />

        <Route
          path="/register"
          element={
            <PublicRoute authed={authed}>
              <RegisterPage
                onRegistered={() => navigate("/login")}
                onGoToLogin={() => navigate("/login")}
              />
            </PublicRoute>
          }
        />

        <Route
          path="/forgot"
          element={
            <PublicRoute authed={authed}>
              <ForgotPasswordPage onBackToLogin={() => navigate("/login")} />
            </PublicRoute>
          }
        />

        {/* accessible a tous le monde connecte ou non */}
        <Route
          path="/reset-password"
          element={
              <ResetPasswordPage
                token={searchParams.get("token") ?? ""}
                onPasswordChanged={() => navigate("/login")}
              />
          }
        />

        <Route
          path="/verify-email"
          element={
            <PublicRoute authed={authed}>
              <VerifyEmailPage
                token={searchParams.get("token") ?? ""}
                onGoToLogin={() => navigate("/login")}
              />
            </PublicRoute>
          }
        />

        {/* enlever */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute authed={authed} loading={loading}>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={() => {
                  logout();
                  navigate("/");
                }}
              >
                <DashboardPage />
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route
          path="/game"
          element={
            <PrivateRoute authed={authed} loading={loading}>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={() => {
                  logout();
                  navigate("/");
                }}
              >
                <GamePage onBack={() => navigate("/dashboard")} />
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <PrivateRoute authed={authed} loading={loading}>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={() => {
                  logout();
                  navigate("/");
                }}
              >
                <ProfilePage />
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route
          path="/bot-training"
          element={
            <PrivateRoute authed={authed} loading={loading}>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={() => {
                  logout();
                  navigate("/");
                }}
              >
                <BotTrainingPage />
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </div>
  );
}

// useEffect(() => {
//     if (new URLSearchParams(window.location.search).get("oauth") !== "success") {
//       return;
//     }
//     completeOAuthLogin().then((result) => {
//       if (result) {
//         setUsername(result.username);
//         setAuthed(true);
//         setView("game");
//       }
//       window.history.replaceState({}, "", "/");
//     });
//   }, []);

//   useEffect(() => {
//     if (new URLSearchParams(window.location.search).get("oauth") === "success") {
//       return;
//     }
//     fetch("/auth/me", {
//       credentials: "include",
//     })
//       .then((res) => setAuthed(res.ok))
//       .catch(() => setAuthed(false));
//   }, []);