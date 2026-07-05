import { useNavigate } from "react-router-dom";

export function HomePage(): JSX.Element {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col h-screen items-center justify-center bg-primary px-4">
        <h1 className="font-bold text-primary-foreground md:text-6xl ">
          TRANSCENDENCE
        </h1>

        <p className="mt-4 text-4xl text-white font-bold text-center">
          Play beyond <br />the <span className="text-primary-foreground">Blindspot</span>
        </p>

        <div className="mt-8 flex flex-col flex-wrap justify-center gap-4 sm:flex-row">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="rounded-xl border border-primary bg-secondary px-6 py-3 font-semibold text-white transition hover:bg-cyan-500"          >
            Se connecter
          </button>

          <button
            type="button"
            onClick={() => navigate("/register")}
            className="rounded-xl bg-secondary px-6 py-3 font-semibold text-white transition hover:bg-slate-600"
          >
            S’inscrire
          </button>
        </div>
    </div>
  );
}