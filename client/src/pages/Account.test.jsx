import React from 'react';
import { describe, test, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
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

vi.mock('../context/ThemeContext', () => ({
  useTheme: vi.fn(),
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
    useTheme.mockReturnValue({ theme: 'light', setTheme: vi.fn() });
    API.get.mockImplementation((url) => {
      if (url === '/profile') {
        return Promise.resolve({ data: { success: true, data: BASE_USER } });
      }
      if (url === '/readiness') {
        return Promise.resolve({
          data: {
            success: true,
            data: { overallScore: 68, breakdown: { dsa: 70, projects: 80, applications: 50, skills: 72 } },
          },
        });
      }
      if (url.startsWith('/activity')) {
        return Promise.resolve({
          data: {
            success: true,
            data: [{ _id: 'act-1', type: 'resume', message: 'Analyzed MERN resume (95%)', createdAt: '2026-12-20T00:00:00.000Z' }],
          },
        });
      }
      return Promise.resolve({ data: { success: true, data: {} } });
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

    const editBtn = await screen.findByRole('button', { name: 'Edit Profile' });
    fireEvent.click(editBtn);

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

  test('renders Certifications summary strip, Course vs University badges, and filter pills', async () => {
    const userWithCerts = {
      ...BASE_USER,
      certifications: [
        {
          _id: 'cert-1',
          name: 'Meta Back-End Developer Certificate',
          organization: 'Coursera / Meta',
          issueDate: '2026-10-31T00:00:00.000Z',
          credentialUrl: 'https://coursera.org/verify/meta-backend',
          relatedSkills: ['Python', 'Django', 'REST APIs', 'SQL'],
        },
        {
          _id: 'cert-2',
          name: 'MongoDB for JavaScript Developers',
          organization: 'MongoDB University',
          issueDate: '2026-11-25T00:00:00.000Z',
          credentialUrl: 'https://university.mongodb.com/verify/demo',
          relatedSkills: ['MongoDB', 'Aggregation', 'Atlas'],
        },
      ],
    };

    useAuth.mockReturnValue({
      user: userWithCerts,
      updateUser: mockUpdateUser,
      refreshUser: vi.fn(),
      logout: vi.fn(),
    });
    API.get.mockResolvedValue({ data: { success: true, data: userWithCerts } });

    renderAccount('/account?tab=profile');

    expect(await screen.findByRole('heading', { name: 'Certifications' })).toBeInTheDocument();
    expect(screen.getByText('Meta Back-End Developer Certificate')).toBeInTheDocument();
    expect(screen.getByText('MongoDB for JavaScript Developers')).toBeInTheDocument();
    expect(screen.getByText('2026')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Course (1)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'University (1)' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /View Credential/i })).toHaveLength(2);

    // Filter to University only
    fireEvent.click(screen.getByRole('button', { name: 'University (1)' }));
    expect(screen.getByText('MongoDB for JavaScript Developers')).toBeInTheDocument();
    expect(screen.queryByText('Meta Back-End Developer Certificate')).not.toBeInTheDocument();

    // Filter to Course only
    fireEvent.click(screen.getByRole('button', { name: 'Course (1)' }));
    expect(screen.getByText('Meta Back-End Developer Certificate')).toBeInTheDocument();
    expect(screen.queryByText('MongoDB for JavaScript Developers')).not.toBeInTheDocument();
  });

  test('renders Profile Hero, Placement Readiness widget, Quick Actions, and switches to Preferences & Activity tabs', async () => {
    renderAccount('/account?tab=profile');

    expect(await screen.findByRole('heading', { name: 'Alice Dev' })).toBeInTheDocument();
    expect(await screen.findByText('68%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Resume Vault/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Run ATS Check/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Preferences' }));
    expect(await screen.findByRole('heading', { name: /Domain & Practice Preferences/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Workspace Appearance' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Activity' }));
    expect(await screen.findByText('Analyzed MERN resume (95%)')).toBeInTheDocument();
  });

  test('validates, previews, crops, saves, and removes profile picture via ProfilePhotoModal', async () => {
    const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    API.patch
      .mockResolvedValueOnce({ data: { success: true, data: { ...BASE_USER, avatarUrl: samplePng } } })
      .mockResolvedValueOnce({ data: { success: true, data: { ...BASE_USER, avatarUrl: '' } } });

    renderAccount('/account?tab=profile');

    fireEvent.click(await screen.findByRole('button', { name: 'Change Photo' }));
    const dialog = screen.getByRole('dialog');

    // Unsupported format rejected cleanly
    const fileInput = within(dialog).getByLabelText('Choose profile photo file');
    const badFile = new File(['<svg></svg>'], 'icon.svg', { type: 'image/svg+xml' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect(await within(dialog).findByText(/Unsupported format/i)).toBeInTheDocument();

    // > 2 MB rejected cleanly
    const hugeFile = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'huge.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [hugeFile] } });
    expect(await within(dialog).findByText(/2 MB upload limit/i)).toBeInTheDocument();

    // Valid PNG -> preview + zoom/reposition sliders appear -> Save Photo sends PATCH /me
    const validFile = new File(['png-bytes'], 'me.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    expect(await within(dialog).findByAltText('Profile picture crop preview')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Zoom/i), { target: { value: '1.5' } });
    fireEvent.change(within(dialog).getByLabelText('Horizontal'), { target: { value: '20' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Photo' }));

    await waitFor(() => {
      expect(API.patch).toHaveBeenCalledWith(
        '/me',
        expect.objectContaining({
          avatarUrl: expect.stringMatching(/^data:image\/png;base64,/),
        })
      );
    });
    expect(await screen.findByText('Profile picture updated!')).toBeInTheDocument();

    // Remove Photo restores initials avatar
    fireEvent.click(screen.getByRole('button', { name: 'Change Photo' }));
    const editDialog = screen.getByRole('dialog');
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Remove Photo' }));

    await waitFor(() => {
      expect(API.patch).toHaveBeenCalledWith('/me', { avatarUrl: '' });
    });
    expect(await screen.findByText('Profile picture removed!')).toBeInTheDocument();
  });
});
