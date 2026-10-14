import React from 'react';
import { Loader2 } from 'lucide-react';

const LoadingSpinner = ({ fullScreen = true, label = 'Loading CareerTrack...' }) => {
  if (fullScreen) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-slate-700">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-3 shadow-xs">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        </div>
        <p className="text-sm font-medium tracking-tight text-slate-600">{label}</p>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center p-8 text-slate-500">
      <Loader2 className="w-5 h-5 animate-spin text-indigo-600 mr-2.5" />
      <span className="text-sm font-medium text-slate-600">{label}</span>
    </div>
  );
};

export default LoadingSpinner;
