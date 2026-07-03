import React, { useEffect, useState } from "react";
import { Routes, Route, Navigate, useNavigate, useSearchParams } from "react-router-dom";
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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  if (loading)
    return <div className="flex h-screen items-center justify-center bg-slate-900 text-white">Chargement...</div>;
  
  return (
    <div className="flex h-screen flex-col bg-slate-900 text-white">
      <NavBar
        current=""
        username={user?.username ?? null}
        onNavigate={(v) => navigate(v)}
        onLogout={() => { logout(); navigate("/login"); }}
      />
      
      <div className="flex-1 overflow-auto p-4">
        <Routes>
          <Route path="/" element={authed ? <Navigate to="/game" /> : <Navigate to="/login" />}></Route>
          <Route 
            path="/login" 
            element={<LoginPage 
              onLoggedIn={(u, token) => { setAuthUser(u, token); navigate("/game"); }} 
              onGoToRegister={() => navigate("/register")} 
              onPlayAsGuest={() => navigate("/game")} 
              onGoToForgotPassword={() => navigate("/forgot")} 
            />} 
          />
          <Route path="/register" element={<RegisterPage onRegistered={() => navigate("/login")} onGoToLogin={() => navigate("/login")} />} />
          <Route path="/game" element={authed ? <GamePage onBack={() => navigate("/profile")} /> : <Navigate to="/login" />} />
          <Route path="/profile" element={authed ? <ProfilePage /> : <Navigate to="/login" />} />
          <Route path="/verify-email" element={<VerifyEmailPage token={searchParams.get("token") ?? ""} onGoToLogin={() => navigate("/login")} />} />
          <Route path="/reset-password" element={<ResetPasswordPage token={searchParams.get("token") ?? ""} onPasswordChanged={() => navigate("/login")} />} />
          <Route path="/forgot" element={<ForgotPasswordPage onBackToLogin={() => navigate("/login")} />} />
          <Route path="/bot-training" element={<BotTrainingPage />} />
        </Routes>
      </div>
    </div>
  );
}