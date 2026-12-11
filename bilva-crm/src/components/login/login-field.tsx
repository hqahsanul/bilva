import type { InputHTMLAttributes, ReactNode } from "react";

type LoginFieldProps = {
  id: string;
  label: string;
  trailing?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className">;

export function LoginField({ id, label, trailing, type = "text", ...props }: LoginFieldProps) {
  return (
    <div>
      <label className="bilva-login-lbl" htmlFor={id}>
        {label}
      </label>
      <div className="bilva-login-field">
        <input id={id} type={type} {...props} />
        {trailing}
      </div>
    </div>
  );
}
