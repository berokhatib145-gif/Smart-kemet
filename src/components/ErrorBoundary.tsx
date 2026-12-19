import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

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

  componentDidCatch(error: Error) {
    console.error('App error boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh kemet-canvas flex items-center justify-center px-6">
          <div className="max-w-sm w-full rounded-[32px] kemet-card-solid p-7 text-center space-y-4">
            <h1 className="font-display font-bold text-xl text-[#F5F2EF]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#F5F2EF]/75 leading-relaxed">
              Please reload the page to reconnect to Smart kemet.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-6 rounded-full bg-[#F5F2EF] text-[#0D0052] font-display font-bold text-sm cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
