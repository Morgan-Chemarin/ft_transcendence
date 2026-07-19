import React from "react";
import { Link } from "react-router-dom";

// Shared frame + typographic helpers for the legal pages (/privacy, /terms).
// Kept in sync by hand with docs/legal/*.md, which stay the canonical source.
export function LegalLayout({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}): JSX.Element {
  return (
    <div className="flex min-h-screen flex-col text-secondary-foreground">
      <header className="border-b border-white/10 px-4 py-6 sm:px-8">
        <Link to="/" className="inline-flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-primary-foreground shadow-[0_0_14px_rgba(127,119,221,0.55)]" />
          <span className="text-2xl font-bold tracking-wider text-white">BLINDSPOT</span>
        </Link>
      </header>

      <main className="flex-1 px-4 py-10 sm:px-8">
        <article className="mx-auto w-full max-w-3xl">
          <h1 className="text-3xl font-bold text-white sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-white/50">Last updated: {updated}</p>

          <div className="mt-8 space-y-4 text-base leading-relaxed text-white/80">
            {children}
          </div>

          <div className="mt-12">
            <Link to="/" className="text-primary-foreground hover:underline">
              ← Back to Blindspot
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}

export function H2({ children }: { children: React.ReactNode }): JSX.Element {
  return <h2 className="pt-6 text-xl font-semibold text-white">{children}</h2>;
}

export function P({ children }: { children: React.ReactNode }): JSX.Element {
  return <p>{children}</p>;
}

export function UL({ children }: { children: React.ReactNode }): JSX.Element {
  return <ul className="list-disc space-y-1 pl-6 marker:text-primary-foreground">{children}</ul>;
}

export function Strong({ children }: { children: React.ReactNode }): JSX.Element {
  return <strong className="font-semibold text-white">{children}</strong>;
}

export function Code({ children }: { children: React.ReactNode }): JSX.Element {
  return (
    <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-sm text-primary-foreground">
      {children}
    </code>
  );
}
