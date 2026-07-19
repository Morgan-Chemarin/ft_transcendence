import React, { createContext, useContext, useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "./AuthContext";

interface SocketContextType {
  socket: Socket | null;
}

const SocketContext = createContext<SocketContextType | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { authed, accessToken, updateUser } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!authed || !accessToken) {
      setSocket(null);
      return;
    }

    // Same origin: nginx (prod) / Vite proxy (dev) forwards /socket.io to the
    // backend, so this becomes wss automatically over HTTPS.
    const s = io({
      auth: { token: accessToken }
    });

    s.on("connect", () => console.log("WebSocket connecté"));
    s.on("disconnect", () => console.log("WebSocket déconnecté"));
    // Keeps this user's other tabs/devices in sync after a username change
    // made from one of them (the tab that submitted the form updates itself
    // directly via the PATCH /users/me response).
    s.on("user_username_changed", (data: { userId: number; username: string }) => {
      updateUser({ username: data.username });
    });
    setSocket(s);

    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [authed, accessToken, updateUser]);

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