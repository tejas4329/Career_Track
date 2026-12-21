import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Jobs from './Jobs';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const renderJobsPage = () =>
  render(
    <MemoryRouter initialEntries={['/jobs']}>
      <ToastProvider>
        <Jobs />
      </ToastProvider>
    </MemoryRouter>
  );

const SAMPLE_CATALOG_JOBS = [
  {
    _id: 'job-1',
    company: 'Example Corp',
    title: 'Junior MERN Developer',
    domain: 'mern',
    location: 'Remote, India',
    level: 'Junior',
    skills: ['React', 'Node.js'],
    url: 'https://example.com/jobs/1',
    notes: 'Placeholder role 1',
    brokenReports: 0,
    isBroken: false,
    hasReported: false,
    matchScore: 80,
    matchedSkills: ['React'],
    missingSkills: ['Node.js'],
    isSaved: false,
    order: 1,
  },
  {
    _id: 'job-2',
    company: 'Example Corp Cloud',
    title: 'Full Stack Intern',
    domain: 'mern',
    location: 'Bengaluru, India',
    level: 'Intern',
    skills: ['JavaScript'],
    url: 'https://example.com/jobs/2',
    notes: 'Placeholder role 2',
    brokenReports: 3,
    isBroken: true,
    hasReported: false,
    matchScore: 60,
    matchedSkills: ['JavaScript'],
    missingSkills: [],
    isSaved: false,
    order: 2,
  },
];

describe('Jobs page (shared catalog reporting protections)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuth.mockReturnValue({
      user: { _id: 'u1', domain: 'mern', targetRole: 'MERN Developer' },
    });
    API.get.mockImplementation((url) => {
      if (url.startsWith('/jobs/catalog')) {
        return Promise.resolve({ data: { success: true, data: SAMPLE_CATALOG_JOBS } });
      }
      return Promise.resolve({ data: { success: true, data: [] } });
    });
  });

  it('reports broken link with allowlisted reason, marks Reported by you without setting global isBroken prematurely, and hides on Hide reported', async () => {
    API.post.mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Broken link reported. Thank you for helping keep the catalog accurate.',
        data: {
          _id: 'job-1',
          brokenReports: 1,
          isBroken: false,
          hasReported: true,
        },
      },
    });

    renderJobsPage();

    expect(await screen.findByText('Junior MERN Developer')).toBeInTheDocument();
    expect(screen.getByText('Link reported')).toBeInTheDocument();

    const reportBtns = screen.getAllByRole('button', { name: /report broken link/i });
    fireEvent.click(reportBtns[0]);

    await waitFor(() => {
      expect(API.post).toHaveBeenCalledWith('/jobs/catalog/job-1/report-broken', {
        reason: 'broken_link',
      });
    });

    expect(await screen.findByText('Reported by you')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^reported$/i })).toBeDisabled();
    expect(
      screen.getByText('Broken link reported. Thank you for helping keep the catalog accurate.')
    ).toBeInTheDocument();

    const hideCheckbox = screen.getByLabelText(/hide reported/i);
    fireEvent.click(hideCheckbox);
    expect(screen.queryByText('Junior MERN Developer')).not.toBeInTheDocument();
    expect(screen.queryByText('Full Stack Intern')).not.toBeInTheDocument();
  });

  it('handles 409 duplicate report and 429 rate-limit errors cleanly with user-facing messages', async () => {
    API.post
      .mockRejectedValueOnce({
        response: {
          status: 409,
          data: {
            alreadyReported: true,
            message: 'You have already reported this job link.',
          },
        },
      })
      .mockRejectedValueOnce({
        response: {
          status: 429,
          data: {
            message: 'Too many broken-link reports. Please try again later.',
          },
        },
      });

    renderJobsPage();

    const reportBtns = await screen.findAllByRole('button', { name: /report broken link/i });
    fireEvent.click(reportBtns[0]);

    expect(await screen.findByText('You have already reported this job link.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^reported$/i })).toBeDisabled();

    fireEvent.click(reportBtns[1]);
    expect(
      await screen.findByText('Too many broken-link reports. Please try again later.')
    ).toBeInTheDocument();
  });

  it('renders right-hand Filter Jobs sidebar and Open Applications CTA without redundant KPI strip', async () => {
    renderJobsPage();

    expect(await screen.findByText('Junior MERN Developer')).toBeInTheDocument();
    expect(screen.queryByText('Matching Roles')).not.toBeInTheDocument();
    expect(screen.queryByText('Hiring Companies')).not.toBeInTheDocument();

    const filterSidebar = screen.getByLabelText('Job filters');
    expect(filterSidebar).toBeInTheDocument();
    expect(filterSidebar).toHaveTextContent('Filter Jobs');
    expect(filterSidebar).toHaveTextContent('Stay Prepared!');

    const openAppsLink = screen.getByRole('link', { name: /Open Applications/i });
    expect(openAppsLink).toHaveAttribute('href', '/applications');
  });
});
