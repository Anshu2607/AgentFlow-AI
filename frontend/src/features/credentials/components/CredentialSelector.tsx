import {
  useEffect,
  useId,
  useState,
} from "react";

import {
  Link,
} from "react-router-dom";

import {
  ShieldCheck,
  KeyRound,
  RefreshCw,
  Loader2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

import credentialService
  from "../../../services/credential.service";

import type {
  Credential,
  CredentialType,
} from "../../../types/credential.types";

import {
  getCredentialTypeDefinition,
} from "../../../types/credential.types";

import {
  useAuthStore,
} from "../../../store/auth.store";

interface CredentialSelectorProps {
  value: string;

  onChange: (credentialId: string) => void;

  allowedTypes: CredentialType[];

  label?: string;

  required?: boolean;

  disabled?: boolean;

  description?: string;
}

const PAGE_SIZE = 100;

export default function CredentialSelector({
  value,
  onChange,
  allowedTypes,
  label = "Integration Credential",
  required = false,
  disabled = false,
  description,
}: CredentialSelectorProps) {

  const id = useId();

  const user = useAuthStore(
    (state) => state.user
  );

  const [credentials, setCredentials] =
    useState<Credential[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [revision, setRevision] =
    useState(0);

  // Stable dependency for allowed types.

  const typesKey = [...new Set(allowedTypes)]
    .sort()
    .join(",");

  // Load only credentials belonging to
  // the authenticated account.

  useEffect(() => {

    let cancelled = false;

    const loadCredentials = async () => {

      setCredentials([]);

      setLoading(true);

      setError("");

      if (!user) {

        setLoading(false);

        return;
      }

      const types =
        typesKey
          .split(",")
          .filter(Boolean) as CredentialType[];

      if (types.length === 0) {

        setLoading(false);

        return;
      }

      try {

        const credentialGroups =
          await Promise.all(

            types.map(async (type) => {

              const results: Credential[] = [];

              let page = 1;

              let hasNextPage = true;

              while (
                hasNextPage &&
                !cancelled
              ) {

                const response =
                  await credentialService.getAll({

                    page,

                    limit: PAGE_SIZE,

                    type,

                    isActive: true,
                  });

                results.push(
                  ...response.credentials.filter(
                    (credential) =>
                      credential.isActive &&
                      credential.type === type
                  )
                );

                hasNextPage =
                  response.pagination.hasNextPage ??
                  (
                    page <
                    response.pagination.totalPages
                  );

                page += 1;
              }

              return results;
            })
          );

        if (cancelled) {
          return;
        }

        const uniqueCredentials =
          new Map<string, Credential>();

        for (
          const credential of
          credentialGroups.flat()
        ) {

          uniqueCredentials.set(
            credential._id,
            credential
          );
        }

        const sortedCredentials =
          Array.from(
            uniqueCredentials.values()
          ).sort((first, second) =>

            first.name.localeCompare(
              second.name
            )
          );

        setCredentials(
          sortedCredentials
        );

      } catch {

        if (!cancelled) {

          setCredentials([]);

          setError(
            "Unable to load credentials."
          );
        }

      } finally {

        if (!cancelled) {

          setLoading(false);
        }
      }
    };

    void loadCredentials();

    return () => {

      cancelled = true;
    };

  }, [
    typesKey,
    revision,
    user,
  ]);

  // Refresh credentials manually.

  const refresh = () => {

    setRevision(
      (previous) => previous + 1
    );
  };

  // Resolve currently selected credential.

  const selectedCredential =
    credentials.find(
      (credential) =>
        credential._id === value
    );

  const selectedDefinition =
    selectedCredential
      ? getCredentialTypeDefinition(
          selectedCredential.type
        )
      : undefined;

  const unavailableCredential =
    !loading &&
    !error &&
    Boolean(value) &&
    !selectedCredential;

  const supportedTypeLabels =
    allowedTypes
      .map(
        (type) =>
          getCredentialTypeDefinition(
            type
          )?.label ?? type
      )
      .join(", ");

  return (

    <div className="space-y-3">

      {/* Credential label */}

      <div className="flex items-center justify-between gap-2">

        <label
          htmlFor={id}
          className="flex items-center gap-2 text-xs font-medium text-zinc-300"
        >

          <KeyRound
            size={14}
            className="text-violet-400"
          />

          {label}

          {required && (

            <span className="text-violet-400">
              *
            </span>

          )}

        </label>

        <button
          type="button"
          disabled={loading || disabled}
          onClick={refresh}
          aria-label="Refresh available credentials"
          title="Refresh available credentials"
          className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-40"
        >

          <RefreshCw
            size={14}
            className={
              loading
                ? "animate-spin"
                : ""
            }
          />

        </button>

      </div>

      {/* Credential dropdown */}

      <select
        id={id}
        value={value}
        required={required}
        disabled={
          disabled ||
          loading ||
          Boolean(error)
        }
        aria-invalid={
          unavailableCredential
        }
        onChange={(event) =>
          onChange(
            event.target.value
          )
        }
        className={`w-full rounded-lg border bg-zinc-950 px-3 py-2.5 text-xs text-zinc-200 outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          unavailableCredential
            ? "border-amber-500/50"
            : "border-zinc-800 focus:border-violet-500"
        }`}
      >

        <option value="">

          {loading
            ? "Loading credentials..."
            : required
              ? "Select a credential"
              : "No credential"}

        </option>

        {/* Preserve an unavailable saved selection. */}

        {value &&
          !selectedCredential && (

          <option value={value} disabled>

            {loading
              ? "Loading selected credential..."
              : error
                ? "Unable to verify selected credential"
                : "Unavailable credential"}

          </option>

        )}

        {credentials.map(
          (credential) => (

            <option
              key={credential._id}
              value={credential._id}
            >

              {credential.name}

              {" — "}

              {
                getCredentialTypeDefinition(
                  credential.type
                )?.label ??
                credential.type
              }

            </option>

          )
        )}

      </select>

      {/* Supported credential types */}

      <p className="text-[11px] leading-relaxed text-zinc-500">

        {description ||
          `Supported authentication: ${supportedTypeLabels}.`}

      </p>

      {/* Loading state */}

      {loading && (

        <div
          role="status"
          className="flex items-center gap-2 text-xs text-zinc-500"
        >

          <Loader2
            size={13}
            className="animate-spin text-violet-400"
          />

          Loading your saved credentials...

        </div>

      )}

      {/* Selected credential information */}

      {!loading &&
        !error &&
        selectedCredential && (

        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">

          <div className="flex items-start gap-2">

            <ShieldCheck
              size={17}
              className="mt-0.5 shrink-0 text-emerald-400"
            />

            <div className="min-w-0 flex-1">

              <p className="truncate text-xs font-medium text-emerald-400">

                {selectedCredential.name}

              </p>

              <p className="mt-1 text-[11px] text-zinc-500">

                {selectedDefinition?.label ??
                  selectedCredential.type}

                {" • Active"}

              </p>

              {selectedCredential.description && (

                <p className="mt-2 break-words text-[11px] leading-relaxed text-zinc-400">

                  {
                    selectedCredential.description
                  }

                </p>

              )}

              <p className="mt-2 text-[10px] text-zinc-500">

                Secure credential reference.
                Authentication secrets remain
                on the backend.

              </p>

            </div>

          </div>

        </div>

      )}

      {/* Invalid or unavailable selection */}

      {unavailableCredential && (

        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3"
        >

          <AlertCircle
            size={15}
            className="mt-0.5 shrink-0 text-amber-400"
          />

          <div className="space-y-1">

            <p className="text-xs font-medium text-amber-400">

              Credential Unavailable

            </p>

            <p className="text-[11px] leading-relaxed text-zinc-400">

              This credential may be inactive,
              deleted, incompatible or owned by
              another account. Select an available
              credential to continue.

            </p>

          </div>

        </div>

      )}

      {/* Empty state */}

      {!loading &&
        !error &&
        credentials.length === 0 && (

        <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950 p-4 text-center">

          <KeyRound
            size={23}
            className="mx-auto text-zinc-500"
          />

          <p className="mt-2 text-xs font-medium text-zinc-300">

            No compatible credentials

          </p>

          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">

            Create an active credential for
            this integration first.

          </p>

        </div>

      )}

      {/* Loading error */}

      {error && (

        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/5 p-3"
        >

          <AlertCircle
            size={15}
            className="mt-0.5 shrink-0 text-red-400"
          />

          <div className="flex-1">

            <p className="text-xs text-red-400">

              {error}

            </p>

            <button
              type="button"
              disabled={disabled}
              onClick={refresh}
              className="mt-2 text-[11px] font-medium text-violet-400 hover:underline"
            >

              Try again

            </button>

          </div>

        </div>

      )}

      {/* Manage credentials */}

      <Link
        to="/credentials"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 rounded-lg border border-zinc-800 px-3 py-2.5 text-xs font-medium text-violet-400 transition-colors hover:border-violet-500/30 hover:bg-violet-500/5"
      >

        <KeyRound size={13} />

        Manage Credentials

        <ExternalLink size={12} />

      </Link>

    </div>
  );
}