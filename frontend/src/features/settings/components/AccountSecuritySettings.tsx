import { useState } from "react";

import type { FormEvent } from "react";

import {
  ShieldCheck,
  ShieldAlert,
  LockKeyhole,
  Eye,
  EyeOff,
  CheckCircle2,
  Circle,
  KeyRound,
  Mail,
  LogOut,
  Monitor,
  Fingerprint,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import { useAuthStore } from "../../../store/auth.store";

import {
  useSettingsStore,
  getSettingsErrorMessage,
} from "../../../store/settings.store";

import type {
  ChangePasswordInput,
} from "../../../types/settings.types";

import {
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsButton,
  SettingsAlert,
  SettingsSkeleton,
} from "./SettingsUI";

// ==========================================
// EMPTY PASSWORD FORM
// ==========================================

const createEmptyPasswordForm =
  (): ChangePasswordInput => ({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

// ==========================================
// PASSWORD REQUIREMENTS
// ==========================================

interface PasswordRequirement {
  label: string;
  satisfied: boolean;
}

function getPasswordRequirements(
  password: string
): PasswordRequirement[] {

  return [
    {
      label: "At least 8 characters",
      satisfied: password.length >= 8,
    },
    {
      label: "At least one uppercase letter",
      satisfied: /[A-Z]/.test(password),
    },
    {
      label: "At least one lowercase letter",
      satisfied: /[a-z]/.test(password),
    },
    {
      label: "At least one number",
      satisfied: /[0-9]/.test(password),
    },
    {
      label: "At least one special character",
      satisfied: /[^A-Za-z0-9\s]/.test(
        password
      ),
    },
    {
      label: "Maximum 72 UTF-8 bytes",
      satisfied:
        password.length > 0 &&
        new TextEncoder()
          .encode(password).length <= 72,
    },
  ];
}

// ==========================================
// PASSWORD STRENGTH INDICATOR
// ==========================================

function PasswordStrength({
  password,
}: {
  password: string;
}) {

  const requirements =
    getPasswordRequirements(password);

  const completed =
    requirements.filter(
      (requirement) => requirement.satisfied
    ).length;

  const allRequirementsMet =
    requirements.every(
      (requirement) => requirement.satisfied
    );

  const strength =
    password.length === 0
      ? 0
      : Math.ceil(
          (completed / requirements.length) * 4
        );

  const label =
    password.length === 0
      ? "Not entered"
      : allRequirementsMet
        ? "Requirements met"
        : completed >= 4
          ? "Almost complete"
          : completed >= 2
            ? "Incomplete"
            : "Weak";

  const barColor =
    allRequirementsMet
      ? "bg-emerald-500"
      : completed >= 4
        ? "bg-amber-500"
        : completed >= 2
          ? "bg-orange-500"
          : "bg-red-500";

  const labelColor =
    allRequirementsMet
      ? "text-emerald-400"
      : password.length === 0
        ? "text-zinc-500"
        : "text-amber-400";

  return (
    <div className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

      <div className="flex items-center justify-between gap-3">

        <span className="text-xs font-medium text-zinc-400">
          Password requirements
        </span>

        <span
          className={`text-xs font-medium ${labelColor}`}
        >
          {label}
        </span>

      </div>

      {/* PROGRESS INDICATOR */}

      <div className="flex gap-1.5">

        {[1, 2, 3, 4].map((level) => (

          <div
            key={level}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              strength >= level
                ? barColor
                : "bg-zinc-800"
            }`}
          />

        ))}

      </div>

      {/* REQUIREMENT CHECKLIST */}

      <div className="grid gap-2.5 sm:grid-cols-2">

        {requirements.map((requirement) => (

          <div
            key={requirement.label}
            className="flex items-center gap-2"
          >

            {requirement.satisfied ? (

              <CheckCircle2
                size={15}
                className="shrink-0 text-emerald-400"
              />

            ) : (

              <Circle
                size={15}
                className="shrink-0 text-zinc-600"
              />

            )}

            <span
              className={`text-xs ${
                requirement.satisfied
                  ? "text-emerald-400"
                  : "text-zinc-500"
              }`}
            >
              {requirement.label}
            </span>

          </div>

        ))}

      </div>

      <p className="text-xs leading-relaxed text-zinc-600">
        Use a unique password or passphrase that you
        do not use on other websites.
      </p>

    </div>
  );
}

// ==========================================
// PASSWORD INPUT COMPONENT
// ==========================================

interface PasswordInputProps {
  id: string;
  value: string;
  placeholder: string;
  autoComplete:
    | "current-password"
    | "new-password";
  disabled?: boolean;
  onChange: (value: string) => void;
}

function PasswordInput({
  id,
  value,
  placeholder,
  autoComplete,
  disabled = false,
  onChange,
}: PasswordInputProps) {

  const [visible, setVisible] =
    useState(false);

  return (
    <div className="relative">

      <LockKeyhole
        size={16}
        className="pointer-events-none absolute left-3 top-3 text-zinc-500"
      />

      <SettingsInput
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
        spellCheck={false}
        className="pl-10 pr-11"
        onChange={(event) =>
          onChange(event.target.value)
        }
      />

      <button
        type="button"
        aria-label={
          visible
            ? "Hide password"
            : "Show password"
        }
        aria-controls={id}
        aria-pressed={visible}
        disabled={disabled}
        onClick={() =>
          setVisible((previous) => !previous)
        }
        className="absolute right-3 top-3 rounded text-zinc-500 transition hover:text-zinc-200 disabled:opacity-50"
      >

        {visible ? (
          <EyeOff size={17} />
        ) : (
          <Eye size={17} />
        )}

      </button>

    </div>
  );
}

// ==========================================
// ACCOUNT SECURITY COMPONENT
// ==========================================

export default function AccountSecuritySettings() {

  const navigate = useNavigate();

  const profile = useSettingsStore(
    (state) => state.profile
  );

  const isLoading = useSettingsStore(
    (state) => state.isLoading
  );

  const isSaving = useSettingsStore(
    (state) => state.isSaving
  );

  const activeAction = useSettingsStore(
    (state) => state.activeAction
  );

  const changePassword = useSettingsStore(
    (state) => state.changePassword
  );

  const [form, setForm] =
    useState<ChangePasswordInput>(
      createEmptyPasswordForm
    );

  const [error, setError] =
    useState<string | null>(null);

  const [isLoggingOut, setIsLoggingOut] =
    useState(false);

  const [
    passwordChangeCompleted,
    setPasswordChangeCompleted,
  ] = useState(false);

  const [
    passwordFieldGeneration,
    setPasswordFieldGeneration,
  ] = useState(0);

  // ========================================
  // FORM STATE
  // ========================================

  const requirements =
    getPasswordRequirements(
      form.newPassword
    );

  const requirementsSatisfied =
    requirements.every(
      (requirement) => requirement.satisfied
    );

  const passwordsMatch =
    form.confirmPassword.length > 0 &&
    form.newPassword === form.confirmPassword;

  const passwordIsDifferent =
    form.currentPassword !== form.newPassword;

  const currentPasswordValid =
    form.currentPassword.length > 0 &&
    new TextEncoder()
      .encode(form.currentPassword).length <= 72;

  const isPasswordSaving =
    isSaving && activeAction === "password";

  const controlsDisabled =
    isSaving ||
    isLoading ||
    isLoggingOut ||
    passwordChangeCompleted;

  const canSubmit =
    currentPasswordValid &&
    requirementsSatisfied &&
    passwordsMatch &&
    passwordIsDifferent &&
    !controlsDisabled;

  const hasInput =
    Boolean(
      form.currentPassword ||
      form.newPassword ||
      form.confirmPassword
    );

  // ========================================
  // UPDATE PASSWORD FIELD
  // ========================================

  const updateField = (
    field: keyof ChangePasswordInput,
    value: string
  ) => {

    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setError(null);
  };

  // ========================================
  // RESET PASSWORD FORM
  // ========================================

  const resetForm = () => {

    setForm(createEmptyPasswordForm());

    setError(null);

    // Remount password inputs so their
    // visibility state is also reset.

    setPasswordFieldGeneration(
      (previous) => previous + 1
    );
  };

  // ========================================
  // FORCE REAUTHENTICATION
  // ========================================

  const requireFreshLogin = async (
    expectedGeneration: number
  ) => {

    setIsLoggingOut(true);

    try {

      const auth =
        useAuthStore.getState();

      if (
        auth.authGeneration ===
        expectedGeneration
      ) {

        try {

          await auth.logout();

        } catch {

          // Server-side password changes have
          // already invalidated older JWTs.
          //
          // Local authentication must still
          // be cleared if logout fails.

          if (
            useAuthStore
              .getState()
              .authGeneration ===
            expectedGeneration
          ) {

            useAuthStore
              .getState()
              .clearAuth();
          }
        }
      }

    } finally {

      setIsLoggingOut(false);

      if (
        !useAuthStore
          .getState()
          .isAuthenticated
      ) {

        navigate("/login", {
          replace: true,

          state: {
            message:
              "Password changed successfully. Please log in with your new password.",
          },
        });
      }
    }
  };

  // ========================================
  // CHANGE PASSWORD
  // ========================================

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {

    event.preventDefault();

    if (controlsDisabled) {
      return;
    }

    setError(null);

    if (!currentPasswordValid) {

      setError(
        "Enter a valid current password."
      );

      return;
    }

    if (!requirementsSatisfied) {

      setError(
        "Your new password must satisfy all password requirements."
      );

      return;
    }

    if (!passwordsMatch) {

      setError(
        "New password and confirmation do not match."
      );

      return;
    }

    if (!passwordIsDifferent) {

      setError(
        "Your new password must be different from your current password."
      );

      return;
    }

    const generation =
      useAuthStore.getState().authGeneration;

    try {

      const result =
        await changePassword({
          currentPassword:
            form.currentPassword,

          newPassword:
            form.newPassword,

          confirmPassword:
            form.confirmPassword,
        });

      if (!result.passwordChanged) {

        throw new Error(
          "Password change could not be confirmed."
        );
      }

      setPasswordChangeCompleted(true);

      // Remove passwords from component state
      // immediately after successful submission.

      resetForm();

      if (
        result.requiresReauthentication
      ) {

        await requireFreshLogin(
          generation
        );
      }

    } catch (error) {

      if (
        useAuthStore
          .getState()
          .authGeneration === generation
      ) {

        setError(
          getSettingsErrorMessage(error)
        );
      }
    }
  };

  // ========================================
  // LOADING STATE
  // ========================================

  if (!profile) {

    if (isLoading) {
      return <SettingsSkeleton />;
    }

    return (
      <SettingsAlert
        type="info"
        message="Account security information is unavailable. Refresh your account settings and try again."
      />
    );
  }

  // ========================================
  // COMPONENT RENDER
  // ========================================

  return (
    <div className="space-y-6">

      {/* ACCOUNT SECURITY OVERVIEW */}

      <SettingsCard
        title="Account security"
        description="Manage your authentication and protect your AgentFlow account."
        icon={<ShieldCheck size={20} />}
      >

        <div className="grid gap-4 sm:grid-cols-2">

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

            <div className="flex items-center gap-2">

              <Fingerprint
                size={19}
                className="text-violet-400"
              />

              <p className="text-sm font-medium text-zinc-200">
                Password authentication
              </p>

            </div>

            <p className="mt-2 text-xs leading-relaxed text-zinc-500">
              Your account uses password-based
              authentication with secure password hashing.
            </p>

            <div className="mt-3 flex items-center gap-1.5 text-xs text-emerald-400">

              <CheckCircle2 size={14} />

              Configured

            </div>

          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

            <div className="flex items-center gap-2">

              <Mail
                size={19}
                className="text-violet-400"
              />

              <p className="text-sm font-medium text-zinc-200">
                Email verification
              </p>

            </div>

            <p className="mt-2 break-all text-xs text-zinc-500">
              {profile.email}
            </p>

            <div
              className={`mt-3 flex items-center gap-1.5 text-xs ${
                profile.isEmailVerified
                  ? "text-emerald-400"
                  : "text-amber-400"
              }`}
            >

              {profile.isEmailVerified ? (
                <CheckCircle2 size={14} />
              ) : (
                <ShieldAlert size={14} />
              )}

              {profile.isEmailVerified
                ? "Verified"
                : "Not verified"}

            </div>

          </div>

        </div>

      </SettingsCard>

      {/* CHANGE PASSWORD */}

      <SettingsCard
        title="Change password"
        description="Update your password to protect your account."
        icon={<KeyRound size={20} />}
      >

        <SettingsAlert
          type="info"
          message="Changing your password invalidates previously issued access and refresh tokens. You will need to log in again on your devices."
        />

        {error && (
          <SettingsAlert
            type="error"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        {passwordChangeCompleted && (
          <SettingsAlert
            type="success"
            message="Password changed successfully. Please authenticate again."
          />
        )}

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          className="space-y-5"
        >

          <SettingsField
            label="Current password"
            htmlFor="security-current-password"
            required
            description="Enter your existing password to authorize this change."
          >

            <PasswordInput
              key={`current-${passwordFieldGeneration}`}
              id="security-current-password"
              value={form.currentPassword}
              placeholder="Enter current password"
              autoComplete="current-password"
              disabled={controlsDisabled}
              onChange={(value) =>
                updateField(
                  "currentPassword",
                  value
                )
              }
            />

          </SettingsField>

          <SettingsField
            label="New password"
            htmlFor="security-new-password"
            required
          >

            <PasswordInput
              key={`new-${passwordFieldGeneration}`}
              id="security-new-password"
              value={form.newPassword}
              placeholder="Enter new password"
              autoComplete="new-password"
              disabled={controlsDisabled}
              onChange={(value) =>
                updateField(
                  "newPassword",
                  value
                )
              }
            />

          </SettingsField>

          <PasswordStrength
            password={form.newPassword}
          />

          <SettingsField
            label="Confirm new password"
            htmlFor="security-confirm-password"
            required
          >

            <PasswordInput
              key={`confirm-${passwordFieldGeneration}`}
              id="security-confirm-password"
              value={form.confirmPassword}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              disabled={controlsDisabled}
              onChange={(value) =>
                updateField(
                  "confirmPassword",
                  value
                )
              }
            />

          </SettingsField>

          {form.confirmPassword && (

            <div
              className={`flex items-center gap-2 text-xs ${
                passwordsMatch
                  ? "text-emerald-400"
                  : "text-red-400"
              }`}
            >

              {passwordsMatch ? (
                <CheckCircle2 size={15} />
              ) : (
                <ShieldAlert size={15} />
              )}

              {passwordsMatch
                ? "Passwords match"
                : "Passwords do not match"}

            </div>

          )}

          {form.newPassword &&
            form.currentPassword &&
            !passwordIsDifferent && (

              <SettingsAlert
                type="warning"
                message="Your new password must be different from your current password."
              />

            )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-800 pt-5">

            <SettingsButton
              variant="secondary"
              disabled={
                controlsDisabled ||
                !hasInput
              }
              onClick={resetForm}
            >
              Clear form
            </SettingsButton>

            <SettingsButton
              type="submit"
              loading={
                isPasswordSaving ||
                isLoggingOut
              }
              disabled={!canSubmit}
              icon={<LockKeyhole size={16} />}
            >
              {isLoggingOut
                ? "Signing out..."
                : isPasswordSaving
                  ? "Updating password..."
                  : "Change password"}
            </SettingsButton>

          </div>

        </form>

      </SettingsCard>

      {/* SESSION SECURITY */}

      <SettingsCard
        title="Session security"
        description="Understand how authenticated sessions are protected."
        icon={<Monitor size={20} />}
      >

        <div className="space-y-3">

          {[
            {
              title: "Access token validation",
              description:
                "Protected requests validate JWT signatures, expiration, account status and token version.",
            },
            {
              title: "Refresh token rotation",
              description:
                "Refresh tokens are replaced during successful refresh operations.",
            },
            {
              title: "Password change protection",
              description:
                "Changing your password invalidates authentication tokens from the previous account version.",
            },
            {
              title: "Secure session storage",
              description:
                "Refresh token hashes are stored in the database rather than raw refresh tokens.",
            },
          ].map((item) => (

            <div
              key={item.title}
              className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-950/40 p-4"
            >

              <CheckCircle2
                size={17}
                className="mt-0.5 shrink-0 text-emerald-400"
              />

              <div>

                <p className="text-sm font-medium text-zinc-200">
                  {item.title}
                </p>

                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  {item.description}
                </p>

              </div>

            </div>

          ))}

        </div>

        <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">

          <LogOut
            size={18}
            className="mt-0.5 shrink-0 text-amber-400"
          />

          <div>

            <p className="text-sm font-medium text-amber-400">
              Reauthentication required after password changes
            </p>

            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Previously issued tokens cannot authorize
              new protected requests after their account
              version becomes outdated.
            </p>

          </div>

        </div>

      </SettingsCard>

    </div>
  );
}