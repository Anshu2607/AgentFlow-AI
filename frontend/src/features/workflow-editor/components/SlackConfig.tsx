import {
  MessageSquare,
  ShieldCheck,
  Info,
  Braces,
  Hash,
  AlertCircle,
} from "lucide-react";

import {
  validateSlackConfig,
} from "../utils/slack-validator";

import CredentialSelector
  from "../../credentials/components/CredentialSelector";

interface SlackConfigProps {
  config: Record<string, unknown>;

  onChange: (
    config: Record<string, unknown>
  ) => void;

  disabled?: boolean;
}

type InputMode = "static" | "dynamic";

const inputClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200 outline-none transition-colors placeholder:text-zinc-600 focus:border-violet-500 disabled:opacity-50";

const getString = (
  value: unknown,
  fallback = ""
): string => {
  return typeof value === "string"
    ? value
    : fallback;
};

export default function SlackConfig({
  config,
  onChange,
  disabled = false,
}: SlackConfigProps) {

  const messageMode: InputMode =
    typeof config.messageField === "string"
      ? "dynamic"
      : "static";

  const format =
    config.format === "mrkdwn"
      ? "mrkdwn"
      : "text";

  const message = getString(config.message);

  const messageField =
    getString(config.messageField);

  const update = (
    changes: Record<string, unknown>
  ) => {
    onChange({
      ...config,
      ...changes,
    });
  };

  const changeMode = (mode: InputMode) => {

    if (mode === messageMode) {
      return;
    }

    const next = { ...config };

    if (mode === "dynamic") {
      next.message = "";
      next.messageField = "";
      next.format = "text";
    } else {
      delete next.messageField;
      next.message = "";
    }

    onChange(next);
  };

  const errors = validateSlackConfig(config);

  return (
    <div className="space-y-5">

      {/* Integration header */}

      <div className="flex items-center gap-3 rounded-xl border border-violet-500/20 bg-violet-500/5 p-3">

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-400">
          <MessageSquare size={20} />
        </div>

        <div>
          <p className="text-sm font-semibold text-zinc-200">
            Slack Integration
          </p>

          <p className="mt-1 text-xs text-zinc-500">
            Automated Slack notifications
          </p>
        </div>

      </div>

      {/* Slack credential selector */}

      <CredentialSelector
        value={getString(config.credentialId)}
        allowedTypes={["slack_token"]}
        label="Slack Credential"
        required
        disabled={disabled}
        description="Select an active Slack bot credential belonging to your account."
        onChange={(credentialId) =>
          update({ credentialId })
        }
      />

      {/* Destination channel */}

      <div className="space-y-2">

        <label
          htmlFor="slack-channel"
          className="flex items-center gap-2 text-xs font-medium text-zinc-300"
        >
          <Hash
            size={14}
            className="text-violet-400"
          />

          Slack Channel ID
        </label>

        <input
          id="slack-channel"
          type="text"
          disabled={disabled}
          value={getString(config.channelId)}
          placeholder="C0123456789"
          className={`${inputClass} font-mono`}
          maxLength={32}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) =>
            update({
              channelId: event.target.value
                .trim()
                .toUpperCase(),
            })
          }
        />

        <p className="text-[11px] leading-relaxed text-zinc-500">
          Enter the channel ID, not the channel name.
          The Slack bot must have access to this channel.
        </p>

      </div>

      {/* Message source */}

      <div className="space-y-3">

        <p className="text-xs font-medium text-zinc-300">
          Message Source
        </p>

        <div className="grid grid-cols-2 gap-2">

          {(["static", "dynamic"] as const).map(
            (mode) => (
              <button
                key={mode}
                type="button"
                disabled={disabled}
                aria-pressed={messageMode === mode}
                onClick={() => changeMode(mode)}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                  messageMode === mode
                    ? "border-violet-500/50 bg-violet-500/10 text-violet-400"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700"
                }`}
              >

                {mode === "static" ? (
                  <MessageSquare size={13} />
                ) : (
                  <Braces size={13} />
                )}

                {mode === "static"
                  ? "Static Value"
                  : "Dynamic Input"}

              </button>
            )
          )}

        </div>

      </div>

      {/* Static message */}

      {messageMode === "static" && (

        <div className="space-y-2">

          <label
            htmlFor="slack-message"
            className="text-xs font-medium text-zinc-300"
          >
            Message
          </label>

          <textarea
            id="slack-message"
            rows={7}
            disabled={disabled}
            value={message}
            maxLength={4000}
            placeholder="AgentFlow AI workflow completed successfully."
            className={`${inputClass} resize-y`}
            onChange={(event) =>
              update({
                message: event.target.value,
              })
            }
          />

          <div className="flex items-center justify-between">

            <p className="text-[11px] text-zinc-500">
              Message sent to the configured channel.
            </p>

            <span className="text-[10px] text-zinc-500">
              {message.length}/4000
            </span>

          </div>

        </div>

      )}

      {/* Dynamic message */}

      {messageMode === "dynamic" && (

        <div className="space-y-3">

          <label
            htmlFor="slack-message-field"
            className="text-xs font-medium text-zinc-300"
          >
            Dynamic Message Field
          </label>

          <input
            id="slack-message-field"
            type="text"
            disabled={disabled}
            value={messageField}
            maxLength={200}
            placeholder="report.summary"
            className={`${inputClass} font-mono`}
            onChange={(event) =>
              update({
                messageField: event.target.value,
              })
            }
          />

          <p className="text-[11px] leading-relaxed text-zinc-500">
            Enter a property path from the previous
            workflow node output.
          </p>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">

            <p className="mb-2 text-xs font-medium text-violet-400">
              Example Input
            </p>

            <pre className="overflow-auto text-[11px] text-zinc-400">
              {JSON.stringify(
                {
                  report: {
                    summary:
                      "250 orders processed successfully",
                  },
                },
                null,
                2
              )}
            </pre>

            <p className="mt-3 text-[11px] text-zinc-500">
              Field path: report.summary
            </p>

          </div>

        </div>

      )}

      {/* Message format */}

      <div className="space-y-2">

        <p className="text-xs font-medium text-zinc-300">
          Message Format
        </p>

        <div className="grid grid-cols-2 gap-2">

          {(["text", "mrkdwn"] as const).map(
            (option) => {

              const unavailable =
                messageMode === "dynamic" &&
                option === "mrkdwn";

              const activeFormat =
                messageMode === "dynamic"
                  ? "text"
                  : format;

              return (
                <button
                  key={option}
                  type="button"
                  disabled={disabled || unavailable}
                  aria-pressed={activeFormat === option}
                  onClick={() =>
                    update({ format: option })
                  }
                  className={`rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    activeFormat === option
                      ? "border-violet-500/50 bg-violet-500/10 text-violet-400"
                      : "border-zinc-800 bg-zinc-950 text-zinc-400"
                  }`}
                >
                  {option === "text"
                    ? "Plain Text"
                    : "Slack Markdown"}
                </button>
              );
            }
          )}

        </div>

        {messageMode === "dynamic" ? (

          <p className="text-[11px] leading-relaxed text-zinc-500">
            Dynamic messages use plain text to
            prevent unwanted mention and formatting
            injection.
          </p>

        ) : format === "mrkdwn" ? (

          <div className="space-y-1 rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-[11px] text-zinc-400">

            <p>*Bold text*</p>
            <p>_Italic text_</p>
            <p>~Strikethrough~</p>
            <p>{"`Inline code`"}</p>

          </div>

        ) : null}

      </div>

      {/* Message preview */}

      {messageMode === "static" &&
        message.trim() && (

        <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3">

          <p className="text-xs font-medium text-zinc-400">
            Message Preview
          </p>

          <div className="flex items-start gap-3">

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400">
              <MessageSquare size={18} />
            </div>

            <div className="min-w-0 flex-1">

              <div className="flex flex-wrap items-center gap-2">

                <span className="text-xs font-semibold text-zinc-200">
                  Slack Bot
                </span>

                <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] text-zinc-400">
                  APP
                </span>

              </div>

              <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-zinc-300">
                {message}
              </p>

            </div>

          </div>

          <p className="text-[10px] text-zinc-600">
            Illustrative preview. Actual Slack
            formatting may differ.
          </p>

        </div>

      )}

      {/* Request timeout */}

      <div className="space-y-2">

        <label
          htmlFor="slack-timeout"
          className="text-xs font-medium text-zinc-300"
        >
          Request Timeout
        </label>

        <input
          id="slack-timeout"
          type="number"
          disabled={disabled}
          min={1000}
          max={30000}
          step={1000}
          value={
            typeof config.timeoutMs === "number"
              ? config.timeoutMs
              : ""
          }
          className={inputClass}
          onChange={(event) =>
            update({
              timeoutMs:
                event.target.value === ""
                  ? ""
                  : Number(event.target.value),
            })
          }
        />

        <p className="text-[11px] text-zinc-500">
          Allowed range: 1000–30000 milliseconds.
        </p>

      </div>

      {/* Security information */}

      <div className="flex items-start gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3">

        <Info
          size={15}
          className="mt-0.5 shrink-0 text-violet-400"
        />

        <div className="space-y-1">

          <p className="text-xs font-medium text-zinc-300">
            Secure Slack Delivery
          </p>

          <p className="text-[11px] leading-relaxed text-zinc-500">
            Bot tokens are encrypted. Messages are
            sent only to Slack's official API.
            Link previews and automatic mention
            parsing are disabled. Automatic retries
            are disabled to reduce duplicate messages.
          </p>

        </div>

      </div>

      {/* Configuration validation */}

      {errors.length > 0 ? (

        <div className="space-y-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">

          <p className="flex items-center gap-2 text-xs font-semibold text-amber-400">

            <AlertCircle size={14} />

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
            Slack configuration format is valid.
          </p>

        </div>

      )}

    </div>
  );
}