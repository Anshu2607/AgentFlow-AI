import {
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  FormEvent,
} from "react";

import {
  X,
  KeyRound,
  ShieldCheck,
  LockKeyhole,
  Mail,
  MessageSquare,
  Fingerprint,
  UserRound,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import type {
  Credential,
  CredentialType,
} from "../../../types/credential.types";

import {
  credentialTypeDefinitions,
} from "../../../types/credential.types";

import credentialService
  from "../../../services/credential.service";

import {
  createDefaultCredentialForm,
  createEditCredentialForm,
  smtpProviderPresets,
} from "../credential-form.types";

import type {
  CredentialFormValues,
  CredentialFormErrors,
} from "../credential-form.types";

import {
  validateCredentialForm,
  buildCreateCredentialPayload,
  buildUpdateCredentialPayload,
} from "../credential-form.validator";

import CredentialInput
  from "./CredentialInput";

interface CredentialModalProps {
  credential?: Credential | null;

  onClose: () => void;

  onSuccess: (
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

const selectClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200 outline-none transition-colors focus:border-violet-500 disabled:opacity-50";

export default function CredentialModal({
  credential = null,
  onClose,
  onSuccess,
}: CredentialModalProps) {

  const mode =
    credential
      ? "edit"
      : "create";

  const [values, setValues] =
    useState<CredentialFormValues>(
      () =>
        credential
          ? createEditCredentialForm(
              credential
            )
          : createDefaultCredentialForm()
    );

  const [errors, setErrors] =
    useState<CredentialFormErrors>({});

  const [submitting, setSubmitting] =
    useState(false);

  const [submitError, setSubmitError] =
    useState("");

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const submittingRef =
    useRef(false);

  const requiresSecrets =
    mode === "create" ||
    values.replaceSecrets;

  // Open native modal dialog.

  useEffect(() => {

    const dialog =
      dialogRef.current;

    if (dialog && !dialog.open) {

      dialog.showModal();
    }

    return () => {

      if (dialog?.open) {

        dialog.close();
      }
    };

  }, []);

  // Update form fields.

  const updateField = <
    K extends keyof CredentialFormValues
  >(
    field: K,
    value: CredentialFormValues[K]
  ) => {

    setValues((previous) => ({

      ...previous,

      [field]: value,
    }));

    setErrors((previous) => ({

      ...previous,

      [field]: undefined,
    }));

    setSubmitError("");
  };

  // Change authentication type.

  const changeCredentialType = (
    type: CredentialType
  ) => {

    if (mode === "edit") {
      return;
    }

    setValues((previous) => ({

      ...createDefaultCredentialForm(type),

      name: previous.name,

      description:
        previous.description,
    }));

    setErrors({});

    setSubmitError("");
  };

  // Replace stored secrets.

  const toggleReplaceSecrets = (
    enabled: boolean
  ) => {

    setValues((previous) => ({

      ...createDefaultCredentialForm(
        previous.type
      ),

      name: previous.name,

      description:
        previous.description,

      isActive:
        previous.isActive,

      replaceSecrets: enabled,
    }));

    setErrors({});

    setSubmitError("");
  };

  // Apply SMTP provider preset.

  const applySmtpPreset = (
    index: number
  ) => {

    const preset =
      smtpProviderPresets[index];

    if (!preset) {
      return;
    }

    setValues((previous) => ({

      ...previous,

      host: preset.host,

      port: preset.port,

      secure: preset.secure,
    }));

    setErrors((previous) => ({

      ...previous,

      host: undefined,

      port: undefined,

      secure: undefined,
    }));
  };

  // Clear sensitive form values.

  const clearSecrets = () => {

    setValues((previous) => ({

      ...previous,

      apiKey: "",

      token: "",

      password: "",

      username: "",
    }));
  };

  // Close modal.

  const handleClose = () => {

    if (submittingRef.current) {
      return;
    }

    clearSecrets();

    onClose();
  };

  // Submit credential.

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {

    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    setSubmitError("");

    const validation =
      validateCredentialForm(
        values,
        mode
      );

    setErrors(validation.errors);

    if (!validation.valid) {
      return;
    }

    submittingRef.current = true;

    setSubmitting(true);

    let savedCredential: Credential;

    try {

      if (credential) {

        const payload =
          buildUpdateCredentialPayload(
            values
          );

        savedCredential =
          await credentialService.update(
            credential._id,
            payload
          );

      } else {

        const payload =
          buildCreateCredentialPayload(
            values
          );

        savedCredential =
          await credentialService.create(
            payload
          );
      }

    } catch {

      // Avoid displaying raw API error objects,
      // which may contain sensitive request data.

      setSubmitError(
        "Unable to save the credential. Check your configuration and try again."
      );

      return;

    } finally {

      submittingRef.current = false;

      setSubmitting(false);
    }

    clearSecrets();

    onSuccess(savedCredential);

    onClose();
  };

  return (

    <dialog
      ref={dialogRef}
      aria-labelledby="credential-modal-title"
      onCancel={(event) => {

        event.preventDefault();

        handleClose();
      }}
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 p-0 text-zinc-100 shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex max-h-[90vh] flex-col"
      >

        {/* Header */}

        <div className="flex shrink-0 items-start justify-between border-b border-zinc-800 px-6 py-5">

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400">

              <KeyRound size={22} />

            </div>

            <div>

              <h2
                id="credential-modal-title"
                className="text-lg font-semibold text-zinc-100"
              >

                {mode === "create"
                  ? "Create Credential"
                  : "Edit Credential"}

              </h2>

              <p className="mt-1 text-xs text-zinc-500">

                Securely connect external services.

              </p>

            </div>

          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleClose}
            aria-label="Close credential modal"
            className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-50"
          >

            <X size={20} />

          </button>

        </div>

        {/* Scrollable content */}

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">

          {/* Credential type */}

          <section className="space-y-3">

            <h3 className="text-sm font-semibold text-zinc-200">

              Authentication Type

            </h3>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">

              {credentialTypeDefinitions.map(
                (definition) => {

                  const Icon =
                    getCredentialIcon(
                      definition.type
                    );

                  const selected =
                    values.type ===
                    definition.type;

                  return (

                    <button
                      key={definition.type}
                      type="button"
                      disabled={
                        submitting ||
                        mode === "edit"
                      }
                      aria-pressed={selected}
                      onClick={() =>
                        changeCredentialType(
                          definition.type
                        )
                      }
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? "border-violet-500/50 bg-violet-500/10"
                          : "border-zinc-800 bg-zinc-950 hover:border-zinc-700"
                      } ${
                        mode === "edit" &&
                        !selected
                          ? "opacity-40"
                          : ""
                      }`}
                    >

                      <div
                        style={{
                          backgroundColor:
                            `${definition.color}18`,

                          color:
                            definition.color,
                        }}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                      >

                        <Icon size={17} />

                      </div>

                      <div className="min-w-0 flex-1">

                        <p className="text-xs font-medium text-zinc-200">

                          {definition.label}

                        </p>

                        <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">

                          {definition.description}

                        </p>

                      </div>

                      {selected && (

                        <ShieldCheck
                          size={16}
                          className="shrink-0 text-violet-400"
                        />

                      )}

                    </button>

                  );
                }
              )}

            </div>

            {mode === "edit" && (

              <p className="text-[11px] text-zinc-500">

                Credential type cannot be changed
                after creation.

              </p>

            )}

          </section>

          {/* General information */}

          <section className="space-y-4">

            <h3 className="text-sm font-semibold text-zinc-200">

              General Information

            </h3>

            <CredentialInput
              label="Credential Name"
              value={values.name}
              placeholder="My Integration Credential"
              error={errors.name}
              required
              disabled={submitting}
              maxLength={100}
              onChange={(value) =>
                updateField("name", value)
              }
            />

            <div className="space-y-2">

              <label
                htmlFor="credential-description"
                className="text-xs font-medium text-zinc-300"
              >

                Description

              </label>

              <textarea
                id="credential-description"
                rows={3}
                disabled={submitting}
                value={values.description}
                maxLength={500}
                placeholder="Describe where this credential will be used..."
                onChange={(event) =>
                  updateField(
                    "description",
                    event.target.value
                  )
                }
                className={`${selectClass} resize-y`}
              />

              <div className="flex items-center justify-between">

                <span className="text-[11px] text-red-400">

                  {errors.description}

                </span>

                <span className="text-[10px] text-zinc-500">

                  {values.description.length}/500

                </span>

              </div>

            </div>

          </section>

          {/* Edit mode controls */}

          {mode === "edit" && (

            <section className="space-y-3">

              <label className="flex items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4">

                <div>

                  <p className="text-sm font-medium text-zinc-200">

                    Active Credential

                  </p>

                  <p className="mt-1 text-[11px] text-zinc-500">

                    Allow workflows to use this credential.

                  </p>

                </div>

                <input
                  type="checkbox"
                  checked={values.isActive}
                  disabled={submitting}
                  onChange={(event) =>
                    updateField(
                      "isActive",
                      event.target.checked
                    )
                  }
                  className="h-4 w-4 accent-violet-500"
                />

              </label>

              <label className="flex items-center justify-between gap-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

                <div>

                  <p className="flex items-center gap-2 text-sm font-medium text-amber-400">

                    <RefreshCw size={15} />

                    Replace Stored Secrets

                  </p>

                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">

                    Existing secrets are never displayed.
                    Enable this only when rotating or
                    replacing authentication data.

                  </p>

                </div>

                <input
                  type="checkbox"
                  checked={values.replaceSecrets}
                  disabled={submitting}
                  onChange={(event) =>
                    toggleReplaceSecrets(
                      event.target.checked
                    )
                  }
                  className="h-4 w-4 accent-violet-500"
                />

              </label>

            </section>

          )}

          {/* Authentication-specific fields */}

          {requiresSecrets && (

            <section className="space-y-4 border-t border-zinc-800 pt-5">

              <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-200">

                <LockKeyhole
                  size={16}
                  className="text-violet-400"
                />

                Authentication Details

              </h3>

              {/* API Key */}

              {values.type === "api_key" && (

                <>

                  <CredentialInput
                    label="API Key"
                    type="password"
                    value={values.apiKey}
                    required
                    disabled={submitting}
                    error={errors.apiKey}
                    placeholder="Enter your API key"
                    onChange={(value) =>
                      updateField(
                        "apiKey",
                        value
                      )
                    }
                  />

                  <CredentialInput
                    label="Header Name"
                    value={values.headerName}
                    required
                    disabled={submitting}
                    error={errors.headerName}
                    placeholder="X-API-Key"
                    description="The HTTP header used to transmit your API key."
                    onChange={(value) =>
                      updateField(
                        "headerName",
                        value
                      )
                    }
                  />

                </>

              )}

              {/* Bearer token */}

              {values.type === "bearer_token" && (

                <CredentialInput
                  label="Bearer Token"
                  type="password"
                  value={values.token}
                  required
                  disabled={submitting}
                  error={errors.token}
                  placeholder="Enter access token"
                  description="Enter the token without the Bearer prefix."
                  onChange={(value) =>
                    updateField("token", value)
                  }
                />

              )}

              {/* Basic authentication */}

              {values.type === "basic_auth" && (

                <>

                  <CredentialInput
                    label="Username"
                    value={values.username}
                    required
                    disabled={submitting}
                    error={errors.username}
                    placeholder="Enter username"
                    onChange={(value) =>
                      updateField(
                        "username",
                        value
                      )
                    }
                  />

                  <CredentialInput
                    label="Password"
                    type="password"
                    value={values.password}
                    required
                    disabled={submitting}
                    error={errors.password}
                    placeholder="Enter password"
                    onChange={(value) =>
                      updateField(
                        "password",
                        value
                      )
                    }
                  />

                </>

              )}

              {/* Slack */}

              {values.type === "slack_token" && (

                <>

                  <CredentialInput
                    label="Slack Bot OAuth Token"
                    type="password"
                    value={values.token}
                    required
                    disabled={submitting}
                    maxLength={2048}
                    error={errors.token}
                    placeholder="xoxb-..."
                    description="Use the Bot User OAuth Token from your Slack application."
                    onChange={(value) =>
                      updateField("token", value)
                    }
                  />

                  <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 p-3">

                    <p className="text-xs font-medium text-violet-400">

                      Required Slack Permission

                    </p>

                    <p className="mt-2 text-xs leading-relaxed text-zinc-400">

                      Your Slack bot requires the
                      chat:write scope and access to
                      the destination channel.

                    </p>

                    <a
                      href="https://api.slack.com/apps"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-block text-xs text-violet-400 hover:underline"
                    >

                      Open Slack App Settings

                    </a>

                  </div>

                </>

              )}

              {/* SMTP configuration */}

              {values.type === "smtp" && (

                <>

                  <div className="space-y-2">

                    <label
                      htmlFor="smtp-provider"
                      className="text-xs font-medium text-zinc-300"
                    >

                      Email Provider Preset

                    </label>

                    <select
                      id="smtp-provider"
                      disabled={submitting}
                      value=""
                      onChange={(event) => {

                        if (
                          event.target.value !== ""
                        ) {

                          applySmtpPreset(
                            Number(
                              event.target.value
                            )
                          );
                        }
                      }}
                      className={selectClass}
                    >

                      <option value="">

                        Select a provider preset

                      </option>

                      {smtpProviderPresets.map(
                        (preset, index) => (

                          <option
                            key={preset.label}
                            value={index}
                          >

                            {preset.label}

                          </option>

                        )
                      )}

                    </select>

                  </div>

                  <CredentialInput
                    label="SMTP Host"
                    value={values.host}
                    required
                    disabled={submitting}
                    error={errors.host}
                    placeholder="smtp.gmail.com"
                    onChange={(value) =>
                      updateField("host", value)
                    }
                  />

                  <div className="space-y-2">

                    <label
                      htmlFor="smtp-port"
                      className="text-xs font-medium text-zinc-300"
                    >

                      SMTP Port and Encryption

                    </label>

                    <select
                      id="smtp-port"
                      value={values.port}
                      disabled={submitting}
                      onChange={(event) => {

                        const port =
                          Number(
                            event.target.value
                          );

                        setValues((previous) => ({

                          ...previous,

                          port,

                          secure: port === 465,
                        }));

                        setErrors((previous) => ({

                          ...previous,

                          port: undefined,

                          secure: undefined,
                        }));

                      }}
                      className={selectClass}
                    >

                      <option value={587}>

                        587 — STARTTLS

                      </option>

                      <option value={465}>

                        465 — Implicit TLS

                      </option>

                    </select>

                    {(errors.port ||
                      errors.secure) && (

                      <p className="text-xs text-red-400">

                        {errors.port ||
                          errors.secure}

                      </p>

                    )}

                  </div>

                  <CredentialInput
                    label="SMTP Username"
                    value={values.username}
                    required
                    disabled={submitting}
                    error={errors.username}
                    placeholder="Your SMTP username"
                    onChange={(value) =>
                      updateField(
                        "username",
                        value
                      )
                    }
                  />

                  <CredentialInput
                    label="SMTP Password / App Password"
                    type="password"
                    value={values.password}
                    required
                    disabled={submitting}
                    error={errors.password}
                    placeholder="Enter SMTP password"
                    description="Use an application-specific password when required by your email provider."
                    onChange={(value) =>
                      updateField(
                        "password",
                        value
                      )
                    }
                  />

                  <CredentialInput
                    label="Sender Email"
                    type="email"
                    value={values.fromEmail}
                    required
                    disabled={submitting}
                    error={errors.fromEmail}
                    placeholder="sender@example.com"
                    onChange={(value) =>
                      updateField(
                        "fromEmail",
                        value
                      )
                    }
                  />

                  <CredentialInput
                    label="Sender Display Name"
                    value={values.fromName}
                    disabled={submitting}
                    error={errors.fromName}
                    placeholder="AgentFlow AI"
                    onChange={(value) =>
                      updateField(
                        "fromName",
                        value
                      )
                    }
                  />

                </>

              )}

            </section>

          )}

          {/* Security notice */}

          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">

            <ShieldCheck
              size={20}
              className="mt-0.5 shrink-0 text-emerald-400"
            />

            <div>

              <p className="text-xs font-semibold text-emerald-400">

                Encrypted Credential Storage

              </p>

              <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">

                Authentication secrets are encrypted
                on the backend before storage.
                Workflows reference credential IDs
                instead of storing authentication
                secrets directly.

              </p>

            </div>

          </div>

          {/* Submission error */}

          {submitError && (

            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/5 p-3"
            >

              <AlertCircle
                size={16}
                className="mt-0.5 shrink-0 text-red-400"
              />

              <p className="text-xs text-red-400">

                {submitError}

              </p>

            </div>

          )}

        </div>

        {/* Footer */}

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-zinc-800 bg-zinc-900 px-6 py-4">

          <button
            type="button"
            disabled={submitting}
            onClick={handleClose}
            className="rounded-lg border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >

            Cancel

          </button>

          <button
            type="submit"
            disabled={submitting}
            className="flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >

            {submitting ? (

              <>

                <Loader2
                  size={16}
                  className="animate-spin"
                />

                Saving...

              </>

            ) : (

              <>

                <ShieldCheck size={16} />

                {mode === "create"
                  ? "Create Credential"
                  : "Save Changes"}

              </>

            )}

          </button>

        </div>

      </form>

    </dialog>
  );
}