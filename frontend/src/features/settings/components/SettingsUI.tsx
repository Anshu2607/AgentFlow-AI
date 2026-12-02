import { useId } from "react";

import type {
  ReactNode,
  ButtonHTMLAttributes,
  InputHTMLAttributes,
} from "react";

import {
  Loader2,
  AlertCircle,
  CheckCircle2,
  Info,
  X,
  RotateCcw,
  Save,
} from "lucide-react";

// ==========================================
// SHARED STYLES
// ==========================================

export const settingsInputClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600 outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10 disabled:cursor-not-allowed disabled:opacity-50";

export const settingsSelectClass =
  settingsInputClass;

export const settingsTextareaClass =
  `${settingsInputClass} min-h-[100px] resize-y`;

// ==========================================
// SETTINGS CARD
// ==========================================

interface SettingsCardProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

export function SettingsCard({
  title,
  description,
  icon,
  action,
  children,
  footer,
}: SettingsCardProps) {
  return (
    <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 p-5">

        <div className="flex min-w-0 items-start gap-3">

          {icon && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-400">
              {icon}
            </div>
          )}

          <div className="min-w-0">

            <h2 className="text-base font-semibold text-zinc-100">
              {title}
            </h2>

            {description && (
              <p className="mt-1 text-sm leading-relaxed text-zinc-500">
                {description}
              </p>
            )}

          </div>

        </div>

        {action}

      </header>

      <div className="space-y-5 p-5">
        {children}
      </div>

      {footer && (
        <footer className="border-t border-zinc-800 bg-zinc-950/20 px-5 py-4">
          {footer}
        </footer>
      )}

    </section>
  );
}

// ==========================================
// SETTINGS FIELD
// ==========================================

interface SettingsFieldProps {
  label: string;
  description?: string;
  error?: string;
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
}

export function SettingsField({
  label,
  description,
  error,
  htmlFor,
  required,
  children,
}: SettingsFieldProps) {
  return (
    <div className="space-y-2">

      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-zinc-300"
      >
        {label}

        {required && (
          <span className="ml-1 text-violet-400">
            *
          </span>
        )}
      </label>

      {children}

      {error ? (
        <p className="text-xs text-red-400">
          {error}
        </p>
      ) : description ? (
        <p className="text-xs leading-relaxed text-zinc-500">
          {description}
        </p>
      ) : null}

    </div>
  );
}

// ==========================================
// SETTINGS INPUT
// ==========================================

export function SettingsInput({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`${settingsInputClass} ${className}`}
    />
  );
}

// ==========================================
// SETTINGS BUTTON
// ==========================================

interface SettingsButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
  loading?: boolean;
  icon?: ReactNode;
}

export function SettingsButton({
  variant = "primary",
  loading = false,
  icon,
  children,
  disabled,
  className = "",
  type = "button",
  ...props
}: SettingsButtonProps) {

  const variants = {
    primary:
      "bg-violet-600 text-white hover:bg-violet-500",

    secondary:
      "border border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800",

    danger:
      "border border-red-500/20 bg-red-500/10 text-red-400 hover:bg-red-500/20",
  };

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
    >

      {loading ? (
        <Loader2
          size={16}
          className="animate-spin"
        />
      ) : icon}

      {children}

    </button>
  );
}

// ==========================================
// SETTINGS TOGGLE
// ==========================================

interface SettingsToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function SettingsToggle({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: SettingsToggleProps) {

  const labelId = useId();
  const descriptionId = useId();

  return (
    <div className="flex items-center justify-between gap-5 rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

      <div className="min-w-0">

        <p
          id={labelId}
          className="text-sm font-medium text-zinc-200"
        >
          {label}
        </p>

        {description && (
          <p
            id={descriptionId}
            className="mt-1 text-xs leading-relaxed text-zinc-500"
          >
            {description}
          </p>
        )}

      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={
          description
            ? descriptionId
            : undefined
        }
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-50 ${
          checked
            ? "bg-violet-600"
            : "bg-zinc-700"
        }`}
      >

        <span
          className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
            checked
              ? "translate-x-5"
              : "translate-x-0"
          }`}
        />

      </button>

    </div>
  );
}

// ==========================================
// SETTINGS ALERT
// ==========================================

interface SettingsAlertProps {
  type?: "success" | "error" | "warning" | "info";
  message: string;
  onDismiss?: () => void;
}

export function SettingsAlert({
  type = "info",
  message,
  onDismiss,
}: SettingsAlertProps) {

  const styles = {
    success:
      "border-emerald-500/20 bg-emerald-500/5 text-emerald-400",

    error:
      "border-red-500/20 bg-red-500/5 text-red-400",

    warning:
      "border-amber-500/20 bg-amber-500/5 text-amber-400",

    info:
      "border-sky-500/20 bg-sky-500/5 text-sky-400",
  };

  const Icon =
    type === "success"
      ? CheckCircle2
      : type === "error" || type === "warning"
        ? AlertCircle
        : Info;

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-lg border p-3.5 ${styles[type]}`}
    >

      <Icon
        size={17}
        className="mt-0.5 shrink-0"
      />

      <p className="flex-1 break-words text-sm leading-relaxed">
        {message}
      </p>

      {onDismiss && (
        <button
          type="button"
          aria-label="Dismiss message"
          onClick={onDismiss}
          className="rounded p-1 opacity-70 hover:opacity-100"
        >
          <X size={15} />
        </button>
      )}

    </div>
  );
}

// ==========================================
// SETTINGS FORM ACTIONS
// ==========================================

interface SettingsFormActionsProps {
  isDirty: boolean;
  isSaving?: boolean;
  disabled?: boolean;
  saveLabel?: string;
  onSave: () => void;
  onDiscard: () => void;
}

export function SettingsFormActions({
  isDirty,
  isSaving = false,
  disabled = false,
  saveLabel = "Save changes",
  onSave,
  onDiscard,
}: SettingsFormActionsProps) {

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">

      <p className="text-xs text-zinc-500">

        {isSaving
          ? "Saving your changes..."
          : isDirty
            ? "You have unsaved changes."
            : "All changes are saved."}

      </p>

      <div className="flex flex-wrap items-center gap-2">

        <SettingsButton
          variant="secondary"
          disabled={
            !isDirty ||
            isSaving ||
            disabled
          }
          icon={<RotateCcw size={15} />}
          onClick={onDiscard}
        >
          Discard
        </SettingsButton>

        <SettingsButton
          loading={isSaving}
          disabled={!isDirty || disabled}
          icon={<Save size={15} />}
          onClick={onSave}
        >
          {saveLabel}
        </SettingsButton>

      </div>

    </div>
  );
}

// ==========================================
// SETTINGS LOADING SKELETON
// ==========================================

export function SettingsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading settings"
      className="space-y-5"
    >

      {[1, 2, 3].map((item) => (

        <div
          key={item}
          className="animate-pulse space-y-5 rounded-xl border border-zinc-800 bg-zinc-900/40 p-5"
        >

          <div className="flex items-center gap-3">

            <div className="h-10 w-10 rounded-lg bg-zinc-800" />

            <div className="flex-1 space-y-2">

              <div className="h-4 w-40 rounded bg-zinc-800" />

              <div className="h-3 w-56 max-w-full rounded bg-zinc-800/70" />

            </div>

          </div>

          <div className="h-10 rounded-lg bg-zinc-800/60" />

          <div className="h-10 rounded-lg bg-zinc-800/60" />

        </div>

      ))}

    </div>
  );
}