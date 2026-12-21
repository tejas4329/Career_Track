import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AppLayout from './AppLayout';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import API from '../api/axios';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../context/ThemeContext', () => ({
  useTheme: vi.fn(),
}));

const renderLayout = (initialEntry = '/dashboard', domain = 'mern') => {
  useAuth.mockReturnValue({
    user: {
      _id: 'u1',
      name: 'Demo Student',
      email: 'demo@careertrack.dev',
      domain,
      targetRole: domain === 'data_analyst' ? 'Data Analyst' : 'MERN Developer',
    },
    logout: vi.fn(),
  });

  useTheme.mockReturnValue({
    theme: 'light',
    resolvedTheme: 'light',
    setTheme: vi.fn(),
  });

  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<div>Dashboard Outlet</div>} />
          <Route path="/dsa" element={<div>Practice Outlet</div>} />
          <Route path="/jobs" element={<div>Jobs Outlet</div>} />
          <Route path="/applications" element={<div>Applications Outlet</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
};

describe('AppLayout responsive shell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    API.get.mockResolvedValue({ data: { success: true, data: [] } });
  });

  it('renders mobile bottom quick-navigation dock with domain-aware Practice label', () => {
    renderLayout('/dashboard', 'data_analyst');

    const mobileNav = screen.getByRole('navigation', { name: 'Mobile quick navigation' });
    expect(within(mobileNav).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/dashboard');
    expect(within(mobileNav).getByRole('link', { name: 'Practice' })).toHaveAttribute('href', '/dsa');
    expect(within(mobileNav).getByRole('link', { name: 'Jobs' })).toHaveAttribute('href', '/jobs');
    expect(within(mobileNav).getByRole('link', { name: 'Apps' })).toHaveAttribute('href', '/applications');
    expect(within(mobileNav).getByRole('button', { name: 'More pages and settings' })).toBeInTheDocument();
  });

  it('opens mobile navigation drawer via More button and closes on Escape key', () => {
    renderLayout('/dashboard', 'mern');

    expect(screen.queryByRole('button', { name: 'Close navigation' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'More pages and settings' }));
    expect(screen.getByRole('button', { name: 'Close navigation' })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Close navigation' })).not.toBeInTheDocument();
  });

  it('opens Command Palette with Ctrl+K keyboard shortcut', () => {
    renderLayout('/dashboard', 'mern');

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Type a page, command, or action/i)).toBeInTheDocument();
  });
});
