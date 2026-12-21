import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Resets the scroll position of both an optional container element and the
 * window/document root synchronously before paint on route transitions.
 */
export const resetViewportScroll = (containerEl = null) => {
  if (containerEl) {
    containerEl.scrollTop = 0;
    containerEl.scrollLeft = 0;
  }

  if (typeof document !== 'undefined') {
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollLeft = 0;
    }
    if (document.body) {
      document.body.scrollTop = 0;
      document.body.scrollLeft = 0;
    }
  }

  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    } catch {
      window.scrollTo(0, 0);
    }
  }
};

const ScrollToTop = () => {
  const { pathname, search, hash } = useLocation();
  const activeTab = new URLSearchParams(search).get('tab') || '';

  useLayoutEffect(() => {
    if (hash) return;
    resetViewportScroll();
  }, [pathname, activeTab, hash]);

  return null;
};

export default ScrollToTop;
