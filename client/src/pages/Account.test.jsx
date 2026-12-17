import React from 'react';
import { describe, test, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import Account from './Account';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const BASE_USER = {
  _id: 'u1',
  name: 'Alice Dev',
  email: 'alice@example.com',
  domain: 'mern',
  targetRole: 'MERN Developer',
  bio: '',
  githubUrl: '',
  linkedinUrl: '',
  resumeUrl: '',
  targets: { dsaProblems: 150 },
  certifications: [],
};

function renderAccount(initialEntry = '/account?tab=security') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <Routes>
          <Route path="/account" element={<Account />} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('Account email-change verification UI', () => {
  let mockUpdateUser;

  beforeEach(() => {
    vi.resetAllMocks();
    mockUpdateUser = vi.fn();
    useAuth.mockReturnValue({
      user: BASE_USER,
      updateUser: mockUpdateUser,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    API.get.mockResolvedValue({
      data: { success: true, data: BASE_USER },
    });
  });

  test('requests currentPassword only when email is changed, validates missing password, and submits PUT /settings', async () => {
    API.put.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          _id: 'u1',
          name: 'Alice Dev',
          email: 'alice-new@example.com',
          targetRole: 'MERN Developer',
        },
      },
    });

    renderAccount('/account?tab=security');

    const emailInput = await screen.findByLabelText(/Email Address \*/i);
    expect(emailInput).toHaveValue('alice@example.com');
    expect(screen.queryByLabelText(/Current Password \(to confirm email change\)/i)).not.toBeInTheDocument();

    // Change email -> reveals currentPassword input
    fireEvent.change(emailInput, { target: { value: 'alice-new@example.com' } });
    const confirmPasswordInput = screen.getByLabelText(
      /Current Password \(to confirm email change\)/i
    );
    expect(confirmPasswordInput).toBeInTheDocument();

    // Submit without currentPassword -> client validation prevents API call
    fireEvent.click(screen.getByRole('button', { name: 'Update Email' }));
    expect(
      await screen.findByText('Current password is required to change your email address')
    ).toBeInTheDocument();
    expect(API.put).not.toHaveBeenCalled();

    // Provide currentPassword -> submits { email, currentPassword }
    fireEvent.change(confirmPasswordInput, { target: { value: 'Password123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Email' }));

    await waitFor(() => {
      expect(API.put).toHaveBeenCalledWith('/settings', {
        email: 'alice-new@example.com',
        currentPassword: 'Password123!',
      });
    });
    expect(mockUpdateUser).toHaveBeenCalledWith({ email: 'alice-new@example.com' });
    expect(await screen.findByText('Email address updated successfully!')).toBeInTheDocument();
  });

  test('displays server error on wrong currentPassword without updating saved email', async () => {
    API.put.mockRejectedValueOnce({
      response: { data: { message: 'Current password is incorrect' } },
    });

    renderAccount('/account?tab=security');

    const emailInput = await screen.findByLabelText(/Email Address \*/i);
    mockUpdateUser.mockClear();
    fireEvent.change(emailInput, { target: { value: 'alice-new@example.com' } });

    const confirmPasswordInput = screen.getByLabelText(
      /Current Password \(to confirm email change\)/i
    );
    fireEvent.change(confirmPasswordInput, { target: { value: 'WrongPass!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Email' }));

    await waitFor(() => {
      expect(API.put).toHaveBeenCalledTimes(1);
    });
    expect(mockUpdateUser).not.toHaveBeenCalled();
    expect(screen.getAllByText('Current password is incorrect').length).toBeGreaterThanOrEqual(1);
  });

  test('name-only update on Profile tab does not require or send currentPassword', async () => {
    API.patch.mockResolvedValueOnce({
      data: {
        success: true,
        data: { ...BASE_USER, name: 'Alice Renamed' },
      },
    });

    renderAccount('/account?tab=profile');

    const nameInput = await screen.findByPlaceholderText('Your Full Name');
    fireEvent.change(nameInput, { target: { value: 'Alice Renamed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Profile' }));

    await waitFor(() => {
      expect(API.patch).toHaveBeenCalledTimes(1);
    });
    const [url, payload] = API.patch.mock.calls[0];
    expect(url).toBe('/me');
    expect(payload.name).toBe('Alice Renamed');
    expect(payload.currentPassword).toBeUndefined();
    expect(payload.email).toBeUndefined();
  });

  test('password update continues working independently and demo accounts disable email updates', async () => {
    API.put.mockResolvedValueOnce({ data: { success: true, data: BASE_USER } });

    const { unmount } = renderAccount('/account?tab=security');

    const currentPass = await screen.findByPlaceholderText('••••••••');
    const newPass = screen.getByPlaceholderText('At least 6 characters');
    const confirmPass = screen.getByPlaceholderText('Repeat new password');

    fireEvent.change(currentPass, { target: { value: 'Password123!' } });
    fireEvent.change(newPass, { target: { value: 'NewPassword456!' } });
    fireEvent.change(confirmPass, { target: { value: 'NewPassword456!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));

    await waitFor(() => {
      expect(API.put).toHaveBeenCalledWith('/settings', {
        currentPassword: 'Password123!',
        newPassword: 'NewPassword456!',
      });
    });

    unmount();

    const demoUser = { ...BASE_USER, email: 'demo@careertrack.dev' };
    useAuth.mockReturnValue({
      user: demoUser,
      updateUser: mockUpdateUser,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    API.get.mockResolvedValue({ data: { success: true, data: demoUser } });

    renderAccount('/account?tab=security');

    const demoEmailInput = await screen.findByLabelText(/Email Address \*/i);
    expect(demoEmailInput).toBeDisabled();
    const disabledBtns = screen.getAllByRole('button', { name: 'Disabled for Demo Account' });
    expect(disabledBtns).toHaveLength(2);
  });
});
