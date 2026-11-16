"use client";

// ErrorBoundary — stability net: a render crash now surfaces a recovery
// screen instead of a blank page. Reload preserves IndexedDB state; the
// existing "Storage problem" init-error path in AppProviders is unchanged.

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Metadata only — never log prompt/response content or personal data.
    console.error("Render error boundary caught:", error.name, info.componentStack?.split("\n")[1]?.trim() ?? "");
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6" role="alert">
        <h1 className="text-2xl font-extrabold tracking-tight">Something went wrong</h1>
        <div className="animate-fade-up mt-4 rounded-2xl border border-line bg-card p-5 sm:p-6">
          <p>{this.state.error.message}</p>
          <p className="mt-2 text-muted">
            Your saved data is safe on this device. Reload the page to continue.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-primary px-4 font-semibold text-white shadow-sm transition hover:bg-primary-strong active:scale-[0.98]"
          >
            Reload
          </button>
        </div>
      </main>
    );
  }
}
