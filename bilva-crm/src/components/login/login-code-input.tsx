"use client";

import { OTPInput, REGEXP_ONLY_DIGITS, type SlotProps } from "input-otp";
import { cn } from "@/lib/utils";

type LoginCodeInputProps = {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
};

function Slot({ char, isActive, hasFakeCaret }: SlotProps) {
  return (
    <div className={cn("bilva-login-code-slot", isActive && "is-active", char && "is-filled")}>
      {char ?? (hasFakeCaret ? <span className="bilva-login-code-caret" /> : <span aria-hidden="true">—</span>)}
    </div>
  );
}

export function LoginCodeInput({
  id,
  label,
  hint,
  value,
  onChange,
  onComplete,
  disabled,
  autoFocus,
}: LoginCodeInputProps) {
  const hintId = `${id}-hint`;
  return (
    <div>
      <label className="bilva-login-lbl" htmlFor={id}>
        {label}
      </label>
      <OTPInput
        id={id}
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        inputMode="numeric"
        autoComplete="one-time-code"
        value={value}
        onChange={onChange}
        onComplete={onComplete}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-describedby={hintId}
        containerClassName="bilva-login-code"
        render={({ slots }) => (
          <>
            {slots.map((slot, index) => (
              <Slot key={index} {...slot} />
            ))}
          </>
        )}
      />
      <p id={hintId} className="bilva-login-hint">
        {hint}
      </p>
    </div>
  );
}
