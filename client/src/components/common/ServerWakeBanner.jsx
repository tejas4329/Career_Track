import React, { useState, useEffect } from 'react';
import { subscribeServerWaking } from '../../api/axios';
import { Loader2 } from 'lucide-react';

const ServerWakeBanner = () => {
  const [isWaking, setIsWaking] = useState(false);

  useEffect(() => {
    return subscribeServerWaking(setIsWaking);
  }, []);

  if (!isWaking) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white border border-slate-700 shadow-lg flex items-center gap-2.5 text-xs sm:text-sm font-medium max-w-[92vw] ct-modal-pop"
    >
      <Loader2 className="w-4 h-4 animate-spin text-indigo-400 shrink-0" />
      <span>Waking up the server… This may take a few seconds.</span>
    </div>
  );
};

export default ServerWakeBanner;

