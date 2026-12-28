import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#0b0f17] text-slate-100 flex items-center justify-center p-6 text-center">
          <div className="max-w-md clip-bs border border-slate-700 bg-slate-900 p-6">
            <h1 className="font-display text-2xl font-bold text-amber-300 mb-2">
              Unexpected Error
            </h1>
            <p className="text-sm text-slate-300 mb-5">
              Please reload the page to jump back into the match.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="clip-bs-sm px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-sm cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
