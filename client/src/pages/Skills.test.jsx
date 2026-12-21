import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Skills from './Skills';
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

const renderSkillsPage = () =>
  render(
    <MemoryRouter initialEntries={['/skills']}>
      <ToastProvider>
        <Skills />
      </ToastProvider>
    </MemoryRouter>
  );

const createDeferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const MERN_SKILLS_DATA = {
  React: {
    name: 'React',
    calculatedLevel: 80,
    selfRating: 'Intermediate',
    evidence: ['Used in 2 project(s) (2 completed)', 'Self-rating: Intermediate'],
    isCore: true,
    core: true,
    requiredLevel: 75,
  },
  JavaScript: {
    name: 'JavaScript',
    calculatedLevel: 55,
    selfRating: 'Advanced',
    evidence: ['Used in 1 project(s) (1 completed)'],
    isCore: true,
    core: true,
    requiredLevel: 80,
  },
  HTML: {
    name: 'HTML',
    calculatedLevel: 35,
    selfRating: 'Not Set',
    evidence: ['Implied by React (1 project)'],
    isCore: false,
    core: false,
    requiredLevel: 70,
  },
  CSS: {
    name: 'CSS',
    selfRating: 'Beginner',
    evidence: ['Implied by Tailwind CSS (1 project)'],
    isCore: false,
    core: false,
    requiredLevel: 70,
  },
  'Node.js': {
    name: 'Node.js',
    calculatedLevel: 30,
    selfRating: 'Beginner',
    evidence: ['Used in 1 project(s) (0 completed)'],
    isCore: true,
    core: true,
    requiredLevel: 75,
  },
  'Express.js': {
    name: 'Express.js',
    calculatedLevel: 70,
    selfRating: 'Intermediate',
    evidence: ['Used in 2 project(s) (1 completed)'],
    isCore: true,
    core: true,
    requiredLevel: 70,
  },
  MongoDB: {
    name: 'MongoDB',
    calculatedLevel: 60,
    selfRating: 'Not Set',
    evidence: [],
    isCore: true,
    core: true,
    requiredLevel: 70,
  },
};

const ANALYST_SKILLS_DATA = {
  SQL: {
    name: 'SQL',
    calculatedLevel: 75,
    selfRating: 'Advanced',
    evidence: ['Solved 8 SQL query exercise(s)'],
    isCore: true,
    core: true,
    requiredLevel: 80,
  },
  Excel: {
    name: 'Excel',
    calculatedLevel: 65,
    selfRating: 'Intermediate',
    evidence: ['Used in 1 project(s) (1 completed)'],
    isCore: true,
    core: true,
    requiredLevel: 75,
  },
  'Python (pandas)': {
    name: 'Python (pandas)',
    calculatedLevel: 50,
    selfRating: 'Intermediate',
    evidence: ['Solved 5 Python/Pandas exercise(s)'],
    isCore: true,
    core: true,
    requiredLevel: 80,
  },
  'Power BI': {
    name: 'Power BI',
    calculatedLevel: 70,
    selfRating: 'Intermediate',
    evidence: ['Used in 1 project(s) (1 completed)'],
    isCore: true,
    core: true,
    requiredLevel: 75,
  },
  Statistics: {
    name: 'Statistics',
    calculatedLevel: 35,
    selfRating: 'Beginner',
    evidence: ['Self-rating: Beginner'],
    isCore: true,
    core: true,
    requiredLevel: 70,
  },
  'Data cleaning': {
    name: 'Data cleaning',
    calculatedLevel: 60,
    selfRating: 'Intermediate',
    evidence: ['Used in 2 project(s) (1 completed)'],
    isCore: true,
    core: true,
    requiredLevel: 75,
  },
};

describe('Skills page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuth.mockReturnValue({
      user: { _id: 'user-1', name: 'Test Dev', domain: 'mern', targetRole: 'MERN Developer' },
    });
  });

  // ── Phase 1: Rendering, loading, error and empty states ────────────────────
  describe('Phase 1: Rendering, loading, error and empty states', () => {
    it('renders six skeleton cards while GET /skills is pending and clears them on resolve', async () => {
      const deferred = createDeferred();
      API.get.mockReturnValueOnce(deferred.promise);

      const { container } = renderSkillsPage();

      expect(API.get).toHaveBeenCalledWith('/skills');
      const loadingGrid = Array.from(container.querySelectorAll('.grid')).find((grid) =>
        grid.querySelector('.animate-pulse')
      );
      expect(loadingGrid).toBeTruthy();
      expect(loadingGrid.children).toHaveLength(6);

      deferred.resolve({ data: { success: true, data: { React: MERN_SKILLS_DATA.React } } });

      expect(await screen.findByRole('heading', { level: 4, name: 'React' })).toBeInTheDocument();
      expect(container.querySelector('.animate-pulse')).toBeNull();
    });

    it('renders error state and toast on GET failure, and renders skills after Retry', async () => {
      API.get
        .mockRejectedValueOnce({ response: { data: { message: 'Skill service unavailable' } } })
        .mockResolvedValueOnce({ data: { success: true, data: MERN_SKILLS_DATA } });

      renderSkillsPage();

      expect(await screen.findByText('Could not load skill evidence')).toBeInTheDocument();
      expect(screen.getByRole('alert')).toHaveTextContent('Skill service unavailable');

      fireEvent.click(screen.getByRole('button', { name: /retry/i }));

      expect(await screen.findByRole('heading', { level: 4, name: 'React' })).toBeInTheDocument();
      expect(API.get).toHaveBeenCalledTimes(2);
    });

    it('renders empty state with Explore Projects link to /projects when skills object is empty', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: {} } });

      renderSkillsPage();

      expect(await screen.findByText('No skills tracked yet')).toBeInTheDocument();
      const exploreLink = screen.getByRole('link', { name: /Explore Projects/i });
      expect(exploreLink).toHaveAttribute('href', '/projects');
    });

    it('renders grouped categories, badges, percentages, progress bars, evidence, missing-level fallback, and ascending sort order', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: MERN_SKILLS_DATA } });

      renderSkillsPage();

      const frontendHeading = await screen.findByRole('heading', { name: /Frontend & UI/i });
      const backendHeading = screen.getByRole('heading', { name: /Backend Development/i });
      const databaseHeading = screen.getByRole('heading', { name: /Database & Storage/i });

      expect(frontendHeading).toHaveTextContent('4 skills');
      expect(backendHeading).toHaveTextContent('2 skills');
      expect(databaseHeading).toHaveTextContent('1 skill');

      // Ascending sort within Frontend & UI: CSS (missing -> 0), HTML (35), JavaScript (55), React (80)
      const frontendSection = frontendHeading.closest('section');
      const frontendNames = within(frontendSection)
        .getAllByRole('heading', { level: 4 })
        .map((h) => h.textContent);
      expect(frontendNames).toEqual(['CSS', 'HTML', 'JavaScript', 'React']);

      // Ascending sort within Backend Development: Node.js (30), Express.js (70)
      const backendSection = backendHeading.closest('section');
      const backendNames = within(backendSection)
        .getAllByRole('heading', { level: 4 })
        .map((h) => h.textContent);
      expect(backendNames).toEqual(['Node.js', 'Express.js']);

      // Verify React card: Core badge, 80%, progress bar width, evidence items, no low-score warning
      const reactCard = screen.getByRole('heading', { level: 4, name: 'React' }).closest('.bg-white');
      expect(within(reactCard).getByText('Core')).toBeInTheDocument();
      expect(within(reactCard).getByText('80%')).toBeInTheDocument();
      expect(reactCard.querySelector('[style*="width"]').style.width).toBe('80%');
      expect(within(reactCard).getByText('Used in 2 project(s) (2 completed)')).toBeInTheDocument();
      expect(within(reactCard).queryByText(/Needs attention/i)).not.toBeInTheDocument();

      // Verify HTML card: Optional badge, 35%, progress bar width, low-score warning
      const htmlCard = screen.getByRole('heading', { level: 4, name: 'HTML' }).closest('.bg-white');
      expect(within(htmlCard).getByText('Optional')).toBeInTheDocument();
      expect(within(htmlCard).getByText('35%')).toBeInTheDocument();
      expect(htmlCard.querySelector('[style*="width"]').style.width).toBe('35%');
      expect(within(htmlCard).getByText('Needs attention (< 40%)')).toBeInTheDocument();

      // Verify CSS card with missing calculatedLevel falls back safely into < 40 warning + Needs Attention count
      const cssCard = screen.getByRole('heading', { level: 4, name: 'CSS' }).closest('.bg-white');
      expect(within(cssCard).getByText('Needs attention (< 40%)')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Needs Attention/i })).toHaveTextContent('3');

      // Verify MongoDB empty evidence fallback
      const mongoCard = screen.getByRole('heading', { level: 4, name: 'MongoDB' }).closest('.bg-white');
      expect(within(mongoCard).getByText('No evidence recorded yet.')).toBeInTheDocument();
    });
  });

  // ── Phase 2: Domain filtering and switching ────────────────────────────────
  describe('Phase 2: Domain filtering and switching', () => {
    it('shows MERN skills and hides Data Analyst-only skills when domain is mern', async () => {
      API.get.mockResolvedValue({
        data: { success: true, data: { ...MERN_SKILLS_DATA, ...ANALYST_SKILLS_DATA } },
      });

      renderSkillsPage();

      expect(await screen.findByRole('heading', { level: 4, name: 'React' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'Node.js' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'MongoDB' })).toBeInTheDocument();

      expect(screen.queryByRole('heading', { level: 4, name: 'Power BI' })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'Excel' })).not.toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { level: 4, name: 'Python (pandas)' })
      ).not.toBeInTheDocument();
    });

    it('shows all Data Analyst skills and hides MERN-only skills when domain is data_analyst', async () => {
      useAuth.mockReturnValue({
        user: { _id: 'user-2', name: 'Analyst', domain: 'data_analyst', targetRole: 'Data Analyst' },
      });
      API.get.mockResolvedValue({
        data: { success: true, data: { ...MERN_SKILLS_DATA, ...ANALYST_SKILLS_DATA } },
      });

      renderSkillsPage();

      expect(await screen.findByRole('heading', { level: 4, name: 'SQL' })).toBeInTheDocument();
      for (const name of ['SQL', 'Excel', 'Python (pandas)', 'Power BI', 'Statistics', 'Data cleaning']) {
        expect(screen.getByRole('heading', { level: 4, name })).toBeInTheDocument();
      }

      expect(screen.queryByRole('heading', { level: 4, name: 'React' })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'Node.js' })).not.toBeInTheDocument();
    });

    it('falls back via targetRole/default domain and re-fetches GET /skills when user.domain changes', async () => {
      API.get.mockResolvedValue({
        data: { success: true, data: { ...MERN_SKILLS_DATA, ...ANALYST_SKILLS_DATA } },
      });

      // 1. Missing domain with targetRole: 'Data Analyst' selects data_analyst
      useAuth.mockReturnValue({
        user: { _id: 'user-3', name: 'Role Fallback', targetRole: 'Data Analyst' },
      });
      const firstRender = renderSkillsPage();

      expect(await screen.findByRole('heading', { level: 4, name: 'Power BI' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'React' })).not.toBeInTheDocument();
      firstRender.unmount();

      // 2. Neither domain nor targetRole indicates Data Analyst -> defaults to MERN
      useAuth.mockReturnValue({
        user: { _id: 'user-4', name: 'Default Fallback', targetRole: 'Software Engineer' },
      });
      const { rerender } = render(
        <MemoryRouter initialEntries={['/skills']}>
          <ToastProvider>
            <Skills />
          </ToastProvider>
        </MemoryRouter>
      );

      expect(await screen.findByRole('heading', { level: 4, name: 'React' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'Power BI' })).not.toBeInTheDocument();
      const callsBeforeSwitch = API.get.mock.calls.length;

      // 3. Rerender with changed user.domain -> triggers GET /skills again
      useAuth.mockReturnValue({
        user: { _id: 'user-4', name: 'Default Fallback', domain: 'data_analyst' },
      });
      rerender(
        <MemoryRouter initialEntries={['/skills']}>
          <ToastProvider>
            <Skills />
          </ToastProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(API.get).toHaveBeenCalledTimes(callsBeforeSwitch + 1);
      });
      expect(await screen.findByRole('heading', { level: 4, name: 'Power BI' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'React' })).not.toBeInTheDocument();
    });
  });

  // ── Phase 3: Filter controls ───────────────────────────────────────────────
  describe('Phase 3: Filter controls', () => {
    it('filters skills below 40% on Needs Attention click and toggles back to all skills', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: MERN_SKILLS_DATA } });

      renderSkillsPage();
      await screen.findByRole('heading', { level: 4, name: 'React' });

      const needsBtn = screen.getByRole('button', { name: /Needs Attention/i });
      fireEvent.click(needsBtn);

      expect(screen.getByRole('heading', { level: 4, name: 'Node.js' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'HTML' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'CSS' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'React' })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'Express.js' })).not.toBeInTheDocument();

      // Clicking again restores all skills
      fireEvent.click(needsBtn);
      expect(screen.getByRole('heading', { level: 4, name: 'React' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'Express.js' })).toBeInTheDocument();
    });

    it('shows Great Job state and Show All Skills button when no skills need attention', async () => {
      API.get.mockResolvedValue({
        data: {
          success: true,
          data: {
            React: MERN_SKILLS_DATA.React,
            JavaScript: MERN_SKILLS_DATA.JavaScript,
          },
        },
      });

      renderSkillsPage();
      await screen.findByRole('heading', { level: 4, name: 'React' });

      fireEvent.click(screen.getByRole('button', { name: /Needs Attention/i }));

      expect(screen.getByText('Great Job!')).toBeInTheDocument();
      expect(
        screen.getByText(/All your skills are currently at 40% or higher/i)
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Show All Skills' }));

      expect(screen.getByRole('heading', { level: 4, name: 'React' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'JavaScript' })).toBeInTheDocument();
    });

    it('filters to Core only skills and restores all skills on second click', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: MERN_SKILLS_DATA } });

      renderSkillsPage();
      await screen.findByRole('heading', { level: 4, name: 'React' });

      const coreBtn = screen.getByRole('button', { name: /Core only/i });
      fireEvent.click(coreBtn);

      expect(screen.getByRole('heading', { level: 4, name: 'React' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'Node.js' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'HTML' })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { level: 4, name: 'CSS' })).not.toBeInTheDocument();

      fireEvent.click(coreBtn);
      expect(screen.getByRole('heading', { level: 4, name: 'HTML' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4, name: 'CSS' })).toBeInTheDocument();
    });
  });

  // ── Phase 4: Self-rating modal and API mutations ───────────────────────────
  describe('Phase 4: Self-rating modal and API mutations', () => {
    it('preselects Intermediate for Not Set, existing Beginner/Advanced ratings, and closes on Cancel or Close', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: MERN_SKILLS_DATA } });

      renderSkillsPage();
      await screen.findByRole('heading', { level: 4, name: 'HTML' });

      // Not Set -> defaults to Intermediate; Cancel dismisses without API call
      fireEvent.click(
        screen.getByRole('button', { name: 'Update self-rating for HTML. Currently Not Set' })
      );
      let dialog = screen.getByRole('dialog');
      expect(within(dialog).getByRole('radio', { name: 'Intermediate' })).toBeChecked();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(API.post).not.toHaveBeenCalled();

      // Beginner preselected; Close rating dialog dismisses without API call
      fireEvent.click(
        screen.getByRole('button', { name: 'Update self-rating for Node.js. Currently Beginner' })
      );
      dialog = screen.getByRole('dialog');
      expect(within(dialog).getByRole('radio', { name: 'Beginner' })).toBeChecked();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close rating dialog' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(API.post).not.toHaveBeenCalled();

      // Advanced preselected
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Update self-rating for JavaScript. Currently Advanced',
        })
      );
      dialog = screen.getByRole('dialog');
      expect(within(dialog).getByRole('radio', { name: 'Advanced' })).toBeChecked();
    });

    it('submits updated rating via POST /skills/self-rating, shows toast, closes modal, and refreshes skills', async () => {
      const updatedReact = {
        ...MERN_SKILLS_DATA.React,
        calculatedLevel: 90,
        selfRating: 'Advanced',
      };

      API.get
        .mockResolvedValueOnce({ data: { success: true, data: { React: MERN_SKILLS_DATA.React } } })
        .mockResolvedValueOnce({ data: { success: true, data: { React: updatedReact } } });
      API.post.mockResolvedValueOnce({ data: { success: true } });

      renderSkillsPage();
      await screen.findByRole('heading', { level: 4, name: 'React' });

      fireEvent.click(
        screen.getByRole('button', { name: 'Update self-rating for React. Currently Intermediate' })
      );
      const dialog = screen.getByRole('dialog');

      fireEvent.click(within(dialog).getByRole('radio', { name: 'Advanced' }));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save Rating' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/skills/self-rating', {
          skillName: 'React',
          rating: 'Advanced',
        });
      });

      expect(await screen.findByText('Updated self-rating for React')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await waitFor(() => {
        expect(API.get).toHaveBeenCalledTimes(2);
      });
      expect(await screen.findByText('90%')).toBeInTheDocument();
    });

    it('displays error toast, keeps modal open, and re-enables Save Rating when POST fails', async () => {
      API.get.mockResolvedValueOnce({
        data: { success: true, data: { React: MERN_SKILLS_DATA.React } },
      });
      API.post.mockRejectedValueOnce({
        response: { data: { message: 'Could not save self-rating' } },
      });

      renderSkillsPage();
      await screen.findByRole('heading', { level: 4, name: 'React' });

      fireEvent.click(
        screen.getByRole('button', { name: 'Update self-rating for React. Currently Intermediate' })
      );
      const dialog = screen.getByRole('dialog');

      fireEvent.click(within(dialog).getByRole('radio', { name: 'Advanced' }));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save Rating' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not save self-rating');
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      await waitFor(() => {
        expect(within(dialog).getByRole('button', { name: 'Save Rating' })).toBeEnabled();
      });
      expect(screen.queryByText('Updated self-rating for React')).not.toBeInTheDocument();
      expect(API.get).toHaveBeenCalledTimes(1);
    });

    it('opens Self Rating modal via Next Step Calibrate JavaScript (MERN) and Calibrate SQL (Data Analyst) and submits updates', async () => {
      API.get.mockResolvedValue({
        data: {
          success: true,
          data: {
            ...MERN_SKILLS_DATA,
            CSS: { ...MERN_SKILLS_DATA.CSS, calculatedLevel: 50 },
            JavaScript: { ...MERN_SKILLS_DATA.JavaScript, calculatedLevel: 15, selfRating: 'Not Set' },
          },
        },
      });
      API.post.mockResolvedValue({ data: { success: true } });

      const mernView = renderSkillsPage();
      const jsCalibrateBtn = await screen.findByRole('button', { name: /Calibrate JavaScript/i });
      fireEvent.click(jsCalibrateBtn);

      const jsDialog = screen.getByRole('dialog');
      expect(within(jsDialog).getByText('Update Rating for JavaScript')).toBeInTheDocument();
      expect(within(jsDialog).getByRole('radio', { name: 'Intermediate' })).toBeChecked();

      fireEvent.click(within(jsDialog).getByRole('radio', { name: 'Advanced' }));
      fireEvent.click(within(jsDialog).getByRole('button', { name: 'Save Rating' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/skills/self-rating', {
          skillName: 'JavaScript',
          rating: 'Advanced',
        });
      });
      mernView.unmount();

      // Switch to Data Analyst with SQL as lowest skill
      useAuth.mockReturnValue({
        user: { _id: 'user-2', name: 'Analyst', domain: 'data_analyst', targetRole: 'Data Analyst' },
      });
      API.get.mockResolvedValue({
        data: {
          success: true,
          data: {
            ...ANALYST_SKILLS_DATA,
            SQL: { ...ANALYST_SKILLS_DATA.SQL, calculatedLevel: 20, selfRating: 'Beginner' },
          },
        },
      });

      renderSkillsPage();
      const sqlCalibrateBtn = await screen.findByRole('button', { name: /Calibrate SQL/i });
      fireEvent.click(sqlCalibrateBtn);

      const sqlDialog = screen.getByRole('dialog');
      expect(within(sqlDialog).getByText('Update Rating for SQL')).toBeInTheDocument();
      expect(within(sqlDialog).getByRole('radio', { name: 'Beginner' })).toBeChecked();

      // Verify Escape closes modal cleanly
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      // Re-open and save
      fireEvent.click(screen.getByRole('button', { name: /Calibrate SQL/i }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('radio', { name: 'Advanced' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save Rating' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/skills/self-rating', {
          skillName: 'SQL',
          rating: 'Advanced',
        });
      });
    });
  });
});
