import React from "react";

// Navigation bar shown once logged in (token present).
// Placeholder: navigation via callback, no real URL (see App.tsx).
type Dest = "game" | "profile" | "bot-training";

interface NavBarProps {
  current: Dest;
  username: string | null;
  onNavigate: (dest: Dest) => void;
  onLogout: () => void;
}

export function NavBar({
  current,
  username,
  onNavigate,
  onLogout,
}: NavBarProps): JSX.Element {
  return (
    <nav style={navStyle}>
      <span style={brandStyle}>ft_transcendence</span>

      <div style={linksStyle}>
        <button onClick={() => onNavigate("game")} style={linkStyle(current === "game")}>
          Play
        </button>
        <button
          onClick={() => onNavigate("profile")}
          style={linkStyle(current === "profile")}
        >
          Profile
        </button>
        <button
          onClick={() => onNavigate("bot-training")}
          style={linkStyle(current === "bot-training")}
        >
          Bot Training
        </button>
      </div>

      <div style={rightStyle}>
        {username && <span style={userStyle}>{username}</span>}
        <button onClick={onLogout} style={logoutStyle}>
          Log out
        </button>
      </div>
    </nav>
  );
}

const navStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 16,
  padding: "10px 20px",
  background: "#242424",
  borderBottom: "1px solid #333",
  color: "#fff",
};

const brandStyle: React.CSSProperties = {
  fontWeight: 700,
};

const linksStyle: React.CSSProperties = {
  display: "flex",
  gap: 8,
};

const linkStyle = (active: boolean): React.CSSProperties => ({
  background: "transparent",
  border: "none",
  color: active ? "#fff" : "#9aa0ff",
  borderBottom: active ? "2px solid #646cff" : "2px solid transparent",
  padding: "4px 6px",
  cursor: "pointer",
  fontSize: 14,
});

const rightStyle: React.CSSProperties = {
  marginLeft: "auto",
  display: "flex",
  alignItems: "center",
  gap: 12,
};

const userStyle: React.CSSProperties = {
  color: "#aaa",
  fontSize: 14,
};

const logoutStyle: React.CSSProperties = {
  background: "transparent",
  color: "#fff",
  border: "1px solid #555",
  borderRadius: 6,
  padding: "6px 12px",
  cursor: "pointer",
  fontSize: 14,
};
