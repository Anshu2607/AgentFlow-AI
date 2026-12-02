import {
  formatDateTime,
  useDateTimePreferences,
} from "../../../utils/dateTime.utils";
import {
  useEffect,
  useState,
} from "react";

import {
  UserRound,
  Mail,
  Camera,
  ShieldCheck,
  ShieldAlert,
  CalendarDays,
  Clock3,
  Trash2,
  ImageIcon,
  BadgeCheck,
} from "lucide-react";

import {
  useSettingsStore,
  getSettingsErrorMessage,
} from "../../../store/settings.store";

import type {
  UpdateProfileInput,
} from "../../../types/settings.types";

import {
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsButton,
  SettingsAlert,
  SettingsFormActions,
  SettingsSkeleton,
} from "./SettingsUI";

// ==========================================
// PROFILE FORM
// ==========================================

interface ProfileForm {
  name: string;
  avatar: string;
}

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function getInitials(name: string): string {

  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) =>
      part.charAt(0).toUpperCase()
    )
    .join("") || "U";
}

function isValidAvatarUrl(
  value: string
): boolean {

  if (!value.trim()) {
    return true;
  }

  try {

    const url = new URL(value.trim());

    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      value.trim().length <= 2048
    );

  } catch {
    return false;
  }
}



// ==========================================
// PROFILE SETTINGS COMPONENT
// ==========================================

export default function ProfileSettings() {

  const profile = useSettingsStore(
    (state) => state.profile
  );

  const dateTimePreferences = useDateTimePreferences();

  const timezone = dateTimePreferences.timezone;

  const formatProfileDate = (
    value: string | null
  ): string =>
    formatDateTime(
      value,
      dateTimePreferences,
      { fallback: "Not available" }
    );

  const isSaving = useSettingsStore(
    (state) => state.isSaving
  );

  const isLoading = useSettingsStore(
    (state) => state.isLoading
  );

  const activeAction = useSettingsStore(
    (state) => state.activeAction
  );

  const updateProfile = useSettingsStore(
    (state) => state.updateProfile
  );

  const removeAvatar = useSettingsStore(
    (state) => state.removeAvatar
  );

  const [form, setForm] =
    useState<ProfileForm>({
      name: profile?.name ?? "",
      avatar: profile?.avatar ?? "",
    });

  const [avatarError, setAvatarError] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [previewAvatar, setPreviewAvatar] =
    useState<string | null>(null);

  // ========================================
  // SYNCHRONIZE SERVER PROFILE
  // ========================================

  useEffect(() => {

    setForm({
      name: profile?.name ?? "",
      avatar: profile?.avatar ?? "",
    });

    setAvatarError(false);

    setPreviewAvatar(null);

    setError(null);

  }, [profile]);

  const displayAvatar =
    previewAvatar ?? profile?.avatar ?? null;

  useEffect(() => {
    setAvatarError(false);
  }, [displayAvatar]);

  // ========================================
  // LOADING AND EMPTY STATES
  // ========================================

  if (!profile) {

    if (isLoading) {
      return <SettingsSkeleton />;
    }

    return (
      <SettingsAlert
        type="info"
        message="Your profile information is not available. Refresh your account settings and try again."
      />
    );
  }

  // ========================================
  // FORM STATE
  // ========================================

  const isDirty =
    form.name !== profile.name ||
    form.avatar !== (profile.avatar ?? "");

  const isProfileSaving =
    isSaving &&
    activeAction === "profile";

  const isAvatarRemoving =
    isSaving &&
    activeAction === "avatar";

  const controlsDisabled =
    isSaving || isLoading;

  // ========================================
  // DISCARD UNSAVED CHANGES
  // ========================================

  const handleDiscard = () => {

    setForm({
      name: profile.name,
      avatar: profile.avatar ?? "",
    });

    setPreviewAvatar(null);

    setAvatarError(false);

    setError(null);
  };

  // ========================================
  // PREVIEW AVATAR
  // ========================================

  const handlePreviewAvatar = () => {

    setError(null);

    const avatar =
      form.avatar.trim();

    if (!avatar) {

      setError(
        "Enter an HTTPS image URL to preview your avatar."
      );

      return;
    }

    if (!isValidAvatarUrl(avatar)) {

      setError(
        "Please enter a valid HTTPS image URL."
      );

      return;
    }

    setAvatarError(false);

    setPreviewAvatar(avatar);
  };

  // ========================================
  // SAVE PROFILE
  // ========================================

  const handleSave = async () => {

    setError(null);

    const name =
      form.name.trim();

    const avatar =
      form.avatar.trim();

    if (
      name.length < 2 ||
      name.length > 100
    ) {

      setError(
        "Display name must contain between 2 and 100 characters."
      );

      return;
    }

    if (!isValidAvatarUrl(avatar)) {

      setError(
        "Avatar must be a valid HTTPS URL containing no credentials."
      );

      return;
    }

    const input: UpdateProfileInput = {};

    if (name !== profile.name) {
      input.name = name;
    }

    if (
      avatar !== (profile.avatar ?? "")
    ) {
      input.avatar =
        avatar || null;
    }

    if (Object.keys(input).length === 0) {

      handleDiscard();

      return;
    }

    try {

      await updateProfile(input);

      setPreviewAvatar(null);

    } catch (error) {

      setError(
        getSettingsErrorMessage(error)
      );
    }
  };

  // ========================================
  // REMOVE PROFILE AVATAR
  // ========================================

  const handleRemoveAvatar = async () => {

    setError(null);

    try {

      await removeAvatar();

      setPreviewAvatar(null);

    } catch (error) {

      setError(
        getSettingsErrorMessage(error)
      );
    }
  };

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="space-y-6">

      {/* PROFILE INFORMATION */}

      <SettingsCard
        title="Personal information"
        description="Manage your display name and profile identity."
        icon={<UserRound size={20} />}
        footer={
          <SettingsFormActions
            isDirty={isDirty}
            isSaving={isProfileSaving}
            disabled={controlsDisabled}
            onSave={() => {
              void handleSave();
            }}
            onDiscard={handleDiscard}
          />
        }
      >

        {error && (
          <SettingsAlert
            type="error"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        {/* AVATAR */}

        <div className="flex flex-col gap-5 rounded-xl border border-zinc-800 bg-zinc-950/40 p-4 sm:flex-row sm:items-center">

          <div className="relative shrink-0">

            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border border-violet-500/20 bg-violet-500/10 text-3xl font-semibold text-violet-300">

              {displayAvatar && !avatarError ? (

                <img
                  src={displayAvatar}
                  alt="Profile avatar"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  onError={() =>
                    setAvatarError(true)
                  }
                />

              ) : (

                getInitials(form.name)

              )}

            </div>

            <div className="absolute -bottom-1 -right-1 rounded-lg border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-400">

              <Camera size={15} />

            </div>

          </div>

          <div className="min-w-0 flex-1">

            <h3 className="truncate text-lg font-semibold text-white">
              {profile.name}
            </h3>

            <p className="mt-1 break-all text-sm text-zinc-500">
              {profile.email}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">

              <span className="rounded-md bg-violet-500/10 px-2.5 py-1 text-xs font-medium capitalize text-violet-400">

                {profile.role}

              </span>

              {profile.isEmailVerified ? (

                <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-400">

                  <BadgeCheck size={13} />

                  Verified email

                </span>

              ) : (

                <span className="rounded-md bg-zinc-800 px-2.5 py-1 text-xs text-zinc-400">

                  Unverified email

                </span>

              )}

            </div>

          </div>

        </div>

        {/* DISPLAY NAME */}

        <SettingsField
          label="Display name"
          htmlFor="profile-display-name"
          required
          description="Your name appears throughout your AgentFlow workspace."
        >

          <SettingsInput
            id="profile-display-name"
            value={form.name}
            maxLength={100}
            autoComplete="name"
            placeholder="Enter your name"
            disabled={controlsDisabled}
            onChange={(event) => {

              setForm((previous) => ({
                ...previous,
                name: event.target.value,
              }));

              setError(null);
            }}
          />

        </SettingsField>

        {/* EMAIL ADDRESS */}

        <SettingsField
          label="Email address"
          htmlFor="profile-email"
          description="Email modification is unavailable until email ownership verification is implemented."
        >

          <div className="relative">

            <Mail
              size={16}
              className="absolute left-3 top-3 text-zinc-500"
            />

            <SettingsInput
              id="profile-email"
              type="email"
              value={profile.email}
              readOnly
              className="pl-10"
            />

          </div>

        </SettingsField>

        {/* AVATAR URL */}

        <SettingsField
          label="Profile image URL"
          htmlFor="profile-avatar-url"
          description="Use an HTTPS image URL from a trusted source. Leave blank to remove your profile image."
        >

          <div className="flex flex-col gap-2 sm:flex-row">

            <SettingsInput
              id="profile-avatar-url"
              type="url"
              placeholder="https://example.com/avatar.png"
              value={form.avatar}
              maxLength={2048}
              disabled={controlsDisabled}
              onChange={(event) => {

                setForm((previous) => ({
                  ...previous,
                  avatar: event.target.value,
                }));

                setError(null);

                setPreviewAvatar(null);
              }}
            />

            <SettingsButton
              variant="secondary"
              disabled={
                controlsDisabled ||
                !form.avatar.trim()
              }
              icon={<ImageIcon size={16} />}
              onClick={handlePreviewAvatar}
            >
              Preview
            </SettingsButton>

          </div>

        </SettingsField>

        {avatarError && displayAvatar && (
          <SettingsAlert
            type="warning"
            message="The profile image could not be loaded. Your initials will be displayed instead."
          />
        )}

        {profile.avatar && (

          <SettingsButton
            variant="danger"
            loading={isAvatarRemoving}
            disabled={
              controlsDisabled ||
              isDirty
            }
            icon={<Trash2 size={15} />}
            onClick={() => {
              void handleRemoveAvatar();
            }}
          >
            Remove current avatar
          </SettingsButton>

        )}

      </SettingsCard>

      {/* ACCOUNT INFORMATION */}

      <SettingsCard
        title="Account information"
        description="View your account status and activity."
        icon={<ShieldCheck size={20} />}
      >

        <div className="grid gap-4 sm:grid-cols-2">

          {/* ACCOUNT STATUS */}

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

            <p className="text-xs font-medium text-zinc-500">
              Account status
            </p>

            <div className="mt-2 flex items-center gap-2">

              {profile.isActive ? (

                <ShieldCheck
                  size={17}
                  className="text-emerald-400"
                />

              ) : (

                <ShieldAlert
                  size={17}
                  className="text-red-400"
                />

              )}

              <span
                className={`text-sm font-medium ${
                  profile.isActive
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {profile.isActive
                  ? "Active"
                  : "Inactive"}
              </span>

            </div>

          </div>

          {/* ROLE */}

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

            <p className="text-xs font-medium text-zinc-500">
              Account role
            </p>

            <div className="mt-2 flex items-center gap-2">

              <UserRound
                size={17}
                className="text-violet-400"
              />

              <span className="text-sm font-medium capitalize text-zinc-200">
                {profile.role}
              </span>

            </div>

          </div>

          {/* ACCOUNT CREATION */}

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

            <p className="flex items-center gap-2 text-xs font-medium text-zinc-500">

              <CalendarDays size={15} />

              Member since

            </p>

            <p className="mt-2 text-sm text-zinc-200">

              {formatProfileDate(profile.createdAt)}

            </p>

          </div>

          {/* LAST LOGIN */}

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-4">

            <p className="flex items-center gap-2 text-xs font-medium text-zinc-500">

              <Clock3 size={15} />

              Last login

            </p>

            <p className="mt-2 text-sm text-zinc-200">

              {formatProfileDate(profile.lastLogin)}

            </p>

          </div>

        </div>

        <p className="text-xs text-zinc-600">
          Account timestamps are displayed using your workspace timezone: {timezone}.
        </p>

      </SettingsCard>

    </div>
  );
}