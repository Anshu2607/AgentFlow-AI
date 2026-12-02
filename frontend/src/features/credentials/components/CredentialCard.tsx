import {
  KeyRound,
  Fingerprint,
  UserRound,
  Mail,
  MessageSquare,
  LockKeyhole,
  ShieldCheck,
  Pencil,
  Trash2,
  Power,
  CalendarDays,
  Clock3,
  Loader2,
} from "lucide-react";

import type {
  Credential,
  CredentialType,
} from "../../../types/credential.types";

import {
  getCredentialTypeDefinition,
} from "../../../types/credential.types";

interface CredentialCardProps {
  credential: Credential;

  busy?: boolean;

  onEdit: (
    credential: Credential
  ) => void;

  onToggle: (
    credential: Credential
  ) => void;

  onDelete: (
    credential: Credential
  ) => void;
}

const getCredentialIcon = (
  type: CredentialType
) => {

  switch (type) {

    case "api_key":
      return KeyRound;

    case "bearer_token":
      return Fingerprint;

    case "basic_auth":
      return UserRound;

    case "smtp":
      return Mail;

    case "slack_token":
      return MessageSquare;

    default:
      return LockKeyhole;
  }
};

const formatDate = (
  value?: string | null
): string => {

  if (!value) {
    return "Never";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString(
    undefined,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
};

export default function CredentialCard({
  credential,
  busy = false,
  onEdit,
  onToggle,
  onDelete,
}: CredentialCardProps) {

  const definition =
    getCredentialTypeDefinition(
      credential.type
    );

  const Icon =
    getCredentialIcon(
      credential.type
    );

  const color =
    definition?.color ?? "#a78bfa";

  return (

    <div className="flex h-full flex-col rounded-2xl border border-zinc-800 bg-zinc-900/60 transition-colors hover:border-zinc-700">

      {/* Card header */}

      <div className="flex items-start gap-3 p-5">

        <div
          style={{
            backgroundColor: `${color}18`,
            color,
          }}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
        >

          <Icon size={23} />

        </div>

        <div className="min-w-0 flex-1">

          <h3
            title={credential.name}
            className="truncate text-sm font-semibold text-zinc-100"
          >

            {credential.name}

          </h3>

          <p className="mt-1 text-xs text-zinc-500">

            {definition?.label ??
              credential.type}

          </p>

        </div>

        <span
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium ${
            credential.isActive
              ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
              : "border-zinc-700 bg-zinc-800 text-zinc-400"
          }`}
        >

          <span
            className={`h-1.5 w-1.5 rounded-full ${
              credential.isActive
                ? "bg-emerald-400"
                : "bg-zinc-500"
            }`}
          />

          {credential.isActive
            ? "Active"
            : "Inactive"}

        </span>

      </div>

      {/* Description */}

      <div className="flex-1 px-5 pb-4">

        <p className="line-clamp-2 min-h-[36px] text-xs leading-relaxed text-zinc-400">

          {credential.description ||
            definition?.description ||
            "No description provided."}

        </p>

      </div>

      {/* Credential information */}

      <div className="mx-5 space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">

        <div className="flex items-center gap-2">

          <ShieldCheck
            size={15}
            className="shrink-0 text-emerald-400"
          />

          <span className="text-xs font-medium text-emerald-400">

            Encrypted Storage

          </span>

        </div>

        <div className="flex items-center justify-between gap-2">

          <span className="flex items-center gap-2 text-[11px] text-zinc-500">

            <CalendarDays size={13} />

            Created

          </span>

          <span className="text-[11px] text-zinc-300">

            {formatDate(
              credential.createdAt
            )}

          </span>

        </div>

        <div className="flex items-center justify-between gap-2">

          <span className="flex items-center gap-2 text-[11px] text-zinc-500">

            <Clock3 size={13} />

            Last Used

          </span>

          <span className="text-[11px] text-zinc-300">

            {formatDate(
              credential.lastUsedAt
            )}

          </span>

        </div>

      </div>

      {/* Card actions */}

      <div className="mt-4 flex items-center gap-2 border-t border-zinc-800 p-4">

        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onEdit(credential)
          }
          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 disabled:opacity-50"
        >

          <Pencil size={13} />

          Edit

        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onToggle(credential)
          }
          title={
            credential.isActive
              ? "Deactivate credential"
              : "Activate credential"
          }
          className={`flex items-center justify-center rounded-lg border p-2 transition-colors disabled:opacity-50 ${
            credential.isActive
              ? "border-amber-500/20 text-amber-400 hover:bg-amber-500/10"
              : "border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/10"
          }`}
        >

          {busy ? (

            <Loader2
              size={15}
              className="animate-spin"
            />

          ) : (

            <Power size={15} />

          )}

        </button>

        <button
          type="button"
          disabled={busy}
          title="Delete credential"
          onClick={() =>
            onDelete(credential)
          }
          className="flex items-center justify-center rounded-lg border border-red-500/20 p-2 text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-50"
        >

          <Trash2 size={15} />

        </button>

      </div>

    </div>
  );
}