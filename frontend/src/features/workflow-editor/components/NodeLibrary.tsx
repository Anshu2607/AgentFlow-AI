import {
  useMemo,
  useState,
  type DragEvent,
} from "react";

import {
  Search,
  Layers3,
  GripVertical,
  Plus,
  MousePointer2,
  X,
} from "lucide-react";

import {
  nodeCategories,
  searchNodes,
} from "../node-library";

import type {
  EditorNodeType,
  EditorNodeDefinition,
} from "../editor.types";

interface NodeLibraryProps {
  onAddNode: (type: EditorNodeType) => void;
  disabled?: boolean;
}

export const NODE_DRAG_MIME =
  "application/agentflow-node";

export default function NodeLibrary({
  onAddNode,
  disabled = false,
}: NodeLibraryProps) {

  const [query, setQuery] = useState("");

  const filteredNodes = useMemo(
    () => searchNodes(query),
    [query]
  );

  // Prepare a node for drag-and-drop.

  const handleDragStart = (
    event: DragEvent<HTMLDivElement>,
    node: EditorNodeDefinition
  ) => {
    if (disabled) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.setData(
      NODE_DRAG_MIME,
      node.type
    );

    event.dataTransfer.effectAllowed = "copy";
  };

  return (
    <aside className="flex h-full min-h-0 w-full flex-col overflow-hidden border-r border-zinc-800 bg-zinc-900">

      {/* Sidebar Header */}

      <div className="border-b border-zinc-800 p-4">

        <div className="flex items-center gap-3">

          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10">

            <Layers3
              size={20}
              className="text-violet-400"
            />

          </div>

          <div>

            <h2 className="text-sm font-semibold text-zinc-100">
              Node Library
            </h2>

            <p className="mt-1 text-xs text-zinc-500">
              Build your automation
            </p>

          </div>

        </div>

        {/* Search Input */}

        <div className="relative mt-5">

          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
          />

          <input
            type="text"
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
            placeholder="Search nodes..."
            aria-label="Search workflow nodes"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2.5 pl-9 pr-9 text-xs text-zinc-200 outline-none transition placeholder:text-zinc-600 focus:border-violet-500/50"
          />

          {query && (

            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
            >

              <X size={14} />

            </button>

          )}

        </div>

      </div>

      {/* Node Categories */}

      <div className="flex-1 space-y-6 overflow-y-auto p-4">

        {nodeCategories.map((category) => {

          const nodes = filteredNodes.filter(
            (node) =>
              node.category === category.id
          );

          if (nodes.length === 0) {
            return null;
          }

          return (
            <section key={category.id}>

              <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                {category.label}
              </h3>

              <div className="space-y-2">

                {nodes.map((node) => {

                  const Icon = node.icon;

                  return (

                    <div
                      key={node.type}
                      draggable={!disabled}
                      onDragStart={(event) =>
                        handleDragStart(event, node)
                      }
                      className={`group rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 transition ${
                        disabled
                          ? "cursor-not-allowed opacity-50"
                          : "cursor-grab hover:border-violet-500/40 hover:bg-violet-500/5 active:cursor-grabbing"
                      }`}
                    >

                      <div className="flex items-center gap-3">

                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor:
                              `${node.color}18`,
                            color: node.color,
                          }}
                        >

                          <Icon size={20} />

                        </div>

                        <div className="min-w-0 flex-1">

                          <p className="text-xs font-semibold text-zinc-200">
                            {node.label}
                          </p>

                          <p className="mt-1 text-[10px] text-zinc-500">
                            {node.type.replaceAll("_", " ")}
                          </p>

                        </div>

                        <GripVertical
                          size={15}
                          className="shrink-0 text-zinc-600"
                        />

                      </div>

                      <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
                        {node.description}
                      </p>

                      {/* Click-to-add alternative */}

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          onAddNode(node.type)
                        }
                        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-zinc-800 py-1.5 text-[11px] font-medium text-zinc-400 transition hover:border-violet-500/30 hover:bg-violet-500/10 hover:text-violet-300 disabled:cursor-not-allowed"
                      >

                        <Plus size={13} />

                        Add Node

                      </button>

                    </div>

                  );
                })}

              </div>

            </section>
          );
        })}

        {filteredNodes.length === 0 && (

          <div className="py-10 text-center">

            <Search
              size={26}
              className="mx-auto text-zinc-600"
            />

            <p className="mt-3 text-sm text-zinc-400">
              No matching nodes
            </p>

            <p className="mt-1 text-xs text-zinc-600">
              Try another search term.
            </p>

          </div>

        )}

      </div>

      {/* Sidebar Footer */}

      <div className="border-t border-zinc-800 p-4">

        <div className="flex items-start gap-2 rounded-lg bg-violet-500/5 p-3">

          <MousePointer2
            size={16}
            className="shrink-0 text-violet-400"
          />

          <p className="text-[11px] leading-relaxed text-zinc-500">
            Drag a node onto the canvas or click
            Add Node to insert it into your workflow.
          </p>

        </div>

      </div>

    </aside>
  );
}