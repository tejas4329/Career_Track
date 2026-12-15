import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Projects from './Projects';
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

const renderProjectsPage = (initialEntries = ['/projects']) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <Projects />
      </ToastProvider>
    </MemoryRouter>
  );

const MERN_PROJECTS = [
  {
    _id: 'proj-1',
    name: 'CareerTrack Platform',
    description: 'Full-stack placement preparation platform.',
    technologies: ['React', 'Node.js', 'MongoDB'],
    checklist: ['deployed', 'auth'],
    status: 'In Progress',
    githubUrl: 'https://github.com/test/careertrack',
    liveUrl: 'https://careertrack.example.com',
  },
  {
    _id: 'proj-2',
    name: 'Legacy CLI Tool',
    description: 'Created before checklist field existed.',
    technologies: ['Node.js'],
    status: 'Completed',
    githubUrl: 'https://github.com/test/legacy-cli',
    liveUrl: '',
  },
  {
    _id: 'proj-3',
    name: 'Chat Architecture Spec',
    description: 'WebSocket messaging design.',
    technologies: ['Socket.io'],
    checklist: [],
    status: 'Planning',
    githubUrl: '',
    liveUrl: '',
  },
];

describe('Projects page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: { _id: 'user-1', name: 'Test User', domain: 'mern', targetRole: 'MERN Developer' },
    });
  });

  // ── Phase 1: Rendering and checklist display ───────────────────────────────
  describe('Phase 1: Rendering and checklist display', () => {
    it('renders loading skeletons while fetching projects', () => {
      API.get.mockReturnValue(new Promise(() => {}));

      const { container } = renderProjectsPage();

      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
      expect(API.get).toHaveBeenCalledWith('/projects?');
    });

    it('renders NetworkErrorState on API failure and retries on button click', async () => {
      API.get
        .mockRejectedValueOnce({ response: { data: { message: 'Server unavailable' } } })
        .mockResolvedValueOnce({ data: { success: true, data: [MERN_PROJECTS[0]] } });

      renderProjectsPage();

      expect(await screen.findByText('Could not load projects')).toBeInTheDocument();
      expect(screen.getAllByText('Server unavailable').length).toBeGreaterThan(0);

      fireEvent.click(screen.getByRole('button', { name: /retry/i }));

      expect(await screen.findByText('CareerTrack Platform')).toBeInTheDocument();
      expect(API.get).toHaveBeenCalledTimes(2);
    });

    it('renders friendly EmptyState when no projects exist', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [] } });

      renderProjectsPage();

      expect(await screen.findByText('No projects added yet')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add First Project' })).toBeInTheDocument();
    });

    it('renders project list, metrics bar, checklist progress, and legacy project fallback', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: MERN_PROJECTS } });

      renderProjectsPage();

      expect(await screen.findByText('CareerTrack Platform')).toBeInTheDocument();
      expect(screen.getByText('Legacy CLI Tool')).toBeInTheDocument();
      expect(screen.getByText('Chat Architecture Spec')).toBeInTheDocument();

      // Metrics bar counts (scoped to the metrics grid because status names also appear in filter options and badges)
      const metricsBar = screen.getByText('Total Projects').parentElement.parentElement;
      expect(within(metricsBar).getByText('Total Projects').parentElement).toHaveTextContent('3');
      expect(within(metricsBar).getByText('Completed').parentElement).toHaveTextContent('1');
      expect(within(metricsBar).getByText('In Progress').parentElement).toHaveTextContent('1');
      expect(within(metricsBar).getByText('Planning').parentElement).toHaveTextContent('1');

      // Checklist counts: CareerTrack (2/4), Legacy without checklist field (0/4), Planning (0/4)
      expect(screen.getByText('2/4 done')).toBeInTheDocument();
      expect(screen.getAllByText('0/4 done')).toHaveLength(2);
    });

    it('renders MERN checklist items in the add modal for mern domain', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [] } });

      renderProjectsPage();
      await screen.findByText('No projects added yet');

      fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
      const dialog = screen.getByRole('dialog');

      expect(within(dialog).getByText('MERN Developer Checklist')).toBeInTheDocument();
      for (const item of ['deployed', 'auth', 'database', 'tests']) {
        expect(
          within(dialog).getByRole('checkbox', { name: new RegExp(`^${item}$`, 'i') })
        ).not.toBeChecked();
      }
    });

    it('renders Data Analyst checklist items when user.domain is data_analyst', async () => {
      useAuth.mockReturnValue({
        user: { _id: 'user-2', name: 'Analyst User', domain: 'data_analyst' },
      });
      API.get.mockResolvedValue({ data: { success: true, data: [] } });

      renderProjectsPage();
      await screen.findByText('No projects added yet');

      fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
      const dialog = screen.getByRole('dialog');

      expect(within(dialog).getByText('Data Analyst Checklist')).toBeInTheDocument();
      for (const item of [
        'data cleaning',
        'visualizations',
        'insights summary',
        'published link',
      ]) {
        expect(
          within(dialog).getByRole('checkbox', { name: new RegExp(`^${item}$`, 'i') })
        ).toBeInTheDocument();
      }
    });

    it('falls back to Data Analyst checklist when domain is missing and targetRole is Data Analyst', async () => {
      useAuth.mockReturnValue({
        user: { _id: 'user-3', name: 'Legacy Analyst', targetRole: 'Data Analyst' },
      });
      API.get.mockResolvedValue({ data: { success: true, data: [] } });

      renderProjectsPage();
      await screen.findByText('No projects added yet');

      fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
      const dialog = screen.getByRole('dialog');

      expect(within(dialog).getByText('Data Analyst Checklist')).toBeInTheDocument();
      expect(
        within(dialog).getByRole('checkbox', { name: /^published link$/i })
      ).toBeInTheDocument();
    });
  });

  // ── Phase 2: Checklist interactions ──────────────────────────────────────
  describe('Phase 2: Checklist interactions', () => {
    it('creates a project with selected checklist items and refetches list', async () => {
      const createdProject = {
        _id: 'proj-new',
        name: 'Task Tracker API',
        description: 'Express REST backend',
        technologies: ['Node.js', 'Express'],
        checklist: ['deployed', 'tests'],
        status: 'Completed',
        githubUrl: 'https://github.com/test/task-api',
        liveUrl: 'https://task-api.example.com',
      };

      API.get
        .mockResolvedValueOnce({ data: { success: true, data: [] } })
        .mockResolvedValueOnce({ data: { success: true, data: [createdProject] } });
      API.post.mockResolvedValueOnce({ data: { success: true, data: createdProject } });

      renderProjectsPage();
      await screen.findByText('No projects added yet');

      fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.change(within(dialog).getByPlaceholderText('e.g. AI-Powered Placement Prep App'), {
        target: { value: 'Task Tracker API' },
      });
      fireEvent.change(
        within(dialog).getByPlaceholderText('Key features, architecture, and impact of the project...'),
        { target: { value: 'Express REST backend' } }
      );
      fireEvent.change(within(dialog).getByPlaceholderText('React, Node.js, MongoDB'), {
        target: { value: 'Node.js, Express' },
      });
      fireEvent.change(within(dialog).getByRole('combobox'), {
        target: { value: 'Completed' },
      });
      fireEvent.change(within(dialog).getByPlaceholderText('https://github.com/...'), {
        target: { value: 'https://github.com/test/task-api' },
      });
      fireEvent.change(within(dialog).getByPlaceholderText('https://myproject.vercel.app'), {
        target: { value: 'https://task-api.example.com' },
      });

      fireEvent.click(within(dialog).getByRole('checkbox', { name: /^deployed$/i }));
      fireEvent.click(within(dialog).getByRole('checkbox', { name: /^tests$/i }));

      fireEvent.click(within(dialog).getByRole('button', { name: 'Add Project' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith(
          '/projects',
          expect.objectContaining({
            name: 'Task Tracker API',
            description: 'Express REST backend',
            technologies: ['Node.js', 'Express'],
            checklist: ['deployed', 'tests'],
            status: 'Completed',
            githubUrl: 'https://github.com/test/task-api',
            liveUrl: 'https://task-api.example.com',
          })
        );
      });

      expect(await screen.findByText('Task Tracker API')).toBeInTheDocument();
      expect(screen.getByText('2/4 done')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('preselects existing checklist items on edit and toggles items before PUT', async () => {
      const updatedProject = {
        ...MERN_PROJECTS[0],
        checklist: ['deployed', 'database'],
      };

      API.get
        .mockResolvedValueOnce({ data: { success: true, data: [MERN_PROJECTS[0]] } })
        .mockResolvedValueOnce({ data: { success: true, data: [updatedProject] } });
      API.put.mockResolvedValueOnce({ data: { success: true, data: updatedProject } });

      renderProjectsPage();
      await screen.findByText('CareerTrack Platform');

      fireEvent.click(screen.getByRole('button', { name: 'Edit project CareerTrack Platform' }));
      const dialog = screen.getByRole('dialog');

      const deployedBox = within(dialog).getByRole('checkbox', { name: /^deployed$/i });
      const authBox = within(dialog).getByRole('checkbox', { name: /^auth$/i });
      const databaseBox = within(dialog).getByRole('checkbox', { name: /^database$/i });
      const testsBox = within(dialog).getByRole('checkbox', { name: /^tests$/i });

      expect(deployedBox).toBeChecked();
      expect(authBox).toBeChecked();
      expect(databaseBox).not.toBeChecked();
      expect(testsBox).not.toBeChecked();

      // Uncheck 'auth' and check 'database'
      fireEvent.click(authBox);
      fireEvent.click(databaseBox);

      expect(authBox).not.toBeChecked();
      expect(databaseBox).toBeChecked();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(
          '/projects/proj-1',
          expect.objectContaining({
            name: 'CareerTrack Platform',
            checklist: ['deployed', 'database'],
          })
        );
      });
    });

    it('allows clearing all checklist items and sends checklist: [] in PUT request', async () => {
      const clearedProject = { ...MERN_PROJECTS[0], checklist: [] };

      API.get
        .mockResolvedValueOnce({ data: { success: true, data: [MERN_PROJECTS[0]] } })
        .mockResolvedValueOnce({ data: { success: true, data: [clearedProject] } });
      API.put.mockResolvedValueOnce({ data: { success: true, data: clearedProject } });

      renderProjectsPage();
      await screen.findByText('CareerTrack Platform');

      fireEvent.click(screen.getByRole('button', { name: 'Edit project CareerTrack Platform' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.click(within(dialog).getByRole('checkbox', { name: /^deployed$/i }));
      fireEvent.click(within(dialog).getByRole('checkbox', { name: /^auth$/i }));
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(
          '/projects/proj-1',
          expect.objectContaining({
            checklist: [],
          })
        );
      });

      expect(await screen.findByText('0/4 done')).toBeInTheDocument();
    });
  });

  // ── Phase 3: Validation, filtering, and delete confirmation ──────────────
  describe('Phase 3: Validation, filtering, and delete confirmation', () => {
    it('enforces client-side validation for missing title and non-http(s) URLs without calling API', async () => {
      API.get.mockResolvedValue({ data: { success: true, data: [] } });

      renderProjectsPage();
      await screen.findByText('No projects added yet');

      fireEvent.click(screen.getByRole('button', { name: 'Add project' }));
      const dialog = screen.getByRole('dialog');

      fireEvent.change(within(dialog).getByPlaceholderText('https://github.com/...'), {
        target: { value: 'ftp://github.com/user/repo' },
      });
      fireEvent.change(within(dialog).getByPlaceholderText('https://myproject.vercel.app'), {
        target: { value: 'ftp://demo.example.com' },
      });

      fireEvent.click(within(dialog).getByRole('button', { name: 'Add Project' }));

      expect(await within(dialog).findByText('Project title is required')).toBeInTheDocument();
      expect(
        within(dialog).getByText('GitHub URL must start with http:// or https://')
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText('Demo URL must start with http:// or https://')
      ).toBeInTheDocument();
      expect(API.post).not.toHaveBeenCalled();
    });

    it('requests filtered projects when search or status filters change and supports clearing filters', async () => {
      API.get.mockImplementation(async (url) => {
        if (url.includes('search=nonexistent')) {
          return { data: { success: true, data: [] } };
        }
        return { data: { success: true, data: MERN_PROJECTS } };
      });

      renderProjectsPage();
      await screen.findByText('CareerTrack Platform');

      fireEvent.change(
        screen.getByRole('textbox', { name: 'Search projects by title, stack, or description' }),
        { target: { value: 'CareerTrack' } }
      );
      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith('/projects?search=CareerTrack');
      });

      fireEvent.change(screen.getByRole('combobox', { name: 'Filter projects by status' }), {
        target: { value: 'Completed' },
      });
      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith('/projects?search=CareerTrack&status=Completed');
      });

      fireEvent.change(
        screen.getByRole('textbox', { name: 'Search projects by title, stack, or description' }),
        { target: { value: 'nonexistent' } }
      );
      expect(await screen.findByText('No matching projects found')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
      await waitFor(() => {
        expect(API.get).toHaveBeenLastCalledWith('/projects?');
      });
    });

    it('deletes a project after confirmation in ConfirmDialog and refreshes list', async () => {
      API.get
        .mockResolvedValueOnce({ data: { success: true, data: [MERN_PROJECTS[0]] } })
        .mockResolvedValueOnce({ data: { success: true, data: [] } });
      API.delete.mockResolvedValueOnce({ data: { success: true } });

      renderProjectsPage();
      await screen.findByText('CareerTrack Platform');

      fireEvent.click(screen.getByRole('button', { name: 'Delete project CareerTrack Platform' }));

      const confirmDialog = screen.getByRole('dialog');
      expect(within(confirmDialog).getByText('Delete Project?')).toBeInTheDocument();

      // ConfirmDialog renders default confirmText ('Delete') because Projects passes confirmLabel
      fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(API.delete).toHaveBeenCalledWith('/projects/proj-1');
      });

      expect(await screen.findByText('No projects added yet')).toBeInTheDocument();
    });
  });
});
