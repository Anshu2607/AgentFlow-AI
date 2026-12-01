import {
  integrationRegistry,
} from "./integration.registry.js";

import {
  httpIntegrationProvider,
} from "../providers/http/http.provider.js";

export const registerIntegrations = (): void => {

  // Register the HTTP integration provider.

  if (!integrationRegistry.has("http")) {
    integrationRegistry.register(
      httpIntegrationProvider
    );
  }
};

// Retrieve registered provider names.

export const getRegisteredIntegrations =
  (): string[] => {
    return integrationRegistry
      .getAllDefinitions()
      .map((definition) => definition.provider);
  };