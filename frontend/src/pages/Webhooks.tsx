import { useCallback, useEffect, useRef, useState } from "react";

import axios from "axios";

import {
  Webhook as WebhookIcon,
  Plus,
  RefreshCw,
  Copy,
  KeyRound,
  Power,
  Trash2,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Eye,
  EyeOff,
  Activity,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { Link } from "react-router-dom";

import { webhookService } from "../services/webhook.service";
import { workflowService } from "../services/workflow.service";

import type {
  Webhook,
  WebhookAuthentication,
  WebhookSecretResponse,
} from "../types/webhook.types";

import type {
  Workflow,
} from "../types/workflow.types";

const inputClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-teal-500";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-50";

const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;

    if (typeof message === "string") {
      return message;
    }

    return error.message;
  }

  return error instanceof Error
    ? error.message
    : "Something went wrong.";
};

const formatDate = (
  value?: string | null
): string => {
  if (!value) return "Never";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Unknown"
    : date.toLocaleString();
};

const getAuthenticationLabel = (
  authentication: WebhookAuthentication
): string => {
  return authentication === "hmac_sha256"
    ? "HMAC SHA-256"
    : "Secret Token";
};

const getWorkflowAuthentication = (
  workflow: Workflow
): WebhookAuthentication => {
  const trigger = workflow.nodes.find(
    (node) => node.type === "webhook_trigger"
  );

  return trigger?.config.authentication === "hmac_sha256"
    ? "hmac_sha256"
    : "secret_token";
};

const isWebhookWorkflow = (
  workflow: Workflow
): boolean => {
  const triggers = workflow.nodes.filter(
    (node) => String(node.type).endsWith("_trigger")
  );

  return (
    workflow.status !== "archived" &&
    triggers.length === 1 &&
    triggers[0].type === "webhook_trigger"
  );
};

export default function Webhooks() {
  const [webhooks, setWebhooks] =
    useState<Webhook[]>([]);

  const [workflows, setWorkflows] =
    useState<Workflow[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  const [showCreate, setShowCreate] =
    useState(false);

  const [workflowId, setWorkflowId] =
    useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [formError, setFormError] =
    useState("");

  const [secretResult, setSecretResult] =
    useState<WebhookSecretResponse | null>(null);

  const [showSecret, setShowSecret] =
    useState(false);

  const actionLock = useRef(false);
  const loadSequence = useRef(0);

  // Load all workflow pages for the selection menu.

  const loadWorkflows = useCallback(async () => {
    const results: Workflow[] = [];

    let currentPage = 1;
    let lastPage = 1;

    do {
      const response = await workflowService.getAll({
        page: currentPage,
        limit: 100,
      });

      results.push(...response.workflows);

      lastPage = response.pagination.totalPages;
      currentPage++;
    } while (currentPage <= lastPage);

    return results;
  }, []);

  // Load webhook management data.

  const loadData = useCallback(async () => {
    const sequence = ++loadSequence.current;

    setLoading(true);
    setError("");

    try {
      const [webhookResponse, workflowResponse] =
        await Promise.all([
          webhookService.getAll({
            page,
            limit: 20,
          }),
          loadWorkflows(),
        ]);

      if (sequence !== loadSequence.current) return;

      setWebhooks(webhookResponse.webhooks);
      setWorkflows(workflowResponse);
      setTotal(webhookResponse.pagination.total);
      setTotalPages(webhookResponse.pagination.totalPages);

      if (
        page > 1 &&
        page > webhookResponse.pagination.totalPages
      ) {
        setPage(
          Math.max(1, webhookResponse.pagination.totalPages)
        );
      }
    } catch (err) {
      if (sequence === loadSequence.current) {
        setError(getErrorMessage(err));
      }
    } finally {
      if (sequence === loadSequence.current) {
        setLoading(false);
      }
    }
  }, [page, loadWorkflows]);

  useEffect(() => {
    void loadData();

    return () => {
      loadSequence.current++;
    };
  }, [loadData]);

  useEffect(() => {
    if (!success) return;

    const timer = window.setTimeout(
      () => setSuccess(""),
      3500
    );

    return () => window.clearTimeout(timer);
  }, [success]);

  const workflowMap = new Map(
    workflows.map((workflow) => [
      workflow._id,
      workflow,
    ])
  );

  const eligibleWorkflows = workflows.filter(
    isWebhookWorkflow
  );

  const selectedWorkflow = workflows.find(
    (workflow) => workflow._id === workflowId
  );

  const activeCount = webhooks.filter(
    (webhook) => webhook.isActive
  ).length;

  const requestCount = webhooks.reduce(
    (count, webhook) =>
      count + webhook.requestCount,
    0
  );

  const beginAction = (): boolean => {
    if (actionLock.current) return false;

    actionLock.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    return true;
  };

  const endAction = () => {
    actionLock.current = false;
    setBusy(false);
  };

  // Copy endpoint URL or generated secret.

  const copyText = async (
    value: string,
    message: string
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setSuccess(message);
    } catch {
      setError(
        "Clipboard access failed. Copy the value manually."
      );
    }
  };

  // Open creation form.

  const openCreate = () => {
    setName("");
    setDescription("");
    setWorkflowId("");
    setFormError("");
    setShowCreate(true);
  };

  // Select a workflow and initialize webhook name.

  const selectWorkflow = (id: string) => {
    setWorkflowId(id);
    setFormError("");

    const workflow = workflows.find(
      (item) => item._id === id
    );

    if (workflow) {
      setName(
        `${workflow.name} Webhook`.slice(0, 100)
      );
    }
  };

  // Register a new webhook.

  const handleCreate = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setFormError("");

    if (!selectedWorkflow) {
      setFormError("Select a webhook workflow.");
      return;
    }

    if (!isWebhookWorkflow(selectedWorkflow)) {
      setFormError(
        "The selected workflow does not have a valid Webhook Trigger."
      );
      return;
    }

    if (!name.trim() || name.trim().length > 100) {
      setFormError(
        "Enter a name containing 1–100 characters."
      );
      return;
    }

    if (!beginAction()) return;

    try {
      const existing =
        await webhookService.getByWorkflowId(
          selectedWorkflow._id
        );

      if (existing) {
        throw new Error(
          "This workflow already has a registered webhook."
        );
      }

      const result = await webhookService.create({
        workflowId: selectedWorkflow._id,

        name: name.trim(),

        description: description.trim(),

        authentication:
          getWorkflowAuthentication(selectedWorkflow),
      });

      setShowCreate(false);
      setShowSecret(false);
      setSecretResult(result);

      setSuccess("Webhook created successfully.");

      if (page === 1) {
        await loadData();
      } else {
        setPage(1);
      }
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      endAction();
    }
  };

  // Activate or deactivate a webhook.

  const handleToggle = async (
    webhook: Webhook
  ) => {
    const workflow = workflowMap.get(
      webhook.workflowId
    );

    if (
      !webhook.isActive &&
      workflow?.status !== "active"
    ) {
      setError(
        "Activate the associated workflow before enabling its webhook."
      );
      return;
    }

    if (!beginAction()) return;

    try {
      const updated = webhook.isActive
        ? await webhookService.deactivate(webhook._id)
        : await webhookService.activate(webhook._id);

      setWebhooks((previous) =>
        previous.map((item) =>
          item._id === updated._id
            ? updated
            : item
        )
      );

      setSuccess(
        updated.isActive
          ? "Webhook enabled successfully."
          : "Webhook disabled successfully."
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      endAction();
    }
  };

  // Rotate webhook authentication secret.

  const handleRotate = async (
    webhook: Webhook
  ) => {
    const confirmed = window.confirm(
      "Generate a new webhook secret? The existing secret will stop working immediately."
    );

    if (!confirmed || !beginAction()) return;

    try {
      const result =
        await webhookService.rotateSecret(
          webhook._id
        );

      setShowSecret(false);
      setSecretResult(result);

      setSuccess(
        "Webhook secret rotated successfully."
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      endAction();
    }
  };

  // Delete webhook endpoint.

  const handleDelete = async (
    webhook: Webhook
  ) => {
    const confirmed = window.confirm(
      `Delete "${webhook.name}" permanently? External requests to this endpoint will stop working.`
    );

    if (!confirmed || !beginAction()) return;

    try {
      await webhookService.remove(
        webhook._id
      );

      setSuccess("Webhook deleted successfully.");

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      endAction();
    }
  };

  // Close secret dialog and discard secret state.

  const closeSecret = () => {
    const confirmed = window.confirm(
      "Have you saved the webhook secret? It cannot be retrieved after closing this dialog."
    );

    if (!confirmed) return;

    setSecretResult(null);
    setShowSecret(false);
  };

  return (
    <div className="space-y-6">

      {/* Page Header */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-2xl font-semibold text-white">

            <WebhookIcon
              size={28}
              className="text-teal-400"
            />

            Webhooks
          </h1>

          <p className="mt-2 text-sm text-zinc-500">
            Receive external events and automatically execute workflows.
          </p>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            className={buttonClass}
            disabled={loading || busy}
            onClick={() => void loadData()}
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            className={primaryButton}
            disabled={loading || busy}
            onClick={openCreate}
          >
            <Plus size={18} />
            Create Webhook
          </button>
        </div>
      </div>

      {/* Error Message */}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
        >
          <AlertCircle size={18} />

          <span className="flex-1">{error}</span>

          <button
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Success Message */}

      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-400"
        >
          <CheckCircle2 size={18} />

          <span className="flex-1">{success}</span>

          <button
            onClick={() => setSuccess("")}
            aria-label="Dismiss notification"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Overview Cards */}

      <div className="grid gap-4 sm:grid-cols-3">

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <p className="text-sm text-zinc-500">
            Total Webhooks
          </p>

          <p className="mt-3 text-3xl font-semibold text-white">
            {total}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <p className="text-sm text-zinc-500">
            Enabled on This Page
          </p>

          <p className="mt-3 text-3xl font-semibold text-emerald-400">
            {activeCount}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <p className="text-sm text-zinc-500">
            Events on This Page
          </p>

          <p className="mt-3 text-3xl font-semibold text-sky-400">
            {requestCount}
          </p>
        </div>

      </div>

      {/* Loading State */}

      {loading ? (

        <div className="flex min-h-64 items-center justify-center rounded-xl border border-zinc-800">
          <Loader2
            size={28}
            className="animate-spin text-teal-400"
          />
        </div>

      ) : webhooks.length === 0 ? (

        /* Empty State */

        <div className="rounded-2xl border border-dashed border-zinc-800 px-6 py-16 text-center">

          <WebhookIcon
            size={44}
            className="mx-auto text-teal-500"
          />

          <h2 className="mt-5 text-lg font-semibold text-white">
            No webhooks registered
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500">
            Create a workflow with a Webhook Trigger,
            save it and register its external endpoint.
          </p>

          <button
            type="button"
            className={`${primaryButton} mt-6`}
            onClick={openCreate}
            disabled={busy}
          >
            <Plus size={17} />
            Create Your First Webhook
          </button>

        </div>

      ) : (

        /* Webhook Cards */

        <div className="grid gap-4 xl:grid-cols-2">

          {webhooks.map((webhook) => {
            const workflow = workflowMap.get(
              webhook.workflowId
            );

            const endpoint =
              webhookService.getEndpointUrl(webhook);

            const isReady =
              webhook.isActive &&
              workflow?.status === "active" &&
              isWebhookWorkflow(workflow) &&
              getWorkflowAuthentication(workflow) ===
                webhook.authentication;

            return (
              <article
                key={webhook._id}
                className="min-w-0 space-y-5 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
              >

                {/* Webhook Header */}

                <div className="flex items-start gap-3">

                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-400">
                    <WebhookIcon size={24} />
                  </div>

                  <div className="min-w-0 flex-1">

                    <h2 className="truncate font-semibold text-white">
                      {webhook.name}
                    </h2>

                    <p className="mt-1 truncate text-xs text-zinc-500">
                      {workflow?.name ?? "Workflow unavailable"}
                    </p>

                    {webhook.description && (
                      <p className="mt-2 wrap-break-word text-xs leading-relaxed text-zinc-400">
                        {webhook.description}
                      </p>
                    )}

                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                      isReady
                        ? "bg-emerald-500/10 text-emerald-400"
                        : webhook.isActive
                          ? "bg-amber-500/10 text-amber-400"
                          : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    {isReady
                      ? "Active"
                      : webhook.isActive
                        ? "Not ready"
                        : "Disabled"}
                  </span>

                </div>

                {/* Endpoint URL */}

                <div className="space-y-2">

                  <p className="text-xs font-medium text-zinc-400">
                    Public Endpoint
                  </p>

                  <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3">

                    <span className="rounded bg-teal-500/10 px-2 py-1 text-[10px] font-semibold text-teal-400">
                      POST
                    </span>

                    <input
                      readOnly
                      value={endpoint}
                      aria-label="Public webhook endpoint"
                      className="min-w-0 flex-1 bg-transparent font-mono text-xs text-zinc-400 outline-none"
                    />

                    <button
                      type="button"
                      title="Copy endpoint URL"
                      aria-label="Copy endpoint URL"
                      className="text-zinc-500 hover:text-teal-400"
                      onClick={() =>
                        void copyText(
                          endpoint,
                          "Endpoint URL copied."
                        )
                      }
                    >
                      <Copy size={16} />
                    </button>

                  </div>
                </div>

                {/* Webhook Details */}

                <div className="grid grid-cols-2 gap-4">

                  <div>
                    <p className="text-xs text-zinc-500">
                      Authentication
                    </p>

                    <p className="mt-1 flex items-center gap-2 text-sm text-zinc-300">
                      <ShieldCheck
                        size={15}
                        className="text-teal-400"
                      />
                      {getAuthenticationLabel(
                        webhook.authentication
                      )}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-zinc-500">
                      Accepted Events
                    </p>

                    <p className="mt-1 flex items-center gap-2 text-sm text-zinc-300">
                      <Activity size={15} />
                      {webhook.requestCount}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-zinc-500">
                      Last Triggered
                    </p>

                    <p className="mt-1 text-xs text-zinc-300">
                      {formatDate(
                        webhook.lastTriggeredAt
                      )}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-zinc-500">
                      Created
                    </p>

                    <p className="mt-1 text-xs text-zinc-300">
                      {formatDate(webhook.createdAt)}
                    </p>
                  </div>

                </div>

                {/* Configuration Warning */}

                {workflow?.status !== "active" && (
                  <p className="rounded-lg border border-amber-500/15 bg-amber-500/5 p-3 text-xs text-amber-400">
                    Activate the associated workflow
                    before receiving events.
                  </p>
                )}

                {workflow &&
                  (
                    !isWebhookWorkflow(workflow) ||
                    getWorkflowAuthentication(workflow) !==
                      webhook.authentication
                  ) && (
                    <p className="rounded-lg border border-amber-500/15 bg-amber-500/5 p-3 text-xs text-amber-400">
                      Workflow trigger configuration no longer
                      matches this webhook. Restore the original
                      configuration or register a replacement endpoint.
                    </p>
                )}

                {/* Actions */}

                <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-4">

                  <button
                    type="button"
                    disabled={busy || loading}
                    className={buttonClass}
                    onClick={() =>
                      void handleToggle(webhook)
                    }
                  >
                    <Power
                      size={15}
                      className={
                        webhook.isActive
                          ? "text-amber-400"
                          : "text-emerald-400"
                      }
                    />

                    {webhook.isActive
                      ? "Disable"
                      : "Enable"}
                  </button>

                  <button
                    type="button"
                    disabled={busy || loading}
                    className={buttonClass}
                    onClick={() =>
                      void handleRotate(webhook)
                    }
                  >
                    <KeyRound size={15} />
                    Rotate Secret
                  </button>

                  <Link
                    to={`/workflow-editor?id=${encodeURIComponent(webhook.workflowId)}`}
                    className={buttonClass}
                  >
                    <ExternalLink size={15} />
                    Workflow
                  </Link>

                  <button
                    type="button"
                    disabled={busy || loading}
                    className={`${buttonClass} text-red-400 hover:bg-red-500/10`}
                    onClick={() =>
                      void handleDelete(webhook)
                    }
                  >
                    <Trash2 size={15} />
                    Delete
                  </button>

                </div>

              </article>
            );
          })}

        </div>

      )}

      {/* Pagination */}

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3">

          <span className="text-xs text-zinc-500">
            Page {page} of {totalPages}
          </span>

          <div className="flex gap-2">

            <button
              className={buttonClass}
              disabled={page <= 1 || loading || busy}
              onClick={() =>
                setPage((previous) =>
                  Math.max(1, previous - 1)
                )
              }
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <button
              className={buttonClass}
              disabled={
                page >= totalPages ||
                loading ||
                busy
              }
              onClick={() =>
                setPage((previous) => previous + 1)
              }
            >
              Next
              <ChevronRight size={16} />
            </button>

          </div>
        </div>
      )}

      {/* Create Webhook Dialog */}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-webhook-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
          >

            <div className="flex items-center justify-between">

              <h2
                id="create-webhook-title"
                className="text-lg font-semibold text-white"
              >
                Create Webhook
              </h2>

              <button
                disabled={busy}
                aria-label="Close dialog"
                onClick={() => setShowCreate(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X size={20} />
              </button>

            </div>

            <p className="mt-2 text-xs leading-relaxed text-zinc-500">
              Register a public endpoint for an existing
              workflow containing a Webhook Trigger.
            </p>

            <form
              onSubmit={handleCreate}
              className="mt-6 space-y-5"
            >

              {formError && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-500/10 p-3 text-xs text-red-400"
                >
                  {formError}
                </p>
              )}

              <label className="block space-y-2">

                <span className="text-xs font-medium text-zinc-300">
                  Workflow
                </span>

                <select
                  className={inputClass}
                  required
                  disabled={busy}
                  value={workflowId}
                  onChange={(event) =>
                    selectWorkflow(event.target.value)
                  }
                >
                  <option value="">
                    Select a webhook workflow
                  </option>

                  {eligibleWorkflows.map((workflow) => (
                    <option
                      key={workflow._id}
                      value={workflow._id}
                    >
                      {workflow.name} ({workflow.status})
                    </option>
                  ))}
                </select>

              </label>

              {eligibleWorkflows.length === 0 && (
                <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">

                  <p className="text-xs text-amber-400">
                    No eligible workflows found.
                  </p>

                  <Link
                    to="/workflow-editor"
                    className="mt-2 inline-block text-xs text-teal-400 hover:underline"
                  >
                    Create a Webhook Workflow
                  </Link>

                </div>
              )}

              <label className="block space-y-2">

                <span className="text-xs font-medium text-zinc-300">
                  Webhook Name
                </span>

                <input
                  required
                  disabled={busy}
                  className={inputClass}
                  maxLength={100}
                  value={name}
                  onChange={(event) =>
                    setName(event.target.value)
                  }
                  placeholder="Order Processing Webhook"
                />

              </label>

              <label className="block space-y-2">

                <span className="text-xs font-medium text-zinc-300">
                  Description
                </span>

                <textarea
                  disabled={busy}
                  rows={3}
                  maxLength={500}
                  className={inputClass}
                  value={description}
                  onChange={(event) =>
                    setDescription(event.target.value)
                  }
                  placeholder="Describe the incoming events..."
                />

              </label>

              {selectedWorkflow && (
                <div className="rounded-xl border border-teal-500/15 bg-teal-500/5 p-4">

                  <p className="flex items-center gap-2 text-xs font-medium text-teal-400">
                    <ShieldCheck size={16} />
                    Authentication Method
                  </p>

                  <p className="mt-2 text-sm text-zinc-200">
                    {getAuthenticationLabel(
                      getWorkflowAuthentication(
                        selectedWorkflow
                      )
                    )}
                  </p>

                  <p className="mt-2 text-xs text-zinc-500">
                    Inherited from the workflow trigger
                    configuration.
                  </p>

                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-zinc-800 pt-4">

                <button
                  type="button"
                  disabled={busy}
                  className={buttonClass}
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    busy ||
                    !selectedWorkflow ||
                    !name.trim()
                  }
                  className={primaryButton}
                >
                  {busy ? (
                    <Loader2
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <Plus size={17} />
                  )}

                  Create Webhook

                </button>

              </div>

            </form>
          </section>
        </div>
      )}

      {/* One-time Secret Dialog */}

      {secretResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="webhook-secret-title"
            className="max-h-[90vh] w-full max-w-lg space-y-5 overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl"
          >

            <div className="flex items-center gap-3">

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                <KeyRound size={25} />
              </div>

              <div>
                <h2
                  id="webhook-secret-title"
                  className="font-semibold text-white"
                >
                  Webhook Secret Generated
                </h2>

                <p className="mt-1 text-xs text-zinc-500">
                  {secretResult.webhook.name}
                </p>
              </div>

            </div>

            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

              <p className="flex items-center gap-2 text-sm font-medium text-amber-400">
                <AlertCircle size={17} />
                Save Your Secret
              </p>

              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                This secret is displayed only once.
                Store it securely before closing this dialog.
                Never share it publicly.
              </p>

            </div>

            <div className="space-y-2">

              <label
                htmlFor="generated-webhook-secret"
                className="text-xs font-medium text-zinc-400"
              >
                Authentication Secret
              </label>

              <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3">

                <input
                  id="generated-webhook-secret"
                  readOnly
                  type={showSecret ? "text" : "password"}
                  value={secretResult.secret}
                  className="min-w-0 flex-1 bg-transparent font-mono text-xs text-teal-400 outline-none"
                  autoComplete="off"
                  spellCheck={false}
                />

                <button
                  type="button"
                  aria-label={
                    showSecret ? "Hide secret" : "Show secret"
                  }
                  onClick={() =>
                    setShowSecret((previous) => !previous)
                  }
                  className="text-zinc-500 hover:text-white"
                >
                  {showSecret
                    ? <EyeOff size={17} />
                    : <Eye size={17} />}
                </button>

                <button
                  type="button"
                  aria-label="Copy webhook secret"
                  className="text-zinc-500 hover:text-teal-400"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        secretResult.secret
                      );

                      window.alert("Webhook secret copied.");
                    } catch {
                      window.alert(
                        "Clipboard unavailable. Reveal and copy the secret manually."
                      );
                    }
                  }}
                >
                  <Copy size={17} />
                </button>

              </div>
            </div>

            <div className="space-y-2">

              <p className="text-xs font-medium text-zinc-400">
                Public Endpoint URL
              </p>

              <div className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-3">

                <input
                  readOnly
                  aria-label="Generated endpoint URL"
                  value={webhookService.getEndpointUrl(
                    secretResult.webhook
                  )}
                  className="min-w-0 flex-1 bg-transparent font-mono text-xs text-zinc-300 outline-none"
                />

                <button
                  type="button"
                  aria-label="Copy endpoint URL"
                  className="text-zinc-500 hover:text-teal-400"
                  onClick={() =>
                    void copyText(
                      webhookService.getEndpointUrl(
                        secretResult.webhook
                      ),
                      "Endpoint copied."
                    )
                  }
                >
                  <Copy size={17} />
                </button>

              </div>
            </div>

            {/* Authentication Instructions */}

            <div className="space-y-2 rounded-xl border border-zinc-800 p-4">

              <p className="text-xs font-medium text-zinc-300">
                Required HTTP Headers
              </p>

              <div className="space-y-1 font-mono text-xs text-teal-400">

                <p>Content-Type: application/json</p>

                <p>x-webhook-event-id</p>

                {secretResult.webhook.authentication ===
                "secret_token" ? (

                  <p>x-webhook-token</p>

                ) : (

                  <>
                    <p>x-webhook-timestamp</p>
                    <p>x-webhook-signature</p>
                  </>

                )}

              </div>

              {secretResult.webhook.authentication ===
                "hmac_sha256" && (
                  <p className="mt-2 wrap-break-word text-xs leading-relaxed text-zinc-500">
                    Sign timestamp.eventId.rawBody with
                    HMAC SHA-256 using the webhook secret.
                    Prefix the hexadecimal signature with
                    sha256=. Use a Unix timestamp in seconds.
                  </p>
                )}

            </div>

            <button
              type="button"
              className={`${primaryButton} w-full`}
              onClick={closeSecret}
            >
              <CheckCircle2 size={18} />
              I Have Saved My Secret
            </button>

          </section>
        </div>
      )}

    </div>
  );
}
