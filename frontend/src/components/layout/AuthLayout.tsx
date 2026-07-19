import type { ReactNode } from "react";
import { LegalFooter } from "../LegalFooter";

type AuthLayoutProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
};

export function AuthLayout({
	title,
	subtitle,
	children }: AuthLayoutProps): JSX.Element {
  return (
    <div className="flex h-screen flex-col items-center justify-center px-4">

      <div className="w-full max-w-md rounded-xl bg-secondary p-6 text-white">

        <h1 className="text-3xl font-bold text-primary-foreground text-center">{title}</h1>

        {subtitle ? <p className="mt-2 text-m text-secondary-foreground text-center">{subtitle}</p> : null}

        <div className="mt-6">{children}</div>

      </div>

      <LegalFooter />

    </div>
  );
}