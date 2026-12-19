import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const clearToastTimers = useCallback((id) => {
    const entry = timersRef.current.get(id);
    if (entry) {
      if (entry.exitTimer) clearTimeout(entry.exitTimer);
      if (entry.removeTimer) clearTimeout(entry.removeTimer);
      timersRef.current.delete(id);
    }
  }, []);

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      activeTimers.forEach((entry) => {
        if (entry.exitTimer) clearTimeout(entry.exitTimer);
        if (entry.removeTimer) clearTimeout(entry.removeTimer);
      });
      activeTimers.clear();
    };
  }, []);

  const removeToast = useCallback(
    (id) => {
      clearToastTimers(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    },
    [clearToastTimers]
  );

  const addToast = useCallback(
    (message, type = 'success', duration = 3500) => {
      const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
      setToasts((prev) => [...prev, { id, message, type, exiting: false }]);

      if (duration > 0) {
        const exitDelay = Math.max(0, duration - 200);
        const exitTimer =
          exitDelay < duration
            ? setTimeout(() => {
                setToasts((prev) =>
                  prev.map((t) => (t.id === id ? { ...t, exiting: true } : t))
                );
              }, exitDelay)
            : null;
        const removeTimer = setTimeout(() => {
          removeToast(id);
        }, duration);

        timersRef.current.set(id, { exitTimer, removeTimer });
      }
      return id;
    },
    [removeToast]
  );

  const toast = {
    success: (msg, duration) => addToast(msg, 'success', duration),
    error: (msg, duration) => addToast(msg, 'error', duration),
    info: (msg, duration) => addToast(msg, 'info', duration),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* Toast Notification Container */}
      <div
        className="fixed top-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        aria-live="polite"
      >
        {toasts.map((item) => {
          const isSuccess = item.type === 'success';
          const isError = item.type === 'error';

          return (
            <div
              key={item.id}
              role={isError ? 'alert' : 'status'}
              className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg backdrop-blur-xs transition-all duration-200 ${
                item.exiting ? 'ct-toast-exit' : 'ct-toast-enter'
              } ${
                isSuccess
                  ? 'bg-emerald-50/95 border-emerald-200 text-emerald-900 shadow-emerald-500/10'
                  : isError
                  ? 'bg-rose-50/95 border-rose-200 text-rose-900 shadow-rose-500/10'
                  : 'bg-indigo-50/95 border-indigo-200 text-indigo-900 shadow-indigo-500/10'
              }`}
            >
              <div className="shrink-0 mt-0.5">
                {isSuccess ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : isError ? (
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                ) : (
                  <Info className="w-4 h-4 text-indigo-600" />
                )}
              </div>

              <div className="flex-1 min-w-0 text-xs font-semibold leading-relaxed">
                {item.message}
              </div>

              <button
                type="button"
                onClick={() => removeToast(item.id)}
                className="shrink-0 p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export default ToastContext;
