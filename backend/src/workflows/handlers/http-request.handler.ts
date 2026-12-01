import type {
  NodeHandler,
} from "../../types/execution.types.js";

import {
  integrationRegistry,
} from "../../integrations/core/integration.registry.js";

import {
  httpRequestConfigSchema,
} from "../../integrations/providers/http/http.validator.js";

export const httpRequestHandler: NodeHandler = async ({
  node,
  input,
  context,
}) => {

  // 1. Check execution cancellation.

  context.signal.throwIfAborted();

  // 2. Validate HTTP node configuration.

  const config =
    httpRequestConfigSchema.parse(
      node.config
    );

  // 3. Execute HTTP integration.

  const result = await integrationRegistry.execute(
    "http",
    {
      executionId: context.executionId,

      workflowId: context.workflowId,

      nodeId: node.id,

      userId: context.ownerId,

      input,

      config,

      ...(config.credentialId
        ? {
            credentialId: config.credentialId,
          }
        : {}),

      signal: context.signal,
    }
  );

  // 4. Check cancellation after execution.

  context.signal.throwIfAborted();

  // 5. Return the integration output.

  return {
    output: result.data,
  };
};