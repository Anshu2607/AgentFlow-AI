import type {
  EditorFlowNode,
} from "../components/EditorNode";

import type {
  EditorValidationIssue,
} from "../editor.types";

import {
  isEditorNodeType,
} from "../node-library";

const conditionOperators = [
  "equals",
  "not_equals",
  "greater_than",
  "less_than",
  "greater_or_equal",
  "less_or_equal",
  "contains",
  "exists",
  "not_exists",
];

const numericOperators = [
  "greater_than",
  "less_than",
  "greater_or_equal",
  "less_or_equal",
];

const transformOperations = [
  "passthrough",
  "pick",
  "merge",
  "uppercase",
  "lowercase",
  "count",
];

const blockedProperties = [
  "__proto__",
  "prototype",
  "constructor",
];

// Check whether a value is a JSON object.

const isObject = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

// Validate string length.

const isValidString = (
  value: unknown,
  min: number,
  max: number
): boolean => {
  return (
    typeof value === "string" &&
    value.trim().length >= min &&
    value.trim().length <= max
  );
};

// Validate property paths.

const isValidPath = (
  value: unknown,
  required = false
): boolean => {
  if (value === undefined) {
    return !required;
  }

  if (typeof value !== "string") {
    return false;
  }

  const path = value.trim();

  if (required && !path) {
    return false;
  }

  if (path.length > 200) {
    return false;
  }

  return !path.split(".").some(
    (part) =>
      blockedProperties.includes(part)
  );
};

// Validate one workflow node.

export const validateEditorNode = (
  node: EditorFlowNode
): EditorValidationIssue[] => {
  const errors: EditorValidationIssue[] = [];

  const addError = (message: string) => {
    errors.push({
      severity: "error",
      nodeId: node.id,
      message: `${node.data.label}: ${message}`,
    });
  };

  const {
    label,
    description,
    nodeType,
    config,
  } = node.data;

  // General node validation.

  if (!isValidString(label, 1, 100)) {
    addError(
      "Node label must contain 1–100 characters."
    );
  }

  if (
    description !== undefined &&
    description !== null &&
    !isValidString(description, 0, 500)
  ) {
    addError(
      "Description must not exceed 500 characters."
    );
  }

  if (!isEditorNodeType(nodeType)) {
    addError(
      `Unsupported node type: ${nodeType}.`
    );

    return errors;
  }

  if (
    !Number.isFinite(node.position.x) ||
    !Number.isFinite(node.position.y)
  ) {
    addError("Invalid node position.");
  }

  if (!isObject(config)) {
    addError(
      "Node configuration must be a JSON object."
    );

    return errors;
  }

  // Reject unexpected configuration fields.

  const validateAllowedKeys = (
    allowedKeys: string[]
  ) => {
    const unexpected = Object.keys(config).filter(
      (key) => !allowedKeys.includes(key)
    );

    if (unexpected.length > 0) {
      addError(
        `Unsupported configuration fields: ${unexpected.join(", ")}.`
      );
    }
  };

  switch (nodeType) {

    // Manual Trigger

    case "manual_trigger": {
      validateAllowedKeys([]);
      break;
    }

    // AI Agent

    case "ai_agent": {
      validateAllowedKeys([
        "systemPrompt",
        "instruction",
        "outputFormat",
        "inputField",
        "includeMetadata",
      ]);

      if (
        !isValidString(
          config.systemPrompt,
          10,
          4000
        )
      ) {
        addError(
          "System prompt must contain 10–4000 characters."
        );
      }

      if (
        !isValidString(
          config.instruction,
          5,
          4000
        )
      ) {
        addError(
          "Instruction must contain 5–4000 characters."
        );
      }

      const outputFormat =
        config.outputFormat ?? "text";

      if (
        outputFormat !== "text" &&
        outputFormat !== "json"
      ) {
        addError(
          "Output format must be text or json."
        );
      }

      if (
        !isValidPath(config.inputField)
      ) {
        addError(
          "Invalid AI agent input field path."
        );
      }

      if (
        config.includeMetadata !== undefined &&
        typeof config.includeMetadata !== "boolean"
      ) {
        addError(
          "Include metadata must be a boolean."
        );
      }

      break;
    }

    // Condition

    case "condition": {
      validateAllowedKeys([
        "field",
        "operator",
        "value",
      ]);

      const operator = config.operator;

      if (
        typeof operator !== "string" ||
        !conditionOperators.includes(operator)
      ) {
        addError(
          "Invalid comparison operator."
        );

        break;
      }

      if (!isValidPath(config.field)) {
        addError(
          "Invalid condition field path."
        );
      }

      const requiresValue =
        operator !== "exists" &&
        operator !== "not_exists";

      if (
        requiresValue &&
        config.value === undefined
      ) {
        addError(
          "A comparison value is required."
        );
      }

      if (
        numericOperators.includes(operator) &&
        (
          typeof config.value !== "number" ||
          !Number.isFinite(config.value)
        )
      ) {
        addError(
          "Numeric operators require a finite numeric value."
        );
      }

      break;
    }

    // Transform

    case "transform": {
      validateAllowedKeys([
        "operation",
        "field",
        "fields",
        "values",
      ]);

      const operation =
        config.operation ?? "passthrough";

      if (
        typeof operation !== "string" ||
        !transformOperations.includes(operation)
      ) {
        addError(
          "Invalid transform operation."
        );

        break;
      }

      if (operation === "pick") {
        if (
          !Array.isArray(config.fields) ||
          config.fields.length === 0
        ) {
          addError(
            "Pick operation requires at least one field."
          );
        } else {
          const invalidFields =
            config.fields.filter(
              (field) =>
                !isValidPath(field, true)
            );

          if (invalidFields.length > 0) {
            addError(
              "Pick operation contains invalid field paths."
            );
          }
        }
      }

      if (operation === "merge") {
        if (!isObject(config.values)) {
          addError(
            "Merge operation requires a values object."
          );
        }
      }

      if (!isValidPath(config.field)) {
        addError(
          "Invalid transform field path."
        );
      }

      break;
    }

    // Delay

    case "delay": {
      validateAllowedKeys([
        "durationMs",
      ]);

      const duration =
        config.durationMs ?? 1000;

      if (
        typeof duration !== "number" ||
        !Number.isInteger(duration) ||
        duration < 0 ||
        duration > 30000
      ) {
        addError(
          "Delay duration must be an integer between 0 and 30000 milliseconds."
        );
      }

      break;
    }

    // Output

    case "output": {
      validateAllowedKeys([
        "field",
      ]);

      if (!isValidPath(config.field)) {
        addError(
          "Invalid output field path."
        );
      }

      break;
    }
  }

  return errors;
};

// Validate every node in the workflow.

export const validateAllEditorNodes = (
  nodes: EditorFlowNode[]
): EditorValidationIssue[] => {
  return nodes.flatMap(
    (node) => validateEditorNode(node)
  );
};