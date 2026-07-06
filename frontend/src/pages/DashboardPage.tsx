import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function DashboardPage(): JSX.Element {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <section className="rounded-2xl bg-slate-800 p-8 shadow-lg">
        <h1 className="text-3xl font-bold text-white">
          Dashboard
        </h1>
        <p className="mt-2 text-slate-300">
          Bienvenue {user?.username ? `, ${user.username}` : ""}.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate("/game")}
          className="rounded-xl bg-cyan-600 px-4 py-3 font-semibold text-white transition hover:bg-cyan-500"
        >
          Jouer
        </button>

        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="rounded-xl bg-slate-700 px-4 py-3 font-semibold text-white transition hover:bg-slate-600"
        >
          Profil
        </button>

        <button
          type="button"
          onClick={() => navigate("/bot-training")}
          className="rounded-xl bg-slate-700 px-4 py-3 font-semibold text-white transition hover:bg-slate-600"
        >
          Bot training
        </button>
      </section>
    </div>
  );
}