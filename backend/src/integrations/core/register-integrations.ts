import {
  integrationRegistry,
} from "./integration.registry.js";

import {
  httpIntegrationProvider,
} from "../providers/http/http.provider.js";

import {
  emailIntegrationProvider,
} from "../providers/email/email.provider.js";

import {
  slackIntegrationProvider,
} from "../providers/slack/slack.provider.js";

// Register supported external integrations.

export const registerIntegrations = (): void => {

  // HTTP Request integration.

  if (!integrationRegistry.has("http")) {

    integrationRegistry.register(
      httpIntegrationProvider
    );
  }

  // Email integration.

  if (!integrationRegistry.has("email")) {

    integrationRegistry.register(
      emailIntegrationProvider
    );
  }

  // Slack integration.

  if (!integrationRegistry.has("slack")) {

    integrationRegistry.register(
      slackIntegrationProvider
    );
  }
};

// Return registered integration providers.

export const getRegisteredIntegrations = () => {

  return integrationRegistry
    .getAllDefinitions()
    .map(
      (definition) => definition.provider
    );
};