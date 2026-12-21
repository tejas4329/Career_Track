import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Compass, ArrowLeft } from 'lucide-react';

const NotFound = () => {
  const { user } = useAuth();
  const target = user ? '/dashboard' : '/';
  const label = user ? 'Back to Dashboard' : 'Back to Home';

  return (
    <div className="min-h-screen bg-transparent flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white/95 dark:bg-[#131B2E] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-8 text-center shadow-[0_8px_30px_-10px_rgba(15,23,42,0.08)] space-y-5 ct-modal-pop">
        <div className="w-12 h-12 rounded-full bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center mx-auto border border-sky-100 dark:border-sky-500/30">
          <Compass className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0284C7] dark:text-sky-400">
            404
          </p>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Page not found
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            The page you are looking for does not exist or has been moved.
          </p>
        </div>
        <Link
          to={target}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white transition-colors shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          {label}
        </Link>
      </div>
    </div>
  );
};

export default NotFound;

