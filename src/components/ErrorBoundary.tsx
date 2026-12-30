import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { error?: Error; componentStack?: string }

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = {};

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[screen crashed]', error, info.componentStack);
    this.setState({ componentStack: info.componentStack ?? undefined });
  }

  render() {
    const { error, componentStack } = this.state;
    if (!error) return this.props.children;
    return (
      <div role="alert" className="max-w-lg mx-auto p-6 pt-12 space-y-4">
        <h1 className="text-xl font-semibold text-gray-100">This screen hit a problem</h1>
        <p className="text-base text-gray-300">
          Your saved workouts are safe on this phone. Reloading usually fixes it.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="w-full h-12 bg-blue-600 hover:bg-blue-500 text-white text-base font-semibold rounded-xl"
        >
          Reload the app
        </button>
        <details className="text-sm text-gray-400">
          <summary className="cursor-pointer py-3">Technical details</summary>
          <pre className="text-xs bg-gray-900 rounded-lg p-3 max-h-60 overflow-auto whitespace-pre-wrap break-words">
            {error.stack ?? error.message}{'\n'}{componentStack}
          </pre>
        </details>
      </div>
    );
  }
}
