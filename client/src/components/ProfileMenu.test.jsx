import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import ProfileMenu from './ProfileMenu';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../context/ThemeContext', () => ({
  useTheme: vi.fn(),
}));

const LocationDisplay = () => {
  const loc = useLocation();
  return <div data-testid="location-probe">{`${loc.pathname}${loc.search}`}</div>;
};

const renderMenu = (props = {}) =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <LocationDisplay />
      <Routes>
        <Route path="/dashboard" element={<ProfileMenu {...props} />} />
        <Route path="/account" element={<ProfileMenu {...props} />} />
        <Route path="/analytics" element={<ProfileMenu {...props} />} />
        <Route path="/login" element={<div>Login Page Route</div>} />
      </Routes>
    </MemoryRouter>
  );

describe('ProfileMenu', () => {
  const mockLogout = vi.fn();
  const mockSetTheme = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockLogout.mockResolvedValue();
    useAuth.mockReturnValue({
      user: {
        _id: 'user-1',
        name: 'Demo Student',
        email: 'demo@careertrack.dev',
        domain: 'data_analyst',
      },
      logout: mockLogout,
    });
    useTheme.mockReturnValue({
      theme: 'light',
      setTheme: mockSetTheme,
    });
  });

  it('opens dropdown options instead of navigating straight to settings when clicked', () => {
    renderMenu();

    const trigger = screen.getByRole('button', { name: 'Open profile menu' });
    expect(trigger).toHaveTextContent('DS');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu', { name: 'Profile options' })).toBeInTheDocument();
    expect(screen.getByText('Demo Student')).toBeInTheDocument();
    expect(screen.getByText('demo@careertrack.dev')).toBeInTheDocument();
    expect(screen.getByText('Data Analyst')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /My Profile/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Account & Settings/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Analytics & Readiness/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Sign out/i })).toBeInTheDocument();
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/dashboard');
  });

  it('navigates to chosen profile, settings, and analytics routes and closes menu', () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /My Profile/i }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/account?tab=profile');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Account & Settings/i }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/account?tab=security');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Analytics & Readiness/i }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/analytics');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('supports Escape/outside dismissal, theme selection, and sign out', async () => {
    renderMenu({ compact: true });

    const trigger = screen.getByRole('button', { name: 'Open profile menu' });
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    // Switch theme
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(mockSetTheme).toHaveBeenCalledWith('dark');

    // Escape closes menu
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    // Outside click closes menu
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    // Sign out logs out and redirects to /login
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: /Sign out/i }));

    await waitFor(() => {
      expect(mockLogout).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Login Page Route')).toBeInTheDocument();
  });
});
