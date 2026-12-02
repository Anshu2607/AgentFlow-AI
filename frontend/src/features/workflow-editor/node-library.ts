import {
  Zap,
  Webhook,
  BrainCircuit,
  Globe,
  GitBranch,
  Layers3,
  Clock3,
  Database,
  Mail,
  MessageSquare,
} from "lucide-react";

import type {
  EditorNodeDefinition,
  EditorNodeType,
  NodeCategory,
} from "./editor.types";

export const nodeLibrary: EditorNodeDefinition[] = [

  // Manual Trigger

  {
    type: "manual_trigger",
    label: "Manual Trigger",
    description:
      "Start a workflow manually with user-provided input.",
    category: "trigger",
    icon: Zap,
    color: "#60a5fa",
    defaultConfig: {},
    hasInput: false,
    hasOutput: true,
  },

  // Schedule Trigger

  {
    type: "schedule_trigger",
    label: "Schedule Trigger",
    description:
      "Execute workflows automatically using cron schedules.",
    category: "trigger",
    icon: Clock3,
    color: "#f59e0b",
    defaultConfig: {
      cronExpression: "0 9 * * *",
      timezone: "UTC",
      input: {},
    },
    hasInput: false,
    hasOutput: true,
  },

  // Webhook Trigger

  {
    type: "webhook_trigger",
    label: "Webhook Trigger",
    description:
      "Automatically start workflows when authenticated external HTTP events are received.",
    category: "trigger",
    icon: Webhook,
    color: "#2dd4bf",
    defaultConfig: {
      authentication: "secret_token",
      responseMode: "accepted",
    },
    hasInput: false,
    hasOutput: true,
  },

  // AI Agent

  {
    type: "ai_agent",
    label: "AI Agent",
    description:
      "Analyze, summarize, classify or generate content using AI.",
    category: "intelligence",
    icon: BrainCircuit,
    color: "#a78bfa",
    defaultConfig: {
      systemPrompt:
        "You are a helpful AI assistant.",
      instruction:
        "Analyze the provided input and return a useful response.",
      outputFormat: "text",
      includeMetadata: false,
    },
    hasInput: true,
    hasOutput: true,
  },

  // HTTP Request

  {
    type: "http_request",
    label: "HTTP Request",
    description:
      "Send secure HTTPS requests to external REST APIs and process their responses.",
    category: "integration",
    icon: Globe,
    color: "#38bdf8",
    defaultConfig: {
      method: "GET",
      url: "",
      headers: {},
      timeoutMs: 10000,
      responseType: "json",
      useInputAsBody: false,
      failOnHttpError: true,
    },
    hasInput: true,
    hasOutput: true,
  },

  // Email Integration

  {
    type: "email",
    label: "Send Email",
    description:
      "Send automated emails using secure SMTP credentials and dynamic workflow data.",
    category: "integration",
    icon: Mail,
    color: "#14b8a6",
    defaultConfig: {
      credentialId: "",
      to: [],
      cc: [],
      bcc: [],
      subject: "",
      body: "",
      format: "text",
      timeoutMs: 20000,
    },
    hasInput: true,
    hasOutput: true,
  },

  // Slack Integration

  {
    type: "slack",
    label: "Send Slack Message",
    description:
      "Send automated notifications, alerts and AI-generated messages to Slack channels.",
    category: "integration",
    icon: MessageSquare,
    color: "#c084fc",
    defaultConfig: {
      credentialId: "",
      channelId: "",
      message: "",
      format: "text",
      timeoutMs: 10000,
    },
    hasInput: true,
    hasOutput: true,
  },

  // Condition

  {
    type: "condition",
    label: "Condition",
    description:
      "Evaluate a condition and select the true or false branch.",
    category: "logic",
    icon: GitBranch,
    color: "#fbbf24",
    defaultConfig: {
      field: "status",
      operator: "equals",
      value: "success",
    },
    hasInput: true,
    hasOutput: true,
  },

  // Transform

  {
    type: "transform",
    label: "Transform",
    description:
      "Modify, filter or transform incoming workflow data.",
    category: "processing",
    icon: Layers3,
    color: "#22d3ee",
    defaultConfig: {
      operation: "passthrough",
    },
    hasInput: true,
    hasOutput: true,
  },

  // Delay

  {
    type: "delay",
    label: "Delay",
    description:
      "Pause workflow execution for a specified duration.",
    category: "utility",
    icon: Clock3,
    color: "#fb923c",
    defaultConfig: {
      durationMs: 1000,
    },
    hasInput: true,
    hasOutput: true,
  },

  // Output

  {
    type: "output",
    label: "Output",
    description:
      "Return the final result of the workflow.",
    category: "output",
    icon: Database,
    color: "#34d399",
    defaultConfig: {},
    hasInput: true,
    hasOutput: false,
  },
];

export const nodeCategories: {
  id: NodeCategory;
  label: string;
}[] = [
  {
    id: "trigger",
    label: "Triggers",
  },
  {
    id: "intelligence",
    label: "Artificial Intelligence",
  },
  {
    id: "integration",
    label: "External Integrations",
  },
  {
    id: "logic",
    label: "Logic & Conditions",
  },
  {
    id: "processing",
    label: "Data Processing",
  },
  {
    id: "utility",
    label: "Utilities",
  },
  {
    id: "output",
    label: "Outputs",
  },
];

export const getNodeDefinition = (
  type: string
): EditorNodeDefinition | undefined => {

  return nodeLibrary.find(
    (node) => node.type === type
  );
};

export const getNodesByCategory = (
  category: NodeCategory
): EditorNodeDefinition[] => {

  return nodeLibrary.filter(
    (node) => node.category === category
  );
};

export const searchNodes = (
  query: string
): EditorNodeDefinition[] => {

  const normalizedQuery =
    query.trim().toLowerCase();

  if (!normalizedQuery) {
    return nodeLibrary;
  }

  return nodeLibrary.filter((node) => {

    return (
      node.label
        .toLowerCase()
        .includes(normalizedQuery) ||

      node.description
        .toLowerCase()
        .includes(normalizedQuery) ||

      node.type
        .toLowerCase()
        .includes(normalizedQuery) ||

      node.category
        .toLowerCase()
        .includes(normalizedQuery)
    );
  });
};

export const isEditorNodeType = (
  value: string
): value is EditorNodeType => {

  return nodeLibrary.some(
    (node) => node.type === value
  );
};