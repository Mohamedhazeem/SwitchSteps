"use client";

// ErrorBoundary — stability net: a render crash surfaces a friendly recovery
// screen instead of a blank page. Reload preserves IndexedDB state; the
// existing "Storage problem" init-error path in AppProviders is unchanged.

import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { PageHeader } from "@/ui/components/ui/PageHeader";
import { StateView } from "@/ui/components/ui/StateView";
import { Button } from "@/ui/components/ui/Button";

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
        <PageHeader>Something went wrong</PageHeader>
        <StateView
          tone="warn"
          icon={<AlertTriangle size={24} />}
          title="This screen couldn't load"
          description="Your saved information is safe on this device. Reload the page and you can pick up where you left off."
          action={<Button onClick={() => window.location.reload()}>Reload the app</Button>}
        />
      </main>
    );
  }
}