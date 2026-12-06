import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
}

// Last-resort guard: render a message instead of a blank page.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // eslint-disable-next-line no-console
    console.error('SEED render error:', error, info);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-3 p-8 text-center bg-surface-lowest text-ink font-body">
          <h1 className="font-headline text-headline-md">Something went wrong rendering SEED.</h1>
          <p className="text-body-md text-ink-muted max-w-md">{this.state.error.message}</p>
          <p className="text-label-md text-ink-muted max-w-md">
            Check the browser console (F12 → Console) for details. If Firebase isn't set up yet, copy{' '}
            <code>.env.example</code> → <code>.env</code> and restart <code>npm run dev</code>.
          </p>
          <button
            type="button"
            className="mt-2 px-5 py-2.5 rounded-full bg-ink text-on-ink text-label-md hover:opacity-90"
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
