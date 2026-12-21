import { useState, useEffect } from 'react';

/**
 * Returns a debounced copy of `value` after `delayMs` milliseconds.
 * When `value` resets to empty string (`''`), updates immediately so
 * "Clear Filters" and reset buttons respond without delay.
 */
export function useDebouncedValue(value, delayMs = 180) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    if (value === '') {
      setDebounced('');
      return undefined;
    }
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
