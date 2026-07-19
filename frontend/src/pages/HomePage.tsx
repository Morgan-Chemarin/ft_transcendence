import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button"
import { LegalFooter } from "../components/LegalFooter";

export function HomePage(): JSX.Element {
  const navigate = useNavigate();

  return (
    <div className="relative flex flex-col h-screen items-center justify-center px-4">
        <h1 className="font-bold text-2xl text-primary-foreground ">
          TRANSCENDENCE
        </h1>

        <p className="mt-4 text-4xl text-white font-bold text-center">
          Play beyond <br />the <span className="text-primary-foreground">Blindspot</span>
        </p>

        <div className="mt-8 flex flex-col flex-wrap justify-center gap-4 sm:flex-row">
          <Button onClick={() => navigate("/login")}>Se connecter</Button>
          <Button onClick={() => navigate("/register")}>S'inscrire</Button>
        </div>

        <div className="absolute inset-x-0 bottom-0">
          <LegalFooter />
        </div>
    </div>
  );
}