import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";

interface NavBarProps {
  username: string | null;
  onLogout: () => void;
}

export const NavBar: React.FC<NavBarProps> = ({ username, onLogout }: NavBarProps) => {
  const [isOpen, setIsOpen] = useState(false); // Pour le menu mobile

  return (
    <nav className="bg-slate-800 border-b border-slate-700 px-4 py-3">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        
        {/* LOGO */}
        <Link to="/game" className="text-xl font-bold tracking-wider" onClick={() => setIsOpen(false)}>
          TRANSCENDENCE
        </Link>

        {/* BOUTON BURGER (Visible UNIQUEMENT sur mobile/tablette) */}
        <div className="md:hidden">
          <button onClick={() => setIsOpen(!isOpen)} className="text-gray-300 hover:text-white focus:outline-none">
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {isOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* MENU ORDINATEUR (Caché sur mobile `hidden`, affiché en flex dès l'écran `md:flex`) */}
        <div className="hidden md:flex items-center space-x-6">
          <NavLink to="/game" className={({ isActive }) => isActive ? "text-blue-500 font-semibold" : "text-gray-300"}>Jouer</NavLink>
          <NavLink to="/bot-training" className={({ isActive }) => isActive ? "text-blue-500 font-semibold" : "text-gray-300"}>Entraînement Bot</NavLink>
          
          {username ? (
            <div className="flex items-center space-x-4">
              <NavLink to="/profile" className="text-sm bg-slate-700 px-3 py-1 rounded-full">👤 {username}</NavLink>
              <button onClick={onLogout} className="bg-red-600 hover:bg-red-500 px-3 py-1 rounded transition">Déconnexion</button>
            </div>
          ) : (
            <NavLink to="/login" className="bg-blue-600 hover:bg-blue-500 px-4 py-1 rounded transition text-white">Connexion</NavLink>
          )}


        </div>
      </div>

      {/* MENU MOBILE DEROULANT (S'affiche uniquement si isOpen est vrai ET sur petit écran) */}
      {isOpen && (
        <div className="md:hidden mt-3 space-y-2 pb-2 border-t border-slate-700 pt-2 flex flex-col">
          <NavLink to="/game" onClick={() => setIsOpen(false)} className="text-left py-2 text-gray-300 hover:text-white">Jouer</NavLink>
          <NavLink to="/bot-training" onClick={() => setIsOpen(false)} className="text-left py-2 text-gray-300 hover:text-white">Entraînement Bot</NavLink>
          {username ? (
            <>
              <NavLink to="/profile" onClick={() => setIsOpen(false)} className="text-left py-2 text-blue-400">Mon Profil ({username})</NavLink>
              <button onClick={() => { onLogout(); setIsOpen(false); }} className="w-full text-center bg-red-600 py-2 rounded mt-2">Déconnexion</button>
            </>
          ) : (
            <NavLink to="/login" onClick={() => setIsOpen(false)} className="w-full text-center bg-blue-600 py-2 rounded mt-2">Connexion</NavLink>
          )}
        </div>
      )}
    </nav>
  );
}