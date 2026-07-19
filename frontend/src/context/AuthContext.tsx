import React, { createContext, useCallback, useContext, useState } from "react";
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
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  updateUser: (data: Partial<User>) => void;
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
  const [loading, setLoading] = useState<boolean>(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const clearSession = useCallback(() => {
    setUser(null);
    setAuthed(false);
    setAccessToken(null);
  }, []);

  const applySession = useCallback((session: SessionSnapshot) => {
    setAccessToken(session.accessToken);
    setUser(session.user);
    setAuthed(true);
  }, []);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const session = await loadSessionFromCookie();
      applySession(session);
    } catch (e) {
      clearSession();
      throw e;
    } finally {
      setLoading(false);
    }
  }, [applySession, clearSession]);

  const login = useCallback((userData: User, token?: string) => {
    setUser(userData);
    setAuthed(true);
    if (token) setAccessToken(token);
  }, []);

  const logout = useCallback(async () => {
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

    } finally {
      clearSession();
    }
  }, [accessToken, clearSession]);

  const updateUser = useCallback((data: Partial<User>) => {
    setUser((prevUser) => prevUser ? { ...prevUser, ...data } : prevUser);
  }, []);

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
        updateUser,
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