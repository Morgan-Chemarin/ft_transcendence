import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "./AuthContext";

interface SocketContextType {
  socket: Socket | null;
}

const SocketContext = createContext<SocketContextType | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { authed, accessToken } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null); 

  useEffect(() => {
    if (!authed || !accessToken) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocket(null);
      return;
    }

    // Same origin: nginx (prod) / Vite proxy (dev) forwards /socket.io to the
    // backend, so this becomes wss automatically over HTTPS.
    socketRef.current = io({
      auth: { token: accessToken }
    });

    setSocket(socketRef.current);

    socketRef.current.on("connect", () => console.log("WebSocket connecté"));
    socketRef.current.on("disconnect", () => console.log("WebSocket déconnecté"));

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocket(null);
    };
  }, [authed, accessToken]);

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) throw new Error("useSocket doit être utilisé dans un SocketProvider");
  return context;
}