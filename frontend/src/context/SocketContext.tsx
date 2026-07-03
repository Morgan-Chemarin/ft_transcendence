import React, { createContext, useContext, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "./AuthContext";

interface SocketContextType {
  socket: Socket | null;
}

const SocketContext = createContext<SocketContextType | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { authed } = useAuth();
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (authed) {
      const token = localStorage.getItem("accessToken");
      if (!token) return;

      socketRef.current = io("http://localhost:3000", {
        auth: { token },
      });

      socketRef.current.on("connect", () => console.log("✅ WebSocket connecté !"));
      socketRef.current.on("disconnect", () => console.log("🔴 WebSocket déconnecté"));
    } else {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    }

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, [authed]);

  return (
    <SocketContext.Provider value={{ socket: socketRef.current }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) throw new Error("useSocket doit être utilisé dans un SocketProvider");
  return context;
}