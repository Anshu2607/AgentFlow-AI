import { useState } from "react";
import type { FormEvent } from "react";

import { X, Loader2, Workflow } from "lucide-react";

import type {
  Workflow as WorkflowData,
  CreateWorkflowInput,
} from "../types/workflow.types";

interface WorkflowFormProps {
  workflow?: WorkflowData;
  isSaving: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (
    input: CreateWorkflowInput
  ) => Promise<void>;
}

export default function WorkflowForm({
  workflow,
  isSaving,
  error,
  onClose,
  onSubmit,
}: WorkflowFormProps) {
  const [name, setName] = useState(
    workflow?.name ?? ""
  );

  const [description, setDescription] = useState(
    workflow?.description ?? ""
  );

  const [tags, setTags] = useState(
    workflow?.tags.join(", ") ?? ""
  );

  const [validationError, setValidationError] =
    useState("");

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setValidationError("");

    if (name.trim().length < 2) {
      setValidationError(
        "Name must contain at least 2 characters."
      );
      return;
    }

    const parsedTags = [
      ...new Set(
        tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean)
      ),
    ];

    if (
      parsedTags.length > 10 ||
      parsedTags.some((tag) => tag.length > 30)
    ) {
      setValidationError(
        "Maximum 10 tags, with 30 characters per tag."
      );
      return;
    }

    await onSubmit({
      name: name.trim(),
      description: description.trim(),
      tags: parsedTags,
    });
  };

  const fieldClass =
    "w-full bg-[#09090b] border border-zinc-800 rounded-lg px-4 py-3 text-sm outline-none focus:border-violet-500 placeholder:text-zinc-600";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="workflow-form-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#111113] shadow-2xl"
      >

        <div className="flex items-center justify-between p-6 border-b border-zinc-800">

          <div className="flex items-center gap-3">

            <div className="w-11 h-11 rounded-xl bg-violet-500/10 flex items-center justify-center">
              <Workflow
                size={22}
                className="text-violet-400"
              />
            </div>

            <div>
              <h2
                id="workflow-form-title"
                className="font-semibold text-lg"
              >
                {workflow
                  ? "Edit workflow"
                  : "Create workflow"}
              </h2>

              <p className="text-xs text-zinc-500 mt-1">
                Configure your workflow details.
              </p>
            </div>

          </div>

          <button
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close form"
            className="text-zinc-500 hover:text-white"
          >
            <X size={21} />
          </button>

        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-5"
        >

          {(error || validationError) && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
            >
              {validationError || error}
            </div>
          )}

          <div>
            <label
              htmlFor="workflow-name"
              className="block text-sm font-medium mb-2"
            >
              Workflow name
            </label>

            <input
              id="workflow-name"
              value={name}
              onChange={(e) =>
                setName(e.target.value)
              }
              placeholder="e.g. Customer Support Automation"
              maxLength={100}
              required
              disabled={isSaving}
              className={fieldClass}
            />
          </div>

          <div>
            <label
              htmlFor="workflow-description"
              className="block text-sm font-medium mb-2"
            >
              Description
            </label>

            <textarea
              id="workflow-description"
              value={description}
              onChange={(e) =>
                setDescription(e.target.value)
              }
              placeholder="Describe what this workflow does..."
              rows={4}
              maxLength={1000}
              disabled={isSaving}
              className={`${fieldClass} resize-none`}
            />
          </div>

          <div>
            <label
              htmlFor="workflow-tags"
              className="block text-sm font-medium mb-2"
            >
              Tags
            </label>

            <input
              id="workflow-tags"
              value={tags}
              onChange={(e) =>
                setTags(e.target.value)
              }
              placeholder="automation, productivity, email"
              disabled={isSaving}
              className={fieldClass}
            />

            <p className="text-xs text-zinc-500 mt-2">
              Separate tags using commas.
            </p>
          </div>

          {!workflow && (
            <div className="p-4 border border-violet-500/20 rounded-lg bg-violet-500/5 text-xs text-zinc-400 leading-relaxed">
              Your workflow will start with a
              Manual Trigger and an Output node.
              You can customize its structure using
              the visual workflow builder in a
              later development phase.
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3">

            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-lg border border-zinc-800 text-sm text-zinc-400 hover:text-white"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-sm font-medium disabled:opacity-50"
            >
              {isSaving && (
                <Loader2
                  size={16}
                  className="animate-spin"
                />
              )}

              {workflow
                ? "Save changes"
                : "Create workflow"}
            </button>

          </div>

        </form>

      </div>

    </div>
  );
}