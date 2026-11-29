import { useState } from "react";
import { Outlet } from "react-router-dom";
import { AlertCircle, X } from "lucide-react";

import Sidebar from "../components/Sidebar";
import Header from "../components/Header";

import { useAuthStore } from "../store/auth.store";

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const error = useAuthStore(
    (state) => state.error
  );

  const clearError = useAuthStore(
    (state) => state.clearError
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#09090b]">

      {sidebarOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
        />
      )}

      <div
        className={`fixed inset-y-0 left-0 z-40 lg:static lg:translate-x-0 shrink-0 transition-transform duration-200 ${
          sidebarOpen
            ? "translate-x-0"
            : "-translate-x-full"
        }`}
      >
        <Sidebar
          onClose={() => setSidebarOpen(false)}
        />
      </div>

      <div className="flex flex-col min-w-0 flex-1">

        <Header
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="flex-1 overflow-y-auto">

          <div className="max-w-[1600px] mx-auto p-4 sm:p-7 lg:p-8">

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-center gap-3 p-3 rounded-lg border border-red-500/20 bg-red-500/10 text-red-400 text-sm"
              >
                <AlertCircle size={18} />

                <span className="flex-1">
                  {error}
                </span>

                <button
                  onClick={clearError}
                  aria-label="Dismiss error"
                >
                  <X size={17} />
                </button>

              </div>
            )}

            <Outlet />

          </div>

        </main>

      </div>

    </div>
  );
}