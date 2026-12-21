import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { clearNotificationCache } from '../utils/notificationCache';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const renderBell = () =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/dashboard" element={<NotificationBell />} />
        <Route path="/applications" element={<div>Applications Page Route</div>} />
        <Route path="/goals" element={<div>Goals Page Route</div>} />
      </Routes>
    </MemoryRouter>
  );

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearNotificationCache();
    localStorage.clear();
    useAuth.mockReturnValue({
      user: { _id: 'user-notif-1', name: 'Tejas Admin', domain: 'mern' },
    });
  });

  it('aggregates job schedules, overdue round updates, goal deadlines, revision reminders, and stale notices', async () => {
    const now = new Date();
    const todayIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    ).toISOString();
    const pastIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 2)
    ).toISOString();
    const tomorrowIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
    ).toISOString();

    API.get.mockImplementation((url) => {
      if (url === '/applications') {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              {
                _id: 'app-1',
                company: 'Google',
                role: 'SDE 1',
                interviewRounds: [
                  {
                    _id: 'r-today',
                    roundName: 'Technical Round 1',
                    roundType: 'Technical',
                    date: todayIso,
                    status: 'Upcoming',
                  },
                  {
                    _id: 'r-past',
                    roundName: 'Online Assessment',
                    roundType: 'OA',
                    date: pastIso,
                    status: 'Scheduled',
                  },
                ],
              },
            ],
          },
        });
      }
      if (url === '/dashboard') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              upcomingInterviews: [],
              weeklyGoals: [
                {
                  _id: 'g-1',
                  title: 'Solve 5 Graphs Problems',
                  currentProgress: 2,
                  target: 5,
                  status: 'In Progress',
                  endDate: tomorrowIso,
                },
              ],
              interviewSummary: {
                needsRevisionCount: 3,
              },
            },
          },
        });
      }
      if (url === '/analytics') {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              staleNotices: [
                {
                  id: 'stale-dsa',
                  category: 'DSA Practice',
                  message: 'No problems solved in 7 days.',
                  actionUrl: '/dsa',
                },
              ],
            },
          },
        });
      }
      return Promise.resolve({ data: { success: true, data: {} } });
    });

    renderBell();

    const bellBtn = await screen.findByRole('button', {
      name: 'Notifications (5 unread)',
    });
    expect(bellBtn).toBeInTheDocument();

    fireEvent.click(bellBtn);

    expect(await screen.findByRole('dialog', { name: 'Notification center' })).toBeInTheDocument();
    expect(screen.getByText('Technical Round 1 · Google')).toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.getByText('Google · Online Assessment')).toBeInTheDocument();
    expect(screen.getByText('2d overdue')).toBeInTheDocument();
    expect(screen.getByText('Solve 5 Graphs Problems')).toBeInTheDocument();
    expect(screen.getByText('3 questions due for revision')).toBeInTheDocument();
    expect(screen.getByText('DSA Practice reminder')).toBeInTheDocument();

    // Switch to Schedules filter tab
    fireEvent.click(screen.getByRole('button', { name: 'Schedules (2)' }));
    expect(screen.getByText('Technical Round 1 · Google')).toBeInTheDocument();
    expect(screen.queryByText('Solve 5 Graphs Problems')).not.toBeInTheDocument();

    // Switch to Prep & Goals filter tab
    fireEvent.click(screen.getByRole('button', { name: 'Prep & Goals (3)' }));
    expect(screen.getByText('Solve 5 Graphs Problems')).toBeInTheDocument();
    expect(screen.queryByText('Technical Round 1 · Google')).not.toBeInTheDocument();
  });

  it('marks all notifications read and navigates to /applications on clicking a job schedule item', async () => {
    const now = new Date();
    const todayIso = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    ).toISOString();

    API.get.mockImplementation((url) => {
      if (url === '/applications') {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              {
                _id: 'app-1',
                company: 'Microsoft',
                role: 'Frontend Intern',
                interviewRounds: [
                  {
                    _id: 'r-1',
                    roundName: 'System Design',
                    roundType: 'System Design',
                    date: todayIso,
                    status: 'Upcoming',
                  },
                ],
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { success: true, data: {} } });
    });

    renderBell();

    const bellBtn = await screen.findByRole('button', {
      name: 'Notifications (1 unread)',
    });
    fireEvent.click(bellBtn);

    fireEvent.click(await screen.findByRole('button', { name: /Mark all read/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('System Design · Microsoft'));
    expect(await screen.findByText('Applications Page Route')).toBeInTheDocument();
  });

  it('renders All caught up gracefully when APIs fail or return empty lists', async () => {
    API.get.mockRejectedValue(new Error('Network down'));

    renderBell();

    const bellBtn = await screen.findByRole('button', { name: 'Notifications' });
    fireEvent.click(bellBtn);

    expect(await screen.findByText('All caught up!')).toBeInTheDocument();
  });

  it('deduplicates concurrent requests across desktop and mobile bells and caches briefly across opens', async () => {
    API.get.mockImplementation((url) => {
      if (url === '/applications') {
        return Promise.resolve({ data: { success: true, data: [] } });
      }
      return Promise.resolve({ data: { success: true, data: {} } });
    });

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <>
                <NotificationBell />
                <NotificationBell />
              </>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    const bells = await screen.findAllByRole('button', { name: 'Notifications' });
    expect(bells).toHaveLength(2);

    // Two mounted bells share a single batch of 3 requests (applications, dashboard, analytics)
    await waitFor(() => {
      expect(API.get).toHaveBeenCalledTimes(3);
    });

    // Opening the bell reuses the short TTL cache with 0 extra fetches
    fireEvent.click(bells[0]);
    expect(await screen.findByRole('dialog', { name: 'Notification center' })).toBeInTheDocument();
    expect(API.get).toHaveBeenCalledTimes(3);

    // Explicit Refresh forces a fresh fetch
    fireEvent.click(screen.getByRole('button', { name: 'Refresh notifications' }));
    await waitFor(() => {
      expect(API.get).toHaveBeenCalledTimes(6);
    });
  });
});
