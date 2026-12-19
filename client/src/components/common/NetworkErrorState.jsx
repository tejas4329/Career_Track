import React from 'react';
import { WifiOff, RotateCcw } from 'lucide-react';

const NetworkErrorState = ({
  title = 'Unable to load data',
  message = 'A network or server error prevented this page from loading.',
  onRetry,
}) => {
  return (
    <div className="max-w-lg mx-auto my-10 bg-white dark:bg-[#131B2E] border border-rose-200 dark:border-rose-500/30 rounded-2xl p-6 text-center shadow-xs space-y-4 ct-app-card-enter">
      <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
        <WifiOff className="w-5 h-5" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Retry
        </button>
      )}
    </div>
  );
};

export default NetworkErrorState;

