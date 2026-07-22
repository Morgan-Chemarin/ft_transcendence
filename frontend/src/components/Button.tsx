import React from "react";
import cn from "../lib/cn";

// on specifie les caracteristiques voulu pour notre bouton et on le genere dyna;iquement
export type ButtonVariant = "primary" | "ghost";

// ...rest permet de faire passer des arguements natif de button par Button
export function Button({
  children,
  className,
  variant = "primary",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const base = "rounded-xl px-6 py-3 font-semibold transition";
  const variants: Record<ButtonVariant, string> = {
    primary: "border-2 border-tavern-gold bg-tavern-ink text-tavern-cream hover:bg-tavern-gold hover:text-tavern-black",
    ghost: "bg-transparent text-tavern-gold",
  };
  return (
    <button className={cn(base, variants[variant], className)} {...rest}>
      {children}
    </button>
  );
}