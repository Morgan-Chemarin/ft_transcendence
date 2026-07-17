import { Routes, Route, Navigate, useNavigate, useSearchParams, useParams, useLocation } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { useSocket } from "./context/SocketContext";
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
import { SocialModule } from "./components/social/SocialModule";
import { useEffect, useState } from "react";
import { ReplayPage } from "./pages/ReplayPage";

function PublicRoute({
  authed,
  children,
}: {
  authed: boolean;
  children: React.ReactNode;
}) {
  return authed ? <Navigate to="/dashboard" replace /> : <>{children}</>;
}

// Continuously reports to the backend which game page we are on 
function GamePresence(): null {
  const location = useLocation();
  const { socket } = useSocket();
  useEffect(() => {
    if (!socket) return;
    const m = location.pathname.match(/^\/game\/(\d+)/);
    const gameId = m ? Number(m[1]) : null;
    const report = () => socket.emit("presence_game", { gameId });
    report();
    socket.on("connect", report); // re-report after a reconnect
    return () => {
      socket.off("connect", report);
    };
  }, [location.pathname, socket]);
  return null;
}

// Same route (/game/:gameId) for every game, so React Router reuses the component
// when only the id changes.
function KeyedGamePage({ onBack }: { onBack: () => void }) {
  const { gameId } = useParams();
  return <GamePage key={gameId ?? "bot"} onBack={onBack} />;
}

function PrivateRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  const { authed, refreshSession } = useAuth();
  const [checking, setChecking] = useState(!authed);
  const [checkedOnce, setCheckedOnce] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (authed) {
      setChecking(false);
      setCheckedOnce(true);
      return;
    }

    if (checkedOnce) {
      setChecking(false);
      return;
    }

    (async () => {
      setChecking(true);
      try {
        await refreshSession();
      } catch {

      } finally {
        if (!cancelled) {
          setChecking(false);
          setCheckedOnce(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authed, checkedOnce, refreshSession]);

  if (checking || !checkedOnce) {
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
  onLogout: () => Promise<void> | void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen flex-col text-white">

      <NavBar username={username} onLogout={onLogout} />

      <div className="relative flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-auto p-4">
          {children}
        </main>
        
        <SocialModule />

      </div>
    </div>
  );
}

export function App(): JSX.Element {
  const { authed, user, logout, login: setAuthUser, refreshSession } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get("oauth") !== "success") return;
    (async () => {
      try {
        await refreshSession();
        navigate("/dashboard", { replace: true });
      } catch {
        navigate("/login", { replace: true });
      }
    })();
  }, [searchParams, refreshSession, navigate]);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate("/", { replace: true });
    }
  };

  return (

    <div className="relative min-h-screen">
      <GamePresence />
      <div className="pointer-events-none fixed inset-0 -z-10 flex items-center justify-center bg-primary">
        <img
          src="/PAWN.png"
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
            <PrivateRoute>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={handleLogout}
              >
                <DashboardPage />
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route
          path="/game/:gameId"
          element={
            <PrivateRoute>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={handleLogout}
              >
                <KeyedGamePage onBack={() => navigate("/dashboard")} />
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route
          path="/game"
          element={
            <PrivateRoute>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={handleLogout}
              >
                <KeyedGamePage onBack={() => navigate("/dashboard")} />
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <PrivateRoute>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={handleLogout}
              >
                <ProfilePage />
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route
          path="/bot-training"
          element={
            <PrivateRoute>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={handleLogout}
              >
                <BotTrainingPage />
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route
          path="/game/:gameId/replay"
          element={
            <PrivateRoute>
              <PrivateLayout
                username={user?.username ?? null}
                onLogout={handleLogout}
              >
                <ReplayPage /> 
              </PrivateLayout>
            </PrivateRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </div>
  );
}