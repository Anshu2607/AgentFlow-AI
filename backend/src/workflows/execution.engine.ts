import {
  NodeType,
  type WorkflowNode,
  type WorkflowEdge,
} from "../types/workflow.types.js";

import {
  NodeExecutionStatus,
  type ExecutionContext,
  type NodeExecutionResult,
  type NodeHandlerResult,
  type NodeRetrySummary,
} from "../types/execution.types.js";

import {
  nodeRegistry,
} from "./node.registry.js";

import {
  validateWorkflowGraph,
} from "./graph.validator.js";

import {
  topologicalSort,
} from "./topological-sort.js";

import {
  retryExecutorService,
  RetryExecutionError,
} from "./retry/retry-executor.service.js";

import {
  resolveRetryPolicy,
} from "./retry/retry-policy.validator.js";

import {
  determineOperationSafety,
} from "./retry/retry-safety.js";

import {
  classifyRetryError,
} from "./retry/retry-error.classifier.js";

import {
  RETRY_LIMITS,
} from "./retry/retry.constants.js";

import type {
  RetryAttempt,
  RetryPolicy,
  RetryOperationSafety,
} from "./retry/retry.types.js";

// ==========================================
// ENGINE INTERFACES
// ==========================================

interface EngineOptions {

  nodes: WorkflowNode[];

  edges: WorkflowEdge[];

  context: ExecutionContext;

  onNodeUpdate?: (
    result: NodeExecutionResult
  ) => Promise<void>;
}

interface EngineResult {

  output: unknown;

  nodeResults: NodeExecutionResult[];
}

// ==========================================
// RESOLVED NODE RETRY CONFIGURATION
// ==========================================

interface ResolvedNodeRetryConfiguration {

  policy: RetryPolicy;

  safety: RetryOperationSafety;
}

// ==========================================
// RESOLVE NODE RETRY CONFIGURATION
// ==========================================

const resolveNodeRetryConfiguration = (
  node: WorkflowNode
): ResolvedNodeRetryConfiguration => {

  const policy =
    resolveRetryPolicy(
      node.retryPolicy
    );

  const safety =
    determineOperationSafety(
      node.type,
      node.config
    );

  // Enforce operation safety at runtime,
  // regardless of how the workflow was saved.

  if (
    policy.enabled &&
    safety !== "read_only" &&
    safety !== "idempotent"
  ) {

    throw new Error(
      `Automatic retries are not supported for node: ${node.label}`
    );
  }

  return {
    policy,
    safety,
  };
};

// ==========================================
// CREATE RETRY SUMMARY
// ==========================================

const createRetrySummary = (
  policy: RetryPolicy,

  safety: RetryOperationSafety,

  attempts: RetryAttempt[],

  startedAt: Date,

  retriesExhausted = false
): NodeRetrySummary => {

  const totalAttempts =
    attempts.length;

  const maximumAttempts =
    policy.enabled

      ? Math.min(
          policy.maxAttempts,
          RETRY_LIMITS.MAX_ATTEMPTS
        )

      : 1;

  return {

    enabled:
      policy.enabled,

    safety,

    maxAttempts:
      maximumAttempts,

    totalAttempts,

    retryCount:
      Math.max(
        0,
        totalAttempts - 1
      ),

    totalDurationMs:
      Math.max(
        0,
        Date.now() -
          startedAt.getTime()
      ),

    retriesExhausted,
  };
};

// ==========================================
// WORKFLOW EXECUTION ENGINE
// ==========================================

export class WorkflowExecutionEngine {

  async execute(
    options: EngineOptions
  ): Promise<EngineResult> {

    const {
      nodes,
      edges,
      context,
      onNodeUpdate,
    } = options;

    // ======================================
    // 1. VALIDATE GRAPH STRUCTURE
    // ======================================

    const validation =
      validateWorkflowGraph(
        nodes,
        edges,
        true
      );

    if (!validation.valid) {

      throw new Error(
        validation.errors.join("; ")
      );
    }

    // ======================================
    // 2. VALIDATE HANDLERS AND RETRY POLICIES
    // ======================================

    const retryConfigurations =
      new Map<
        string,
        ResolvedNodeRetryConfiguration
      >();

    for (const node of nodes) {

      if (!nodeRegistry.has(node.type)) {

        throw new Error(
          `Unsupported node type: ${node.type}`
        );
      }

      // Validate all retry policies before
      // any workflow node performs an action.

      retryConfigurations.set(

        node.id,

        resolveNodeRetryConfiguration(
          node
        )
      );
    }

    // ======================================
    // 3. DETERMINE EXECUTION ORDER
    // ======================================

    const executionOrder =
      topologicalSort(
        nodes,
        edges
      );

    const nodeMap =
      new Map(
        nodes.map(
          (node) => [
            node.id,
            node,
          ]
        )
      );

    const nodeResults:
      NodeExecutionResult[] = [];

    const activeEdges =
      new Set<string>();

    const finalOutputs =
      new Map<string, unknown>();

    // ======================================
    // 4. PREPARE GRAPH EDGES
    // ======================================

    const incomingEdges =
      new Map<
        string,
        WorkflowEdge[]
      >();

    const outgoingEdges =
      new Map<
        string,
        WorkflowEdge[]
      >();

    for (const node of nodes) {

      incomingEdges.set(
        node.id,
        []
      );

      outgoingEdges.set(
        node.id,
        []
      );
    }

    for (const edge of edges) {

      incomingEdges
        .get(edge.target)!
        .push(edge);

      outgoingEdges
        .get(edge.source)!
        .push(edge);
    }

    // ======================================
    // 5. PERSIST NODE PROGRESS
    // ======================================

    const saveResult = async (
      result: NodeExecutionResult
    ): Promise<void> => {

      const index =
        nodeResults.findIndex(
          (item) =>
            item.nodeId === result.nodeId
        );

      if (index === -1) {

        nodeResults.push(result);

      } else {

        nodeResults[index] = result;
      }

      if (onNodeUpdate) {

        await onNodeUpdate(result);
      }
    };

    // ======================================
    // 6. EXECUTE NODES IN DEPENDENCY ORDER
    // ======================================

    for (
      const nodeId of executionOrder
    ) {

      context.signal.throwIfAborted();

      const node =
        nodeMap.get(nodeId)!;

      const incoming =
        incomingEdges.get(nodeId) ??
        [];

      const outgoing =
        outgoingEdges.get(nodeId) ??
        [];

      const selectedIncoming =
        incoming.filter(
          (edge) =>
            activeEdges.has(edge.id)
        );

      const isTrigger =
        incoming.length === 0;

      // ====================================
      // 7. SKIP INACTIVE BRANCHES
      // ====================================

      if (
        !isTrigger &&
        selectedIncoming.length === 0
      ) {

        await saveResult({

          nodeId: node.id,

          nodeLabel: node.label,

          status:
            NodeExecutionStatus.SKIPPED,

          completedAt:
            new Date(),

          durationMs: 0,
        });

        continue;
      }

      // ====================================
      // 8. RESOLVE NODE INPUT
      // ====================================

      let input: unknown;

      if (isTrigger) {

        input =
          context.triggerInput;

      } else if (
        selectedIncoming.length === 1
      ) {

        input =
          context.nodeOutputs.get(
            selectedIncoming[0]!.source
          );

      } else {

        input =
          Object.fromEntries(

            selectedIncoming.map(
              (edge) => [

                edge.source,

                context.nodeOutputs.get(
                  edge.source
                ),
              ]
            )
          );
      }

      // ====================================
      // 9. PREPARE RETRY CONFIGURATION
      // ====================================

      const retryConfiguration =
        retryConfigurations.get(
          node.id
        )!;

      const {
        policy,
        safety,
      } = retryConfiguration;

      const startedAt =
        new Date();

      const attemptHistory:
        RetryAttempt[] = [];

      let retriesExhausted = false;

      let progressPersistenceFailed =
        false;

      // ====================================
      // BUILD RUNNING NODE RESULT
      // ====================================

      const buildRunningResult =
        (): NodeExecutionResult => {

          return {

            nodeId: node.id,

            nodeLabel: node.label,

            status:
              NodeExecutionStatus.RUNNING,

            input,

            startedAt,

            attempts:
              structuredClone(
                attemptHistory
              ),

            retrySummary:
              createRetrySummary(

                policy,

                safety,

                attemptHistory,

                startedAt
              ),
          };
        };

      await saveResult(
        buildRunningResult()
      );

      try {

        context.signal.throwIfAborted();

        // ==================================
        // 10. RESOLVE NODE HANDLER
        // ==================================

        const handler =
          nodeRegistry.get(
            node.type
          );

        // ==================================
        // 11. EXECUTE HANDLER WITH RETRIES
        // ==================================

        const executionResult =
          await retryExecutorService
            .execute<NodeHandlerResult>(

              async (
                _attemptNumber,
                _signal
              ) => {

                // Preserve the shared workflow
                // cancellation signal.

                context.signal
                  .throwIfAborted();

                // Do not start another handler
                // execution after progress
                // persistence has failed.

                if (
                  progressPersistenceFailed
                ) {

                  throw new Error(
                    "Unable to persist execution progress."
                  );
                }

                return handler({

                  node,

                  input,

                  context,
                });
              },

              {
                policy,

                context: {

                  executionId:
                    context.executionId,

                  workflowId:
                    context.workflowId,

                  nodeId:
                    node.id,

                  nodeType:
                    node.type,

                  safety,

                  signal:
                    context.signal,
                },

                // Maintain one record per
                // individual execution attempt.

                onAttempt:
                  async (attempt) => {

                    const index =
                      attemptHistory.findIndex(
                        (item) =>

                          item.attemptNumber ===
                          attempt.attemptNumber
                      );

                    if (index === -1) {

                      attemptHistory.push(
                        attempt
                      );

                    } else {

                      attemptHistory[index] =
                        attempt;
                    }

                    try {

                      await saveResult(
                        buildRunningResult()
                      );

                    } catch {

                      // Prevent a subsequent
                      // provider invocation if
                      // progress cannot be saved.

                      progressPersistenceFailed =
                        true;
                    }
                  },
              }
            );

        // Synchronize final attempt records.

        attemptHistory.splice(

          0,

          attemptHistory.length,

          ...executionResult.attempts
        );

        retriesExhausted =
          executionResult.retriesExhausted;

        // ==================================
        // 12. HANDLE FINAL EXECUTION FAILURE
        // ==================================

        if (!executionResult.success) {

          const classification =

            executionResult.error ??

            classifyRetryError(
              new Error(
                "Node execution failed."
              )
            );

          throw new RetryExecutionError(

            classification,

            executionResult.attempts,

            executionResult.totalDurationMs,

            executionResult.retriesExhausted
          );
        }

        if (
          progressPersistenceFailed
        ) {

          throw new Error(
            "Node execution progress could not be persisted reliably."
          );
        }

        const result =
          executionResult.output;

        if (!result) {

          throw new Error(
            "Node handler returned no execution result."
          );
        }

        // ==================================
        // 13. VALIDATE CONDITION RESULT
        // ==================================

        if (

          node.type ===
            NodeType.CONDITION &&

          result.branch !== "true" &&

          result.branch !== "false"
        ) {

          throw new Error(
            "Condition handler returned an invalid branch."
          );
        }

        // ==================================
        // 14. STORE NODE OUTPUT
        // ==================================

        context.nodeOutputs.set(

          node.id,

          result.output
        );

        // ==================================
        // 15. ACTIVATE OUTGOING EDGES
        // ==================================

        if (
          node.type ===
          NodeType.CONDITION
        ) {

          for (const edge of outgoing) {

            if (
              edge.sourceHandle ===
              result.branch
            ) {

              activeEdges.add(
                edge.id
              );
            }
          }

        } else {

          for (const edge of outgoing) {

            activeEdges.add(
              edge.id
            );
          }
        }

        // ==================================
        // 16. COLLECT FINAL WORKFLOW OUTPUT
        // ==================================

        if (
          node.type === NodeType.OUTPUT
        ) {

          finalOutputs.set(

            node.id,

            result.output
          );
        }

        // ==================================
        // 17. PERSIST COMPLETED NODE
        // ==================================

        const completedAt =
          new Date();

        await saveResult({

          nodeId:
            node.id,

          nodeLabel:
            node.label,

          status:
            NodeExecutionStatus.COMPLETED,

          input,

          output:
            result.output,

          attempts:
            structuredClone(
              attemptHistory
            ),

          retrySummary:
            createRetrySummary(

              policy,

              safety,

              attemptHistory,

              startedAt,

              false
            ),

          startedAt,

          completedAt,

          durationMs:
            Math.max(
              0,

              completedAt.getTime() -
              startedAt.getTime()
            ),
        });

      } catch (error) {

        // ==================================
        // 18. PERSIST FAILED NODE
        // ==================================

        const completedAt =
          new Date();

        const classification =

          error instanceof RetryExecutionError

            ? {

                category:
                  error.category as
                    ReturnType<
                      typeof classifyRetryError
                    >["category"],

                code:
                  error.code,

                message:
                  error.message,

                retryable: false,

                deliveryUncertain:
                  error.deliveryUncertain,

                ...(error.statusCode !== undefined
                  ? {
                      statusCode:
                        error.statusCode,
                    }
                  : {}),
              }

            : classifyRetryError(

                error,

                context.signal
              );

        if (
          error instanceof
          RetryExecutionError
        ) {

          attemptHistory.splice(

            0,

            attemptHistory.length,

            ...error.attempts
          );

          retriesExhausted =
            error.retriesExhausted;
        }

        await saveResult({

          nodeId:
            node.id,

          nodeLabel:
            node.label,

          status:
            NodeExecutionStatus.FAILED,

          input,

          error:
            classification.message,

          errorDetails:
            classification,

          attempts:
            structuredClone(
              attemptHistory
            ),

          retrySummary:
            createRetrySummary(

              policy,

              safety,

              attemptHistory,

              startedAt,

              retriesExhausted
            ),

          startedAt,

          completedAt,

          durationMs:
            Math.max(
              0,

              completedAt.getTime() -
              startedAt.getTime()
            ),
        });

        // Stop the workflow after a final
        // failure and do not restart earlier
        // completed nodes.

        throw new Error(
          classification.message
        );
      }
    }

    // ======================================
    // 19. CHECK WORKFLOW CANCELLATION
    // ======================================

    context.signal.throwIfAborted();

    // ======================================
    // 20. PREPARE FINAL RESULT
    // ======================================

    let output: unknown;

    if (finalOutputs.size === 0) {

      output = null;

    } else if (
      finalOutputs.size === 1
    ) {

      output =
        finalOutputs
          .values()
          .next()
          .value;

    } else {

      output =
        Object.fromEntries(
          finalOutputs
        );
    }

    return {

      output,

      nodeResults,
    };
  }
}

// ==========================================
// EXPORT ENGINE INSTANCE
// ==========================================

export const workflowExecutionEngine =
  new WorkflowExecutionEngine();