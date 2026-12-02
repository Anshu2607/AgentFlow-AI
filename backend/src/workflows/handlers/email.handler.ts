import type {
  NodeHandler,
} from "../../types/execution.types.js";

import {
  integrationRegistry,
} from "../../integrations/core/integration.registry.js";

import {
  emailConfigSchema,
} from "../../integrations/providers/email/email.validator.js";

// Email workflow node handler.

export const emailHandler: NodeHandler =
  async ({ node, input, context }) => {

    // 1. Check execution cancellation.

    context.signal.throwIfAborted();

    // 2. Validate Email node configuration.

    const result =
      emailConfigSchema.safeParse(
        node.config
      );

    if (!result.success) {

      const errors =
        result.error.issues.map(

          (issue) =>

            `${issue.path.join(".") || "config"}: ${issue.message}`
        );

      throw new Error(

        `Invalid Email node configuration: ${errors.join("; ")}`
      );
    }

    const configuration = result.data;

    // 3. Execute the registered Email integration.

    const delivery =
      await integrationRegistry.execute(

        "email",

        {

          executionId:
            context.executionId,

          workflowId:
            context.workflowId,

          nodeId:
            node.id,

          userId:
            context.ownerId,

          input,

          config:
            configuration,

          credentialId:
            configuration.credentialId,

          signal:
            context.signal,
        }
      );

    // 4. Validate integration result.

    if (!delivery.success) {

      throw new Error(
        "Email integration failed."
      );
    }

    // 5. Return sanitized delivery information
    // to subsequent workflow nodes.

    return {

      output:
        delivery.data,
    };
  };