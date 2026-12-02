import {
  Component,
  type ReactNode,
  type ErrorInfo,
} from "react";

import {
  AlertTriangle,
  RefreshCw,
  Home,
} from "lucide-react";

// ==========================================
// COMPONENT TYPES
// ==========================================

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

// ==========================================
// GLOBAL ERROR BOUNDARY
// ==========================================

export default class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {

  public state: ErrorBoundaryState = {
    hasError: false,
  };

  public static getDerivedStateFromError(
    _error: Error
  ): ErrorBoundaryState {

    return {
      hasError: true,
    };
  }

  public componentDidCatch(
    error: Error,
    errorInfo: ErrorInfo
  ): void {

    if (import.meta.env.DEV) {

      console.error(
        "[AgentFlow] Application error:",
        error,
        errorInfo
      );

    } else {

      console.error(
        "[AgentFlow] Application rendering failed."
      );
    }
  }

  private handleReload = (): void => {

    window.location.reload();
  };

  private handleReturnHome = (): void => {

    window.location.assign(
      import.meta.env.BASE_URL || "/"
    );
  };

  public render(): ReactNode {

    if (!this.state.hasError) {

      return this.props.children;
    }

    return (

      <main
        className="flex min-h-screen items-center justify-center bg-zinc-950 p-6 text-white"
        role="alert"
      >

        <section className="w-full max-w-lg rounded-3xl border border-zinc-800 bg-zinc-900/80 p-8 text-center shadow-2xl sm:p-10">

          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-amber-500/20 bg-amber-500/10">

            <AlertTriangle
              size={36}
              className="text-amber-400"
            />

          </div>

          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-violet-400">

            AgentFlow AI

          </p>

          <h1 className="text-2xl font-semibold tracking-tight">

            Something went wrong

          </h1>

          <p className="mt-4 text-sm leading-relaxed text-zinc-400">

            An unexpected application error occurred.
            Reload the page or return to the home
            screen to continue using AgentFlow AI.

          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">

            <button
              type="button"
              onClick={this.handleReload}
              className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-violet-500"
            >

              <RefreshCw size={17} />

              Reload application

            </button>

            <button
              type="button"
              onClick={this.handleReturnHome}
              className="flex items-center justify-center gap-2 rounded-xl border border-zinc-700 px-4 py-3 text-sm font-medium text-zinc-300 transition hover:bg-zinc-800"
            >

              <Home size={17} />

              Return home

            </button>

          </div>

          <p className="mt-6 text-xs leading-relaxed text-zinc-500">

            Reloading may discard unsaved changes.
            Previously saved workflows remain stored
            on the server.

          </p>

        </section>

      </main>
    );
  }
}