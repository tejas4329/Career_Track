import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Applications from './Applications';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const InterviewRouteProbe = () => {
  const location = useLocation();
  return <div>{`Interview route: ${location.pathname}${location.search}`}</div>;
};

const renderApplicationsPage = (initialEntries = ['/applications']) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <Routes>
          <Route path="/applications" element={<Applications />} />
          <Route path="/interview" element={<InterviewRouteProbe />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
  );

const SAMPLE_APPS = [
  {
    _id: 'app-1',
    company: 'Google',
    role: 'SWE University Grad',
    status: 'Interview',
    location: 'Bengaluru, India',
    jobUrl: 'https://careers.google.com/jobs/1',
    dateApplied: '2026-01-15T00:00:00.000Z',
    notes: 'Campus referral submitted.',
    source: 'catalog',
    catalogJobId: 'cat-1',
    rounds: [
      {
        _id: 'round-1',
        roundName: 'Past Screening Round',
        roundType: 'HR',
        date: '2020-01-10T00:00:00.000Z',
        status: 'Upcoming',
        notes: 'Needs status update',
      },
      {
        _id: 'round-2',
        roundName: 'Technical Screen',
        roundType: 'Technical',
        date: '2099-05-20T00:00:00.000Z',
        status: 'Upcoming',
        notes: 'DSA and backend APIs',
      },
      {
        _id: 'round-3',
        roundName: 'HR Culture Fit',
        roundType: 'HR',
        date: '2099-05-25T00:00:00.000Z',
        status: 'Upcoming',
        notes: 'Behavioral discussion',
      },
    ],
  },
  {
    _id: 'app-2',
    company: 'Razorpay',
    role: 'Backend Engineer',
    status: 'Saved',
    location: 'Remote',
    dateApplied: '2026-02-01T00:00:00.000Z',
    source: 'live',
    liveJobId: 'live-1',
    rounds: [],
  },
  {
    _id: 'app-3',
    company: 'Stripe',
    role: 'Full Stack Intern',
    status: 'Online Assessment',
    location: 'Remote',
    dateApplied: '2026-02-10T00:00:00.000Z',
    rounds: [
      {
        _id: 'round-4',
        roundName: 'HackerRank OA',
        roundType: 'OA',
        date: '2099-06-01T00:00:00.000Z',
        status: 'Scheduled',
      },
    ],
  },
];

describe('Applications page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuth.mockReturnValue({
      user: { _id: 'user-1', name: 'Test User', domain: 'mern', targetRole: 'MERN Developer' },
    });
  });

  // ── Phase 1: Rendering and loading states ──────────────────────────────────
  describe('Phase 1: Rendering and loading states', () => {
    it('renders loading skeletons while initial GET request is pending', () => {
      API.get.mockReturnValue(new Promise(() => {}));

      const { container } = renderApplicationsPage();

      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
      expect(API.get).toHaveBeenCalledWith('/applications?sort=newest');
    });

    it('renders network error state on fetch failure and retries on click', async () => {
      API.get
        .mockRejectedValueOnce({ response: { data: { message: 'Network timeout' } } })
        .mockResolvedValueOnce({ data: { success: true, data: [SAMPLE_APPS[0]] } });

      renderApplicationsPage();

      expect(await screen.findByText('Could not load applications')).toBeInTheDocument();
      expect(screen.getAllByText('Network timeout').length).toBeGreaterThan(0);

      fireEvent.click(screen.getByRole('button', { name: /retry/i }));

      expect(await screen.findByText('Google')).toBeInTheDocument();
      expect(API.get).toHaveBeenCalledTimes(2);
    });

    it('renders empty state when no applications exist', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [] } });

      renderApplicationsPage();

      expect(await screen.findByText('No applications tracked yet')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add First Application' })).toBeInTheDocument();
    });

    it('opens Add Application modal automatically when ?action=add is present', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [] } });

      renderApplicationsPage(['/applications?action=add']);

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('Add Job Application')).toBeInTheDocument();
    });

    it('renders applications, pipeline counts, badges, round counts, and hides Applied date for Saved', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: SAMPLE_APPS } });

      renderApplicationsPage();

      expect(await screen.findByText('Google')).toBeInTheDocument();
      expect(screen.getByText('Razorpay')).toBeInTheDocument();
      expect(screen.getByText('Stripe')).toBeInTheDocument();

      // Pipeline stage counts
      expect(
        screen.getByRole('button', { name: 'Filter by stage Saved, 1 applications' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Filter by stage Applied, 0 applications' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Filter by stage OA, 1 applications' })
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Filter by stage Interview, 1 applications' })
      ).toBeInTheDocument();

      // Catalog and Live origin badges
      expect(screen.getByText('From catalog')).toBeInTheDocument();
      expect(screen.getByText('Live')).toBeInTheDocument();

      // Saved application hides Applied date while Interview application displays it
      const razorpayCard = screen.getByText('Razorpay').closest('.overflow-hidden');
      const googleCard = screen.getByText('Google').closest('.overflow-hidden');
      expect(within(razorpayCard).queryByText(/Applied:/i)).not.toBeInTheDocument();
      expect(within(googleCard).getByText(/Applied:/i)).toBeInTheDocument();

      // Interview round counts
      expect(screen.getByText('Interview Rounds (3)')).toBeInTheDocument();
      expect(screen.getByText('Interview Rounds (0)')).toBeInTheDocument();
      expect(screen.getByText('Interview Rounds (1)')).toBeInTheDocument();
    });
  });

  // ── Phase 2: Create and edit applications ──────────────────────────────────
  describe('Phase 2: Create and edit applications', () => {
    it('creates an Applied application, closes modal, shows toast, and refreshes list', async () => {
      const createdApp = {
        _id: 'app-new',
        company: 'Atlassian',
        role: 'Junior Developer',
        location: 'Bengaluru',
        dateApplied: '2026-03-01T00:00:00.000Z',
        status: 'Applied',
        jobUrl: 'https://atlassian.com/jobs/1',
        notes: 'Applied via career portal',
        rounds: [],
      };

      API.get
        .mockResolvedValueOnce({ data: { success: true, data: [] } })
        .mockResolvedValueOnce({ data: { success: true, data: [createdApp] } });
      API.post.mockResolvedValueOnce({ data: { success: true, data: createdApp } });

      renderApplicationsPage();
      await screen.findByText('No applications tracked yet');

      fireEvent.click(screen.getByRole('button', { name: 'Add job application' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.change(within(dialog).getByPlaceholderText('e.g. Google / Microsoft'), {
        target: { value: 'Atlassian' },
      });
      fireEvent.change(within(dialog).getByPlaceholderText('e.g. SDE 1 / Full Stack Intern'), {
        target: { value: 'Junior Developer' },
      });
      fireEvent.change(within(dialog).getByPlaceholderText('e.g. Remote / Bengaluru'), {
        target: { value: 'Bengaluru' },
      });
      const dateInput = dialog.querySelector('input[type="date"]');
      fireEvent.change(dateInput, { target: { value: '2026-03-01' } });
      fireEvent.change(within(dialog).getByPlaceholderText('https://company.careers/...'), {
        target: { value: 'https://atlassian.com/jobs/1' },
      });
      fireEvent.change(
        within(dialog).getByPlaceholderText('Referral contacts, salary info, recruiter name, or requirements...'),
        { target: { value: 'Applied via career portal' } }
      );

      fireEvent.click(within(dialog).getByRole('button', { name: 'Add Application' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith(
          '/applications',
          expect.objectContaining({
            company: 'Atlassian',
            role: 'Junior Developer',
            location: 'Bengaluru',
            dateApplied: '2026-03-01',
            status: 'Applied',
            jobUrl: 'https://atlassian.com/jobs/1',
            notes: 'Applied via career portal',
          })
        );
      });

      expect(await screen.findByText('Application added to pipeline!')).toBeInTheDocument();
      expect(await screen.findByText('Atlassian')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('hides date input for Saved status and submits dateApplied: null', async () => {
      const savedApp = {
        _id: 'app-saved',
        company: 'Vercel',
        role: 'Product Engineer',
        status: 'Saved',
        dateApplied: null,
        rounds: [],
      };

      API.get
        .mockResolvedValueOnce({ data: { success: true, data: [] } })
        .mockResolvedValueOnce({ data: { success: true, data: [savedApp] } });
      API.post.mockResolvedValueOnce({ data: { success: true, data: savedApp } });

      renderApplicationsPage();
      await screen.findByText('No applications tracked yet');

      fireEvent.click(screen.getByRole('button', { name: 'Add job application' }));
      const dialog = screen.getByRole('dialog');

      expect(dialog.querySelector('input[type="date"]')).toBeInTheDocument();

      fireEvent.change(within(dialog).getByPlaceholderText('e.g. Google / Microsoft'), {
        target: { value: 'Vercel' },
      });
      fireEvent.change(within(dialog).getByPlaceholderText('e.g. SDE 1 / Full Stack Intern'), {
        target: { value: 'Product Engineer' },
      });
      fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'Saved' } });

      expect(dialog.querySelector('input[type="date"]')).not.toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Add Application' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith(
          '/applications',
          expect.objectContaining({
            company: 'Vercel',
            role: 'Product Engineer',
            status: 'Saved',
            dateApplied: null,
          })
        );
      });

      expect(await screen.findByText('Vercel')).toBeInTheDocument();
    });

    it('edits an application, sends PUT payload, shows toast, closes modal, and refreshes list', async () => {
      const updatedApp = {
        ...SAMPLE_APPS[0],
        role: 'SWE II',
        status: 'Selected',
        notes: 'Offer accepted',
      };

      API.get
        .mockResolvedValueOnce({ data: { success: true, data: [SAMPLE_APPS[0]] } })
        .mockResolvedValueOnce({ data: { success: true, data: [updatedApp] } });
      API.put.mockResolvedValueOnce({ data: { success: true, data: updatedApp } });

      renderApplicationsPage();
      await screen.findByText('Google');

      fireEvent.click(screen.getByRole('button', { name: 'Edit application for Google' }));
      const dialog = screen.getByRole('dialog');

      expect(within(dialog).getByText('Edit Job Application')).toBeInTheDocument();

      fireEvent.change(within(dialog).getByPlaceholderText('e.g. SDE 1 / Full Stack Intern'), {
        target: { value: 'SWE II' },
      });
      fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'Selected' } });
      fireEvent.change(
        within(dialog).getByPlaceholderText('Referral contacts, salary info, recruiter name, or requirements...'),
        { target: { value: 'Offer accepted' } }
      );

      fireEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(
          '/applications/app-1',
          expect.objectContaining({
            company: 'Google',
            role: 'SWE II',
            status: 'Selected',
            notes: 'Offer accepted',
          })
        );
      });

      expect(await screen.findByText('Application updated successfully!')).toBeInTheDocument();
      expect(await screen.findByText('SWE II')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  // ── Phase 3: Delete and interview rounds ───────────────────────────────────
  describe('Phase 3: Delete and interview rounds', () => {
    it('deletes an application after confirmation and refreshes list', async () => {
      API.get
        .mockResolvedValueOnce({ data: { success: true, data: [SAMPLE_APPS[0]] } })
        .mockResolvedValueOnce({ data: { success: true, data: [] } });
      API.delete.mockResolvedValueOnce({ data: { success: true } });

      renderApplicationsPage();
      await screen.findByText('Google');

      fireEvent.click(screen.getByRole('button', { name: 'Delete application for Google' }));
      const confirmDialog = screen.getByRole('dialog');
      expect(within(confirmDialog).getByText('Delete Application?')).toBeInTheDocument();

      fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(API.delete).toHaveBeenCalledWith('/applications/app-1');
      });

      expect(await screen.findByText('Application deleted!')).toBeInTheDocument();
      expect(await screen.findByText('No applications tracked yet')).toBeInTheDocument();
    });

    it('expands and collapses interview rounds accordion', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [SAMPLE_APPS[0]] } });

      renderApplicationsPage();
      await screen.findByText('Google');

      expect(screen.queryByText('Scheduled Interview Rounds')).not.toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', { name: 'Expand interview rounds (3) for Google' })
      );
      expect(screen.getByText('Scheduled Interview Rounds')).toBeInTheDocument();
      expect(screen.getByText('Technical Screen')).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', { name: 'Collapse interview rounds (3) for Google' })
      );
      expect(screen.queryByText('Scheduled Interview Rounds')).not.toBeInTheDocument();
    });

    it('creates, edits, and deletes interview rounds with confirmation', async () => {
      const createdRound = {
        _id: 'round-new',
        roundName: 'System Design Round',
        roundType: 'System Design',
        date: '2099-07-10T00:00:00.000Z',
        status: 'Upcoming',
        notes: 'Scale notifications service',
      };
      const editedRound = {
        ...createdRound,
        roundName: 'Final Architecture Round',
        status: 'Passed',
        notes: 'Strong system design',
      };

      const appWithoutRounds = { ...SAMPLE_APPS[0], rounds: [] };
      const appWithNewRound = { ...SAMPLE_APPS[0], rounds: [createdRound] };
      const appWithEditedRound = { ...SAMPLE_APPS[0], rounds: [editedRound] };

      API.get
        .mockResolvedValueOnce({ data: { success: true, data: [appWithoutRounds] } })
        .mockResolvedValueOnce({ data: { success: true, data: [appWithNewRound] } })
        .mockResolvedValueOnce({ data: { success: true, data: [appWithEditedRound] } })
        .mockResolvedValueOnce({ data: { success: true, data: [appWithoutRounds] } });

      API.post.mockResolvedValueOnce({ data: { success: true, data: createdRound } });
      API.put.mockResolvedValueOnce({ data: { success: true, data: editedRound } });
      API.delete.mockResolvedValueOnce({ data: { success: true } });

      renderApplicationsPage();
      await screen.findByText('Google');

      // Expand accordion and create round
      fireEvent.click(
        screen.getByRole('button', { name: 'Expand interview rounds (0) for Google' })
      );
      expect(screen.getByText(/No interview rounds scheduled yet/i)).toBeInTheDocument();

      fireEvent.click(
        screen.getByRole('button', { name: 'Schedule new interview round for Google' })
      );
      const createDialog = screen.getByRole('dialog');

      fireEvent.change(
        within(createDialog).getByPlaceholderText('e.g. Technical Round 1, System Design, HR'),
        { target: { value: 'System Design Round' } }
      );
      const [typeSelect, statusSelect] = within(createDialog).getAllByRole('combobox');
      fireEvent.change(typeSelect, { target: { value: 'System Design' } });
      fireEvent.change(createDialog.querySelector('input[type="date"]'), {
        target: { value: '2099-07-10' },
      });
      fireEvent.change(statusSelect, { target: { value: 'Upcoming' } });
      fireEvent.change(
        within(createDialog).getByPlaceholderText('Questions asked, topics covered, interviewer feedback...'),
        { target: { value: 'Scale notifications service' } }
      );

      fireEvent.click(within(createDialog).getByRole('button', { name: 'Schedule Round' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/applications/app-1/rounds', {
          roundName: 'System Design Round',
          roundType: 'System Design',
          date: '2099-07-10',
          status: 'Upcoming',
          notes: 'Scale notifications service',
        });
      });

      expect(await screen.findByText('System Design Round')).toBeInTheDocument();

      // Edit round
      fireEvent.click(screen.getByRole('button', { name: 'Edit System Design Round' }));
      const editDialog = screen.getByRole('dialog');
      fireEvent.change(
        within(editDialog).getByPlaceholderText('e.g. Technical Round 1, System Design, HR'),
        { target: { value: 'Final Architecture Round' } }
      );
      const [, editStatusSelect] = within(editDialog).getAllByRole('combobox');
      fireEvent.change(editStatusSelect, { target: { value: 'Passed' } });
      fireEvent.change(
        within(editDialog).getByPlaceholderText('Questions asked, topics covered, interviewer feedback...'),
        { target: { value: 'Strong system design' } }
      );

      fireEvent.click(within(editDialog).getByRole('button', { name: 'Save Round' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(
          '/applications/app-1/rounds/round-new',
          expect.objectContaining({
            roundName: 'Final Architecture Round',
            status: 'Passed',
            notes: 'Strong system design',
          })
        );
      });

      expect(await screen.findByText('Final Architecture Round')).toBeInTheDocument();

      // Delete round with confirmation
      fireEvent.click(screen.getByRole('button', { name: 'Delete Final Architecture Round' }));
      const deleteDialog = screen.getByRole('dialog');
      expect(within(deleteDialog).getByText('Delete Interview Round?')).toBeInTheDocument();

      fireEvent.click(within(deleteDialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(API.delete).toHaveBeenCalledWith('/applications/app-1/rounds/round-new');
      });

      expect(await screen.findByText('Interview round removed!')).toBeInTheDocument();
    });

    it('renders Needs update for past Upcoming rounds, hides prep on HR rounds, and launches mock prep for Technical/OA rounds', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [SAMPLE_APPS[0], SAMPLE_APPS[2]] } });
      API.post.mockResolvedValueOnce({ data: { success: true, data: { attemptId: 'mock-77' } } });

      renderApplicationsPage();
      await screen.findByText('Google');

      fireEvent.click(
        screen.getByRole('button', { name: 'Expand interview rounds (3) for Google' })
      );

      // Past upcoming round shows Needs update badge
      const pastCard = screen.getByText('Past Screening Round').closest('.bg-white');
      expect(within(pastCard).getByText('Needs update')).toBeInTheDocument();

      // Future HR round does NOT show Prep for this round
      const hrCard = screen.getByText('HR Culture Fit').closest('.bg-white');
      expect(
        within(hrCard).queryByRole('button', { name: 'Prep for this round' })
      ).not.toBeInTheDocument();

      // Upcoming Technical round displays Prep for this round and navigates on click
      const techCard = screen.getByText('Technical Screen').closest('.bg-white');
      const prepButton = within(techCard).getByRole('button', { name: 'Prep for this round' });
      fireEvent.click(prepButton);

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/mocks', {
          preset: 'quick_10',
          topics: ['JavaScript', 'React', 'Node.js', 'Express', 'MongoDB', 'REST'],
          sourceLabel: 'Google · Technical Screen',
        });
      });

      expect(
        await screen.findByText('Interview route: /interview?tab=mocks&mockId=mock-77')
      ).toBeInTheDocument();
    });

    it('shows Prep for this round for scheduled OA rounds', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [SAMPLE_APPS[2]] } });

      renderApplicationsPage();
      await screen.findByText('Stripe');

      fireEvent.click(
        screen.getByRole('button', { name: 'Expand interview rounds (1) for Stripe' })
      );

      expect(screen.getByRole('button', { name: 'Prep for this round' })).toBeInTheDocument();
    });
  });

  // ── Phase 4: Validation, filtering, and errors ─────────────────────────────
  describe('Phase 4: Validation, filtering, and errors', () => {
    it('validates required application fields and http(s) job URL without calling API', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [] } });

      renderApplicationsPage();
      await screen.findByText('No applications tracked yet');

      fireEvent.click(screen.getByRole('button', { name: 'Add job application' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.change(within(dialog).getByPlaceholderText('https://company.careers/...'), {
        target: { value: 'ftp://invalid-url.example.com' },
      });

      fireEvent.click(within(dialog).getByRole('button', { name: 'Add Application' }));

      expect(await within(dialog).findByText('Company name is required')).toBeInTheDocument();
      expect(within(dialog).getByText('Role title is required')).toBeInTheDocument();
      expect(
        within(dialog).getByText('Job URL must start with http:// or https://')
      ).toBeInTheDocument();
      expect(API.post).not.toHaveBeenCalled();
    });

    it('validates required round name without calling API', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [SAMPLE_APPS[0]] } });

      renderApplicationsPage();
      await screen.findByText('Google');

      fireEvent.click(
        screen.getByRole('button', { name: 'Expand interview rounds (3) for Google' })
      );
      fireEvent.click(
        screen.getByRole('button', { name: 'Schedule new interview round for Google' })
      );

      const dialog = screen.getByRole('dialog');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Schedule Round' }));

      expect(await within(dialog).findByText('Round name is required')).toBeInTheDocument();
      expect(API.post).not.toHaveBeenCalled();
    });

    it('filters by search, status dropdown, pipeline stage toggle, sort dropdown, and Clear Filters', async () => {
      API.get.mockImplementation(async (url) => {
        if (url.includes('search=nonexistent')) {
          return { data: { success: true, data: [] } };
        }
        return { data: { success: true, data: SAMPLE_APPS } };
      });

      renderApplicationsPage();
      await screen.findByText('Google');

      // Search filter
      fireEvent.change(
        screen.getByRole('textbox', { name: 'Search applications by company, role, or location' }),
        { target: { value: 'Google' } }
      );
      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith('/applications?search=Google&sort=newest');
      });

      // Status dropdown filter
      fireEvent.change(screen.getByRole('combobox', { name: 'Filter applications by status' }), {
        target: { value: 'Interview' },
      });
      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith(
          '/applications?search=Google&status=Interview&sort=newest'
        );
      });

      // Sort dropdown
      fireEvent.change(screen.getByRole('combobox', { name: 'Sort applications' }), {
        target: { value: 'company' },
      });
      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith(
          '/applications?search=Google&status=Interview&sort=company'
        );
      });

      // Empty filtered results + Clear Filters
      fireEvent.change(
        screen.getByRole('textbox', { name: 'Search applications by company, role, or location' }),
        { target: { value: 'nonexistent' } }
      );
      expect(await screen.findByText('No matching applications')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
      await waitFor(() => {
        expect(API.get).toHaveBeenLastCalledWith('/applications?sort=company');
      });

      // Pipeline stage button applies and toggles off filter
      const oaStageBtn = screen.getByRole('button', {
        name: 'Filter by stage OA, 1 applications',
      });
      fireEvent.click(oaStageBtn);
      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith('/applications?status=Online+Assessment&sort=company');
      });

      fireEvent.click(oaStageBtn);
      await waitFor(() => {
        expect(API.get).toHaveBeenLastCalledWith('/applications?sort=company');
      });
    });

    it('displays error toast and keeps modal open when application creation fails', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [] } });
      API.post.mockRejectedValueOnce({
        response: { data: { message: 'Maximum application limit reached' } },
      });

      renderApplicationsPage();
      await screen.findByText('No applications tracked yet');

      fireEvent.click(screen.getByRole('button', { name: 'Add job application' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.change(within(dialog).getByPlaceholderText('e.g. Google / Microsoft'), {
        target: { value: 'Meta' },
      });
      fireEvent.change(within(dialog).getByPlaceholderText('e.g. SDE 1 / Full Stack Intern'), {
        target: { value: 'Production Engineer' },
      });

      fireEvent.click(within(dialog).getByRole('button', { name: 'Add Application' }));

      expect(await screen.findByText('Maximum application limit reached')).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(within(dialog).getByText('Add Job Application')).toBeInTheDocument();
    });

    it('displays error toast and re-enables Prep for this round when mock creation fails', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [SAMPLE_APPS[0]] } });
      API.post.mockRejectedValueOnce({
        response: { data: { message: 'No mock questions available' } },
      });

      renderApplicationsPage();
      await screen.findByText('Google');

      fireEvent.click(
        screen.getByRole('button', { name: 'Expand interview rounds (3) for Google' })
      );

      const techCard = screen.getByText('Technical Screen').closest('.bg-white');
      const prepBtn = within(techCard).getByRole('button', { name: 'Prep for this round' });
      fireEvent.click(prepBtn);

      expect(await screen.findByText('No mock questions available')).toBeInTheDocument();
      await waitFor(() => {
        expect(within(techCard).getByRole('button', { name: 'Prep for this round' })).toBeEnabled();
      });
    });

    it('renders KPI summary cards, Quick Filters sidebar, and Explore Jobs link', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: SAMPLE_APPS } });

      renderApplicationsPage();
      await screen.findByText('Google');

      expect(screen.getByText('Total Applications')).toBeInTheDocument();
      expect(screen.getByText('Active Interviews')).toBeInTheDocument();
      expect(screen.getByText('Selected Offers')).toBeInTheDocument();
      expect(screen.getByText('Upcoming Rounds')).toBeInTheDocument();

      const sidebar = screen.getByLabelText('Application filters');
      expect(within(sidebar).getByText('Quick Filters')).toBeInTheDocument();
      expect(within(sidebar).getByText('Keep Going!')).toBeInTheDocument();
      const exploreLink = within(sidebar).getByRole('link', { name: /Explore Jobs/i });
      expect(exploreLink).toHaveAttribute('href', '/jobs');
    });

    it('portals application and interview round modals to document.body for viewport centering', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [SAMPLE_APPS[0]] } });

      const { container } = renderApplicationsPage();
      await screen.findByText('Google');

      fireEvent.click(screen.getByRole('button', { name: 'Add job application' }));
      const appDialog = screen.getByRole('dialog');
      expect(appDialog.parentElement).toBe(document.body);
      expect(container.contains(appDialog)).toBe(false);
      fireEvent.click(within(appDialog).getByRole('button', { name: 'Close modal' }));

      fireEvent.click(
        screen.getByRole('button', { name: 'Expand interview rounds (3) for Google' })
      );
      fireEvent.click(
        screen.getByRole('button', { name: 'Schedule new interview round for Google' })
      );
      const roundDialog = screen.getByRole('dialog');
      expect(roundDialog.parentElement).toBe(document.body);
      expect(container.contains(roundDialog)).toBe(false);
    });
  });
});
