import {
  NodeType,
} from "../types/workflow.types.js";

import type {
  NodeHandler,
} from "../types/execution.types.js";

export class NodeRegistry {
  private readonly handlers =
    new Map<NodeType, NodeHandler>();

  register(
    type: NodeType,
    handler: NodeHandler
  ): void {
    if (this.handlers.has(type)) {
      throw new Error(
        `Handler already registered for node type: ${type}`
      );
    }

    this.handlers.set(type, handler);
  }

  get(type: NodeType): NodeHandler {
    const handler = this.handlers.get(type);

    if (!handler) {
      throw new Error(
        `No handler registered for node type: ${type}`
      );
    }

    return handler;
  }

  has(type: NodeType): boolean {
    return this.handlers.has(type);
  }

  getRegisteredTypes(): NodeType[] {
    return Array.from(
      this.handlers.keys()
    );
  }
}

export const nodeRegistry =
  new NodeRegistry();