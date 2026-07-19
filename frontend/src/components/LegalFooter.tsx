import { Link } from "react-router-dom";

export function LegalFooter(): JSX.Element {
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-3 text-xs text-secondary-foreground/70">
      <span>Blindspot &mdash; 42 student project</span>
      <Link to="/privacy" className="transition hover:text-primary-foreground">
        Privacy Policy
      </Link>
      <Link to="/terms" className="transition hover:text-primary-foreground">
        Terms of Service
      </Link>
    </footer>
  );
}
