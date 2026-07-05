import { useNavigate } from "react-router-dom";

export function HomePage(): JSX.Element {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col h-screen items-center justify-center px-4">
        <h1 className="font-bold text-primary-foreground ">
          TRANSCENDENCE
        </h1>

        <p className="mt-4 text-4xl text-white font-bold text-center">
          Play beyond <br />the <span className="text-primary-foreground">Blindspot</span>
        </p>

        <div className="mt-8 flex flex-col flex-wrap justify-center gap-4 sm:flex-row">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="rounded-xl border-2 border-primary-foreground bg-secondary px-6 py-3 font-semibold text-white transition hover:bg-primary-foreground hover:text-primary"
          >
            Se connecter
          </button>

          <button
            type="button"
            onClick={() => navigate("/register")}
            className="rounded-xl border-2 border-primary-foreground bg-secondary px-6 py-3 font-semibold text-white transition hover:bg-primary-foreground hover:text-primary"
          >
            S’inscrire
          </button>
        </div>
    </div>
  );
}