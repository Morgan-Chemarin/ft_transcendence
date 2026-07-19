import React, { useState } from "react";
import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useGame } from "../context/GameContext";

interface NavBarProps {
  username: string | null;
  userId: string | null;
  onLogout: () => void;
}

export const NavBar: React.FC<NavBarProps> = ({ username, userId, onLogout }: NavBarProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const { activeGame } = useGame();
  const navigate = useNavigate();
  const location = useLocation();

  const handleReconnect = () => {
    if (!activeGame)
      return;
    navigate(`/game/${activeGame.gameId}`, { state: { whiteId: activeGame.whiteId } });
    setIsOpen(false);
  };

  const isOnGame = location.pathname.startsWith("/game");

  const navLinkStyle = ({ isActive }: { isActive: boolean }) =>
    `px-6 py-2 rounded-xl border-2 text-base font-semibold tracking-wide transition-all duration-200 ${
      isActive
        ? "border-primary-foreground bg-primary-foreground text-primary"
        : "border-primary-foreground bg-[#171628] text-primary-foreground hover:bg-primary-foreground hover:text-primary"
    }`;

  const mobileNavLinkStyle = ({ isActive }: { isActive: boolean }) =>
  `text-center py-4 text-lg border rounded-xl ${
    isActive
      ? "border-primary-foreground bg-primary-foreground text-primary"
      : "border-slate-800 text-gray-400 hover:text-white"
  }`;
  
  return (
    <nav className="bg-primary text-primary-foreground border-b border-slate-900 px-4 sm:px-6 lg:px-10 py-3 shadow-md z-50 relative">
      <div className="relative grid grid-cols-3 items-center w-full mx-auto">

        {/* gauche bouton burger ( mobile ) / logo ( desktop ) */}
        <div className="flex items-center gap-6">
          <div className="md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="p-3 text-gray-400 hover:text-white focus:outline-none"
            >
              <svg className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {isOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>

          <Link to="/" className="hidden md:flex items-center gap-5 group" onClick={() => setIsOpen(false)}>
            <div className="w-10 h-10 flex-shrink-0 bg-primary-foreground rounded-xl shadow-[0_0_14px_rgba(124,58,237,0.55)]"></div>
            <div className="flex flex-col leading-none">
              <span className="text-white font-bold tracking-[0.10em] text-2xl">BLINDSPOT</span>
              <span className="text-primary-foreground font-semibold tracking-[0.20em] text-s mt-1">
                BEYOND THE BOARD
              </span>
            </div>
          </Link>
        </div>

         {/* logo ( mobile ): absolute donc pas compressé */}
        <Link
          to="/"
          className="md:hidden absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-3"
          onClick={() => setIsOpen(false)}
        >
          <div className="w-10 h-10 flex-shrink-0 bg-primary-foreground rounded-xl shadow-[0_0_14px_rgba(124,58,237,0.55)]"></div>
          <div className="flex flex-col leading-none">
            <span className="text-white font-bold tracking-[0.08em] text-lg">BLINDSPOT</span>
            <span className="text-primary-foreground font-semibold tracking-[0.15em] text-[10px] mt-1">
              BEYOND THE BOARD
            </span>
          </div>
        </Link>

        {/* centre ( desktop ) */}
        <div className="hidden md:flex items-center justify-center gap-6">
          <NavLink to="/dashboard" className={navLinkStyle}>Home</NavLink>
          <button
            type="button"
            onClick={handleReconnect}
            disabled={!activeGame}
            className={`${navLinkStyle({ isActive: isOnGame })} disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-gray-400`}
          > 
            Reconnect
          </button>
        </div>

        {/* droite ( desktop ) */}
        <div className="hidden md:flex items-center justify-end gap-8">
          <div className="flex items-center gap-5">
            <Link to="/profile" className="flex items-center gap-4 group">
              
              {userId ? (
                <img 
                  src={`/users/${userId}/avatar`} 
                  alt="Avatar" 
                  className="w-12 h-12 rounded-full object-cover transition bg-[#111]"
                  onError={(e) => { e.currentTarget.style.display = 'none' }} // Cache l'image si elle n'existe pas
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#1e1b4b] border-2 border-[#4f46e5] flex items-center justify-center text-[#a78bfa] text-base font-bold">
                  {username ? username.charAt(0).toUpperCase() : "?"}
                </div>
              )}

              <span className="text-gray-300 group-hover:text-white text-lg font-medium transition">
                {username}
              </span>

            </Link>

            <button
              onClick={onLogout}
              className="text-base text-gray-400 hover:text-red-400 transition px-5 py-3 rounded-lg border border-slate-800"
            >
              Log out
            </button>
          </div>
        </div>
      </div>

      {/* navbar mobile*/}
      {isOpen && (
        <div className="md:hidden mt-8 space-y-4 pb-4 border-t border-slate-900 pt-5 flex flex-col items-stretch">
          <NavLink to="/dashboard" onClick={() => setIsOpen(false)} className={mobileNavLinkStyle}>
            Home
          </NavLink>
          
          <button
            type="button"
            onClick={handleReconnect}
            disabled={!activeGame}
            className={`${mobileNavLinkStyle({ isActive: isOnGame })} disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-gray-400`}
          > 
            Reconnect
          </button>

          {username ? (
            <div className="pt-4 flex flex-col items-center border-t border-slate-900 mt-3 space-y-4">
              <Link to="/profile" onClick={() => setIsOpen(false)} className="flex items-center gap-3 py-3">
                
                {userId ? (
                  <img 
                    src={`/users/${userId}/avatar`} 
                    alt="Avatar" 
                    className="w-10 h-10 rounded-full object-cover"
                    onError={(e) => { e.currentTarget.style.display = 'none' }}
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-[#1e1b4b] border border-[#4f46e5] flex items-center justify-center text-[#a78bfa] text-sm font-bold">
                    {username ? username.charAt(0).toUpperCase() : "?"}
                  </div>
                )}

                <span className="text-white text-lg">{username}</span>
              
              </Link>
              <button
                onClick={() => {
                  onLogout();
                  setIsOpen(false);
                }}
                className="w-full text-center bg-red-950/40 text-red-400 border border-red-900 py-3 rounded-xl text-base"
              >
                Log out
              </button>
            </div>
          ) : (
            <NavLink
              to="/login"
              onClick={() => setIsOpen(false)}
              className="w-full text-center bg-[#4f46e5] py-3 rounded-xl text-base font-medium text-white mt-2"
            >
              Log in
            </NavLink>
          )}
        </div>
      )}
    </nav>
  );
}
