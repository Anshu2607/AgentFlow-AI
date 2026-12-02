import { useEffect, useState } from "react";

import { Link } from "react-router-dom";

import {
  Plug,
  Globe,
  Mail,
  MessageSquare,
  Webhook,
  Clock3,
  KeyRound,
  ShieldCheck,
  ArrowUpRight,
  Search,
  RefreshCw,
  Loader2,
  AlertCircle,
  Workflow,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import credentialService
  from "../services/credential.service";

import type {
  Credential,
  CredentialType,
} from "../types/credential.types";

// ==========================================
// INTEGRATION TYPES
// ==========================================

type IntegrationCategory =
  | "network"
  | "communication"
  | "automation";

type CategoryFilter =
  | "all"
  | IntegrationCategory;

interface IntegrationDefinition {
  id: string;
  name: string;
  description: string;
  category: IntegrationCategory;
  icon: LucideIcon;
  color: string;

  credentialTypes: CredentialType[];

  requiresCredential: boolean;

  capabilities: string[];

  setupRequirements: string[];

  actionLabel: string;

  actionPath: string;

  documentationUrl?: string;
}

// ==========================================
// INTEGRATION CATALOG
// ==========================================

const integrations: IntegrationDefinition[] = [

  {
    id: "http",

    name: "HTTP Request",

    description:
      "Connect workflows with external REST APIs and securely exchange data.",

    category: "network",

    icon: Globe,

    color: "#38bdf8",

    credentialTypes: [
      "api_key",
      "bearer_token",
      "basic_auth",
    ],

    requiresCredential: false,

    capabilities: [
      "REST API requests",
      "Custom request headers",
      "Dynamic JSON payloads",
      "Authenticated requests",
      "JSON and text responses",
    ],

    setupRequirements: [
      "Public HTTPS API endpoint",
      "Optional API authentication",
      "Backend approval for authenticated destinations",
    ],

    actionLabel: "Open Workflow Editor",

    actionPath: "/workflow-editor",
  },

  {
    id: "email",

    name: "Email",

    description:
      "Send automated reports, notifications and alerts using secure SMTP delivery.",

    category: "communication",

    icon: Mail,

    color: "#14b8a6",

    credentialTypes: ["smtp"],

    requiresCredential: true,

    capabilities: [
      "SMTP email delivery",
      "Dynamic recipients",
      "CC and BCC support",
      "Plain text and HTML messages",
      "TLS encryption",
    ],

    setupRequirements: [
      "Supported SMTP provider",
      "SMTP username and password",
      "Valid sender email address",
      "Active SMTP credential",
    ],

    actionLabel: "Open Workflow Editor",

    actionPath: "/workflow-editor",
  },

  {
    id: "slack",

    name: "Slack",

    description:
      "Deliver automated notifications and AI-generated messages directly to Slack channels.",

    category: "communication",

    icon: MessageSquare,

    color: "#c084fc",

    credentialTypes: ["slack_token"],

    requiresCredential: true,

    capabilities: [
      "Channel notifications",
      "Dynamic workflow messages",
      "Slack Markdown formatting",
      "Automated alerts",
      "Secure bot authentication",
    ],

    setupRequirements: [
      "Slack workspace",
      "Installed Slack bot application",
      "Bot token with chat:write permission",
      "Destination channel access",
    ],

    actionLabel: "Open Workflow Editor",

    actionPath: "/workflow-editor",

    documentationUrl:
      "https://api.slack.com/apps",
  },

  {
    id: "webhook",

    name: "Webhooks",

    description:
      "Automatically trigger workflows when external applications send authenticated events.",

    category: "automation",

    icon: Webhook,

    color: "#2dd4bf",

    credentialTypes: [],

    requiresCredential: false,

    capabilities: [
      "External event triggers",
      "Secret token authentication",
      "HMAC SHA-256 authentication",
      "Duplicate event protection",
      "Automatic workflow execution",
    ],

    setupRequirements: [
      "Workflow with Webhook Trigger",
      "Registered webhook endpoint",
      "Generated webhook secret",
      "Unique event identifiers",
    ],

    actionLabel: "Manage Webhooks",

    actionPath: "/webhooks",
  },

  {
    id: "schedule",

    name: "Schedules",

    description:
      "Run workflows automatically at configured times using cron-based scheduling.",

    category: "automation",

    icon: Clock3,

    color: "#f59e0b",

    credentialTypes: [],

    requiresCredential: false,

    capabilities: [
      "Cron-based automation",
      "Timezone configuration",
      "Recurring workflow execution",
      "Scheduled JSON input",
      "Execution history",
    ],

    setupRequirements: [
      "Workflow with Schedule Trigger",
      "Valid cron expression",
      "Configured timezone",
      "Enabled schedule",
    ],

    actionLabel: "Manage Schedules",

    actionPath: "/schedules",
  },
];

const categories: {
  value: CategoryFilter;
  label: string;
}[] = [
  {
    value: "all",
    label: "All Integrations",
  },
  {
    value: "network",
    label: "Network",
  },
  {
    value: "communication",
    label: "Communication",
  },
  {
    value: "automation",
    label: "Automation",
  },
];

const categoryLabels: Record<
  IntegrationCategory,
  string
> = {
  network: "Network",
  communication: "Communication",
  automation: "Automation",
};

// ==========================================
// INTEGRATION CARD
// ==========================================

interface IntegrationCardProps {
  integration: IntegrationDefinition;

  credentials: Credential[];

  loading: boolean;

  credentialError: boolean;
}

function IntegrationCard({
  integration,
  credentials,
  loading,
  credentialError,
}: IntegrationCardProps) {

  const [expanded, setExpanded] =
    useState(false);

  const Icon = integration.icon;

  const compatibleCredentials =
    credentials.filter(
      (credential) =>
        credential.isActive &&
        integration.credentialTypes.includes(
          credential.type
        )
    );

  const hasCredentials =
    compatibleCredentials.length > 0;

  const setupRequired =
    integration.requiresCredential &&
    !hasCredentials;

  const status = loading
    ? "Loading credentials"
    : credentialError &&
        integration.credentialTypes.length > 0
      ? "Credential status unavailable"
      : setupRequired
        ? "Credential required"
        : hasCredentials
          ? "Credential available"
          : "Available";

  const statusColor = loading
    ? "text-zinc-500"
    : credentialError &&
        integration.credentialTypes.length > 0
      ? "text-zinc-400"
      : setupRequired
        ? "text-amber-400"
        : "text-emerald-400";

  return (

    <article className="flex h-full flex-col rounded-2xl border border-zinc-800 bg-zinc-900/60 transition-colors hover:border-zinc-700">

      {/* Integration header */}

      <div className="flex items-start gap-4 p-5">

        <div
          style={{
            color: integration.color,

            backgroundColor:
              `${integration.color}18`,
          }}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl"
        >

          <Icon size={27} />

        </div>

        <div className="min-w-0 flex-1">

          <div className="flex flex-wrap items-center gap-2">

            <h2 className="text-lg font-semibold text-zinc-100">

              {integration.name}

            </h2>

            <span className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-[10px] text-zinc-500">

              {
                categoryLabels[
                  integration.category
                ]
              }

            </span>

          </div>

          <p className="mt-2 text-xs leading-relaxed text-zinc-400">

            {integration.description}

          </p>

        </div>

      </div>

      {/* Configuration status */}

      <div className="mx-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">

        <div className="flex items-center gap-2">

          <span
            className={`h-2 w-2 rounded-full ${
              loading
                ? "animate-pulse bg-zinc-500"
                : credentialError
                  ? "bg-zinc-500"
                  : setupRequired
                    ? "bg-amber-400"
                    : "bg-emerald-400"
            }`}
          />

          <span className={`text-xs font-medium ${statusColor}`}>

            {status}

          </span>

        </div>

        {integration.credentialTypes.length > 0 &&
          !loading &&
          !credentialError && (

            <span className="text-[11px] text-zinc-500">

              {compatibleCredentials.length} active credential(s)

            </span>

        )}

      </div>

      {/* Capabilities */}

      <div className="flex-1 space-y-3 p-5">

        <p className="text-xs font-semibold text-zinc-300">

          Capabilities

        </p>

        <div className="space-y-2">

          {integration.capabilities.map(
            (capability) => (

              <div
                key={capability}
                className="flex items-center gap-2"
              >

                <CheckCircle2
                  size={14}
                  style={{
                    color: integration.color,
                  }}
                  className="shrink-0"
                />

                <span className="text-xs text-zinc-400">

                  {capability}

                </span>

              </div>

            )
          )}

        </div>

        {/* Saved credentials */}

        {hasCredentials &&
          !loading &&
          !credentialError && (

          <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3">

            <p className="flex items-center gap-2 text-xs font-medium text-zinc-300">

              <KeyRound
                size={14}
                className="text-violet-400"
              />

              Available Credentials

            </p>

            {compatibleCredentials
              .slice(0, 3)
              .map((credential) => (

                <div
                  key={credential._id}
                  className="flex items-center justify-between gap-2 rounded-md bg-zinc-900 px-3 py-2"
                >

                  <span className="truncate text-xs text-zinc-300">

                    {credential.name}

                  </span>

                  <span className="shrink-0 text-[10px] text-emerald-400">

                    Active

                  </span>

                </div>

              ))}

            {compatibleCredentials.length > 3 && (

              <p className="text-[11px] text-zinc-500">

                +{compatibleCredentials.length - 3} more

              </p>

            )}

          </div>

        )}

        {/* Setup requirements */}

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() =>
            setExpanded(
              (previous) => !previous
            )
          }
          className="text-xs font-medium text-violet-400 hover:text-violet-300"
        >

          {expanded
            ? "Hide setup requirements"
            : "View setup requirements"}

        </button>

        {expanded && (

          <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4">

            {integration.setupRequirements.map(
              (requirement, index) => (

                <div
                  key={requirement}
                  className="flex items-start gap-2"
                >

                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[10px] text-zinc-400">

                    {index + 1}

                  </span>

                  <span className="text-xs leading-relaxed text-zinc-400">

                    {requirement}

                  </span>

                </div>

              )
            )}

            {integration.documentationUrl && (

              <a
                href={
                  integration.documentationUrl
                }
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs text-violet-400 hover:underline"
              >

                Open Provider Settings

                <ExternalLink size={12} />

              </a>

            )}

          </div>

        )}

      </div>

      {/* Actions */}

      <div className="space-y-2 border-t border-zinc-800 p-4">

        {integration.credentialTypes.length > 0 && (

          <Link
            to="/credentials"
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 px-3 py-2.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800"
          >

            <KeyRound size={14} />

            {setupRequired &&
              !loading &&
              !credentialError
              ? "Configure Credentials"
              : "Manage Credentials"}

          </Link>

        )}

        <Link
          to={integration.actionPath}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 py-2.5 text-xs font-medium text-white transition-colors hover:bg-violet-500"
        >

          {integration.actionLabel}

          <ArrowUpRight size={14} />

        </Link>

      </div>

    </article>
  );
}

// ==========================================
// INTEGRATIONS DASHBOARD
// ==========================================

export default function Integrations() {

  const [credentials, setCredentials] =
    useState<Credential[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [category, setCategory] =
    useState<CategoryFilter>("all");

  const [revision, setRevision] =
    useState(0);

  // ==========================================
  // LOAD ACTIVE CREDENTIALS
  // ==========================================

  useEffect(() => {

    let cancelled = false;

    const loadCredentials = async () => {

      setLoading(true);

      setError("");

      setCredentials([]);

      try {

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

              limit: 100,

              isActive: true,
            });

          if (cancelled) {
            return;
          }

          results.push(
            ...response.credentials.filter(
              (credential) =>
                credential.isActive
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

        if (cancelled) {
          return;
        }

        const uniqueCredentials =
          new Map<string, Credential>();

        for (const credential of results) {

          uniqueCredentials.set(
            credential._id,
            credential
          );
        }

        setCredentials(
          Array.from(
            uniqueCredentials.values()
          )
        );

      } catch {

        if (!cancelled) {

          setCredentials([]);

          setError(
            "Unable to retrieve credential status. Integration information is still available."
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

  }, [revision]);

  // ==========================================
  // FILTER INTEGRATIONS
  // ==========================================

  const normalizedSearch =
    search.trim().toLowerCase();

  const filteredIntegrations =
    integrations.filter(
      (integration) => {

        const matchesCategory =
          category === "all" ||
          integration.category === category;

        const searchableText = [

          integration.name,

          integration.description,

          categoryLabels[
            integration.category
          ],

          ...integration.capabilities,

        ].join(" ").toLowerCase();

        const matchesSearch =
          !normalizedSearch ||
          searchableText.includes(
            normalizedSearch
          );

        return (
          matchesCategory &&
          matchesSearch
        );
      }
    );

  const credentialBackedCount =
    integrations.filter(
      (integration) =>
        credentials.some(
          (credential) =>
            credential.isActive &&
            integration.credentialTypes.includes(
              credential.type
            )
        )
    ).length;

  const requiresSetupCount =
    integrations.filter(
      (integration) =>
        integration.requiresCredential &&
        !credentials.some(
          (credential) =>
            credential.isActive &&
            integration.credentialTypes.includes(
              credential.type
            )
        )
    ).length;

  const refresh = () => {

    setRevision(
      (previous) => previous + 1
    );
  };

  const clearFilters = () => {

    setSearch("");

    setCategory("all");
  };

  return (

    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8">

      {/* Page header */}

      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>

          <div className="flex items-center gap-3">

            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400">

              <Plug size={25} />

            </div>

            <h1 className="text-2xl font-bold tracking-tight text-zinc-100">

              Integrations

            </h1>

          </div>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-500">

            Connect AgentFlow AI with external
            applications, communication services
            and automated workflow triggers.

          </p>

        </div>

        <div className="flex flex-wrap items-center gap-2">

          <button
            type="button"
            disabled={loading}
            onClick={refresh}
            className="flex items-center justify-center gap-2 rounded-lg border border-zinc-800 px-4 py-2.5 text-sm text-zinc-400 transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >

            <RefreshCw
              size={16}
              className={
                loading
                  ? "animate-spin"
                  : ""
              }
            />

            Refresh

          </button>

          <Link
            to="/credentials"
            className="flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-violet-500"
          >

            <KeyRound size={16} />

            Manage Credentials

          </Link>

        </div>

      </header>

      {/* Statistics */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Supported Integrations"
          value={integrations.length}
          description="Available integration types"
          icon={Plug}
          color="#a78bfa"
        />

        <StatCard
          label="Credential-backed"
          value={
            loading || error
              ? "—"
              : credentialBackedCount
          }
          description="Integrations with saved credentials"
          icon={ShieldCheck}
          color="#34d399"
        />

        <StatCard
          label="Credentials Required"
          value={
            loading || error
              ? "—"
              : requiresSetupCount
          }
          description="Integrations missing required credentials"
          icon={AlertCircle}
          color="#fbbf24"
        />

        <StatCard
          label="Active Credentials"
          value={
            loading || error
              ? "—"
              : credentials.length
          }
          description="Owned by your account"
          icon={KeyRound}
          color="#38bdf8"
        />

      </div>

      {/* Workflow automation banner */}

      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-violet-500/20 bg-gradient-to-r from-violet-500/10 to-zinc-900 p-6 md:flex-row md:items-center">

        <div className="flex items-start gap-4">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">

            <Workflow size={25} />

          </div>

          <div>

            <h2 className="text-sm font-semibold text-zinc-100">

              Connect. Automate. Execute.

            </h2>

            <p className="mt-2 max-w-xl text-xs leading-relaxed text-zinc-400">

              Combine AI agents, external services,
              conditions and automated triggers
              to create powerful workflows
              without manually writing
              integration code.

            </p>

          </div>

        </div>

        <Link
          to="/workflows"
          className="flex shrink-0 items-center justify-center gap-2 rounded-lg border border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-xs font-medium text-violet-400 hover:bg-violet-500/20"
        >

          View Workflows

          <ArrowUpRight size={15} />

        </Link>

      </div>

      {/* Search and category filters */}

      <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">

        <div className="relative">

          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />

          <input
            type="search"
            aria-label="Search integrations"
            value={search}
            onChange={(event) =>
              setSearch(
                event.target.value
              )
            }
            placeholder="Search integrations, services or capabilities..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-3 pl-10 pr-4 text-sm text-zinc-200 outline-none transition-colors placeholder:text-zinc-600 focus:border-violet-500"
          />

        </div>

        <div className="flex flex-wrap items-center gap-2">

          {categories.map(
            (item) => (

              <button
                key={item.value}
                type="button"
                aria-pressed={
                  category === item.value
                }
                onClick={() =>
                  setCategory(
                    item.value
                  )
                }
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  category === item.value
                    ? "border-violet-500/30 bg-violet-500/10 text-violet-400"
                    : "border-zinc-800 text-zinc-400 hover:bg-zinc-800"
                }`}
              >

                {item.label}

              </button>

            )
          )}

        </div>

      </div>

      {/* Loading notification */}

      {loading && (

        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4"
        >

          <Loader2
            size={18}
            className="animate-spin text-violet-400"
          />

          <p className="text-xs text-zinc-400">

            Retrieving credential information...

          </p>

        </div>

      )}

      {/* Credential loading error */}

      {error && (

        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4"
        >

          <AlertCircle
            size={19}
            className="text-amber-400"
          />

          <p className="flex-1 text-xs text-amber-400">

            {error}

          </p>

          <button
            type="button"
            onClick={refresh}
            className="rounded-lg border border-amber-500/20 px-3 py-2 text-xs text-amber-400 hover:bg-amber-500/10"
          >

            Retry

          </button>

        </div>

      )}

      {/* Integration catalog */}

      <section className="space-y-4">

        <div className="flex items-center justify-between">

          <h2 className="text-sm font-semibold text-zinc-200">

            Available Integrations

          </h2>

          <span className="text-xs text-zinc-500">

            {filteredIntegrations.length} integrations

          </span>

        </div>

        {filteredIntegrations.length > 0 ? (

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 2xl:grid-cols-3">

            {filteredIntegrations.map(
              (integration) => (

                <IntegrationCard
                  key={integration.id}
                  integration={integration}
                  credentials={credentials}
                  loading={loading}
                  credentialError={
                    Boolean(error)
                  }
                />

              )
            )}

          </div>

        ) : (

          <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-8 text-center">

            <Search
              size={35}
              className="text-zinc-600"
            />

            <h3 className="mt-4 text-lg font-semibold text-zinc-200">

              No integrations found

            </h3>

            <p className="mt-2 text-sm text-zinc-500">

              Try changing your search or category filter.

            </p>

            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500"
            >

              Clear Filters

            </button>

          </div>

        )}

      </section>

      {/* Security information */}

      <div className="flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">

        <ShieldCheck
          size={22}
          className="mt-0.5 shrink-0 text-emerald-400"
        />

        <div>

          <h3 className="text-sm font-semibold text-zinc-200">

            Secure Integration Architecture

          </h3>

          <p className="mt-2 text-xs leading-relaxed text-zinc-500">

            Authentication secrets are encrypted
            on the backend and isolated by account.
            Workflow nodes reference stored
            credentials instead of containing
            raw authentication secrets.

            Integration availability and saved
            credentials do not guarantee successful
            provider connectivity or execution.

          </p>

        </div>

      </div>

    </div>
  );
}

// ==========================================
// STATISTICS CARD
// ==========================================

interface StatCardProps {
  label: string;

  value: number | string;

  description: string;

  icon: LucideIcon;

  color: string;
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  color,
}: StatCardProps) {

  return (

    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">

      <div className="flex items-center justify-between gap-3">

        <p className="text-xs font-medium text-zinc-500">

          {label}

        </p>

        <div
          style={{
            backgroundColor: `${color}18`,

            color,
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
        >

          <Icon size={18} />

        </div>

      </div>

      <p
        style={{ color }}
        className="mt-4 text-3xl font-semibold"
      >

        {value}

      </p>

      <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">

        {description}

      </p>

    </div>
  );
}