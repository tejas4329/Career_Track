import React from 'react';
import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import API from '../api/axios';
import { AuthProvider, useAuth } from './AuthContext';
import ProtectedRoute from '../components/ProtectedRoute';

function AuthHarness() {
  const { user, loading, error, login, register, logout } = useAuth();

  return (
    <div>
      <div data-testid="loading">{String(loading)}</div>
      <div data-testid="user-email">{user?.email || 'none'}</div>
      <div data-testid="has-token-prop">{String(Boolean(user && 'token' in user))}</div>
      <div data-testid="error">{error || ''}</div>
      <button onClick={() => login('alice@example.com', 'Password123!')}>Login</button>
      <button onClick={() => login('demo@careertrack.dev', 'Demo@123')}>Demo Login</button>
      <button
        onClick={() =>
          register({
            name: 'New User',
            email: 'new@example.com',
            password: 'Password123!',
            confirmPassword: 'Password123!',
            domain: 'mern',
          })
        }
      >
        Register
      </button>
      <button onClick={() => logout()}>Logout</button>
    </div>
  );
}

describe('Cookie-only AuthContext & Axios client', () => {
  const origAdapter = API.defaults.adapter;
  let capturedRequests = [];
  let routeResponder;

  beforeEach(() => {
    capturedRequests = [];
    localStorage.clear();
    routeResponder = async (config) => ({
      data: { success: false, message: 'Unauthorized' },
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config,
    });

    API.defaults.adapter = async (config) => {
      const authHeader =
        typeof config.headers?.get === 'function'
          ? config.headers.get('Authorization')
          : config.headers?.Authorization || config.headers?.authorization;

      capturedRequests.push({
        method: String(config.method || 'get').toUpperCase(),
        url: config.url,
        withCredentials: config.withCredentials,
        authorization: authHeader || null,
      });

      const res = await routeResponder(config);
      if (res.status >= 400) {
        const err = new Error(res.data?.message || 'Request failed');
        err.config = config;
        err.response = res;
        throw err;
      }
      return res;
    };
  });

  afterEach(() => {
    API.defaults.adapter = origAdapter;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  test('Axios instance configures withCredentials=true and never reads careertrack_token or injects Authorization', async () => {
    expect(API.defaults.withCredentials).toBe(true);
    localStorage.setItem('careertrack_token', 'stale-legacy-token');

    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const removeItemSpy = vi.spyOn(Storage.prototype, 'removeItem');

    routeResponder = async (config) => ({
      data: { success: true, data: { _id: 'u1', email: 'alice@example.com' } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    });

    await API.get('/auth/me');

    expect(capturedRequests).toHaveLength(1);
    expect(capturedRequests[0].withCredentials).toBe(true);
    expect(capturedRequests[0].authorization).toBeNull();
    expect(getItemSpy).not.toHaveBeenCalledWith('careertrack_token');
    expect(setItemSpy).not.toHaveBeenCalledWith('careertrack_token', expect.anything());
    expect(removeItemSpy).not.toHaveBeenCalledWith('careertrack_token');
  });

  test('initializes session on page refresh via HTTP-only cookie GET /auth/me and protects routes', async () => {
    routeResponder = async (config) => {
      if (config.url === '/auth/me') {
        return {
          data: { success: true, data: { _id: 'u1', email: 'alice@example.com', domain: 'mern' } },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }
      return { data: { success: false }, status: 404, statusText: 'Not Found', headers: {}, config };
    };

    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Protected Dashboard</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Protected Dashboard')).toBeInTheDocument();
    expect(capturedRequests[0]).toMatchObject({
      method: 'GET',
      url: '/auth/me',
      withCredentials: true,
      authorization: null,
    });
  });

  test('redirects to /login when cookie session check returns 401 on refresh', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<div>Protected Dashboard</div>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Login Page')).toBeInTheDocument();
    expect(localStorage.getItem('careertrack_token')).toBeNull();
  });

  test('login, demo login, register, and logout rely solely on cookies without touching careertrack_token', async () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');
    const removeItemSpy = vi.spyOn(Storage.prototype, 'removeItem');

    routeResponder = async (config) => {
      if (config.url === '/auth/me') {
        return { data: { success: false, message: 'No cookie' }, status: 401, statusText: 'Unauthorized', headers: {}, config };
      }
      if (config.url === '/auth/login') {
        const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
        return {
          data: {
            success: true,
            data: {
              _id: 'u-login',
              email: body.email,
              domain: 'mern',
              token: 'backend-nonbrowser-token-ignored-by-client',
            },
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }
      if (config.url === '/auth/register') {
        return {
          data: {
            success: true,
            data: {
              _id: 'u-reg',
              email: 'new@example.com',
              domain: 'mern',
              token: 'backend-reg-token-ignored-by-client',
            },
          },
          status: 201,
          statusText: 'Created',
          headers: {},
          config,
        };
      }
      if (config.url === '/auth/logout') {
        return {
          data: { success: true, message: 'Logged out successfully' },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }
      return { data: { success: false }, status: 404, statusText: 'Not Found', headers: {}, config };
    };

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    // Normal login
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));
    await waitFor(() => {
      expect(screen.getByTestId('user-email')).toHaveTextContent('alice@example.com');
    });
    expect(screen.getByTestId('has-token-prop')).toHaveTextContent('false');

    // Demo login
    fireEvent.click(screen.getByRole('button', { name: 'Demo Login' }));
    await waitFor(() => {
      expect(screen.getByTestId('user-email')).toHaveTextContent('demo@careertrack.dev');
    });
    expect(screen.getByTestId('has-token-prop')).toHaveTextContent('false');

    // Register
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    await waitFor(() => {
      expect(screen.getByTestId('user-email')).toHaveTextContent('new@example.com');
    });
    expect(screen.getByTestId('has-token-prop')).toHaveTextContent('false');

    // Logout
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    await waitFor(() => {
      expect(screen.getByTestId('user-email')).toHaveTextContent('none');
    });

    expect(getItemSpy).not.toHaveBeenCalledWith('careertrack_token');
    expect(setItemSpy).not.toHaveBeenCalledWith('careertrack_token', expect.anything());
    expect(removeItemSpy).not.toHaveBeenCalledWith('careertrack_token');
    expect(localStorage.getItem('careertrack_token')).toBeNull();
    for (const req of capturedRequests) {
      expect(req.withCredentials).toBe(true);
      expect(req.authorization).toBeNull();
    }
  });
});
