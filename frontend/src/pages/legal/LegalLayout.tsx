import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { LegalFooter } from "../../components/LegalFooter";

export const CONTACT_EMAIL = "beyond.the.board@mail.com";
export const CAMPUS = "Lyon";

type LegalLayoutProps = {
  title: string;
  intro: ReactNode;
  children: ReactNode;
};

export function LegalLayout({
  title,
  intro,
  children,
}: LegalLayoutProps): JSX.Element {
  return (
    <div className="min-h-screen text-white">
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
        <Link
          to="/"
          className="text-sm text-secondary-foreground transition hover:text-primary-foreground"
        >
          &larr; Back
        </Link>

        <h1 className="mt-6 text-3xl font-bold text-primary-foreground">
          {title}
        </h1>

        <div className="mt-4 space-y-4 text-secondary-foreground">{intro}</div>

        <div className="mt-8 space-y-8">{children}</div>

        <div className="mt-12 border-t border-slate-800 pt-6">
          <LegalFooter />
        </div>
      </div>
    </div>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      <div className="space-y-4 text-secondary-foreground">{children}</div>
    </section>
  );
}

export function P({ children }: { children: ReactNode }): JSX.Element {
  return <p className="leading-relaxed">{children}</p>;
}

export function Lead({ children }: { children: ReactNode }): JSX.Element {
  return <p className="font-semibold text-white">{children}</p>;
}

export function List({ children }: { children: ReactNode }): JSX.Element {
  return (
    <ul className="list-disc space-y-2 pl-5 leading-relaxed">{children}</ul>
  );
}

export function Code({ children }: { children: ReactNode }): JSX.Element {
  return (
    <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-sm text-primary-foreground">
      {children}
    </code>
  );
}
