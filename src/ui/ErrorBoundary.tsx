import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearState } from '../state/storage';

interface Props {
  children: ReactNode;
}
interface State {
  failed: boolean;
}

/** Last line of defence: a render crash offers a reset instead of a white screen. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Waybill crashed', error, info.componentStack);
  }

  private reset = (): void => {
    clearState();
    window.location.hash = '#/login';
    window.location.reload();
  };

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="fatal" role="alert">
        <h1 className="section-title display">Something went wrong</h1>
        <p>The app hit an unexpected error. Resetting local data gets you back to a clean start.</p>
        <button type="button" className="btn btn--primary" onClick={this.reset}>
          Reset local data
        </button>
      </div>
    );
  }
}
