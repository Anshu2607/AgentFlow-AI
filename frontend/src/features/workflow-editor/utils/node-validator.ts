import { validateRetryPolicy } from "./retry-policy";

import { validateSlackConfig } from "./slack-validator";

import { validateEmailConfig } from "./email-validator";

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

const httpMethods = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
];

const webhookAuthenticationMethods = [
  "secret_token",
  "hmac_sha256",
];

const blockedProperties = [
  "__proto__",
  "prototype",
  "constructor",
];

const blockedHttpHeaders = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "proxy-authorization",
  "proxy-connection",
  "upgrade",
  "te",
  "trailer",
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "accept-encoding",
  "forwarded",
]);

const isObject = (
  value: unknown
): value is Record<string, unknown> => {

  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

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

// Webhook configuration validator.

export const validateWebhookTriggerConfig = (
  config: Record<string, unknown>
): string[] => {

  const errors: string[] = [];

  const allowedKeys = [
    "authentication",
    "responseMode",
  ];

  const unexpectedKeys = Object.keys(
    config
  ).filter(
    (key) => !allowedKeys.includes(key)
  );

  if (unexpectedKeys.length > 0) {

    errors.push(
      `Unsupported webhook configuration fields: ${unexpectedKeys.join(", ")}.`
    );
  }

  const authentication =
    config.authentication === undefined
      ? "secret_token"
      : config.authentication;

  if (
    typeof authentication !== "string" ||
    !webhookAuthenticationMethods.includes(
      authentication
    )
  ) {

    errors.push(
      "Authentication must be Secret Token or HMAC SHA-256."
    );
  }

  const responseMode =
    config.responseMode === undefined
      ? "accepted"
      : config.responseMode;

  if (responseMode !== "accepted") {

    errors.push(
      "Unsupported webhook response mode."
    );
  }

  return errors;
};

// Shared HTTP configuration validator.

export const validateHttpRequestConfig = (
  config: Record<string, unknown>
): string[] => {

  const errors: string[] = [];

  const allowedKeys = [
    "method",
    "url",
    "headers",
    "body",
    "useInputAsBody",
    "credentialId",
    "timeoutMs",
    "responseType",
    "failOnHttpError",
  ];

  const unexpectedKeys = Object.keys(
    config
  ).filter(
    (key) => !allowedKeys.includes(key)
  );

  if (unexpectedKeys.length > 0) {

    errors.push(
      `Unsupported HTTP configuration fields: ${unexpectedKeys.join(", ")}.`
    );
  }

  // Validate HTTP method.

  const method =
    config.method === undefined
      ? "GET"
      : config.method;

  if (
    typeof method !== "string" ||
    !httpMethods.includes(method)
  ) {

    errors.push("Invalid HTTP method.");
  }

  // Validate HTTPS URL.

  if (
    typeof config.url !== "string" ||
    !config.url.trim() ||
    config.url.trim().length > 2048
  ) {

    errors.push(
      "Enter a valid request URL of up to 2048 characters."
    );

  } else {

    try {

      const url = new URL(
        config.url.trim()
      );

      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.hash ||
        (url.port && url.port !== "443")
      ) {

        errors.push(
          "Only HTTPS URLs without embedded credentials, fragments or non-standard ports are allowed."
        );
      }

    } catch {

      errors.push(
        "Invalid request URL."
      );
    }
  }

  // Validate request headers.

  const headers =
    config.headers === undefined
      ? {}
      : config.headers;

  if (!isObject(headers)) {

    errors.push(
      "Request headers must be a JSON object."
    );

  } else {

    const entries = Object.entries(headers);

    if (entries.length > 30) {

      errors.push(
        "Maximum 30 request headers are allowed."
      );
    }

    const normalizedNames =
      new Set<string>();

    for (const [name, value] of entries) {

      const normalized =
        name.toLowerCase();

      if (
        !name ||
        name.length > 100 ||
        !/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)
      ) {

        errors.push(
          "Invalid HTTP header name."
        );
      }

      if (
        blockedHttpHeaders.has(normalized) ||
        normalized.startsWith("x-forwarded-") ||
        blockedProperties.includes(normalized)
      ) {

        errors.push(
          `Header "${name}" is not allowed.`
        );
      }

      if (normalizedNames.has(normalized)) {

        errors.push(
          "Duplicate header names are not allowed."
        );
      }

      normalizedNames.add(normalized);

      if (
        typeof value !== "string" ||
        value.length > 4096 ||
        /[\x00-\x1F\x7F]/.test(value)
      ) {

        errors.push(
          `Invalid value for header "${name}".`
        );
      }
    }
  }

  // Validate credential reference.

  if (
    config.credentialId !== undefined &&
    (
      typeof config.credentialId !== "string" ||
      !/^[a-fA-F0-9]{24}$/.test(
        config.credentialId
      )
    )
  ) {

    errors.push(
      "Credential ID must be a valid 24-character MongoDB ID."
    );
  }

  // Validate timeout.

  const timeout =
    config.timeoutMs === undefined
      ? 10000
      : config.timeoutMs;

  if (
    typeof timeout !== "number" ||
    !Number.isInteger(timeout) ||
    timeout < 1000 ||
    timeout > 30000
  ) {

    errors.push(
      "Timeout must be an integer between 1000 and 30000 milliseconds."
    );
  }

  // Validate response type.

  const responseType =
    config.responseType === undefined
      ? "json"
      : config.responseType;

  if (
    responseType !== "json" &&
    responseType !== "text"
  ) {

    errors.push(
      "Response type must be JSON or text."
    );
  }

  // Validate boolean options.

  for (const key of [

    "useInputAsBody",

    "failOnHttpError",

  ]) {

    if (
      config[key] !== undefined &&
      typeof config[key] !== "boolean"
    ) {

      errors.push(
        `${key} must be a boolean.`
      );
    }
  }

  const useInputAsBody =
    config.useInputAsBody === true;

  const hasBody =
    config.body !== undefined;

  if (
    method === "GET" &&
    (hasBody || useInputAsBody)
  ) {

    errors.push(
      "GET requests cannot contain a request body."
    );
  }

  if (hasBody && useInputAsBody) {

    errors.push(
      "Choose either a static JSON body or workflow input."
    );
  }

  // Validate serialized body size.

  if (hasBody) {

    try {

      const serialized =
        JSON.stringify(config.body);

      if (serialized === undefined) {

        errors.push(
          "Request body must be valid JSON."
        );

      } else if (
        new TextEncoder().encode(serialized).length >
        1024 * 1024
      ) {

        errors.push(
          "Request body exceeds the 1 MB limit."
        );
      }

    } catch {

      errors.push(
        "Request body must be JSON serializable."
      );
    }
  }

  return errors;
};

// Validate individual workflow node.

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

    addError(
      "Invalid node position."
    );
  }

  if (!isObject(config)) {

    addError(
      "Node configuration must be a JSON object."
    );

    return errors;
  }

  // Validate node-level retry configuration.

  if (node.data.retryPolicy !== undefined) {

    if (!isObject(node.data.retryPolicy)) {

      addError(
        "Retry policy must be a JSON object."
      );

    } else {

      const retryValidation =
        validateRetryPolicy(
          node.data.retryPolicy,
          nodeType,
          config
        );

      retryValidation.errors.forEach(addError);
    }
  }

  const validateAllowedKeys = (
    allowedKeys: string[]
  ) => {

    const unexpected = Object.keys(
      config
    ).filter(
      (key) => !allowedKeys.includes(key)
    );

    if (unexpected.length > 0) {

      addError(
        `Unsupported configuration fields: ${unexpected.join(", ")}.`
      );
    }
  };

  switch (nodeType) {

    // Manual Trigger.

    case "manual_trigger": {

      validateAllowedKeys([]);

      break;
    }

    // Webhook Trigger.

    case "webhook_trigger": {

      const webhookErrors =
        validateWebhookTriggerConfig(config);

      webhookErrors.forEach(addError);

      break;
    }

    // HTTP Request.

    case "schedule_trigger": {

      const webhookErrors =
        validateScheduleTriggerConfig(config);

      webhookErrors.forEach(addError);

      break;
    }

    // HTTP Request.

    case "slack": {

      const slackErrors =
        validateSlackConfig(config);

      slackErrors.forEach(addError);

      break;
    }

    case "email": {

      const emailErrors =
        validateEmailConfig(config);

      emailErrors.forEach(addError);

      break;
    }

    case "http_request": {

      const httpErrors =
        validateHttpRequestConfig(config);

      httpErrors.forEach(addError);

      break;
    }

    // AI Agent.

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

      if (!isValidPath(config.inputField)) {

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

    // Condition.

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

    // Transform.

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

          if (config.fields.length > 100) {

            addError(
              "Maximum 100 fields are allowed."
            );
          }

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

    // Delay.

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

    // Output.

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

// Validate all workflow nodes.

export const validateAllEditorNodes = (
  nodes: EditorFlowNode[]
): EditorValidationIssue[] => {

  return nodes.flatMap(
    (node) => validateEditorNode(node)
  );
};

export const validateScheduleTriggerConfig = (
  config: Record<string, unknown>
): string[] => {

  const errors: string[] = [];

  const allowedKeys = new Set([
    "cronExpression",
    "timezone",
    "input",
  ]);

  for (const key of Object.keys(config)) {
    if (!allowedKeys.has(key)) {
      errors.push(`Unsupported schedule configuration: ${key}`);
    }
  }

  const cronExpression =
    config.cronExpression === undefined
      ? "0 9 * * *"
      : config.cronExpression;

  const timezone =
    config.timezone === undefined
      ? "UTC"
      : config.timezone;

  const input =
    config.input === undefined
      ? {}
      : config.input;

  // Validate basic cron expression structure.

  if (typeof cronExpression !== "string") {

    errors.push("Cron expression must be a string.");

  } else {

    const expression = cronExpression.trim();

    if (!expression || expression.length > 100) {

      errors.push(
        "Cron expression must contain between 1 and 100 characters."
      );

    } else if (expression.split(/\s+/).length !== 5) {

      errors.push(
        "Cron expression must contain exactly five fields."
      );
    }
  }

  // Validate timezone.

  if (
    typeof timezone !== "string" ||
    !timezone.trim() ||
    timezone.length > 100
  ) {

    errors.push("A valid timezone is required.");

  } else {

    try {

      new Intl.DateTimeFormat("en-US", {
        timeZone: timezone.trim(),
      }).format(new Date());

    } catch {

      errors.push(
        "Invalid or unsupported timezone."
      );
    }
  }

  // Validate scheduled JSON input.

  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {

    errors.push(
      "Schedule input must be a JSON object."
    );

  } else {

    try {

      JSON.stringify(input);

    } catch {

      errors.push(
        "Schedule input must be JSON serializable."
      );
    }
  }

  return errors;
};




