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