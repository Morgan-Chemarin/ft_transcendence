import React, { createContext, useContext, useState, useEffect } from "react";
import { fetchMyProfile } from "../api/auth";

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
  login: (userData: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authed, setAuthed] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    fetchMyProfile()
      .then((userData) => {
        setUser(userData);
        setAuthed(true);
      })
      .catch(() => {
        setUser(null);
        setAuthed(false);
      })
      .finally(() => setLoading(false));
    // fetch /auth/refresh  
    (async () => {
      try {
        const refreshRes = await fetch('/auth/refresh', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
        });

        let accessToken: string | null = null;
        if (refreshRes.ok) {
          const json = await refreshRes.json();
          accessToken = json.accessToken;
        }

        if (accessToken) {
          const meRes = await fetch('/auth/me', {
            method: 'GET',
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (meRes.ok) {
            const json = await meRes.json();
            setUser(json.user ?? json);
            setAuthed(true);
            return;
          }
        }

        const userData = await fetchMyProfile();
        setUser(userData);
        setAuthed(true);
      } catch {
        setUser(null);
        setAuthed(false);
      } finally {
        setLoading(false);
      }
    })();
   }, []);

  const login = (userData: User) => {
    setUser(userData);
    setAuthed(true);
  };

  const logout = () => {
    setUser(null);
    setAuthed(false);
    // /auth/logout ?
  };

  return (
    <AuthContext.Provider value={{ user, authed, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// hook pour utiliser le context facilement
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth doit être utilisé dans un AuthProvider");
  return context;
}