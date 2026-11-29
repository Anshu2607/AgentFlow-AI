import {
  Annotation,
  StateGraph,
  START,
  END,
} from "@langchain/langgraph";

import { z } from "zod";

import {
  workflowPlanner,
  type WorkflowPlanResult,
} from "./workflow-planner.js";

import {
  validateAllNodeConfigurations,
} from "../workflows/node-config.validator.js";

import {
  validateWorkflowGraph,
} from "../workflows/graph.validator.js";

const MAX_ATTEMPTS = 3;

const AGENT_TIMEOUT_MS = 150000;

type AgentStatus =
  | "planning"
  | "validating"
  | "repairing"
  | "completed"
  | "unsupported"
  | "failed";

interface AgentEvent {
  stage: string;
  attempt: number;
  message: string;
  timestamp: string;
}

export interface WorkflowAgentResult {
  status: AgentStatus;
  attempts: number;

  proposal: WorkflowPlanResult | null;

  errors: string[];

  history: AgentEvent[];

  durationMs: number;
}

const AgentState = Annotation.Root({

  instruction: Annotation<string>(),

  proposal:
    Annotation<WorkflowPlanResult | null>(),

  attempts: Annotation<number>(),

  errors: Annotation<string[]>(),

  status: Annotation<AgentStatus>(),

  history: Annotation<AgentEvent[]>(),
});

type PlanningState = typeof AgentState.State;

type Planner = (
  instruction: string,
  signal?: AbortSignal
) => Promise<WorkflowPlanResult>;

const createEvent = (
  stage: string,
  attempt: number,
  message: string
): AgentEvent => ({
  stage,
  attempt,
  message,
  timestamp: new Date().toISOString(),
});

const instructionSchema = z.string()
  .trim()
  .min(10)
  .max(2000);

export class WorkflowAgent {

  constructor(
    private readonly planner: Planner =
      (instruction, signal) =>
        workflowPlanner.generate(
          instruction,
          signal
        )
  ) {}

  async generate(
    instruction: string,
    callerSignal?: AbortSignal
  ): Promise<WorkflowAgentResult> {

    const originalInstruction =
      instructionSchema.parse(instruction);

    const startedAt = Date.now();

    const timeoutSignal =
      AbortSignal.timeout(AGENT_TIMEOUT_MS);

    const signal = callerSignal
      ? AbortSignal.any([
          callerSignal,
          timeoutSignal,
        ])
      : timeoutSignal;

    // NODE 1: Generate or repair workflow.

    const planNode = async (
      state: PlanningState
    ): Promise<Partial<PlanningState>> => {

      signal.throwIfAborted();

      const attempt = state.attempts + 1;

      let prompt = state.instruction;

      // Reserve enough space for the original
      // instruction and bounded repair feedback.

      if (state.errors.length > 0) {

        const feedback = state.errors
          .join("; ")
          .slice(0, 500);

        const suffix =
          "\nCorrect the previous workflow errors. " +
          "Preserve the original requirements. " +
          `Validation feedback: ${feedback}`;

        prompt = state.instruction.slice(
          0,
          Math.max(0, 2000 - suffix.length)
        ) + suffix;
      }

      const history = [
        ...state.history,

        createEvent(
          state.attempts === 0
            ? "planning"
            : "repairing",
          attempt,
          state.attempts === 0
            ? "Generating initial workflow"
            : "Regenerating workflow using validation feedback"
        ),
      ];

      try {

        const proposal = await this.planner(
          prompt,
          signal
        );

        signal.throwIfAborted();

        if (!proposal.supported) {
          return {
            attempts: attempt,

            proposal,

            errors: [],

            status: "unsupported",

            history: [
              ...history,

              createEvent(
                "unsupported",
                attempt,
                "Requested automation is not supported"
              ),
            ],
          };
        }

        return {
          attempts: attempt,
          proposal,
          errors: [],
          status: "validating",
          history,
        };

      } catch (error) {

        signal.throwIfAborted();

        const message =
          error instanceof Error
            ? error.message
            : "Workflow generation failed";

        // Avoid retrying authentication,
        // connectivity and quota failures.

        const repairable =
          /generated workflow|invalid json|must be a json object|zoderror|validation|structured output|parse/i
            .test(
              error instanceof Error
                ? `${error.name}: ${message}`
                : message
            );

        const canRetry =
          repairable &&
          attempt < MAX_ATTEMPTS;

        const safeMessage = repairable
          ? message.slice(0, 500)
          : "AI provider request failed";

        return {
          attempts: attempt,
          proposal: null,
          errors: [safeMessage],

          status: canRetry
            ? "repairing"
            : "failed",

          history: [
            ...history,

            createEvent(
              canRetry ? "repairing" : "failed",
              attempt,
              safeMessage
            ),
          ],
        };
      }
    };

    // NODE 2: Validate generated workflow.

    const validateNode = async (
      state: PlanningState
    ): Promise<Partial<PlanningState>> => {

      signal.throwIfAborted();

      const workflow = state.proposal?.workflow;

      const errors: string[] = [];

      if (!workflow) {

        errors.push(
          "AI did not generate a workflow"
        );

      } else {

        const graphValidation =
          validateWorkflowGraph(
            workflow.nodes,
            workflow.edges,
            true
          );

        const configValidation =
          validateAllNodeConfigurations(
            workflow.nodes
          );

        errors.push(
          ...graphValidation.errors,
          ...configValidation.errors
        );
      }

      if (errors.length === 0) {

        return {
          errors: [],
          status: "completed",

          history: [
            ...state.history,

            createEvent(
              "validation",
              state.attempts,
              "Workflow graph and node configurations are valid"
            ),
          ],
        };
      }

      const canRetry =
        state.attempts < MAX_ATTEMPTS;

      return {
        errors,

        status: canRetry
          ? "repairing"
          : "failed",

        history: [
          ...state.history,

          createEvent(
            "validation",
            state.attempts,
            `Validation failed: ${errors.join("; ")}`
          ),
        ],
      };
    };

    // Conditional routing after planning.

    const routeAfterPlanning = (
      state: PlanningState
    ) => {

      if (state.status === "validating") {
        return "validate" as const;
      }

      if (
        state.status === "repairing" &&
        state.attempts < MAX_ATTEMPTS
      ) {
        return "plan" as const;
      }

      return END;
    };

    // Conditional routing after validation.

    const routeAfterValidation = (
      state: PlanningState
    ) => {

      if (
        state.status === "repairing" &&
        state.attempts < MAX_ATTEMPTS
      ) {
        return "plan" as const;
      }

      return END;
    };

    // Build LangGraph orchestration graph.

    const graph = new StateGraph(AgentState)

      .addNode("plan", planNode)

      .addNode("validate", validateNode)

      .addEdge(START, "plan")

      .addConditionalEdges(
        "plan",
        routeAfterPlanning,
        ["plan", "validate", END]
      )

      .addConditionalEdges(
        "validate",
        routeAfterValidation,
        ["plan", END]
      )

      .compile();

    const initialState: PlanningState = {
      instruction: originalInstruction,
      proposal: null,
      attempts: 0,
      errors: [],
      status: "planning",
      history: [],
    };

    // Execute LangGraph agent.

    const result = await graph.invoke(
      initialState,
      {
        recursionLimit: 15,
        signal,
      }
    );

    signal.throwIfAborted();

    return {
      status: result.status,

      attempts: result.attempts,

      proposal:
        result.status === "completed" ||
        result.status === "unsupported"
          ? result.proposal
          : null,

      errors: result.errors,

      history: result.history,

      durationMs: Date.now() - startedAt,
    };
  }
}

export const workflowAgent =
  new WorkflowAgent();