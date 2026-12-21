import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Resumes from './Resumes';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';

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

const renderResumesPage = (initialEntries = ['/resumes']) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <Routes>
          <Route path="/resumes" element={<Resumes />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
  );

const SAMPLE_RESUMES = [
  {
    _id: 'res-1',
    title: 'MERN Full-Stack Master v2',
    domain: 'mern',
    storageType: 'pdf',
    fileName: 'mern_master_v2.pdf',
    fileSize: 245760,
    versionLabel: 'v2',
    targetRole: 'MERN Developer',
    tags: ['React', 'Node.js'],
    notes: 'Tailored for product startups',
    isDefault: true,
    latestAtsScore: 88,
  },
  {
    _id: 'res-2',
    title: 'Data Analyst SQL Portfolio CV',
    domain: 'data_analyst',
    storageType: 'link',
    fileUrl: 'https://drive.google.com/file/d/analyst-cv',
    versionLabel: 'v1',
    targetRole: 'Data Analyst',
    tags: ['SQL', 'Power BI'],
    notes: 'BI projects highlighted',
    isDefault: true,
    latestAtsScore: null,
  },
  {
    _id: 'res-3',
    title: 'General Campus Resume',
    domain: 'general',
    storageType: 'link',
    fileUrl: 'https://drive.google.com/file/d/general-cv',
    versionLabel: 'v3',
    targetRole: 'Software Engineer',
    tags: ['DSA'],
    notes: '',
    isDefault: false,
    latestAtsScore: null,
  },
];

const SAMPLE_ANALYSES = [
  {
    _id: 'ana-1',
    resumeId: 'res-1',
    resumeTitle: 'MERN Full-Stack Master v2',
    domain: 'mern',
    jobTitle: 'Full Stack Software Engineer',
    extractionMode: 'pdf_text',
    keywordSource: 'job_description',
    overallScore: 88,
    keywordScore: 85,
    qualityScore: 100,
    impactScore: 80,
    matchedKeywords: ['React', 'Node.js', 'MongoDB'],
    missingKeywords: ['Docker'],
    qualityChecks: [
      { label: 'Contact & Portfolio Links', passed: true, detail: 'GitHub detected.' },
    ],
    suggestions: ['Add missing priority keywords to your skills/projects bullets: Docker.'],
    analyzedAt: '2026-12-18T00:00:00.000Z',
  },
];

const SAMPLE_SUMMARY = {
  totalResumes: 3,
  analyzedCount: 1,
  totalRuns: 1,
  avgCompatibility: 88,
  improvementDelta: 12,
  trend: [
    {
      _id: 'ana-1',
      date: '2026-12-18T00:00:00.000Z',
      label: 'Dec 18',
      score: 88,
      resumeTitle: 'MERN Full-Stack Master v2',
      jobTitle: 'Full Stack Software Engineer',
    },
  ],
};

describe('Resumes page (Resume Vault & ATS Checker)', () => {
  const OriginalResizeObserver = globalThis.ResizeObserver;

  beforeEach(() => {
    vi.resetAllMocks();
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
    useAuth.mockReturnValue({
      user: { _id: 'user-1', name: 'Test User', domain: 'mern', targetRole: 'MERN Developer' },
    });
    useTheme.mockReturnValue({ theme: 'light' });
  });

  afterEach(() => {
    globalThis.ResizeObserver = OriginalResizeObserver;
  });

  it('renders loading skeletons, handles API error + Retry, and renders empty state', async () => {
    API.get
      .mockRejectedValueOnce({ response: { data: { message: 'Vault service down' } } })
      .mockResolvedValueOnce({ data: { success: true, data: [] } })
      .mockResolvedValueOnce({ data: { success: true, summary: { totalResumes: 0, analyzedCount: 0, avgCompatibility: 0, improvementDelta: 0, trend: [] }, data: [] } });

    renderResumesPage();

    expect(await screen.findByText('Could not load Resume Vault')).toBeInTheDocument();
    expect(screen.getAllByText('Vault service down').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Your Resume Vault is empty')).toBeInTheDocument();
  });

  it('filters by domain tabs and search query client-side and renders analytics summary', async () => {
    API.get.mockImplementation((url) => {
      if (url === '/resumes') {
        return Promise.resolve({ data: { success: true, data: SAMPLE_RESUMES } });
      }
      if (url.startsWith('/resumes/analyses')) {
        return Promise.resolve({
          data: { success: true, summary: SAMPLE_SUMMARY, data: SAMPLE_ANALYSES },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });

    renderResumesPage();

    expect(await screen.findByRole('heading', { name: 'MERN Full-Stack Master v2' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Data Analyst SQL Portfolio CV' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'General Campus Resume' })).toBeInTheDocument();
    expect((await screen.findAllByText('88%')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('+12%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Data Analyst \(1\)/i }));
    expect(screen.getByRole('heading', { name: 'Data Analyst SQL Portfolio CV' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'MERN Full-Stack Master v2' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /All \(3\)/i }));
    fireEvent.change(screen.getByPlaceholderText('Search resumes, roles, tags...'), {
      target: { value: 'Startup' },
    });
    expect(screen.getByRole('heading', { name: 'MERN Full-Stack Master v2' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Data Analyst SQL Portfolio CV' })).not.toBeInTheDocument();
  });

  it('validates and creates an external-link resume for Data Analyst via POST /resumes', async () => {
    const newResume = {
      _id: 'res-new',
      title: 'BI & SQL Specialist CV',
      domain: 'data_analyst',
      storageType: 'link',
      fileUrl: 'https://drive.google.com/file/d/new-da',
      versionLabel: 'v2',
      targetRole: 'Data Analyst',
      tags: ['SQL', 'Tableau'],
      notes: '',
      isDefault: true,
    };

    API.get.mockImplementation((url) => {
      if (url === '/resumes') {
        const calls = API.get.mock.calls.filter(([u]) => u === '/resumes').length;
        return Promise.resolve({ data: { success: true, data: calls <= 1 ? [] : [newResume] } });
      }
      if (url.startsWith('/resumes/analyses')) {
        return Promise.resolve({
          data: { success: true, summary: { totalResumes: 0, analyzedCount: 0, avgCompatibility: 0, improvementDelta: 0, trend: [] }, data: [] },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    API.post.mockResolvedValueOnce({ data: { success: true, data: newResume } });

    renderResumesPage();
    await screen.findByText('Your Resume Vault is empty');

    fireEvent.click(screen.getByRole('button', { name: 'Add First Resume' }));
    const dialog = screen.getByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'External Link' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save to Vault' }));

    expect(await within(dialog).findByText('Resume title is required')).toBeInTheDocument();
    expect(
      within(dialog).getByText('Enter a valid URL starting with http:// or https://')
    ).toBeInTheDocument();
    expect(API.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByPlaceholderText('https://drive.google.com/file/...'), {
      target: { value: 'https://drive.google.com/file/d/new-da' },
    });
    fireEvent.change(within(dialog).getByPlaceholderText('e.g. MERN Full-Stack Resume v2'), {
      target: { value: 'BI & SQL Specialist CV' },
    });
    fireEvent.change(within(dialog).getByLabelText('Applying domain'), {
      target: { value: 'data_analyst' },
    });
    fireEvent.change(within(dialog).getByPlaceholderText('React, Node.js, SQL, Docker'), {
      target: { value: 'SQL, Tableau' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Save to Vault' }));

    await waitFor(() => {
      expect(API.post).toHaveBeenCalledWith(
        '/resumes',
        expect.objectContaining({
          title: 'BI & SQL Specialist CV',
          domain: 'data_analyst',
          storageType: 'link',
          fileUrl: 'https://drive.google.com/file/d/new-da',
          tags: 'SQL, Tableau',
        })
      );
    });

    expect(await screen.findByText('Resume added to vault!')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'BI & SQL Specialist CV' })).toBeInTheDocument();
  });

  it('supports Set Default (PATCH), Edit (PUT), PDF Preview (GET /file), and Delete confirmation', async () => {
    API.get.mockImplementation((url) => {
      if (url === '/resumes') {
        return Promise.resolve({ data: { success: true, data: SAMPLE_RESUMES } });
      }
      if (url.startsWith('/resumes/analyses')) {
        return Promise.resolve({
          data: { success: true, summary: SAMPLE_SUMMARY, data: SAMPLE_ANALYSES },
        });
      }
      if (url === '/resumes/res-1/file') {
        return Promise.resolve({ data: new Blob(['%PDF-1.4'], { type: 'application/pdf' }) });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    API.patch.mockResolvedValueOnce({ data: { success: true } });
    API.put.mockResolvedValueOnce({ data: { success: true } });
    API.delete.mockResolvedValueOnce({ data: { success: true } });

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-pdf');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    try {
      renderResumesPage();
      await screen.findByRole('heading', { name: 'General Campus Resume' });

      // 1. Set Default on General Campus Resume (res-3) via card actions menu
      fireEvent.click(screen.getByRole('button', { name: 'Actions for General Campus Resume' }));
      fireEvent.click(screen.getByRole('button', { name: 'Set Default' }));
      await waitFor(() => {
        expect(API.patch).toHaveBeenCalledWith('/resumes/res-3/default');
      });

      // 2. Preview PDF triggers GET /resumes/res-1/file blob & window.open
      fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith('/resumes/res-1/file', { responseType: 'blob' });
      });
      expect(openSpy).toHaveBeenCalledWith('blob:mock-pdf', '_blank', 'noopener,noreferrer');

      // 3. Edit resume via card actions menu
      fireEvent.click(screen.getByRole('button', { name: 'Actions for MERN Full-Stack Master v2' }));
      fireEvent.click(screen.getByRole('button', { name: 'Edit resume MERN Full-Stack Master v2' }));
      const editDialog = screen.getByRole('dialog');
      fireEvent.change(within(editDialog).getByPlaceholderText('e.g. MERN Full-Stack Resume v2'), {
        target: { value: 'MERN Full-Stack Master v3' },
      });
      fireEvent.click(within(editDialog).getByRole('button', { name: 'Save Changes' }));
      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(
          '/resumes/res-1',
          expect.objectContaining({ title: 'MERN Full-Stack Master v3' })
        );
      });

      // 4. Delete resume via card actions menu & ConfirmDialog
      fireEvent.click(screen.getByRole('button', { name: 'Actions for General Campus Resume' }));
      fireEvent.click(screen.getByRole('button', { name: 'Delete resume General Campus Resume' }));
      const confirmDialog = screen.getByRole('dialog');
      fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(API.delete).toHaveBeenCalledWith('/resumes/res-3');
      });
      expect(await screen.findByText('Resume deleted from vault!')).toBeInTheDocument();
    } finally {
      createUrlSpy.mockRestore();
      revokeUrlSpy.mockRestore();
      openSpy.mockRestore();
    }
  });

  it('runs ATS Resume Checker analysis, renders breakdown, and manages Analysis History', async () => {
    const newAnalysis = {
      _id: 'ana-2',
      resumeId: 'res-1',
      resumeTitle: 'MERN Full-Stack Master v2',
      domain: 'mern',
      jobTitle: 'SDE-1 Backend Engineer',
      extractionMode: 'pdf_text',
      keywordSource: 'job_description',
      overallScore: 92,
      keywordScore: 90,
      qualityScore: 100,
      impactScore: 88,
      matchedKeywords: ['Node.js', 'Express', 'MongoDB', 'Redis'],
      missingKeywords: ['Kubernetes'],
      qualityChecks: [
        { label: 'Contact & Portfolio Links', passed: true, detail: 'GitHub detected.' },
      ],
      suggestions: ['Add missing priority keywords to your skills/projects bullets: Kubernetes.'],
      analyzedAt: '2026-12-20T00:00:00.000Z',
    };

    API.get.mockImplementation((url) => {
      if (url === '/resumes') {
        return Promise.resolve({ data: { success: true, data: SAMPLE_RESUMES } });
      }
      if (url.startsWith('/resumes/analyses')) {
        return Promise.resolve({
          data: { success: true, summary: SAMPLE_SUMMARY, data: [newAnalysis] },
        });
      }
      return Promise.reject(new Error(`Unexpected GET ${url}`));
    });
    API.post.mockResolvedValueOnce({
      data: { success: true, message: 'ATS compatibility score: 92%', data: newAnalysis },
    });
    API.delete.mockResolvedValueOnce({ data: { success: true } });

    renderResumesPage();
    await screen.findByRole('heading', { name: 'MERN Full-Stack Master v2' });

    // Launch ATS Checker via Start Analysis button on featured dark card
    fireEvent.click(screen.getByRole('button', { name: /Start Analysis/i }));
    expect(await screen.findByRole('heading', { name: 'Run ATS Resume Check' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Use Backend SDE-1' }));
    fireEvent.click(screen.getByRole('button', { name: /Analyze Compatibility/i }));

    await waitFor(() => {
      expect(API.post).toHaveBeenCalledWith(
        '/resumes/res-1/analyze',
        expect.objectContaining({
          jobTitle: 'SDE-1 Backend Engineer',
        })
      );
    });

    expect(await screen.findByText('92%')).toBeInTheDocument();
    expect(screen.getByText('Kubernetes')).toBeInTheDocument();
    expect(screen.getByText('Add missing priority keywords to your skills/projects bullets: Kubernetes.')).toBeInTheDocument();

    // Switch to Analysis History & delete entry
    fireEvent.click(screen.getByRole('button', { name: /Analysis History/i }));
    expect(await screen.findByRole('heading', { name: 'ATS Analysis History' })).toBeInTheDocument();
    expect(screen.getByText('92% Compatibility')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete analysis for MERN Full-Stack Master v2' }));
    await waitFor(() => {
      expect(API.delete).toHaveBeenCalledWith('/resumes/analyses/ana-2');
    });
  });
});
