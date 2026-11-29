import { useState, type KeyboardEvent } from "react";

import {
  FileText,
  Tags,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface WorkflowMetadataProps {
  description: string;
  tags: string[];
  onDescriptionChange: (description: string) => void;
  onTagsChange: (tags: string[]) => void;
  disabled?: boolean;
}

const MAX_TAGS = 10;

const MAX_TAG_LENGTH = 30;

const MAX_DESCRIPTION_LENGTH = 500;

export default function WorkflowMetadata({
  description,
  tags,
  onDescriptionChange,
  onTagsChange,
  disabled = false,
}: WorkflowMetadataProps) {

  const [expanded, setExpanded] =
    useState(false);

  const [tagInput, setTagInput] =
    useState("");

  const [error, setError] =
    useState("");

  const addTag = () => {

    if (disabled) return;

    setError("");

    const tag = tagInput.trim().toLowerCase();

    if (!tag) return;

    if (tag.length > MAX_TAG_LENGTH) {
      setError(
        `Tags cannot exceed ${MAX_TAG_LENGTH} characters.`
      );
      return;
    }

    if (tags.some(
      (existing) => existing.toLowerCase() === tag
    )) {
      setError("This tag already exists.");
      return;
    }

    if (tags.length >= MAX_TAGS) {
      setError(
        `A maximum of ${MAX_TAGS} tags is allowed.`
      );
      return;
    }

    onTagsChange([...tags, tag]);

    setTagInput("");
  };

  const removeTag = (tag: string) => {

    if (disabled) return;

    onTagsChange(
      tags.filter((item) => item !== tag)
    );

    setError("");
  };

  const handleTagKeyDown = (
    event: KeyboardEvent<HTMLInputElement>
  ) => {

    if (
      event.key === "Enter" ||
      event.key === ","
    ) {
      event.preventDefault();

      addTag();
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/60">

      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-zinc-800/30"
      >

        <div className="flex items-center gap-3">

          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10">

            <FileText
              size={20}
              className="text-violet-400"
            />

          </div>

          <div>

            <h2 className="text-sm font-medium text-zinc-200">
              Workflow Details
            </h2>

            <p className="mt-1 text-xs text-zinc-500">
              Description and tags
            </p>

          </div>

        </div>

        {expanded
          ? <ChevronUp size={18} className="text-zinc-500" />
          : <ChevronDown size={18} className="text-zinc-500" />}

      </button>

      {expanded && (

        <div className="space-y-5 border-t border-zinc-800 p-4">

          {/* Description */}

          <div className="space-y-2">

            <div className="flex items-center justify-between">

              <label
                htmlFor="workflow-description"
                className="text-xs font-medium text-zinc-300"
              >
                Description
              </label>

              <span className="text-[11px] text-zinc-500">
                {description.length}/{MAX_DESCRIPTION_LENGTH}
              </span>

            </div>

            <textarea
              id="workflow-description"
              rows={4}
              disabled={disabled}
              maxLength={MAX_DESCRIPTION_LENGTH}
              placeholder="Describe what this workflow does..."
              value={description}
              onChange={(event) =>
                onDescriptionChange(event.target.value)
              }
              className="w-full resize-y rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-sm text-zinc-200 outline-none transition placeholder:text-zinc-600 focus:border-violet-500/50 disabled:opacity-50"
            />

          </div>

          {/* Tags */}

          <div className="space-y-3">

            <div className="flex items-center justify-between">

              <label
                htmlFor="workflow-tag"
                className="flex items-center gap-2 text-xs font-medium text-zinc-300"
              >

                <Tags size={15} />

                Workflow Tags

              </label>

              <span className="text-[11px] text-zinc-500">
                {tags.length}/{MAX_TAGS} tags
              </span>

            </div>

            <div className="flex gap-2">

              <input
                id="workflow-tag"
                value={tagInput}
                disabled={disabled}
                maxLength={MAX_TAG_LENGTH}
                placeholder="Example: automation"
                onChange={(event) => {
                  setTagInput(event.target.value);
                  setError("");
                }}
                onKeyDown={handleTagKeyDown}
                className="min-w-0 flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-violet-500/50 disabled:opacity-50"
              />

              <button
                type="button"
                disabled={disabled || !tagInput.trim()}
                onClick={addTag}
                className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
              >

                <Plus size={16} />

                Add

              </button>

            </div>

            {tags.length > 0 && (

              <div className="flex flex-wrap gap-2">

                {tags.map((tag) => (

                  <span
                    key={tag}
                    className="flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1.5 text-xs text-violet-300"
                  >

                    {tag}

                    {!disabled && (
                      <button
                        type="button"
                        aria-label={`Remove tag ${tag}`}
                        onClick={() => removeTag(tag)}
                        className="text-violet-400 hover:text-white"
                      >
                        <X size={13} />
                      </button>
                    )}

                  </span>

                ))}

              </div>

            )}

            {tags.length === 0 && (

              <p className="text-xs text-zinc-500">
                No tags added yet.
              </p>

            )}

            {error && (

              <p role="alert" className="text-xs text-red-400">
                {error}
              </p>

            )}

            <p className="text-[11px] text-zinc-600">
              Press Enter or click Add to create a tag.
            </p>

          </div>

        </div>

      )}

    </section>
  );
}