import SlackConfig from "./SlackConfig";
import EmailConfig from "./EmailConfig";
import ScheduleTriggerConfig from "./ScheduleTriggerConfig";
import RetryConfig from "./RetryConfig";
import CredentialSelector from "../../credentials/components/CredentialSelector";

import {
  useState,
  type ReactNode,
} from "react";

import {
  Settings2,
  X,
  Save,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  FileJson,
  Workflow,
  Globe,
  ShieldCheck,
} from "lucide-react";

import type {
  EditorFlowNode,
} from "./EditorNode";

import type {
  RetryPolicy,
} from "../../../types/retry.types";

import type {
  EditorNodeConfigurationUpdate,
} from "../editor.types";

import {
  getNodeDefinition,
} from "../node-library";

import {
  validateEditorNode,
} from "../utils/node-validator";

import {
  createDefaultRetryPolicy,
  cloneRetryPolicy,
  validateRetryPolicy,
} from "../utils/retry-policy";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface NodeConfigPanelProps {
  node: EditorFlowNode;

  onUpdate: (
    nodeId: string,
    data: EditorNodeConfigurationUpdate
  ) => void;

  onClose: () => void;
}

type HttpBodyMode =
  | "none"
  | "static"
  | "input";

// ==========================================
// SHARED STYLES
// ==========================================

const inputClass =
  "w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200 outline-none transition focus:border-violet-500/60";

const conditionOperators = [
  { value: "equals", label: "Equals" },
  { value: "not_equals", label: "Does not equal" },
  { value: "greater_than", label: "Greater than" },
  { value: "less_than", label: "Less than" },
  {
    value: "greater_or_equal",
    label: "Greater than or equal",
  },
  {
    value: "less_or_equal",
    label: "Less than or equal",
  },
  { value: "contains", label: "Contains" },
  { value: "exists", label: "Exists" },
  { value: "not_exists", label: "Does not exist" },
];

const transformOperations = [
  { value: "passthrough", label: "Pass Through" },
  { value: "pick", label: "Select Fields" },
  { value: "merge", label: "Merge Values" },
  { value: "uppercase", label: "Uppercase" },
  { value: "lowercase", label: "Lowercase" },
  { value: "count", label: "Count Items" },
];

const httpMethods = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
];

// ==========================================
// REUSABLE FORM COMPONENTS
// ==========================================

function Field({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="block text-xs font-medium text-zinc-300">
        {label}
      </span>

      {children}

      {description && (
        <span className="block text-[11px] leading-relaxed text-zinc-500">
          {description}
        </span>
      )}
    </label>
  );
}

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-800 p-3">
      <input
        type="checkbox"
        className="mt-1 accent-violet-600"
        checked={checked}
        onChange={(event) =>
          onChange(event.target.checked)
        }
      />

      <span>
        <span className="block text-sm text-zinc-300">
          {label}
        </span>

        {description && (
          <span className="mt-1 block text-xs leading-relaxed text-zinc-500">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

// ==========================================
// VALIDATION UTILITIES
// ==========================================

const parseJson = (
  value: string,
  label: string
): unknown => {
  try {
    return JSON.parse(value);
  } catch {
    throw new Error(
      `${label} must contain valid JSON.`
    );
  }
};

const parseJsonObject = (
  value: string,
  label: string
): Record<string, unknown> => {
  const parsed = parseJson(value, label);

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      `${label} must be a JSON object.`
    );
  }

  return parsed as Record<string, unknown>;
};

const validatePath = (
  value: string,
  required = false
): string => {
  const path = value.trim();

  if (required && !path) {
    throw new Error(
      "A field path is required."
    );
  }

  if (path.length > 200) {
    throw new Error(
      "Field path is too long."
    );
  }

  const blocked = [
    "__proto__",
    "prototype",
    "constructor",
  ];

  if (
    path.split(".").some(
      (part) => blocked.includes(part)
    )
  ) {
    throw new Error(
      "Unsafe field path."
    );
  }

  return path;
};

const getBodyMode = (
  config: Record<string, unknown>
): HttpBodyMode => {
  if (config.useInputAsBody === true) {
    return "input";
  }

  if (config.body !== undefined) {
    return "static";
  }

  return "none";
};

// ==========================================
// NODE CONFIGURATION PANEL
// ==========================================

export default function NodeConfigPanel(
  props: NodeConfigPanelProps
) {
  return (
    <NodeConfigPanelContent
      key={props.node.id}
      {...props}
    />
  );
}

function NodeConfigPanelContent({
  node,
  onUpdate,
  onClose,
}: NodeConfigPanelProps) {
  const definition =
    getNodeDefinition(node.data.nodeType);

  const Icon =
    definition?.icon ?? Workflow;

  const color =
    definition?.color ?? "#a1a1aa";

  const nodeType =
    node.data.nodeType;

  // ========================================
  // GENERAL STATE
  // ========================================

  const [label, setLabel] =
    useState(node.data.label);

  const [description, setDescription] =
    useState(node.data.description ?? "");

  const [config, setConfig] =
    useState<Record<string, unknown>>(
      () => structuredClone(node.data.config)
    );

  // ========================================
  // RETRY POLICY STATE
  // ========================================

  const [retryPolicy, setRetryPolicy] =
    useState<RetryPolicy>(
      () =>
        node.data.retryPolicy
          ? cloneRetryPolicy(
              node.data.retryPolicy
            )
          : createDefaultRetryPolicy()
    );

  const [hasRetryPolicy, setHasRetryPolicy] =
    useState(
      node.data.retryPolicy !== undefined
    );

  // ========================================
  // CONDITION AND TRANSFORM STATE
  // ========================================

  const [conditionValue, setConditionValue] =
    useState(
      JSON.stringify(
        node.data.config.value === undefined
          ? ""
          : node.data.config.value,
        null,
        2
      )
    );

  const [mergeValues, setMergeValues] =
    useState(
      JSON.stringify(
        node.data.config.values ?? {},
        null,
        2
      )
    );

  const [pickFields, setPickFields] =
    useState(
      Array.isArray(node.data.config.fields)
        ? node.data.config.fields.join(", ")
        : ""
    );

  // ========================================
  // HTTP REQUEST STATE
  // ========================================

  const [httpHeaders, setHttpHeaders] =
    useState(
      JSON.stringify(
        node.data.config.headers ?? {},
        null,
        2
      )
    );

  const [httpBody, setHttpBody] =
    useState(
      JSON.stringify(
        node.data.config.body === undefined
          ? {}
          : node.data.config.body,
        null,
        2
      )
    );

  const [httpBodyMode, setHttpBodyMode] =
    useState<HttpBodyMode>(
      getBodyMode(node.data.config)
    );

  // ========================================
  // UI STATE
  // ========================================

  const [error, setError] =
    useState("");

  const [saved, setSaved] =
    useState(false);

  const [showJson, setShowJson] =
    useState(false);

  const markChanged = () => {
    setSaved(false);
    setError("");
  };

  const updateConfig = (
    key: string,
    value: unknown
  ) => {
    setConfig((previous) => ({
      ...previous,
      [key]: value,
    }));

    markChanged();
  };

  // Update local retry configuration.
  // Configuration is applied to the canvas
  // only when Apply Configuration is clicked.

  const updateRetryPolicy = (
    policy: RetryPolicy
  ) => {
    setRetryPolicy(
      cloneRetryPolicy(policy)
    );

    setHasRetryPolicy(true);

    markChanged();
  };

  const getConfigString = (
    key: string,
    fallback = ""
  ): string => {
    return String(
      config[key] ?? fallback
    );
  };

  const operator = getConfigString(
    "operator",
    "equals"
  );

  const operation = getConfigString(
    "operation",
    "passthrough"
  );

  const httpMethod = getConfigString(
    "method",
    "GET"
  );

  // Normalize the HTTP timeout for the
  // retry budget preview.

  const retryPreviewConfig =
    nodeType === "http_request"
      ? {
          ...config,
          method: httpMethod,
          timeoutMs: Number(
            getConfigString(
              "timeoutMs",
              "10000"
            )
          ),
        }
      : config;

  // ========================================
  // BUILD HTTP CONFIGURATION
  // ========================================

  const buildHttpConfiguration =
    (): Record<string, unknown> => {
      const method =
        getConfigString("method", "GET");

      const url =
        getConfigString("url").trim();

      const credentialId =
        getConfigString("credentialId").trim();

      const timeoutText =
        getConfigString(
          "timeoutMs",
          "10000"
        ).trim();

      if (!timeoutText) {
        throw new Error(
          "Enter a request timeout."
        );
      }

      const headers = parseJsonObject(
        httpHeaders,
        "Request headers"
      );

      const finalConfig: Record<string, unknown> = {
        method,
        url,
        headers,

        timeoutMs: Number(timeoutText),

        responseType: getConfigString(
          "responseType",
          "json"
        ),

        useInputAsBody: false,

        failOnHttpError:
          config.failOnHttpError !== false,
      };

      if (credentialId) {
        finalConfig.credentialId =
          credentialId;
      }

      if (method !== "GET") {
        if (httpBodyMode === "input") {
          finalConfig.useInputAsBody = true;
        }

        if (httpBodyMode === "static") {
          finalConfig.body = parseJson(
            httpBody,
            "Request body"
          );
        }
      }

      return finalConfig;
    };

  // ========================================
  // BUILD NODE CONFIGURATION
  // ========================================

  const buildConfiguration =
    (): Record<string, unknown> => {
      switch (nodeType) {
        // Manual Trigger

        case "manual_trigger":
          return {};

        // Schedule Trigger

        case "schedule_trigger": {
          const rawInput =
            config.input ?? {};

          const parsedInput =
            typeof rawInput === "string"
              ? parseJson(
                  rawInput,
                  "Scheduled input"
                )
              : rawInput;

          if (
            typeof parsedInput !== "object" ||
            parsedInput === null ||
            Array.isArray(parsedInput)
          ) {
            throw new Error(
              "Scheduled input must be a JSON object."
            );
          }

          return {
            cronExpression: getConfigString(
              "cronExpression",
              "0 9 * * *"
            ).trim(),

            timezone: getConfigString(
              "timezone",
              "UTC"
            ).trim(),

            input: parsedInput,
          };
        }

        // Webhook Trigger

        case "webhook_trigger":
          return {
            authentication: getConfigString(
              "authentication",
              "secret_token"
            ),

            responseMode: "accepted",
          };

        // Slack Integration

        case "slack":
          return structuredClone(config);

        // Email Integration

        case "email":
          return structuredClone(config);

        // HTTP Request

        case "http_request":
          return buildHttpConfiguration();

        // AI Agent

        case "ai_agent": {
          const inputField = validatePath(
            getConfigString("inputField")
          );

          return {
            systemPrompt:
              getConfigString(
                "systemPrompt"
              ).trim(),

            instruction:
              getConfigString(
                "instruction"
              ).trim(),

            outputFormat:
              getConfigString(
                "outputFormat",
                "text"
              ),

            includeMetadata:
              config.includeMetadata === true,

            ...(inputField
              ? { inputField }
              : {}),
          };
        }

        // Condition

        case "condition": {
          const field = validatePath(
            getConfigString("field")
          );

          if (
            operator === "exists" ||
            operator === "not_exists"
          ) {
            return {
              field,
              operator,
            };
          }

          return {
            field,
            operator,

            value: parseJson(
              conditionValue,
              "Comparison value"
            ),
          };
        }

        // Transform

        case "transform": {
          switch (operation) {
            case "passthrough":
              return {
                operation,
              };

            case "pick": {
              const fields = Array.from(
                new Set(
                  pickFields
                    .split(",")
                    .map(
                      (field) =>
                        field.trim()
                    )
                    .filter(Boolean)
                )
              ).map(
                (field) =>
                  validatePath(field, true)
              );

              return {
                operation,
                fields,
              };
            }

            case "merge":
              return {
                operation,

                values: parseJsonObject(
                  mergeValues,
                  "Merge values"
                ),
              };

            case "uppercase":
            case "lowercase":
            case "count":
              return {
                operation,

                field: validatePath(
                  getConfigString("field")
                ),
              };

            default:
              throw new Error(
                "Unsupported transform operation."
              );
          }
        }

        // Delay

        case "delay": {
          const rawDuration =
            getConfigString(
              "durationMs",
              "1000"
            ).trim();

          if (!rawDuration) {
            throw new Error(
              "Enter a delay duration."
            );
          }

          return {
            durationMs: Number(rawDuration),
          };
        }

        // Output

        case "output": {
          const field = validatePath(
            getConfigString("field")
          );

          return field
            ? { field }
            : {};
        }

        default:
          throw new Error(
            "Unsupported node type."
          );
      }
    };

  // ========================================
  // APPLY CONFIGURATION
  // ========================================

  const handleSave = () => {
    try {
      setError("");

      const cleanLabel =
        label.trim();

      const cleanDescription =
        description.trim();

      const finalConfig =
        buildConfiguration();

      // Validate the retry policy against
      // the final normalized node config.

      const retryValidation =
        validateRetryPolicy(
          retryPolicy,
          nodeType,
          finalConfig
        );

      if (!retryValidation.valid) {
        throw new Error(
          retryValidation.errors.join("\n")
        );
      }

      // Existing workflows without a retry
      // policy retain their original structure
      // until a retry setting is changed.

      const finalRetryPolicy =
        hasRetryPolicy || retryPolicy.enabled
          ? cloneRetryPolicy(retryPolicy)
          : undefined;

      const candidateData = {
        ...node.data,

        label: cleanLabel,

        description: cleanDescription,

        config: finalConfig,
      };

      if (finalRetryPolicy !== undefined) {
        candidateData.retryPolicy =
          finalRetryPolicy;
      } else {
        delete candidateData.retryPolicy;
      }

      const candidateNode: EditorFlowNode = {
        ...node,
        data: candidateData,
      };

      const validationErrors =
        validateEditorNode(candidateNode);

      if (validationErrors.length > 0) {
        throw new Error(
          validationErrors
            .map(
              (issue) =>
                issue.message
            )
            .join("\n")
        );
      }

      const updatedData:
        EditorNodeConfigurationUpdate = {
          label: cleanLabel,

          description: cleanDescription,

          config: finalConfig,

          ...(finalRetryPolicy !== undefined
            ? {
                retryPolicy:
                  finalRetryPolicy,
              }
            : {}),
        };

      onUpdate(
        node.id,
        updatedData
      );

      setConfig(finalConfig);

      setLabel(cleanLabel);

      setDescription(cleanDescription);

      setSaved(true);

    } catch (err) {
      setSaved(false);

      setError(
        err instanceof Error
          ? err.message
          : "Invalid node configuration."
      );
    }
  };

  // ========================================
  // RESET CONFIGURATION
  // ========================================

  const handleReset = () => {
    const confirmed = window.confirm(
      "Reset configuration and retry settings to their default values?"
    );

    if (!confirmed) {
      return;
    }

    const defaults = structuredClone(
      definition?.defaultConfig ?? {}
    );

    setConfig(defaults);

    setRetryPolicy(
      createDefaultRetryPolicy()
    );

    setHasRetryPolicy(
      node.data.retryPolicy !== undefined
    );

    setConditionValue(
      JSON.stringify(
        defaults.value === undefined
          ? ""
          : defaults.value,
        null,
        2
      )
    );

    setMergeValues(
      JSON.stringify(
        defaults.values ?? {},
        null,
        2
      )
    );

    setPickFields(
      Array.isArray(defaults.fields)
        ? defaults.fields.join(", ")
        : ""
    );

    setHttpHeaders(
      JSON.stringify(
        defaults.headers ?? {},
        null,
        2
      )
    );

    setHttpBody(
      JSON.stringify(
        defaults.body === undefined
          ? {}
          : defaults.body,
        null,
        2
      )
    );

    setHttpBodyMode(
      getBodyMode(defaults)
    );

    setLabel(
      definition?.label ??
        node.data.label
    );

    setDescription(
      definition?.description ?? ""
    );

    markChanged();
  };

  // ========================================
  // RENDER CONFIGURATION PANEL
  // ========================================

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70">

      {/* Header */}

      <div className="flex items-center justify-between border-b border-zinc-800 p-5">
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl"
            style={{
              color,
              backgroundColor: `${color}18`,
            }}
          >
            <Icon size={24} />
          </div>

          <div>
            <h2 className="font-semibold text-white">
              Node Configuration
            </h2>

            <p className="mt-1 text-xs text-zinc-500">
              {definition?.label ?? nodeType}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close configuration"
          className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-white"
        >
          <X size={20} />
        </button>
      </div>

      <div className="space-y-6 p-5">

        {/* ===================================
            GENERAL SETTINGS
        ==================================== */}

        <div className="space-y-4">
          <h3 className="flex items-center gap-2 text-sm font-medium text-violet-400">
            <Settings2 size={17} />

            General Settings
          </h3>

          <Field label="Node Label">
            <input
              value={label}
              maxLength={100}
              className={inputClass}
              onChange={(event) => {
                setLabel(
                  event.target.value
                );

                markChanged();
              }}
            />
          </Field>

          <Field label="Description">
            <textarea
              value={description}
              rows={3}
              maxLength={500}
              className={inputClass}
              onChange={(event) => {
                setDescription(
                  event.target.value
                );

                markChanged();
              }}
            />
          </Field>
        </div>

        <div className="border-t border-zinc-800" />

        {/* ===================================
            MANUAL TRIGGER
        ==================================== */}

        {nodeType === "manual_trigger" && (
          <div className="rounded-xl border border-blue-500/15 bg-blue-500/5 p-4">
            <p className="text-sm font-medium text-blue-400">
              Manual Trigger
            </p>

            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Starts the workflow using JSON input
              provided when the workflow is executed.
            </p>
          </div>
        )}

        {/* ===================================
            SCHEDULE TRIGGER
        ==================================== */}

        {nodeType === "schedule_trigger" && (
          <ScheduleTriggerConfig
            cronExpression={getConfigString(
              "cronExpression",
              "0 9 * * *"
            )}

            timezone={getConfigString(
              "timezone",
              "UTC"
            )}

            inputText={
              typeof config.input === "string"
                ? config.input
                : JSON.stringify(
                    config.input ?? {},
                    null,
                    2
                  )
            }

            onCronExpressionChange={(value) =>
              updateConfig(
                "cronExpression",
                value
              )
            }

            onTimezoneChange={(value) =>
              updateConfig(
                "timezone",
                value
              )
            }

            onInputTextChange={(value) =>
              updateConfig(
                "input",
                value
              )
            }
          />
        )}

        {/* ===================================
            WEBHOOK TRIGGER
        ==================================== */}

        {nodeType === "webhook_trigger" && (
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-medium text-teal-400">
              <ShieldCheck size={17} />

              Webhook Trigger Settings
            </h3>

            <div className="rounded-xl border border-teal-500/20 bg-teal-500/5 p-4">
              <p className="text-sm font-medium text-teal-400">
                Automatic Workflow Execution
              </p>

              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Start this workflow automatically
                when an authenticated external
                HTTP request reaches its webhook
                endpoint.
              </p>
            </div>

            <Field
              label="Authentication Method"
              description="Choose how external applications authenticate webhook requests."
            >
              <select
                className={inputClass}
                value={getConfigString(
                  "authentication",
                  "secret_token"
                )}
                onChange={(event) =>
                  updateConfig(
                    "authentication",
                    event.target.value
                  )
                }
              >
                <option value="secret_token">
                  Secret Token
                </option>

                <option value="hmac_sha256">
                  HMAC SHA-256
                </option>
              </select>
            </Field>

            {getConfigString(
              "authentication",
              "secret_token"
            ) === "secret_token" ? (
              <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                <p className="text-xs font-medium text-teal-400">
                  Required Request Headers
                </p>

                <div className="space-y-2 font-mono text-xs text-zinc-300">
                  <p>x-webhook-token</p>

                  <p>x-webhook-event-id</p>

                  <p>Content-Type: application/json</p>
                </div>

                <p className="text-[11px] leading-relaxed text-zinc-500">
                  The sender must provide the
                  generated webhook secret and
                  a unique event ID.
                </p>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                <p className="text-xs font-medium text-teal-400">
                  Required Request Headers
                </p>

                <div className="space-y-2 font-mono text-xs text-zinc-300">
                  <p>x-webhook-signature</p>

                  <p>x-webhook-timestamp</p>

                  <p>x-webhook-event-id</p>

                  <p>Content-Type: application/json</p>
                </div>

                <p className="text-[11px] leading-relaxed text-zinc-500">
                  The sender signs the timestamp,
                  event ID and raw request body
                  using the shared webhook secret.
                </p>

                <p className="text-[11px] leading-relaxed text-amber-400">
                  Signed timestamps must be within
                  five minutes of the server time.
                </p>
              </div>
            )}

            <div className="space-y-2 rounded-xl border border-zinc-800 p-4">
              <p className="text-xs font-medium text-zinc-300">
                Execution Behaviour
              </p>

              <p className="text-xs leading-relaxed text-zinc-500">
                The receiver currently waits for
                workflow execution and returns
                its execution status.
              </p>
            </div>

            <div className="rounded-xl border border-emerald-500/15 bg-emerald-500/5 p-4">
              <p className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <ShieldCheck size={15} />

                Webhook Security
              </p>

              <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
                Secrets are managed separately
                and are never stored in the
                workflow configuration.

                Duplicate event IDs are blocked
                during the configured retention
                period.
              </p>
            </div>

            <p className="rounded-lg bg-zinc-950 p-3 text-xs leading-relaxed text-zinc-500">
              Apply this configuration and save
              the workflow before registering a
              webhook endpoint.

              Endpoint management is available
              on the Webhooks page.
            </p>
          </div>
        )}

        {/* ===================================
            SLACK INTEGRATION
        ==================================== */}

        {nodeType === "slack" && (
          <SlackConfig
            key={node.id}
            config={config}
            onChange={(nextConfig) => {
              setConfig(nextConfig);

              markChanged();
            }}
          />
        )}

        {/* ===================================
            EMAIL INTEGRATION
        ==================================== */}

        {nodeType === "email" && (
          <EmailConfig
            key={node.id}
            config={config}
            onChange={(nextConfig) => {
              setConfig(nextConfig);

              markChanged();
            }}
          />
        )}

        {/* ===================================
            HTTP REQUEST INTEGRATION
        ==================================== */}

        {nodeType === "http_request" && (
          <div className="space-y-4">
            <h3 className="flex items-center gap-2 text-sm font-medium text-sky-400">
              <Globe size={17} />

              HTTP Request Settings
            </h3>

            {/* HTTP Method */}

            <Field label="HTTP Method">
              <select
                className={inputClass}
                value={httpMethod}
                onChange={(event) => {
                  const method =
                    event.target.value;

                  updateConfig(
                    "method",
                    method
                  );

                  if (method === "GET") {
                    setHttpBodyMode("none");
                  }
                }}
              >
                {httpMethods.map((method) => (
                  <option
                    key={method}
                    value={method}
                  >
                    {method}
                  </option>
                ))}
              </select>
            </Field>

            {/* Request URL */}

            <Field
              label="Request URL"
              description="Only public HTTPS destinations on port 443 are supported."
            >
              <input
                type="url"
                maxLength={2048}
                className={inputClass}
                value={getConfigString("url")}
                placeholder="https://api.example.com/resource"
                onChange={(event) =>
                  updateConfig(
                    "url",
                    event.target.value
                  )
                }
              />
            </Field>

            {/* Credential Selector */}

            <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
              <p className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <ShieldCheck size={15} />

                Authentication
              </p>

              <CredentialSelector
                value={getConfigString(
                  "credentialId"
                )}

                allowedTypes={[
                  "api_key",
                  "bearer_token",
                  "basic_auth",
                ]}

                label="HTTP Authentication Credential"

                required={false}

                description="Select a saved credential or choose No Credential for public APIs."

                onChange={(credentialId) =>
                  updateConfig(
                    "credentialId",
                    credentialId
                  )
                }
              />

              <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
                <p className="text-xs font-medium text-zinc-300">
                  Authentication Security
                </p>

                <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
                  Authentication secrets are
                  resolved securely by the
                  backend during workflow
                  execution.

                  Authenticated destinations
                  must be approved by the backend.

                  Never include API keys,
                  passwords or access tokens
                  directly in request headers
                  or URLs.
                </p>
              </div>
            </div>

            {/* Request Headers */}

            <Field
              label="Request Headers (JSON)"
              description='Use string values, for example: {"Accept": "application/json"}. Do not include secrets.'
            >
              <textarea
                className={`${inputClass} font-mono`}
                rows={5}
                value={httpHeaders}
                spellCheck={false}
                onChange={(event) => {
                  setHttpHeaders(
                    event.target.value
                  );

                  markChanged();
                }}
              />
            </Field>

            {/* HTTP Request Body */}

            {httpMethod !== "GET" && (
              <div className="space-y-4 rounded-xl border border-zinc-800 p-3">
                <Field
                  label="Request Body"
                  description="Choose how the request body is constructed."
                >
                  <select
                    className={inputClass}
                    value={httpBodyMode}
                    onChange={(event) => {
                      setHttpBodyMode(
                        event.target.value as HttpBodyMode
                      );

                      markChanged();
                    }}
                  >
                    <option value="none">
                      No Body
                    </option>

                    <option value="static">
                      Static JSON Body
                    </option>

                    <option value="input">
                      Use Incoming Workflow Input
                    </option>
                  </select>
                </Field>

                {httpBodyMode === "static" && (
                  <Field
                    label="JSON Body"
                    description="Enter the JSON payload sent to the external API."
                  >
                    <textarea
                      className={`${inputClass} font-mono`}
                      rows={7}
                      value={httpBody}
                      spellCheck={false}
                      onChange={(event) => {
                        setHttpBody(
                          event.target.value
                        );

                        markChanged();
                      }}
                    />
                  </Field>
                )}

                {httpBodyMode === "input" && (
                  <p className="text-xs leading-relaxed text-amber-400">
                    Incoming workflow data will
                    be transmitted to the
                    configured external API.
                  </p>
                )}
              </div>
            )}

            {httpMethod === "GET" && (
              <p className="rounded-lg bg-zinc-950 p-3 text-xs text-zinc-500">
                GET requests do not include
                a request body.
              </p>
            )}

            {/* HTTP Timeout */}

            <Field
              label="Timeout (Milliseconds)"
              description="Allowed range: 1000–30000 milliseconds."
            >
              <input
                type="number"
                min={1000}
                max={30000}
                step={1000}
                className={inputClass}
                value={getConfigString(
                  "timeoutMs",
                  "10000"
                )}
                onChange={(event) =>
                  updateConfig(
                    "timeoutMs",
                    event.target.value
                  )
                }
              />
            </Field>

            {/* Response Format */}

            <Field label="Response Format">
              <select
                className={inputClass}
                value={getConfigString(
                  "responseType",
                  "json"
                )}
                onChange={(event) =>
                  updateConfig(
                    "responseType",
                    event.target.value
                  )
                }
              >
                <option value="json">
                  JSON
                </option>

                <option value="text">
                  Plain Text
                </option>
              </select>
            </Field>

            {/* Error Handling */}

            <Toggle
              label="Fail on HTTP Error"
              description="Stop execution when the external API returns an unsuccessful HTTP status."
              checked={
                config.failOnHttpError !== false
              }
              onChange={(value) =>
                updateConfig(
                  "failOnHttpError",
                  value
                )
              }
            />

            {config.failOnHttpError === false &&
              retryPolicy.enabled && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                  <AlertCircle
                    size={15}
                    className="shrink-0 text-amber-400"
                  />

                  <p className="text-xs leading-relaxed text-amber-400">
                    Unsuccessful HTTP status codes
                    will be returned as workflow data
                    instead of triggering automatic
                    retries. Eligible network failures
                    and request timeouts may still
                    be retried.
                  </p>
                </div>
              )}

            {/* Security Notice */}

            <div className="rounded-xl border border-sky-500/15 bg-sky-500/5 p-3">
              <p className="text-xs font-medium text-sky-400">
                Request Security
              </p>

              <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
                The backend validates public
                destinations, verifies TLS
                certificates, blocks redirects
                and limits request and response
                sizes.
              </p>
            </div>
          </div>
        )}

        {/* ===================================
            AI AGENT
        ==================================== */}

        {nodeType === "ai_agent" && (
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-violet-400">
              AI Agent Settings
            </h3>

            <Field
              label="System Prompt"
              description="Defines the AI agent's role and behavior."
            >
              <textarea
                className={inputClass}
                rows={5}
                maxLength={4000}
                value={getConfigString(
                  "systemPrompt"
                )}
                onChange={(event) =>
                  updateConfig(
                    "systemPrompt",
                    event.target.value
                  )
                }
              />
            </Field>

            <Field
              label="Instruction"
              description="Task performed on incoming workflow data."
            >
              <textarea
                className={inputClass}
                rows={5}
                maxLength={4000}
                value={getConfigString(
                  "instruction"
                )}
                onChange={(event) =>
                  updateConfig(
                    "instruction",
                    event.target.value
                  )
                }
              />
            </Field>

            <Field label="Output Format">
              <select
                className={inputClass}
                value={getConfigString(
                  "outputFormat",
                  "text"
                )}
                onChange={(event) =>
                  updateConfig(
                    "outputFormat",
                    event.target.value
                  )
                }
              >
                <option value="text">
                  Plain Text
                </option>

                <option value="json">
                  JSON Object
                </option>
              </select>
            </Field>

            <Field
              label="Input Field (Optional)"
              description="Leave empty to process the complete incoming input."
            >
              <input
                className={inputClass}
                placeholder="Example: complaint"
                value={getConfigString(
                  "inputField"
                )}
                onChange={(event) =>
                  updateConfig(
                    "inputField",
                    event.target.value
                  )
                }
              />
            </Field>

            <Toggle
              label="Include AI Metadata"
              description="Include model, token usage and execution duration."
              checked={
                config.includeMetadata === true
              }
              onChange={(value) =>
                updateConfig(
                  "includeMetadata",
                  value
                )
              }
            />
          </div>
        )}

        {/* ===================================
            CONDITION
        ==================================== */}

        {nodeType === "condition" && (
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-amber-400">
              Condition Settings
            </h3>

            <Field
              label="Field Path"
              description="Leave empty to compare the entire input."
            >
              <input
                className={inputClass}
                placeholder="Example: priority"
                value={getConfigString("field")}
                onChange={(event) =>
                  updateConfig(
                    "field",
                    event.target.value
                  )
                }
              />
            </Field>

            <Field label="Comparison Operator">
              <select
                className={inputClass}
                value={operator}
                onChange={(event) =>
                  updateConfig(
                    "operator",
                    event.target.value
                  )
                }
              >
                {conditionOperators.map(
                  (item) => (
                    <option
                      key={item.value}
                      value={item.value}
                    >
                      {item.label}
                    </option>
                  )
                )}
              </select>
            </Field>

            {operator !== "exists" &&
              operator !== "not_exists" && (
                <Field
                  label="Comparison Value (JSON)"
                  description={'Examples: "high", 5000, true.'}
                >
                  <textarea
                    className={`${inputClass} font-mono`}
                    rows={3}
                    value={conditionValue}
                    onChange={(event) => {
                      setConditionValue(
                        event.target.value
                      );

                      markChanged();
                    }}
                  />
                </Field>
              )}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                <p className="text-xs font-medium text-emerald-400">
                  TRUE Branch
                </p>

                <p className="mt-1 text-xs text-zinc-500">
                  Condition matches
                </p>
              </div>

              <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3">
                <p className="text-xs font-medium text-red-400">
                  FALSE Branch
                </p>

                <p className="mt-1 text-xs text-zinc-500">
                  Condition does not match
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ===================================
            TRANSFORM
        ==================================== */}

        {nodeType === "transform" && (
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-cyan-400">
              Transform Settings
            </h3>

            <Field label="Operation">
              <select
                className={inputClass}
                value={operation}
                onChange={(event) =>
                  updateConfig(
                    "operation",
                    event.target.value
                  )
                }
              >
                {transformOperations.map(
                  (item) => (
                    <option
                      key={item.value}
                      value={item.value}
                    >
                      {item.label}
                    </option>
                  )
                )}
              </select>
            </Field>

            {operation === "passthrough" && (
              <p className="rounded-lg bg-zinc-950 p-3 text-xs text-zinc-400">
                Incoming data is returned
                unchanged.
              </p>
            )}

            {operation === "pick" && (
              <Field
                label="Fields"
                description="Separate property names using commas."
              >
                <input
                  className={inputClass}
                  value={pickFields}
                  placeholder="name, email, priority"
                  onChange={(event) => {
                    setPickFields(
                      event.target.value
                    );

                    markChanged();
                  }}
                />
              </Field>
            )}

            {operation === "merge" && (
              <Field
                label="Values to Merge (JSON)"
                description="Adds or replaces properties in incoming data."
              >
                <textarea
                  className={`${inputClass} font-mono`}
                  rows={7}
                  value={mergeValues}
                  onChange={(event) => {
                    setMergeValues(
                      event.target.value
                    );

                    markChanged();
                  }}
                />
              </Field>
            )}

            {[
              "uppercase",
              "lowercase",
              "count",
            ].includes(operation) && (
              <Field
                label="Field Path"
                description="Leave empty to operate on the complete input."
              >
                <input
                  className={inputClass}
                  placeholder="Example: name"
                  value={getConfigString("field")}
                  onChange={(event) =>
                    updateConfig(
                      "field",
                      event.target.value
                    )
                  }
                />
              </Field>
            )}
          </div>
        )}

        {/* ===================================
            DELAY
        ==================================== */}

        {nodeType === "delay" && (
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-orange-400">
              Delay Settings
            </h3>

            <Field
              label="Duration (Milliseconds)"
              description="Allowed range: 0–30000 milliseconds."
            >
              <input
                type="number"
                min={0}
                max={30000}
                step={1}
                className={inputClass}
                value={getConfigString(
                  "durationMs",
                  "1000"
                )}
                onChange={(event) =>
                  updateConfig(
                    "durationMs",
                    event.target.value
                  )
                }
              />
            </Field>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
              <p className="text-xs text-zinc-500">
                Delay in seconds
              </p>

              <p className="mt-2 text-2xl font-semibold text-orange-400">
                {(
                  Number(
                    config.durationMs ?? 1000
                  ) / 1000
                ).toFixed(2)}s
              </p>
            </div>
          </div>
        )}

        {/* ===================================
            OUTPUT
        ==================================== */}

        {nodeType === "output" && (
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-emerald-400">
              Output Settings
            </h3>

            <Field
              label="Output Field (Optional)"
              description="Leave empty to return the complete result."
            >
              <input
                className={inputClass}
                placeholder="Example: body"
                value={getConfigString("field")}
                onChange={(event) =>
                  updateConfig(
                    "field",
                    event.target.value
                  )
                }
              />
            </Field>
          </div>
        )}

        {/* ===================================
            RETRY CONFIGURATION
        ==================================== */}

        <div className="border-t border-zinc-800" />

        <RetryConfig
          nodeType={nodeType}
          config={retryPreviewConfig}
          value={retryPolicy}
          onChange={updateRetryPolicy}
        />

        <p className="text-[11px] leading-relaxed text-zinc-500">
          Retry settings apply only to this node.
          Apply the configuration and save the
          workflow to persist your changes.
        </p>

        {/* ===================================
            VALIDATION ERROR
        ==================================== */}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300"
          >
            <AlertCircle
              size={17}
              className="shrink-0"
            />

            <span className="whitespace-pre-line wrap-break-word">
              {error}
            </span>
          </div>
        )}

        {/* ===================================
            SUCCESS MESSAGE
        ==================================== */}

        {saved && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300"
          >
            <CheckCircle2 size={17} />

            Configuration applied to canvas.
          </div>
        )}

        {/* ===================================
            APPLIED JSON PREVIEW
        ==================================== */}

        <button
          type="button"
          onClick={() =>
            setShowJson(
              (previous) => !previous
            )
          }
          className="flex items-center gap-2 text-xs text-zinc-400 hover:text-white"
        >
          <FileJson size={16} />

          {showJson
            ? "Hide Applied JSON"
            : "View Applied JSON"}
        </button>

        {showJson && (
          <pre className="max-h-64 overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs text-emerald-300">
            {JSON.stringify(
              {
                config: node.data.config,

                ...(node.data.retryPolicy !== undefined
                  ? {
                      retryPolicy:
                        node.data.retryPolicy,
                    }
                  : {}),
              },
              null,
              2
            )}
          </pre>
        )}
      </div>

      {/* =====================================
          FOOTER ACTIONS
      ====================================== */}

      <div className="flex flex-wrap items-center gap-3 border-t border-zinc-800 p-5">
        <button
          type="button"
          onClick={handleReset}
          className="flex items-center justify-center gap-2 rounded-lg border border-zinc-700 px-4 py-2.5 text-xs text-zinc-400 hover:bg-zinc-800"
        >
          <RotateCcw size={15} />

          Reset
        </button>

        <button
          type="button"
          onClick={handleSave}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-violet-500"
        >
          <Save size={16} />

          Apply Configuration
        </button>
      </div>
    </section>
  );
}