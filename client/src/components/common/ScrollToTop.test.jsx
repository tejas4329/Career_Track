import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom';
import ScrollToTop from './ScrollToTop';
import AppLayout from '../AppLayout';
import { useAuth } from '../../context/AuthContext';

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../Sidebar', () => ({
  default: () => (
    <nav aria-label="Mock Sidebar">
      <Link to="/applications">Go to Applications</Link>
      <Link to="/account?tab=security">Go to Security Tab</Link>
    </nav>
  ),
}));

vi.mock('../TopHeader', () => ({
  default: () => <header>TopHeader</header>,
}));

vi.mock('../CommandPalette', () => ({
  default: () => null,
}));

vi.mock('../NotificationBell', () => ({
  default: () => null,
}));

vi.mock('../ProfileMenu', () => ({
  default: () => null,
}));

describe('ScrollToTop and AppLayout route scroll reset', () => {
  let scrollToSpy;

  beforeEach(() => {
    scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    useAuth.mockReturnValue({
      user: {
        _id: 'user-1',
        name: 'Demo Student',
        domain: 'mern',
      },
    });
  });

  afterEach(() => {
    scrollToSpy.mockRestore();
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  });

  it('resets window, document, and AppLayout main scroll positions when switching sections', () => {
    render(
      <MemoryRouter initialEntries={['/projects']}>
        <ScrollToTop />
        <Routes>
          <Route element={<AppLayout />}>
            <Route
              path="/projects"
              element={
                <div>
                  <h1>Projects Section</h1>
                  <Link to="/applications">Bottom Switch to Applications</Link>
                </div>
              }
            />
            <Route path="/applications" element={<h1>Applications Section</h1>} />
            <Route path="/account" element={<h1>Account Section</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const mainEl = screen.getByRole('main');

    // Simulate user scrolling to the bottom of Projects
    mainEl.scrollTop = 640;
    document.documentElement.scrollTop = 640;
    document.body.scrollTop = 640;
    scrollToSpy.mockClear();

    fireEvent.click(screen.getByRole('link', { name: 'Bottom Switch to Applications' }));

    expect(screen.getByRole('heading', { name: 'Applications Section' })).toBeInTheDocument();
    expect(mainEl.scrollTop).toBe(0);
    expect(document.documentElement.scrollTop).toBe(0);
    expect(document.body.scrollTop).toBe(0);
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' });

    // Also reset on tab-query switches (?tab=security)
    mainEl.scrollTop = 420;
    document.documentElement.scrollTop = 420;
    scrollToSpy.mockClear();

    fireEvent.click(screen.getByRole('link', { name: 'Go to Security Tab' }));

    expect(screen.getByRole('heading', { name: 'Account Section' })).toBeInTheDocument();
    expect(mainEl.scrollTop).toBe(0);
    expect(document.documentElement.scrollTop).toBe(0);
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' });
  });

  it('preserves scroll position when navigating to an in-page hash anchor', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <ScrollToTop />
        <Routes>
          <Route
            path="/"
            element={
              <div>
                <Link to="/#features">Jump to Features</Link>
              </div>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    document.documentElement.scrollTop = 500;
    scrollToSpy.mockClear();

    fireEvent.click(screen.getByRole('link', { name: 'Jump to Features' }));

    expect(document.documentElement.scrollTop).toBe(500);
    expect(scrollToSpy).not.toHaveBeenCalled();
  });
});
