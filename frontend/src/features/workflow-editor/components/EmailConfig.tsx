import {
  Mail,
  ShieldCheck,
  Info,
  Braces,
} from "lucide-react";

import {
  validateEmailConfig,
} from "../utils/email-validator";

import CredentialSelector
  from "../../credentials/components/CredentialSelector";

interface EmailConfigProps {
  config: Record<string, unknown>;

  onChange: (
    config: Record<string, unknown>
  ) => void;

  disabled?: boolean;
}

type InputMode = "static" | "dynamic";

const inputClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200 outline-none transition-colors placeholder:text-zinc-600 focus:border-teal-500 disabled:opacity-50";

const getString = (
  value: unknown,
  fallback = ""
): string => {
  return typeof value === "string"
    ? value
    : fallback;
};

const getRecipientText = (
  value: unknown
): string => {
  return Array.isArray(value)
    ? value
        .filter(
          (item) => typeof item === "string"
        )
        .join(", ")
    : "";
};

const parseRecipients = (
  value: string
): string[] => {
  return value
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
};

interface ModeSelectorProps {
  mode: InputMode;

  onChange: (mode: InputMode) => void;

  disabled?: boolean;
}

function ModeSelector({
  mode,
  onChange,
  disabled,
}: ModeSelectorProps) {

  return (
    <div className="grid grid-cols-2 gap-2">

      {(["static", "dynamic"] as const).map(
        (option) => (

          <button
            key={option}
            type="button"
            disabled={disabled}
            aria-pressed={mode === option}
            onClick={() => onChange(option)}
            className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${
              mode === option
                ? "border-teal-500/50 bg-teal-500/10 text-teal-400"
                : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700"
            }`}
          >

            {option === "static" ? (
              <Mail size={13} />
            ) : (
              <Braces size={13} />
            )}

            {option === "static"
              ? "Static Value"
              : "Dynamic Input"}

          </button>

        )
      )}

    </div>
  );
}

export default function EmailConfig({
  config,
  onChange,
  disabled = false,
}: EmailConfigProps) {

  const recipientMode: InputMode =
    typeof config.toField === "string"
      ? "dynamic"
      : "static";

  const subjectMode: InputMode =
    typeof config.subjectField === "string"
      ? "dynamic"
      : "static";

  const bodyMode: InputMode =
    typeof config.bodyField === "string"
      ? "dynamic"
      : "static";

  const format =
    config.format === "html"
      ? "html"
      : "text";

  const update = (
    changes: Record<string, unknown>
  ) => {
    onChange({
      ...config,
      ...changes,
    });
  };

  const changeMode = (
    field: "to" | "subject" | "body",
    mode: InputMode
  ) => {

    const next = { ...config };

    const fieldKey = `${field}Field`;

    const currentMode: InputMode =
      typeof config[fieldKey] === "string"
        ? "dynamic"
        : "static";

    if (currentMode === mode) {
      return;
    }

    if (mode === "dynamic") {

      next[field] =
        field === "to" ? [] : "";

      next[fieldKey] = "";

    } else {

      delete next[fieldKey];

      next[field] =
        field === "to" ? [] : "";
    }

    onChange(next);
  };

  const errors = validateEmailConfig(config);

  return (
    <div className="space-y-5">

      {/* Integration header */}

      <div className="flex items-center gap-3 rounded-xl border border-teal-500/20 bg-teal-500/5 p-3">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-400">

          <Mail size={20} />

        </div>

        <div>

          <p className="text-sm font-semibold text-zinc-200">
            Email Integration
          </p>

          <p className="mt-1 text-xs text-zinc-500">
            Secure SMTP email automation
          </p>

        </div>

      </div>

      {/* SMTP credential selector */}

      <CredentialSelector
        value={getString(config.credentialId)}
        allowedTypes={["smtp"]}
        label="SMTP Credential"
        required
        disabled={disabled}
        description="Select an active SMTP credential belonging to your account."
        onChange={(credentialId) =>
          update({ credentialId })
        }
      />

      {/* Primary recipients */}

      <div className="space-y-3">

        <label className="text-xs font-medium text-zinc-300">
          Recipients (To)
        </label>

        <ModeSelector
          mode={recipientMode}
          disabled={disabled}
          onChange={(mode) =>
            changeMode("to", mode)
          }
        />

        {recipientMode === "static" ? (

          <RecipientInput
            value={getRecipientText(config.to)}
            disabled={disabled}
            placeholder="recipient@example.com"
            onChange={(value) =>
              update({
                to: parseRecipients(value),
              })
            }
          />

        ) : (

          <input
            type="text"
            disabled={disabled}
            value={getString(config.toField)}
            placeholder="customer.email"
            maxLength={200}
            className={inputClass}
            onChange={(event) =>
              update({
                toField: event.target.value,
              })
            }
          />

        )}

        <p className="text-[11px] text-zinc-500">

          {recipientMode === "static"
            ? "Separate multiple email addresses using commas."
            : "Enter a field path from the previous node output."}

        </p>

      </div>

      {/* CC recipients */}

      <div className="space-y-2">

        <label className="text-xs font-medium text-zinc-300">
          CC (Optional)
        </label>

        <RecipientInput
          value={getRecipientText(config.cc)}
          disabled={disabled}
          placeholder="team@example.com"
          onChange={(value) =>
            update({
              cc: parseRecipients(value),
            })
          }
        />

      </div>

      {/* BCC recipients */}

      <div className="space-y-2">

        <label className="text-xs font-medium text-zinc-300">
          BCC (Optional)
        </label>

        <RecipientInput
          value={getRecipientText(config.bcc)}
          disabled={disabled}
          placeholder="archive@example.com"
          onChange={(value) =>
            update({
              bcc: parseRecipients(value),
            })
          }
        />

      </div>

      {/* Email subject */}

      <div className="space-y-3">

        <label className="text-xs font-medium text-zinc-300">
          Subject
        </label>

        <ModeSelector
          mode={subjectMode}
          disabled={disabled}
          onChange={(mode) =>
            changeMode("subject", mode)
          }
        />

        <input
          type="text"
          disabled={disabled}
          value={
            subjectMode === "static"
              ? getString(config.subject)
              : getString(config.subjectField)
          }
          placeholder={
            subjectMode === "static"
              ? "Daily Automation Report"
              : "report.subject"
          }
          maxLength={
            subjectMode === "static"
              ? 250
              : 200
          }
          className={inputClass}
          onChange={(event) =>
            update(
              subjectMode === "static"
                ? {
                    subject: event.target.value,
                  }
                : {
                    subjectField: event.target.value,
                  }
            )
          }
        />

      </div>

      {/* Message format */}

      <div className="space-y-2">

        <label className="text-xs font-medium text-zinc-300">
          Message Format
        </label>

        <div className="grid grid-cols-2 gap-2">

          {(["text", "html"] as const).map(
            (option) => (

              <button
                key={option}
                type="button"
                disabled={disabled}
                aria-pressed={format === option}
                onClick={() =>
                  update({
                    format: option,
                  })
                }
                className={`rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                  format === option
                    ? "border-teal-500/50 bg-teal-500/10 text-teal-400"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400"
                }`}
              >

                {option === "text"
                  ? "Plain Text"
                  : "HTML"}

              </button>

            )
          )}

        </div>

      </div>

      {/* Message body */}

      <div className="space-y-3">

        <label className="text-xs font-medium text-zinc-300">
          Message Body
        </label>

        <ModeSelector
          mode={bodyMode}
          disabled={disabled}
          onChange={(mode) =>
            changeMode("body", mode)
          }
        />

        {bodyMode === "static" ? (

          <textarea
            rows={7}
            disabled={disabled}
            value={getString(config.body)}
            maxLength={100000}
            placeholder={
              format === "html"
                ? "<h1>Your report</h1><p>Report content</p>"
                : "Enter your email message..."
            }
            className={`${inputClass} resize-y ${
              format === "html"
                ? "font-mono"
                : ""
            }`}
            onChange={(event) =>
              update({
                body: event.target.value,
              })
            }
          />

        ) : (

          <input
            type="text"
            disabled={disabled}
            value={getString(config.bodyField)}
            placeholder="report.content"
            maxLength={200}
            className={inputClass}
            onChange={(event) =>
              update({
                bodyField: event.target.value,
              })
            }
          />

        )}

        {bodyMode === "dynamic" &&
          format === "html" && (

          <p className="text-[11px] leading-relaxed text-zinc-500">
            Dynamic HTML content is escaped by the backend
            and rendered as safe text.
          </p>

        )}

      </div>

      {/* SMTP timeout */}

      <div className="space-y-2">

        <label className="text-xs font-medium text-zinc-300">
          Timeout
        </label>

        <select
          disabled={disabled}
          value={String(config.timeoutMs ?? 20000)}
          className={inputClass}
          onChange={(event) =>
            update({
              timeoutMs: Number(event.target.value),
            })
          }
        >

          <option value="5000">
            5 seconds
          </option>

          <option value="10000">
            10 seconds
          </option>

          <option value="15000">
            15 seconds
          </option>

          <option value="20000">
            20 seconds
          </option>

          <option value="25000">
            25 seconds
          </option>

          <option value="30000">
            30 seconds
          </option>

        </select>

      </div>

      {/* Security information */}

      <div className="flex items-start gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-teal-400"
        />

        <div className="space-y-1">

          <p className="text-xs font-medium text-zinc-300">
            Secure Email Delivery
          </p>

          <p className="text-[11px] leading-relaxed text-zinc-500">
            SMTP credentials are encrypted. TLS is mandatory.
            A maximum of 10 recipients is permitted per email.
            Automatic retries are disabled to reduce duplicate
            messages.
          </p>

        </div>

      </div>

      {/* Configuration validation */}

      {errors.length > 0 ? (

        <div className="space-y-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">

          <p className="text-xs font-semibold text-amber-400">
            Configuration Requirements
          </p>

          {errors.map((error, index) => (

            <p
              key={`${index}-${error}`}
              className="text-[11px] leading-relaxed text-amber-300/80"
            >
              • {error}
            </p>

          ))}

        </div>

      ) : (

        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">

          <ShieldCheck
            size={16}
            className="text-emerald-400"
          />

          <p className="text-xs font-medium text-emerald-400">
            Email configuration format is valid.
          </p>

        </div>

      )}

    </div>
  );
}

interface RecipientInputProps {
  value: string;

  placeholder: string;

  disabled: boolean;

  onChange: (value: string) => void;
}

function RecipientInput({
  value,
  placeholder,
  disabled,
  onChange,
}: RecipientInputProps) {

  return (
    <textarea
      key={value}
      rows={2}
      defaultValue={value}
      disabled={disabled}
      placeholder={placeholder}
      className={`${inputClass} resize-y`}
      onBlur={(event) =>
        onChange(event.target.value)
      }
    />
  );
}