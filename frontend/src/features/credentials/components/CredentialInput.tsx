import { useId, useState } from "react";

import {
  Eye,
  EyeOff,
  AlertCircle,
} from "lucide-react";

interface CredentialInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;

  placeholder?: string;
  description?: string;
  error?: string;

  type?: "text" | "email" | "password";

  required?: boolean;
  disabled?: boolean;
  maxLength?: number;
}

export default function CredentialInput({
  label,
  value,
  onChange,
  placeholder,
  description,
  error,
  type = "text",
  required = false,
  disabled = false,
  maxLength,
}: CredentialInputProps) {

  const id = useId();

  const [visible, setVisible] =
    useState(false);

  const isSecret =
    type === "password";

  const inputType =
    isSecret && visible
      ? "text"
      : type;

  return (
    <div className="space-y-2">

      <label
        htmlFor={id}
        className="block text-xs font-medium text-zinc-300"
      >

        {label}

        {required && (
          <span className="ml-1 text-violet-400">
            *
          </span>
        )}

      </label>

      <div className="relative">

        <input
          id={id}
          type={inputType}
          value={value}
          disabled={disabled}
          required={required}
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete={
            isSecret
              ? "new-password"
              : "off"
          }
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? `${id}-error`
              : description
                ? `${id}-description`
                : undefined
          }
          onChange={(event) =>
            onChange(event.target.value)
          }
          className={`w-full rounded-lg border bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200 outline-none transition-colors placeholder:text-zinc-600 disabled:opacity-50 ${
            error
              ? "border-red-500/60 focus:border-red-500"
              : "border-zinc-800 focus:border-violet-500"
          } ${
            isSecret
              ? "pr-11 font-mono"
              : ""
          }`}
        />

        {isSecret && (

          <button
            type="button"
            disabled={disabled}
            aria-label={
              visible
                ? "Hide secret"
                : "Show secret"
            }
            aria-pressed={visible}
            onClick={() =>
              setVisible((previous) => !previous)
            }
            className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 transition-colors hover:text-zinc-200 disabled:opacity-50"
          >

            {visible
              ? <EyeOff size={16} />
              : <Eye size={16} />}

          </button>

        )}

      </div>

      {description && (

        <p
          id={`${id}-description`}
          className="text-[11px] leading-relaxed text-zinc-500"
        >
          {description}
        </p>

      )}

      {error && (

        <p
          id={`${id}-error`}
          className="flex items-start gap-1.5 text-[11px] text-red-400"
        >

          <AlertCircle
            size={12}
            className="mt-0.5 shrink-0"
          />

          {error}

        </p>

      )}

    </div>
  );
}