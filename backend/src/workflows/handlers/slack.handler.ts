import type {
  NodeHandler,
} from "../../types/execution.types.js";

import {
  integrationRegistry,
} from "../../integrations/core/integration.registry.js";

import {
  slackConfigSchema,
} from "../../integrations/providers/slack/slack.validator.js";

// Slack workflow execution handler.

export const slackHandler: NodeHandler =
  async ({ node, input, context }) => {

    // 1. Check execution cancellation.

    context.signal.throwIfAborted();

    // 2. Validate Slack node configuration.

    const result =
      slackConfigSchema.safeParse(
        node.config
      );

    if (!result.success) {

      const errors =
        result.error.issues.map(

          (issue) =>

            `${issue.path.join(".") || "config"}: ${issue.message}`
        );

      throw new Error(

        `Invalid Slack node configuration: ${errors.join("; ")}`
      );
    }

    const configuration = result.data;

    // 3. Execute registered Slack integration.

    const delivery =
      await integrationRegistry.execute(

        "slack",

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
        "Slack integration failed."
      );
    }

    // 5. Return delivery information
    // to subsequent workflow nodes.

    return {

      output:
        delivery.data,
    };
  };