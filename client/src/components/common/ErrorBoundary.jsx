import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected UI error occurred.',
    };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]:', error, info);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      const isAppScope = this.props.scope === 'app';

      return (
        <div
          role="alert"
          className={
            isAppScope
              ? 'min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] flex items-center justify-center p-6'
              : 'max-w-xl mx-auto my-12 p-6'
          }
        >
          <div className="bg-white dark:bg-[#131B2E] border border-rose-200 dark:border-rose-500/30 rounded-2xl p-6 sm:p-8 shadow-sm text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {isAppScope ? 'Application Error' : 'This page ran into a problem'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {this.state.errorMessage}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white cursor-pointer transition-colors shadow-xs"
              >
                <RotateCcw className="w-4 h-4" />
                Try again
              </button>
              {isAppScope ? (
                <button
                  type="button"
                  onClick={() => window.location.assign('/dashboard')}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  Go to Dashboard
                </button>
              ) : (
                <Link
                  to="/dashboard"
                  onClick={this.handleReset}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Home className="w-4 h-4" />
                  Dashboard
                </Link>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
