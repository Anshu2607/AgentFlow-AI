import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  ShieldOff,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Trash2,
  X,
  LockKeyhole,
  Filter,
} from "lucide-react";

import credentialService
  from "../services/credential.service";

import type {
  Credential,
  CredentialType,
} from "../types/credential.types";

import {
  credentialTypeDefinitions,
} from "../types/credential.types";

import CredentialCard
  from "../features/credentials/components/CredentialCard";

import CredentialModal
  from "../features/credentials/components/CredentialModal";

type StatusFilter =
  | "all"
  | "active"
  | "inactive";

type TypeFilter =
  | "all"
  | CredentialType;

const PAGE_SIZE = 12;

const filterClass =
  "rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs text-zinc-300 outline-none transition-colors focus:border-violet-500";

export default function Credentials() {

  // Credential data.

  const [credentials, setCredentials] =
    useState<Credential[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  // Filters.

  const [search, setSearch] =
    useState("");

  const [debouncedSearch, setDebouncedSearch] =
    useState("");

  const [typeFilter, setTypeFilter] =
    useState<TypeFilter>("all");

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all");

  // Pagination.

  const [page, setPage] =
    useState(1);

  const [totalPages, setTotalPages] =
    useState(1);

  const [total, setTotal] =
    useState(0);

  // Modal state.

  const [modalOpen, setModalOpen] =
    useState(false);

  const [editingCredential, setEditingCredential] =
    useState<Credential | null>(null);

  // Delete confirmation.

  const [deletingCredential, setDeletingCredential] =
    useState<Credential | null>(null);

  // Track credential actions.

  const [busyId, setBusyId] =
    useState<string | null>(null);

  const [revision, setRevision] =
    useState(0);

  // Debounce search.

  useEffect(() => {

    const timeout =
      window.setTimeout(() => {

        setDebouncedSearch(
          search.trim()
        );

        setPage(1);

      }, 350);

    return () =>
      window.clearTimeout(timeout);

  }, [search]);

  // Load current user's credentials.

  useEffect(() => {

    let cancelled = false;

    const loadCredentials = async () => {

      setLoading(true);

      setError("");

      try {

        const response =
          await credentialService.getAll({

            page,

            limit: PAGE_SIZE,

            ...(debouncedSearch
              ? {
                  search: debouncedSearch,
                }
              : {}),

            ...(typeFilter !== "all"
              ? {
                  type: typeFilter,
                }
              : {}),

            ...(statusFilter !== "all"
              ? {
                  isActive:
                    statusFilter === "active",
                }
              : {}),
          });

        if (cancelled) {
          return;
        }

        const nextTotalPages =
          Math.max(
            1,
            response.pagination.totalPages
          );

        if (page > nextTotalPages) {

          setPage(nextTotalPages);

          return;
        }

        setCredentials(
          response.credentials
        );

        setTotal(
          response.pagination.total
        );

        setTotalPages(
          nextTotalPages
        );

      } catch {

        if (!cancelled) {

          setCredentials([]);

          setTotal(0);

          setTotalPages(1);

          setError(
            "Unable to load credentials. Please refresh and try again."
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
    page,
    debouncedSearch,
    typeFilter,
    statusFilter,
    revision,
  ]);

  // Refresh credential list.

  const refreshCredentials =
    useCallback(() => {

      setRevision(
        (previous) => previous + 1
      );

    }, []);

  // Automatically dismiss success messages.

  useEffect(() => {

    if (!success) {
      return;
    }

    const timeout =
      window.setTimeout(() => {

        setSuccess("");

      }, 4500);

    return () =>
      window.clearTimeout(timeout);

  }, [success]);

  // Create credential.

  const handleCreate = () => {

    setEditingCredential(null);

    setModalOpen(true);
  };

  // Edit credential.

  const handleEdit = (
    credential: Credential
  ) => {

    setEditingCredential(
      credential
    );

    setModalOpen(true);
  };

  // Close credential modal.

  const handleCloseModal = () => {

    setModalOpen(false);

    setEditingCredential(null);
  };

  // Handle successful creation/update.

  const handleSaved = (
    credential: Credential
  ) => {

    setSuccess(
      editingCredential
        ? `${credential.name} updated successfully.`
        : `${credential.name} created successfully.`
    );

    setPage(1);

    refreshCredentials();
  };

  // Activate or deactivate credential.

  const handleToggle = async (
    credential: Credential
  ) => {

    if (busyId) {
      return;
    }

    setBusyId(credential._id);

    setError("");

    setSuccess("");

    try {

      if (credential.isActive) {

        await credentialService.deactivate(
          credential._id
        );

      } else {

        await credentialService.activate(
          credential._id
        );
      }

      setSuccess(
        credential.isActive
          ? "Credential deactivated successfully."
          : "Credential activated successfully."
      );

      refreshCredentials();

    } catch {

      setError(
        "Unable to change credential status."
      );

    } finally {

      setBusyId(null);
    }
  };

  // Delete credential.

  const handleDelete = async () => {

    if (
      !deletingCredential ||
      busyId
    ) {
      return;
    }

    setBusyId(
      deletingCredential._id
    );

    setError("");

    setSuccess("");

    try {

      await credentialService.remove(
        deletingCredential._id
      );

      setDeletingCredential(null);

      setSuccess(
        "Credential deleted successfully."
      );

      refreshCredentials();

    } catch {

      setDeletingCredential(null);

      setError(
        "Unable to delete credential. It may still be in use."
      );

    } finally {

      setBusyId(null);
    }
  };

  // Reset all filters.

  const clearFilters = () => {

    setSearch("");

    setDebouncedSearch("");

    setTypeFilter("all");

    setStatusFilter("all");

    setPage(1);
  };

  const hasFilters =
    Boolean(search.trim()) ||
    typeFilter !== "all" ||
    statusFilter !== "all";

  // These counts apply to the current page.

  const activeCount =
    credentials.filter(
      (credential) =>
        credential.isActive
    ).length;

  const inactiveCount =
    credentials.filter(
      (credential) =>
        !credential.isActive
    ).length;

  return (

    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8">

      {/* Page header */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400">

              <KeyRound size={23} />

            </div>

            <h1 className="text-2xl font-bold tracking-tight text-zinc-100">

              Credentials

            </h1>

          </div>

          <p className="mt-3 text-sm text-zinc-500">

            Securely manage authentication
            credentials for your workflow
            integrations.

          </p>

        </div>

        <button
          type="button"
          onClick={handleCreate}
          className="flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-500"
        >

          <Plus size={18} />

          New Credential

        </button>

      </div>

      {/* Statistics */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">

          <div className="flex items-center justify-between">

            <p className="text-xs font-medium text-zinc-500">

              {hasFilters
                ? "Matching Credentials"
                : "Total Credentials"}

            </p>

            <div className="rounded-lg bg-violet-500/10 p-2 text-violet-400">

              <KeyRound size={18} />

            </div>

          </div>

          <p className="mt-3 text-3xl font-semibold text-zinc-100">

            {loading ? "—" : total}

          </p>

          <p className="mt-2 text-[11px] text-zinc-500">

            Available credential records

          </p>

        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">

          <div className="flex items-center justify-between">

            <p className="text-xs font-medium text-zinc-500">

              Active on This Page

            </p>

            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400">

              <ShieldCheck size={18} />

            </div>

          </div>

          <p className="mt-3 text-3xl font-semibold text-emerald-400">

            {loading ? "—" : activeCount}

          </p>

          <p className="mt-2 text-[11px] text-zinc-500">

            Enabled for workflow execution

          </p>

        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">

          <div className="flex items-center justify-between">

            <p className="text-xs font-medium text-zinc-500">

              Inactive on This Page

            </p>

            <div className="rounded-lg bg-amber-500/10 p-2 text-amber-400">

              <ShieldOff size={18} />

            </div>

          </div>

          <p className="mt-3 text-3xl font-semibold text-amber-400">

            {loading ? "—" : inactiveCount}

          </p>

          <p className="mt-2 text-[11px] text-zinc-500">

            Disabled credentials

          </p>

        </div>

      </div>

      {/* Security banner */}

      <div className="flex items-start gap-3 rounded-xl border border-violet-500/20 bg-violet-500/5 p-4">

        <LockKeyhole
          size={20}
          className="mt-0.5 shrink-0 text-violet-400"
        />

        <div>

          <p className="text-sm font-medium text-zinc-200">

            Secure Credential Management

          </p>

          <p className="mt-1 text-xs leading-relaxed text-zinc-500">

            Credentials are encrypted before
            database storage and isolated by
            account. Workflows reference
            credential IDs instead of storing
            secrets directly.

          </p>

        </div>

      </div>

      {/* Search and filters */}

      <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 xl:flex-row xl:items-center">

        <div className="relative flex-1">

          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />

          <input
            type="search"
            aria-label="Search credentials"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search credentials..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2.5 pl-10 pr-3 text-sm text-zinc-200 outline-none transition-colors placeholder:text-zinc-600 focus:border-violet-500"
          />

        </div>

        <div className="flex flex-wrap items-center gap-2">

          <Filter
            size={16}
            className="text-zinc-500"
          />

          <select
            aria-label="Filter by credential type"
            value={typeFilter}
            onChange={(event) => {

              setTypeFilter(
                event.target.value as TypeFilter
              );

              setPage(1);
            }}
            className={filterClass}
          >

            <option value="all">

              All Types

            </option>

            {credentialTypeDefinitions.map(
              (definition) => (

                <option
                  key={definition.type}
                  value={definition.type}
                >

                  {definition.label}

                </option>

              )
            )}

          </select>

          <select
            aria-label="Filter by credential status"
            value={statusFilter}
            onChange={(event) => {

              setStatusFilter(
                event.target.value as StatusFilter
              );

              setPage(1);
            }}
            className={filterClass}
          >

            <option value="all">

              All Statuses

            </option>

            <option value="active">

              Active

            </option>

            <option value="inactive">

              Inactive

            </option>

          </select>

          {hasFilters && (

            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg px-3 py-2 text-xs text-zinc-400 hover:text-zinc-100"
            >

              Clear Filters

            </button>

          )}

          <button
            type="button"
            disabled={loading}
            onClick={refreshCredentials}
            aria-label="Refresh credentials"
            title="Refresh credentials"
            className="rounded-lg border border-zinc-800 p-2.5 text-zinc-400 transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >

            <RefreshCw
              size={16}
              className={
                loading
                  ? "animate-spin"
                  : ""
              }
            />

          </button>

        </div>

      </div>

      {/* Success notification */}

      {success && (

        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4"
        >

          <CheckCircle2
            size={19}
            className="shrink-0 text-emerald-400"
          />

          <p className="flex-1 text-sm text-emerald-400">

            {success}

          </p>

          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setSuccess("")}
            className="text-emerald-400"
          >

            <X size={16} />

          </button>

        </div>

      )}

      {/* Error notification */}

      {error && (

        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4"
        >

          <AlertCircle
            size={19}
            className="shrink-0 text-red-400"
          />

          <p className="flex-1 text-sm text-red-400">

            {error}

          </p>

          <button
            type="button"
            onClick={refreshCredentials}
            className="rounded-lg border border-red-500/20 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/10"
          >

            Retry

          </button>

        </div>

      )}

      {/* Loading state */}

      {loading ? (

        <div className="flex min-h-[320px] flex-col items-center justify-center gap-3">

          <Loader2
            size={32}
            className="animate-spin text-violet-400"
          />

          <p className="text-sm text-zinc-500">

            Loading credentials...

          </p>

        </div>

      ) : credentials.length === 0 ? (

        /* Empty state */

        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-8 text-center">

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-400">

            <KeyRound size={30} />

          </div>

          <h2 className="mt-5 text-lg font-semibold text-zinc-200">

            {hasFilters
              ? "No matching credentials"
              : error
                ? "Credentials unavailable"
                : "No credentials yet"}

          </h2>

          <p className="mt-2 max-w-sm text-sm leading-relaxed text-zinc-500">

            {hasFilters
              ? "Try changing your filters or search query."
              : error
                ? "Refresh the page to retrieve your credentials."
                : "Create your first encrypted credential to connect Slack, email services or external APIs."}

          </p>

          <button
            type="button"
            onClick={
              hasFilters
                ? clearFilters
                : error
                  ? refreshCredentials
                  : handleCreate
            }
            className="mt-5 flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500"
          >

            {!hasFilters && !error && (

              <Plus size={16} />

            )}

            {hasFilters
              ? "Clear Filters"
              : error
                ? "Refresh"
                : "Create Credential"}

          </button>

        </div>

      ) : (

        /* Credential grid */

        <>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">

            {credentials.map(
              (credential) => (

                <CredentialCard
                  key={credential._id}
                  credential={credential}
                  busy={
                    busyId === credential._id
                  }
                  onEdit={handleEdit}
                  onToggle={handleToggle}
                  onDelete={
                    setDeletingCredential
                  }
                />

              )
            )}

          </div>

          {/* Pagination */}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">

            <p className="text-xs text-zinc-500">

              Showing{" "}

              {Math.min(
                (page - 1) * PAGE_SIZE + 1,
                total
              )}

              {" "}–{" "}

              {Math.min(
                page * PAGE_SIZE,
                total
              )}

              {" "}of {total} credentials

            </p>

            <div className="flex items-center gap-3">

              <button
                type="button"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() =>
                  setPage(
                    (previous) => previous - 1
                  )
                }
                className="rounded-lg border border-zinc-800 p-2 text-zinc-300 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-30"
              >

                <ChevronLeft size={16} />

              </button>

              <span className="text-xs text-zinc-400">

                Page {page} of {totalPages}

              </span>

              <button
                type="button"
                aria-label="Next page"
                disabled={page >= totalPages}
                onClick={() =>
                  setPage(
                    (previous) => previous + 1
                  )
                }
                className="rounded-lg border border-zinc-800 p-2 text-zinc-300 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-30"
              >

                <ChevronRight size={16} />

              </button>

            </div>

          </div>

        </>

      )}

      {/* Create/Edit Credential Modal */}

      {modalOpen && (

        <CredentialModal
          key={
            editingCredential?._id ??
            "create"
          }
          credential={editingCredential}
          onClose={handleCloseModal}
          onSuccess={handleSaved}
        />

      )}

      {/* Delete confirmation */}

      {deletingCredential && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">

          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-credential-title"
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
          >

            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 text-red-400">

              <Trash2 size={24} />

            </div>

            <h2
              id="delete-credential-title"
              className="mt-4 text-lg font-semibold text-zinc-100"
            >

              Delete Credential?

            </h2>

            <p className="mt-3 text-sm leading-relaxed text-zinc-400">

              Are you sure you want to delete{" "}

              <span className="font-semibold text-zinc-200">

                {deletingCredential.name}

              </span>

              ?

            </p>

            <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">

              <p className="text-xs leading-relaxed text-amber-400">

                Workflows referencing this credential
                may fail after deletion. This action
                cannot be undone.

              </p>

            </div>

            <div className="mt-6 flex items-center justify-end gap-3">

              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() =>
                  setDeletingCredential(null)
                }
                className="rounded-lg border border-zinc-700 px-4 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
              >

                Cancel

              </button>

              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => {

                  void handleDelete();
                }}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
              >

                {busyId ? (

                  <Loader2
                    size={15}
                    className="animate-spin"
                  />

                ) : (

                  <Trash2 size={15} />

                )}

                Delete Credential

              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}