import { Outlet } from "react-router-dom";
import {
  BrainCircuit,
  Workflow,
  Zap,
  ShieldCheck,
  GitBranch,
} from "lucide-react";

export default function AuthLayout() {
  return (
    <main className="min-h-screen bg-[#09090b] grid lg:grid-cols-2">

      {/* Branding Section */}

      <section className="hidden lg:flex flex-col justify-between relative overflow-hidden border-r border-zinc-800 bg-[#100d18] p-12 xl:p-16">

        <div className="absolute top-0 left-0 w-96 h-96 bg-violet-600/10 blur-[150px] rounded-full pointer-events-none" />

        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-violet-600 flex items-center justify-center">
            <BrainCircuit size={25} />
          </div>

          <span className="text-xl font-semibold tracking-tight">
            AgentFlow AI
          </span>
        </div>

        <div className="relative max-w-lg">

          <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-4 py-2 text-xs text-violet-300 mb-6">
            <Zap size={14} />
            Intelligent Workflow Automation
          </div>

          <h1 className="text-5xl xl:text-6xl font-semibold tracking-tight leading-[1.15]">
            Build smarter.
            <br />

            <span className="text-violet-400">
              Automate everything.
            </span>
          </h1>

          <p className="mt-6 text-zinc-400 leading-relaxed text-lg">
            Transform natural language instructions into
            intelligent workflows that connect your tools
            and automate repetitive tasks.
          </p>

          <div className="mt-10 space-y-5">

            {[
              {
                icon: Workflow,
                title: "Intelligent workflows",
                description: "Build powerful multi-step automations.",
              },
              {
                icon: GitBranch,
                title: "Agentic AI",
                description: "Plan, decide and execute tasks intelligently.",
              },
              {
                icon: ShieldCheck,
                title: "Secure by design",
                description: "Controlled access and secure integrations.",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="flex items-center gap-4"
              >
                <div className="w-11 h-11 shrink-0 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
                  <feature.icon
                    size={21}
                    className="text-violet-400"
                  />
                </div>

                <div>
                  <h3 className="text-sm font-medium">
                    {feature.title}
                  </h3>

                  <p className="text-sm text-zinc-500 mt-1">
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}

          </div>
        </div>

        <p className="relative text-xs text-zinc-600">
          AgentFlow AI · Intelligent automation platform
        </p>

      </section>

      {/* Authentication Section */}

      <section className="flex items-center justify-center p-6 sm:p-12">

        <div className="w-full max-w-[420px]">

          <div className="flex lg:hidden items-center gap-3 mb-10">
            <BrainCircuit
              size={30}
              className="text-violet-400"
            />

            <span className="text-xl font-semibold">
              AgentFlow AI
            </span>
          </div>

          <Outlet />

        </div>

      </section>

    </main>
  );
}