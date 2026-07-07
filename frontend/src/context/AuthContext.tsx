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

type SessionSnapshot = {
  user: User;
  accessToken: string;
};

const AuthContext = createContext<AuthContextType | null>(null);

let bootstrapSessionPromise: Promise<SessionSnapshot> | null = null;

async function loadSessionFromCookie(): Promise<SessionSnapshot> {
  if (!bootstrapSessionPromise) {
    bootstrapSessionPromise = (async () => {
      const tokens = await refresh();
      const userData = await fetchMyProfile(tokens.accessToken);

      return {
        user: userData,
        accessToken: tokens.accessToken,
      };
    })().finally(() => {
      bootstrapSessionPromise = null;
    });
  }

  return bootstrapSessionPromise;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authed, setAuthed] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const applySession = (session: SessionSnapshot) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
    setAuthed(true);
  };

  const refreshSession = async () => {
    const session = await loadSessionFromCookie();
    applySession(session);
  };

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const session = await loadSessionFromCookie();
        if (cancelled) return;

        applySession(session);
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