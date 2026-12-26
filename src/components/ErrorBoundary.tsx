import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Top-level error boundary that catches unexpected rendering errors and
 * ensures raw technical details (including any Firestore error JSON containing
 * auth metadata such as email or UID) are never rendered into the user UI.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    // Log only the error name/type rather than raw serialized auth metadata
    const isJsonPayload =
      typeof error.message === 'string' &&
      error.message.trim().startsWith('{');
    if (isJsonPayload) {
      console.error('Unsaid UI boundary caught a data access error.');
    } else {
      console.error('Unsaid UI boundary caught an unexpected error:', error.name);
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#08060D] text-[#F3F0FA] flex items-center justify-center px-6">
          <div className="w-full max-w-md rounded-2xl border border-[rgba(196,181,253,0.18)] bg-[#110E19] p-7 text-center space-y-4">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[rgba(196,181,253,0.2)] bg-[rgba(139,92,246,0.14)]">
              <ShieldAlert className="h-5 w-5 text-[#C4B5FD]" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-semibold text-[#F3F0FA]">
                Something interrupted this view
              </h1>
              <p className="text-sm leading-relaxed text-[#A69DC0]">
                Your saved posts, journals, and connections are unaffected.
                Reload Unsaid to return to a calm state.
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-5 text-sm font-medium text-white transition hover:bg-[#8B5CF6]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Reload Unsaid</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
