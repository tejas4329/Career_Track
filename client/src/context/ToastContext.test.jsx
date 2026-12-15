import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ToastProvider, useToast } from './ToastContext';

const TestHarness = () => {
  const toast = useToast();

  return (
    <div>
      <button type="button" onClick={() => toast.success('Saved successfully')}>
        Trigger Success
      </button>
      <button type="button" onClick={() => toast.error('Something went wrong')}>
        Trigger Error
      </button>
      <button type="button" onClick={() => toast.info('Heads up')}>
        Trigger Info
      </button>
    </div>
  );
};

describe('ToastContext', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('throws when useToast is called outside ToastProvider', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const BrokenConsumer = () => {
        useToast();
        return null;
      };

      expect(() => render(<BrokenConsumer />)).toThrow(
        'useToast must be used within a ToastProvider'
      );
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('renders success, error, and info notifications with expected ARIA roles', () => {
    render(
      <ToastProvider>
        <TestHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Success' }));
    fireEvent.click(screen.getByRole('button', { name: 'Trigger Error' }));
    fireEvent.click(screen.getByRole('button', { name: 'Trigger Info' }));

    const statusToasts = screen.getAllByRole('status');
    expect(statusToasts).toHaveLength(2);
    expect(statusToasts[0]).toHaveTextContent('Saved successfully');
    expect(statusToasts[1]).toHaveTextContent('Heads up');

    const alertToast = screen.getByRole('alert');
    expect(alertToast).toHaveTextContent('Something went wrong');
  });

  it('dismisses a notification when the dismiss button is clicked', () => {
    render(
      <ToastProvider>
        <TestHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Success' }));
    expect(screen.getByText('Saved successfully')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByText('Saved successfully')).not.toBeInTheDocument();
  });

  it('auto-dismisses a notification after the default timeout', () => {
    vi.useFakeTimers();
    try {
      render(
        <ToastProvider>
          <TestHarness />
        </ToastProvider>
      );

      fireEvent.click(screen.getByRole('button', { name: 'Trigger Info' }));
      expect(screen.getByText('Heads up')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(3500);
      });

      expect(screen.queryByText('Heads up')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
