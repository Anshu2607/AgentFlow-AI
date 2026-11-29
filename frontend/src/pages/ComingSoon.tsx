import { useLocation, Link } from "react-router-dom";
import { Workflow, ArrowLeft, Sparkles } from "lucide-react";

interface ComingSoonProps {
  title: string;
  description: string;
}

export default function ComingSoon({
  title,
  description,
}: ComingSoonProps) {
  const location = useLocation();

  const prompt = (
    location.state as { prompt?: string } | null
  )?.prompt;

  return (
    <div>

      <div className="mb-8">

        <h1 className="text-3xl font-semibold tracking-tight">
          {title}
        </h1>

        <p className="text-sm text-zinc-400 mt-3">
          {description}
        </p>

      </div>

      {prompt && (
        <div className="mb-6 border border-violet-500/20 bg-violet-500/5 rounded-xl p-5">

          <div className="flex items-center gap-2 text-violet-400 text-sm font-medium mb-3">
            <Sparkles size={18} />
            Your automation instruction
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">
            {prompt}
          </p>

        </div>
      )}

      <div className="rounded-xl border border-zinc-800 bg-[#111113] min-h-[400px] flex flex-col items-center justify-center p-6 text-center">

        <div className="w-16 h-16 rounded-2xl bg-violet-500/10 flex items-center justify-center mb-6">
          <Workflow
            size={32}
            className="text-violet-400"
          />
        </div>

        <h2 className="text-xl font-semibold">
          Module under development
        </h2>

        <p className="text-sm text-zinc-500 max-w-sm leading-relaxed mt-3">
          This module will become available during the upcoming development phases.
        </p>

        <Link
          to="/dashboard"
          className="flex items-center gap-2 mt-6 rounded-lg border border-zinc-800 px-4 py-2.5 text-sm text-zinc-400 hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to overview
        </Link>

      </div>

    </div>
  );
}