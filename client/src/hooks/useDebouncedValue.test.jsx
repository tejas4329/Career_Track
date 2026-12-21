import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDebouncedValue } from './useDebouncedValue';

describe('useDebouncedValue', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces updates and clears immediately when reset to empty string', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebouncedValue(value, 180),
      { initialProps: { value: '' } }
    );

    expect(result.current).toBe('');

    rerender({ value: 'google' });
    expect(result.current).toBe('');

    act(() => {
      vi.advanceTimersByTime(179);
    });
    expect(result.current).toBe('');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe('google');

    rerender({ value: '' });
    expect(result.current).toBe('');
  });
});
