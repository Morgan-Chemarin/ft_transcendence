import React from "react";
import { useNavigate } from "react-router-dom";

export function HomePage(): JSX.Element {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[calc(100vh-0px)] items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-3xl rounded-3xl bg-slate-900 p-10 text-center shadow-2xl">
        <h1 className="text-4xl font-bold text-white md:text-6xl">
          ft_transcendence
        </h1>

        <p className="mt-4 text-lg text-slate-300">
          Une plateforme de jeu simple pour se connecter, jouer et suivre son profil.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="rounded-xl bg-cyan-600 px-6 py-3 font-semibold text-white transition hover:bg-cyan-500"
          >
            Se connecter
          </button>

          <button
            type="button"
            onClick={() => navigate("/register")}
            className="rounded-xl bg-slate-700 px-6 py-3 font-semibold text-white transition hover:bg-slate-600"
          >
            S’inscrire
          </button>
        </div>
      </div>
    </div>
  );
}