import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Compass, ArrowLeft } from 'lucide-react';

const NotFound = () => {
  const { user } = useAuth();
  const target = user ? '/dashboard' : '/';
  const label = user ? 'Back to Dashboard' : 'Back to Home';

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center shadow-sm space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
          <Compass className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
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
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {label}
        </Link>
      </div>
    </div>
  );
};

export default NotFound;

