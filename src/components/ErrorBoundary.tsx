import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Optional label shown in the error card (e.g. "Wizard", "Dashboard") */
  context?: string;
  /** Called when an error is caught — use for external logging */
  onError?: (error: Error, info: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error?: Error;
  componentStack?: string;
  showDetails: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, showDetails: false };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ componentStack: errorInfo.componentStack ?? undefined });
    this.props.onError?.(error, errorInfo);
    console.error("[ErrorBoundary] Caught error:", error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: undefined, componentStack: undefined, showDetails: false });
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { error, componentStack, showDetails } = this.state;
    const ctx = this.props.context ? ` (${this.props.context})` : "";

    return (
      <div className="flex items-center justify-center min-h-[400px] p-6">
        <div className="max-w-lg w-full rounded-xl border-2 border-red-200 bg-red-50 p-8 space-y-5 shadow-sm">
          {/* Header */}
          <div className="flex items-start gap-3">
            <svg className="w-7 h-7 text-red-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <div>
              <h2 className="text-base font-semibold text-red-900">
                Сталася непередбачена помилка{ctx}
              </h2>
              <p className="text-sm text-red-700 mt-1">
                Вибачте за незручності. Спробуйте відновити роботу або перезавантажте сторінку.
              </p>
            </div>
          </div>

          {/* Error message */}
          {error?.message && (
            <div className="rounded-md bg-red-100 px-4 py-3 text-sm text-red-800 font-mono break-all">
              {error.message}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
              Спробувати знову
            </button>
            <button
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 transition-colors"
            >
              Перезавантажити сторінку
            </button>
          </div>

          {/* Technical details toggle */}
          <button
            onClick={() => this.setState(s => ({ showDetails: !s.showDetails }))}
            className="text-xs text-red-500 underline underline-offset-2 hover:text-red-700"
          >
            {showDetails ? "Приховати деталі" : "Показати технічні деталі"}
          </button>

          {showDetails && componentStack && (
            <pre className="text-xs text-red-700 bg-red-100 rounded p-3 overflow-auto max-h-48 whitespace-pre-wrap leading-relaxed">
              {componentStack}
            </pre>
          )}
        </div>
      </div>
    );
  }
}



