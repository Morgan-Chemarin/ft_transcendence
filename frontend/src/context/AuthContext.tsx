import React, { createContext, useContext, useState, useEffect } from "react";
import { fetchMyProfile, refresh } from "../api/auth";

export interface User {
  id: number;
  username: string;
  email: string;
  avatarUrl?: string;
}

interface AuthContextType {
  user: User | null;
  authed: boolean;
  loading: boolean;
  accessToken: string | null;
  login: (userData: User, token?: string) => void;
  logout: () => void;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authed, setAuthed] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const refreshSession = async () => {
    const tokens = await refresh();
    setAccessToken(tokens.accessToken);

    const userData = await fetchMyProfile(tokens.accessToken);
    setUser(userData);
    setAuthed(true);
  };

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const tokens = await refresh();
        if (cancelled) return;

        setAccessToken(tokens.accessToken);

        const userData = await fetchMyProfile(tokens.accessToken);
        if (cancelled) return;

        setUser(userData);
        setAuthed(true);
      } catch {
        if (!cancelled) {
          setUser(null);
          setAuthed(false);
          setAccessToken(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = (userData: User, token?: string) => {
    setUser(userData);
    setAuthed(true);

    if (token) {
      setAccessToken(token);
    }
  };

  const logout = async () => {
    try {
      if (accessToken) {
        await fetch("/auth/logout", {
          method: "POST",
          credentials: "include",
          headers: {
            Authorization: "Bearer " + accessToken,
          },
        });
      }
    } catch {
      // nettoyer le cache local
    }

    setUser(null);
    setAuthed(false);
    setAccessToken(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authed,
        loading,
        accessToken,
        login,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans un AuthProvider");
  return context;
}