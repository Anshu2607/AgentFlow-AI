import { useState, type ReactNode } from "react";

import {
  Settings2,
  X,
  Save,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  FileJson,
  Workflow,
} from "lucide-react";

import type { EditorFlowNode } from "./EditorNode";

import { getNodeDefinition } from "../node-library";

interface NodeConfigPanelProps {
  node: EditorFlowNode;

  onUpdate: (
    nodeId: string,
    data: {
      label: string;
      description: string;
      config: Record<string, unknown>;
    }
  ) => void;

  onClose: () => void;
}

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

const parseJsonObject = (
  value: string
): Record<string, unknown> => {
  const parsed: unknown = JSON.parse(value);

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new Error("Merge values must be a JSON object.");
  }

  return parsed as Record<string, unknown>;
};

const validatePath = (
  value: string,
  required = false
): string => {
  const path = value.trim();

  if (required && !path) {
    throw new Error("A field path is required.");
  }

  if (path.length > 200) {
    throw new Error("Field path is too long.");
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
    throw new Error("Unsafe field path.");
  }

  return path;
};

export default function NodeConfigPanel({
  node,
  onUpdate,
  onClose,
}: NodeConfigPanelProps) {

  const definition = getNodeDefinition(
    node.data.nodeType
  );

  const Icon = definition?.icon ?? Workflow;

  const color = definition?.color ?? "#a1a1aa";

  const [label, setLabel] = useState(
    node.data.label
  );

  const [description, setDescription] = useState(
    node.data.description ?? ""
  );

  const [config, setConfig] = useState<
    Record<string, unknown>
  >(() => structuredClone(node.data.config));

  const [conditionValue, setConditionValue] =
    useState(
      JSON.stringify(
        node.data.config.value ?? "",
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

  const [error, setError] = useState("");

  const [saved, setSaved] = useState(false);

  const [showJson, setShowJson] = useState(false);

  const nodeType = node.data.nodeType;

  const updateConfig = (
    key: string,
    value: unknown
  ) => {
    setConfig((previous) => ({
      ...previous,
      [key]: value,
    }));

    setSaved(false);
    setError("");
  };

  const getConfigString = (
    key: string,
    fallback = ""
  ): string => {
    return String(config[key] ?? fallback);
  };

  // Construct clean configuration for the backend.

  const buildConfiguration =
    (): Record<string, unknown> => {

      switch (nodeType) {

        case "manual_trigger":
          return {};

        case "ai_agent": {
          const systemPrompt =
            getConfigString("systemPrompt").trim();

          const instruction =
            getConfigString("instruction").trim();

          const outputFormat =
            getConfigString("outputFormat", "text");

          const inputField = validatePath(
            getConfigString("inputField")
          );

          if (
            systemPrompt.length < 10 ||
            systemPrompt.length > 4000
          ) {
            throw new Error(
              "System prompt must contain 10–4000 characters."
            );
          }

          if (
            instruction.length < 5 ||
            instruction.length > 4000
          ) {
            throw new Error(
              "Instruction must contain 5–4000 characters."
            );
          }

          if (
            outputFormat !== "text" &&
            outputFormat !== "json"
          ) {
            throw new Error("Invalid output format.");
          }

          return {
            systemPrompt,
            instruction,
            outputFormat,

            includeMetadata:
              config.includeMetadata === true,

            ...(inputField
              ? { inputField }
              : {}),
          };
        }

        case "condition": {
          const operator = getConfigString(
            "operator",
            "equals"
          );

          const field = validatePath(
            getConfigString("field")
          );

          if (
            !conditionOperators.some(
              (item) => item.value === operator
            )
          ) {
            throw new Error(
              "Invalid condition operator."
            );
          }

          if (
            operator === "exists" ||
            operator === "not_exists"
          ) {
            return {
              field,
              operator,
            };
          }

          let value: unknown;

          try {
            value = JSON.parse(conditionValue);
          } catch {
            throw new Error(
              'Comparison value must be valid JSON. Example: "high", 5000, true.'
            );
          }

          const numericOperators = [
            "greater_than",
            "less_than",
            "greater_or_equal",
            "less_or_equal",
          ];

          if (
            numericOperators.includes(operator) &&
            (
              typeof value !== "number" ||
              !Number.isFinite(value)
            )
          ) {
            throw new Error(
              "Numeric operators require a numeric comparison value."
            );
          }

          return {
            field,
            operator,
            value,
          };
        }

        case "transform": {
          const operation = getConfigString(
            "operation",
            "passthrough"
          );

          switch (operation) {

            case "passthrough":
              return { operation };

            case "pick": {
              const fields = Array.from(
                new Set(
                  pickFields
                    .split(",")
                    .map((field) => field.trim())
                    .filter(Boolean)
                )
              ).map(
                (field) => validatePath(field, true)
              );

              if (fields.length === 0) {
                throw new Error(
                  "Enter at least one field."
                );
              }

              return {
                operation,
                fields,
              };
            }

            case "merge":
              return {
                operation,
                values: parseJsonObject(mergeValues),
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

        case "delay": {
          const rawDuration = config.durationMs ?? 1000;

          if (
            typeof rawDuration === "string" &&
            !rawDuration.trim()
          ) {
            throw new Error(
              "Enter a delay duration."
            );
          }

          const durationMs = Number(rawDuration);

          if (
            !Number.isInteger(durationMs) ||
            durationMs < 0 ||
            durationMs > 30000
          ) {
            throw new Error(
              "Delay must be an integer between 0 and 30000 milliseconds."
            );
          }

          return { durationMs };
        }

        case "output": {
          const field = validatePath(
            getConfigString("field")
          );

          return field ? { field } : {};
        }

        default:
          return structuredClone(config);
      }
    };

  // Apply configuration to the selected canvas node.

  const handleSave = () => {
    try {
      setError("");

      const cleanLabel = label.trim();

      if (!cleanLabel || cleanLabel.length > 100) {
        throw new Error(
          "Node label must contain 1–100 characters."
        );
      }

      const finalConfig = buildConfiguration();

      onUpdate(node.id, {
        label: cleanLabel,
        description: description.trim(),
        config: finalConfig,
      });

      setConfig(finalConfig);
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

  const handleReset = () => {
    const confirmed = window.confirm(
      "Reset configuration to the default values?"
    );

    if (!confirmed) {
      return;
    }

    const defaultConfig = structuredClone(
      definition?.defaultConfig ?? {}
    );

    setConfig(defaultConfig);

    setConditionValue(
      JSON.stringify(defaultConfig.value ?? "", null, 2)
    );

    setMergeValues(
      JSON.stringify(defaultConfig.values ?? {}, null, 2)
    );

    setPickFields(
      Array.isArray(defaultConfig.fields)
        ? defaultConfig.fields.join(", ")
        : ""
    );

    setLabel(
      definition?.label ?? node.data.label
    );

    setDescription(
      definition?.description ?? ""
    );

    setError("");
    setSaved(false);
  };

  const operator = getConfigString(
    "operator",
    "equals"
  );

  const operation = getConfigString(
    "operation",
    "passthrough"
  );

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

        {/* General Configuration */}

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
                setLabel(event.target.value);
                setSaved(false);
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
                setDescription(event.target.value);
                setSaved(false);
              }}
            />

          </Field>

        </div>

        <div className="border-t border-zinc-800" />

        {/* Manual Trigger Configuration */}

        {nodeType === "manual_trigger" && (
          <div className="rounded-xl border border-blue-500/15 bg-blue-500/5 p-4">

            <p className="text-sm font-medium text-blue-400">
              Manual Trigger
            </p>

            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              This node starts the workflow using
              JSON input provided when the workflow
              is executed.
            </p>

          </div>
        )}

        {/* AI Agent Configuration */}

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
                value={getConfigString("systemPrompt")}
                rows={5}
                maxLength={4000}
                className={inputClass}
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
              description="The task performed on the incoming workflow data."
            >
              <textarea
                value={getConfigString("instruction")}
                rows={5}
                maxLength={4000}
                className={inputClass}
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
                value={getConfigString("inputField")}
                onChange={(event) =>
                  updateConfig(
                    "inputField",
                    event.target.value
                  )
                }
              />
            </Field>

            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-800 p-3">

              <input
                type="checkbox"
                className="mt-1 accent-violet-600"
                checked={config.includeMetadata === true}
                onChange={(event) =>
                  updateConfig(
                    "includeMetadata",
                    event.target.checked
                  )
                }
              />

              <div>
                <p className="text-sm text-zinc-300">
                  Include AI Metadata
                </p>

                <p className="mt-1 text-xs text-zinc-500">
                  Wraps the response inside result
                  and includes model, token usage and duration.
                </p>
              </div>

            </label>

          </div>
        )}

        {/* Condition Configuration */}

        {nodeType === "condition" && (
          <div className="space-y-4">

            <h3 className="text-sm font-medium text-amber-400">
              Condition Settings
            </h3>

            <Field
              label="Field Path"
              description="Property from incoming data. Leave empty to compare the complete input."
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
                {conditionOperators.map((item) => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                ))}
              </select>

            </Field>

            {operator !== "exists" &&
              operator !== "not_exists" && (

              <Field
                label="Comparison Value (JSON)"
                description={'Strings require quotes: "high". Numbers and booleans do not: 5000 or true.'}
              >
                <textarea
                  value={conditionValue}
                  rows={3}
                  className={`${inputClass} font-mono`}
                  onChange={(event) => {
                    setConditionValue(event.target.value);
                    setSaved(false);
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

        {/* Transform Configuration */}

        {nodeType === "transform" && (
          <div className="space-y-4">

            <h3 className="text-sm font-medium text-cyan-400">
              Transform Settings
            </h3>

            <Field label="Operation">

              <select
                value={operation}
                className={inputClass}
                onChange={(event) =>
                  updateConfig(
                    "operation",
                    event.target.value
                  )
                }
              >
                {transformOperations.map((item) => (
                  <option
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </option>
                ))}
              </select>

            </Field>

            {operation === "passthrough" && (
              <p className="rounded-lg bg-zinc-950 p-3 text-xs text-zinc-400">
                Incoming data is returned unchanged.
              </p>
            )}

            {operation === "pick" && (

              <Field
                label="Fields"
                description="Separate property names using commas."
              >
                <input
                  className={inputClass}
                  placeholder="name, email, priority"
                  value={pickFields}
                  onChange={(event) => {
                    setPickFields(event.target.value);
                    setSaved(false);
                  }}
                />
              </Field>

            )}

            {operation === "merge" && (

              <Field
                label="Values to Merge (JSON)"
                description="Adds or replaces properties in the incoming object."
              >
                <textarea
                  className={`${inputClass} font-mono`}
                  value={mergeValues}
                  rows={7}
                  onChange={(event) => {
                    setMergeValues(event.target.value);
                    setSaved(false);
                  }}
                />
              </Field>

            )}

            {["uppercase", "lowercase", "count"].includes(
              operation
            ) && (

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

        {/* Delay Configuration */}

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
                  Number(config.durationMs ?? 1000) / 1000
                ).toFixed(2)}s
              </p>
            </div>

          </div>
        )}

        {/* Output Configuration */}

        {nodeType === "output" && (
          <div className="space-y-4">

            <h3 className="text-sm font-medium text-emerald-400">
              Output Settings
            </h3>

            <Field
              label="Output Field (Optional)"
              description="Leave empty to return the entire processed result."
            >
              <input
                className={inputClass}
                placeholder="Example: summary"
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

        {/* Messages */}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300"
          >
            <AlertCircle
              size={17}
              className="shrink-0"
            />
            {error}
          </div>
        )}

        {saved && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300"
          >
            <CheckCircle2 size={17} />
            Configuration applied to canvas.
          </div>
        )}

        {/* JSON Preview */}

        <button
          type="button"
          onClick={() => setShowJson(!showJson)}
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
              node.data.config,
              null,
              2
            )}
          </pre>
        )}

      </div>

      {/* Footer */}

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