import {
  WandSparkles,
  ArrowDown,
  ArrowRight,
  Loader2,
} from "lucide-react";

import type {
  LayoutDirection,
} from "../utils/graph-layout";

interface AutoLayoutToolbarProps {
  direction: LayoutDirection;
  onLayout: (direction: LayoutDirection) => void;
  disabled?: boolean;
  isLayouting?: boolean;
}

export default function AutoLayoutToolbar({
  direction,
  onLayout,
  disabled = false,
  isLayouting = false,
}: AutoLayoutToolbarProps) {
  const buttonClass =
    "flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40";

  const getButtonClass = (
    value: LayoutDirection
  ) =>
    `${buttonClass} ${
      direction === value
        ? "border-violet-500/30 bg-violet-500/10 text-violet-400"
        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white"
    }`;

  return (
    <div className="flex flex-wrap items-center gap-2">

      <div className="mr-1 flex items-center gap-2 text-xs text-zinc-500">

        {isLayouting ? (
          <Loader2
            size={15}
            className="animate-spin text-violet-400"
          />
        ) : (
          <WandSparkles
            size={15}
            className="text-violet-400"
          />
        )}

        Auto Layout

      </div>

      <button
        type="button"
        disabled={disabled || isLayouting}
        onClick={() => onLayout("TB")}
        title="Arrange nodes from top to bottom"
        aria-pressed={direction === "TB"}
        className={getButtonClass("TB")}
      >
        <ArrowDown size={15} />
        Vertical
      </button>

      <button
        type="button"
        disabled={disabled || isLayouting}
        onClick={() => onLayout("LR")}
        title="Arrange nodes from left to right"
        aria-pressed={direction === "LR"}
        className={getButtonClass("LR")}
      >
        <ArrowRight size={15} />
        Horizontal
      </button>

    </div>
  );
}