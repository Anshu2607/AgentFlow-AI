import { useLocation } from "react-router-dom";
import { Menu, ChevronRight } from "lucide-react";

import { useAuthStore } from "../store/auth.store";

interface HeaderProps {
  onMenuClick: () => void;
}

const pageTitles: Record<string, string> = {
  "/dashboard": "Overview",
  "/workflows": "Workflows",
  "/ai-generator": "AI Generator",
  "/executions": "Executions",
  "/integrations": "Integrations",
  "/credentials": "Credentials",
  "/analytics": "Analytics",
  "/settings": "Settings",
};

export default function Header({
  onMenuClick,
}: HeaderProps) {
  const location = useLocation();

  const user = useAuthStore(
    (state) => state.user
  );

  const pageTitle =
    pageTitles[location.pathname] || "Workspace";

  return (
    <header className="h-16 shrink-0 flex items-center justify-between px-4 sm:px-7 border-b border-zinc-800 bg-[#09090b]">

      <div className="flex items-center gap-3">

        <button
          onClick={onMenuClick}
          aria-label="Open sidebar"
          className="lg:hidden p-2 text-zinc-400 hover:text-white"
        >
          <Menu size={22} />
        </button>

        <div className="flex items-center gap-2 text-sm">

          <span className="hidden sm:inline text-zinc-500">
            Workspace
          </span>

          <ChevronRight
            size={14}
            className="hidden sm:block text-zinc-600"
          />

          <span className="font-medium">
            {pageTitle}
          </span>

        </div>

      </div>

      <div className="flex items-center gap-3">

        <span className="hidden sm:inline text-xs text-zinc-500 capitalize">
          {user?.role} account
        </span>

        <div className="w-9 h-9 rounded-full bg-violet-600 flex items-center justify-center text-sm font-semibold">
          {user?.name.charAt(0).toUpperCase() || "U"}
        </div>

      </div>

    </header>
  );
}