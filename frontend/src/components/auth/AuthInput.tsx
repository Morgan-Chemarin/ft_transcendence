import type { InputHTMLAttributes } from "react";
import cn from "../../lib/cn";

type AuthInputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
};

export function AuthInput({
  label,
  id,
  name,
  className,
  ...props
}: AuthInputProps): JSX.Element {
  const inputId = id ?? name;

  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block text-sm text-secondary-foreground">
        {label}
      </label>
      <input
        id={inputId}
        name={name}
        className={cn(
			`w-full rounded-md border border-secondary-foreground/30 bg-primary px-3 py-2 text-white outline-none focus:border-primary-foreground`,
			className)
		}
        {...props}
      />
    </div>
  );
}