import type {
  IntegrationProvider,
  IntegrationHandler,
  IntegrationDefinition,
  IntegrationExecutionContext,
  IntegrationExecutionResult,
  IntegrationValidationResult,
} from "./integration.types.js";

import {
  IntegrationError,
  normalizeIntegrationError,
} from "./integration-error.js";

export class IntegrationRegistry {
  private readonly handlers = new Map<
    IntegrationProvider,
    IntegrationHandler
  >();

  // Register an integration provider.

  register(handler: IntegrationHandler): void {
    const provider = handler.definition.provider;

    if (this.handlers.has(provider)) {
      throw new IntegrationError({
        provider,
        code: "PROVIDER_ALREADY_REGISTERED",
        message: `Provider "${provider}" is already registered.`,
        retryable: false,
      });
    }

    this.handlers.set(provider, handler);
  }

  // Check whether a provider exists.

  has(provider: IntegrationProvider): boolean {
    return this.handlers.has(provider);
  }

  // Retrieve a registered provider.

  get(provider: IntegrationProvider): IntegrationHandler {
    const handler = this.handlers.get(provider);

    if (!handler) {
      throw new IntegrationError({
        provider,
        code: "PROVIDER_NOT_FOUND",
        message: `Provider "${provider}" is not registered.`,
        retryable: false,
      });
    }

    return handler;
  }

  // Retrieve provider metadata.

  getDefinition(
    provider: IntegrationProvider
  ): IntegrationDefinition {
    return structuredClone(
      this.get(provider).definition
    );
  }

  // List all registered integrations.

  getAllDefinitions(): IntegrationDefinition[] {
    return Array.from(this.handlers.values()).map(
      (handler) => structuredClone(handler.definition)
    );
  }

  // List enabled integrations.

  getEnabledDefinitions(): IntegrationDefinition[] {
    return this.getAllDefinitions().filter(
      (definition) => definition.enabled
    );
  }

  // Validate integration configuration.

  validate(
    provider: IntegrationProvider,
    config: Record<string, unknown>
  ): IntegrationValidationResult {
    try {
      const handler = this.get(provider);

      if (!handler.definition.enabled) {
        return {
          valid: false,
          errors: [`Provider "${provider}" is disabled.`],
          warnings: [],
        };
      }

      return handler.validate(config);

    } catch (error) {
      const normalized = normalizeIntegrationError(
        error,
        provider
      );

      return {
        valid: false,
        errors: [normalized.message],
        warnings: [],
      };
    }
  }

  // Execute a registered integration.

  async execute(
    provider: IntegrationProvider,
    context: IntegrationExecutionContext
  ): Promise<IntegrationExecutionResult> {
    try {
      const handler = this.get(provider);

      if (!handler.definition.enabled) {
        throw new IntegrationError({
          provider,
          code: "PROVIDER_DISABLED",
          message: `Provider "${provider}" is disabled.`,
          retryable: false,
        });
      }

      if (context.signal?.aborted) {
        throw new IntegrationError({
          provider,
          code: "EXECUTION_ABORTED",
          message: "Integration execution was cancelled.",
          retryable: false,
        });
      }

      const validation = this.validate(
        provider,
        context.config
      );

      if (!validation.valid) {
        throw new IntegrationError({
          provider,
          code: "INVALID_CONFIGURATION",
          message: validation.errors.join("; "),
          retryable: false,
        });
      }

      if (
        handler.definition.requiresCredential &&
        !context.credentialId?.trim()
      ) {
        throw new IntegrationError({
          provider,
          code: "CREDENTIAL_REQUIRED",
          message: "This integration requires a credential.",
          retryable: false,
        });
      }

      return await handler.execute(context);

    } catch (error) {
      throw normalizeIntegrationError(
        error,
        provider
      );
    }
  }

  // Remove a registered provider.

  unregister(provider: IntegrationProvider): boolean {
    return this.handlers.delete(provider);
  }

  // Number of registered providers.

  get size(): number {
    return this.handlers.size;
  }
}

// Shared singleton registry.

export const integrationRegistry =
  new IntegrationRegistry();