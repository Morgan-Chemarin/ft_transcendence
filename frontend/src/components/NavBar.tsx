import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";

interface NavBarProps {
  username: string | null;
  onLogout: () => void;
}

export const NavBar: React.FC<NavBarProps> = ({ username, onLogout }: NavBarProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const navLinkStyle = ({ isActive }: { isActive: boolean }) =>
    `px-10 py-4 rounded-xl border-2 text-xl font-semibold tracking-wide transition-all duration-200 ${
      isActive
        ? "border-primary-foreground bg-primary-foreground text-primary"
        : "border-primary-foreground bg-[#171628] text-primary-foreground hover:bg-primary-foreground hover:text-primary"
    }`;

  
  return (
    <nav className="bg-primary text-primary-foreground border-b border-slate-900 px-4 sm:px-6 lg:px-10 py-8 shadow-md relative z-50">
      <div className="grid grid-cols-3 items-center w-full mx-auto">

        {/* gauche */}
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

          <Link to="/" className="flex items-center gap-5 group" onClick={() => setIsOpen(false)}>
            <div className="w-16 h-16 bg-primary-foreground rounded-xl shadow-[0_0_14px_rgba(124,58,237,0.55)]"></div>
            <div className="flex flex-col leading-none">
              <span className="text-white font-bold tracking-wider text-4xl">BLINDSPOT</span>
              <span className="text-primary-foreground font-semibold tracking-[0.35em] text-m mt-1">
                BEYOND THE BOARD
              </span>
            </div>
          </Link>
        </div>

        {/* centre */}
        <div className="hidden md:flex items-center justify-center gap-6">
          <NavLink to="/dashboard" className={navLinkStyle}>Home</NavLink>
          <NavLink to="/game" className={navLinkStyle}>Play</NavLink>
          <NavLink to="/leaderboard" className={navLinkStyle}>Classement</NavLink>
        </div>

        {/* droite */}
        <div className="hidden md:flex items-center justify-end gap-8">
          <div className="flex items-center gap-5">
            <Link to="/profile" className="flex items-center gap-4 group">
              <div className="w-12 h-12 rounded-full bg-[#1e1b4b] border-2 border-[#4f46e5] flex items-center justify-center text-[#a78bfa] text-base font-bold group-hover:bg-[#4f46e5] group-hover:text-white transition">
                42
              </div>
              <span className="text-gray-300 group-hover:text-white text-lg font-medium transition">
                {username}
              </span>
            </Link>

            <button
              onClick={onLogout}
              className="text-base text-gray-400 hover:text-red-400 transition px-5 py-3 rounded-lg border border-slate-800"
            >
              Déconnexion
            </button>
          </div>
        </div>
      </div>

      {/* navbar mobile*/}
      {isOpen && (
        <div className="md:hidden mt-8 space-y-4 pb-4 border-t border-slate-900 pt-5 flex flex-col items-stretch">
          <NavLink to="/" onClick={() => setIsOpen(false)} className="text-center py-4 text-lg text-gray-400 hover:text-white border border-slate-800 rounded-xl">
            Home
          </NavLink>
          <NavLink to="/game" onClick={() => setIsOpen(false)} className="text-center py-4 text-lg text-gray-400 hover:text-white border border-slate-800 rounded-xl">
            Play
          </NavLink>
          <NavLink to="/leaderboard" onClick={() => setIsOpen(false)} className="text-center py-4 text-lg text-gray-400 hover:text-white border border-slate-800 rounded-xl">
            Classement
          </NavLink>

          {username ? (
            <div className="pt-4 flex flex-col items-center border-t border-slate-900 mt-3 space-y-4">
              <Link to="/profile" onClick={() => setIsOpen(false)} className="flex items-center gap-3 py-3">
                <div className="w-10 h-10 rounded-full bg-[#1e1b4b] border border-[#4f46e5] flex items-center justify-center text-[#a78bfa] text-sm font-bold">
                  42
                </div>
                <span className="text-white text-lg">{username}</span>
              </Link>
              <button
                onClick={() => {
                  onLogout();
                  setIsOpen(false);
                }}
                className="w-full text-center bg-red-950/40 text-red-400 border border-red-900 py-3 rounded-xl text-base"
              >
                Déconnexion
              </button>
            </div>
          ) : (
            <NavLink
              to="/login"
              onClick={() => setIsOpen(false)}
              className="w-full text-center bg-[#4f46e5] py-3 rounded-xl text-base font-medium text-white mt-2"
            >
              Connexion
            </NavLink>
          )}
        </div>
      )}
    </nav>
  );
}