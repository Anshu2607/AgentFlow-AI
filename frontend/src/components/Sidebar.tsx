import { NavLink } from "react-router-dom";

import {
  Clock3,
  BrainCircuit,
  LayoutDashboard,
  Workflow,
  Sparkles,
  Activity,
  Webhook,
  Plug,
  KeyRound,
  ChartNoAxesColumn,
  Settings,
  LogOut,
  Loader2,
  X,
} from "lucide-react";

import { useAuthStore } from "../store/auth.store";

interface SidebarProps {
  onClose: () => void;
}

const navigation = [

  {
    label: "Overview",
    path: "/dashboard",
    icon: LayoutDashboard,
  },

  {
    label: "Workflows",
    path: "/workflows",
    icon: Workflow,
  },

  {
    label: "AI Generator",
    path: "/ai-generator",
    icon: Sparkles,
  },

  {
    label: "Executions",
    path: "/executions",
    icon: Activity,
  },

  {
    label: "Schedules",
    path: "/schedules",
    icon: Clock3,
  },
  {
    label: "Webhooks",
    path: "/webhooks",
    icon: Webhook,
  },

  {
    label: "Integrations",
    path: "/integrations",
    icon: Plug,
  },

  {
    label: "Credentials",
    path: "/credentials",
    icon: KeyRound,
  },

  {
    label: "Analytics",
    path: "/analytics",
    icon: ChartNoAxesColumn,
  },

];

export default function Sidebar({
  onClose,
}: SidebarProps) {
  const user = useAuthStore(
    (state) => state.user
  );

  const logout = useAuthStore(
    (state) => state.logout
  );

  const isLoading = useAuthStore(
    (state) => state.isLoading
  );

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Error is displayed by DashboardLayout.
    }
  };

  const initials =
    user?.name
      .split(" ")
      .filter(Boolean)
      .map((name) => name.charAt(0))
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  const linkClass = ({
    isActive,
  }: {
    isActive: boolean;
  }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? "bg-violet-500/10 text-violet-400"
        : "text-zinc-400 hover:bg-zinc-800/60 hover:text-white"
    }`;

  return (
    <aside className="w-64 h-full flex flex-col bg-[#111113] border-r border-zinc-800">

      {/* Application Branding */}

      <div className="h-20 flex items-center gap-3 px-5 border-b border-zinc-800">

        <div className="w-10 h-10 rounded-xl bg-violet-600 flex items-center justify-center shrink-0">
          <BrainCircuit size={23} />
        </div>

        <div className="flex-1">

          <h1 className="font-semibold tracking-tight">
            AgentFlow AI
          </h1>

          <p className="text-[11px] text-zinc-500 mt-0.5">
            Automation workspace
          </p>

        </div>

        <button
          onClick={onClose}
          aria-label="Close sidebar"
          className="lg:hidden text-zinc-400"
        >
          <X size={20} />
        </button>

      </div>

      {/* Main Navigation */}

      <nav className="flex-1 overflow-y-auto p-4">

        <p className="px-3 mb-3 text-[11px] uppercase tracking-wider font-medium text-zinc-500">
          Workspace
        </p>

        <div className="space-y-1">

          {navigation.map((item) => (

            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              className={linkClass}
            >
              <item.icon size={19} />

              {item.label}

            </NavLink>

          ))}

        </div>

        {/* Preferences */}

        <div className="border-t border-zinc-800 mt-6 pt-5">

          <p className="px-3 mb-3 text-[11px] uppercase tracking-wider font-medium text-zinc-500">
            Preferences
          </p>

          <NavLink
            to="/settings"
            onClick={onClose}
            className={linkClass}
          >
            <Settings size={19} />
            Settings
          </NavLink>

        </div>

      </nav>

      {/* User Account */}

      <div className="border-t border-zinc-800 p-4">

        <div className="flex items-center gap-3 mb-4">

          <div className="w-10 h-10 shrink-0 rounded-full bg-violet-500/15 text-violet-400 flex items-center justify-center font-semibold text-sm">
            {initials}
          </div>

          <div className="min-w-0">

            <p className="text-sm font-medium truncate">
              {user?.name}
            </p>

            <p className="text-xs text-zinc-500 truncate mt-1">
              {user?.email}
            </p>

          </div>

        </div>

        <button
          onClick={handleLogout}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 border border-zinc-800 rounded-lg text-sm text-zinc-400 hover:text-red-400 hover:bg-red-500/5 transition-colors disabled:opacity-50"
        >
          {isLoading ? (

            <Loader2
              size={17}
              className="animate-spin"
            />

          ) : (

            <LogOut size={17} />

          )}

          Sign out

        </button>

      </div>

    </aside>
  );
}
