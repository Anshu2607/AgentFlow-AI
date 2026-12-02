import {
  integrationRegistry,
} from "./integration.registry.js";

import {
  httpIntegrationProvider,
} from "../providers/http/http.provider.js";

import {
  emailIntegrationProvider,
} from "../providers/email/email.provider.js";

// Register supported external integration providers.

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
};

// Return registered integration provider names.

export const getRegisteredIntegrations = () => {

  return integrationRegistry
    .getAllDefinitions()

    .map(
      (definition) => definition.provider
    );
};