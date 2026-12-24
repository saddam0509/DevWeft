// SPDX-License-Identifier: Apache-2.0
// Error boundary for the DevWeft web UI (release hardening): a single
// component failure must not blank the whole app. Renders a fallback
// with a retry action and reports the error to the console.
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { isStaleChunkError } from './failure.ts';

interface Props {
  /** Label shown in the fallback heading, e.g. "Tasks view". */
  label?: string;
  /** Optional reset key; changing it remounts children. */
  resetKey?: string | number;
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

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep a record for debugging without leaking untrusted content.
    console.error(`[devweft] ${this.props.label ?? 'view'} crashed:`, error, info.componentStack);
  }

  componentDidUpdate(prevProps: Props): void {
    if (this.state.error !== null && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render(): ReactNode {
    const { error } = this.state;
    if (error === null) return this.props.children;
    if (isStaleChunkError(error)) {
      return (
        <section className="panel" role="alert" aria-labelledby="error-boundary-heading">
          <h2 id="error-boundary-heading">DevWeft was updated</h2>
          <p className="ov-muted">This page is from the previous version. Reload to get the new one. Your data is unchanged.</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload page</button>
        </section>
      );
    }
    return (
      <section className="panel" role="alert" aria-labelledby="error-boundary-heading">
        <h2 id="error-boundary-heading">{this.props.label ?? 'This view'} could not be shown</h2>
        <p className="ov-muted">An unexpected error occurred while rendering. Your data is unchanged.</p>
        <p className="ov-muted error-boundary-detail">{error.message}</p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => this.setState({ error: null })}
        >
          Try again
        </button>
      </section>
    );
  }
}

export default ErrorBoundary;
