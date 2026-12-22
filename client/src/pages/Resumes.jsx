import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import API from '../api/axios';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import NetworkErrorState from '../components/common/NetworkErrorState';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  FileText,
  FolderOpen,
  ShieldCheck,
  History,
  Upload,
  Link2,
  ExternalLink,
  Download,
  Eye,
  Star,
  Edit2,
  Trash2,
  X,
  Copy,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Search,
  MoreVertical,
  ArrowRight,
  BarChart3,
  TrendingUp,
  Lightbulb,
  Trophy,
  Loader2,
  Plus,
} from 'lucide-react';

const RESUME_DOMAINS = [
  { key: 'mern', label: 'MERN Developer', badgeClass: 'bg-sky-50 text-[#0284C7] border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30' },
  { key: 'data_analyst', label: 'Data Analyst', badgeClass: 'bg-teal-50 text-[#0f766e] border-teal-200/80 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30' },
  { key: 'general', label: 'General', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
];

const JD_PRESETS = [
  {
    label: 'MERN Full-Stack',
    jobTitle: 'Software Engineer – Full Stack (MERN)',
    jobDescription:
      'Build scalable web applications using React, Node.js, Express, MongoDB, JavaScript, TypeScript, REST API, Tailwind CSS, JWT security, Jest testing, and Git.',
  },
  {
    label: 'Backend SDE-1',
    jobTitle: 'SDE-1 Backend Engineer',
    jobDescription:
      'Design high-throughput microservices with Node.js, Express, MongoDB, Redis caching, Docker, System Design, DSA, JWT/CSRF protection, and automated CI/CD.',
  },
  {
    label: 'Data Analyst / BI',
    jobTitle: 'Business Intelligence & Data Analyst',
    jobDescription:
      'Analyze large datasets using SQL, Window Functions, Python, pandas, Power BI, DAX, Excel, Statistics, A/B Testing, Cohort Analysis, ETL, and Data Cleaning.',
  },
];

const QUICK_TIPS = [
  'Include relevant keywords from job descriptions',
  'Highlight your projects and measurable achievements',
  'Keep your resume concise and single-column',
  'Maintain one active default resume per domain',
];

const MAX_PDF_BYTES = 2 * 1024 * 1024;

const getDomainMeta = (key) =>
  RESUME_DOMAINS.find((d) => d.key === key) || RESUME_DOMAINS[0];

const formatFileSize = (bytes = 0) => {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatRelativeDate = (dateInput) => {
  if (!dateInput) return 'Recently added';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return 'Recently added';
  const diffDays = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (diffDays <= 0) return 'Updated today';
  if (diffDays === 1) return 'Updated 1 day ago';
  if (diffDays < 7) return `Updated ${diffDays} days ago`;
  const weeks = Math.floor(diffDays / 7);
  if (weeks === 1) return 'Updated 1 week ago';
  if (weeks < 5) return `Updated ${weeks} weeks ago`;
  return `Updated ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
};

const CompatibilityRing = ({ score = 0, size = 124 }) => {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const ringColor =
    clamped >= 80 ? '#10B981' : clamped >= 60 ? '#0EA5E9' : '#F59E0B';

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-100 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
          {clamped}%
        </span>
        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
          Avg. Compatibility
        </span>
      </div>
    </div>
  );
};

const AnalyticsChartTooltip = ({ active, payload, isDark }) => {
  if (!active || !payload || !payload.length) return null;
  const point = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
        borderColor: isDark ? '#334155' : '#E2E8F0',
      }}
      className="px-3 py-2 rounded-xl border shadow-lg text-xs space-y-0.5"
    >
      <p className="font-bold text-slate-900 dark:text-white">{point.score}% Compatibility</p>
      <p className="text-slate-500 dark:text-slate-400 text-[11px]">{point.resumeTitle}</p>
      <p className="text-[#0284C7] dark:text-sky-400 text-[11px]">{point.label}</p>
    </div>
  );
};

const Resumes = () => {
  const toast = useToast();
  const { user } = useAuth();
  const { theme } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)')?.matches);

  const defaultUserDomain =
    user?.domain === 'data_analyst' || user?.targetRole === 'Data Analyst'
      ? 'data_analyst'
      : 'mern';

  const requestedTab = searchParams.get('tab');
  const [activeSection, setActiveSection] = useState(
    requestedTab === 'checker' || requestedTab === 'history' ? requestedTab : 'vault'
  ); // 'vault' | 'checker' | 'history'
  const [resumes, setResumes] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [analyticsSummary, setAnalyticsSummary] = useState({
    totalResumes: 0,
    analyzedCount: 0,
    avgCompatibility: 0,
    improvementDelta: 0,
    trend: [],
  });
  const [analyticsDays, setAnalyticsDays] = useState(90);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [domainFilter, setDomainFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [openMenuId, setOpenMenuId] = useState(null);

  // Modal & Confirm state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingResume, setEditingResume] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyFileId, setBusyFileId] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  const [formData, setFormData] = useState({
    title: '',
    domain: defaultUserDomain,
    storageType: 'pdf',
    fileUrl: '',
    fileName: '',
    dataBase64: '',
    versionLabel: 'v1',
    targetRole: '',
    tags: '',
    notes: '',
    isDefault: true,
  });

  // ATS Checker state
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [activeAnalysis, setActiveAnalysis] = useState(null);

  const fetchAnalyses = async (days = analyticsDays) => {
    try {
      const res = await API.get(`/resumes/analyses?days=${days}`);
      if (res?.data?.success) {
        const list = res.data.data || [];
        setAnalyses(list);
        if (res.data.summary) setAnalyticsSummary(res.data.summary);
        if (!activeAnalysis && list.length > 0) {
          setActiveAnalysis(list[0]);
        }
      }
    } catch {
      // Optional enrichment: do not block core Resume Vault rendering
    }
  };

  const fetchResumes = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const res = await API.get('/resumes');
      if (res.data.success) {
        const list = res.data.data || [];
        setResumes(list);
        if (list.length > 0 && !list.some((r) => r._id === selectedResumeId)) {
          const preferred =
            list.find((r) => r.domain === defaultUserDomain && r.isDefault) || list[0];
          setSelectedResumeId(preferred._id);
        }
        fetchAnalyses(analyticsDays);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch Resume Vault';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResumes();
  }, []);

  const handleOpenAddModal = () => {
    setEditingResume(null);
    setFormErrors({});
    const targetDomain = domainFilter !== 'all' ? domainFilter : defaultUserDomain;
    const domainHasDefault = resumes.some((r) => r.domain === targetDomain && r.isDefault);
    setFormData({
      title: '',
      domain: targetDomain,
      storageType: 'pdf',
      fileUrl: '',
      fileName: '',
      dataBase64: '',
      versionLabel: 'v1',
      targetRole: getDomainMeta(targetDomain).label,
      tags: '',
      notes: '',
      isDefault: !domainHasDefault,
    });
    setIsModalOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      handleOpenAddModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  const handleOpenEditModal = (resume) => {
    setOpenMenuId(null);
    setEditingResume(resume);
    setFormErrors({});
    setFormData({
      title: resume.title || '',
      domain: resume.domain || 'mern',
      storageType: resume.storageType || 'pdf',
      fileUrl: resume.fileUrl || '',
      fileName: resume.fileName || '',
      dataBase64: '',
      versionLabel: resume.versionLabel || 'v1',
      targetRole: resume.targetRole || '',
      tags: Array.isArray(resume.tags) ? resume.tags.join(', ') : '',
      notes: resume.notes || '',
      isDefault: Boolean(resume.isDefault),
    });
    setIsModalOpen(true);
  };

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setFormErrors((prev) => ({ ...prev, file: 'Only PDF files (.pdf) are allowed' }));
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setFormErrors((prev) => ({ ...prev, file: 'PDF must be 2 MB or smaller' }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const inferredTitle = file.name.replace(/\.pdf$/i, '');
      setFormErrors((prev) => ({ ...prev, file: '' }));
      setFormData((prev) => ({
        ...prev,
        fileName: file.name,
        dataBase64: String(reader.result || ''),
        title: prev.title || inferredTitle,
      }));
    };
    reader.onerror = () => {
      setFormErrors((prev) => ({ ...prev, file: 'Could not read selected PDF file' }));
    };
    reader.readAsDataURL(file);
  };

  const validateForm = () => {
    const errs = {};
    if (!formData.title.trim()) errs.title = 'Resume title is required';

    if (formData.storageType === 'link') {
      if (!formData.fileUrl.trim() || !/^https?:\/\//i.test(formData.fileUrl.trim())) {
        errs.fileUrl = 'Enter a valid URL starting with http:// or https://';
      }
    } else if (!editingResume && !formData.dataBase64) {
      errs.file = 'Please select a PDF file (max 2 MB)';
    } else if (editingResume?.storageType === 'link' && !formData.dataBase64) {
      errs.file = 'Please select a PDF file when switching from an external link';
    }

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      const payload = {
        title: formData.title.trim(),
        domain: formData.domain,
        storageType: formData.storageType,
        versionLabel: formData.versionLabel.trim() || 'v1',
        targetRole: formData.targetRole.trim(),
        tags: formData.tags,
        notes: formData.notes,
        isDefault: formData.isDefault,
      };

      if (formData.storageType === 'link') {
        payload.fileUrl = formData.fileUrl.trim();
      } else if (formData.dataBase64) {
        payload.dataBase64 = formData.dataBase64;
        payload.fileName = formData.fileName || `${payload.title}.pdf`;
      }

      if (editingResume) {
        await API.put(`/resumes/${editingResume._id}`, payload);
        toast.success('Resume updated!');
      } else {
        await API.post('/resumes', payload);
        toast.success('Resume added to vault!');
      }

      setIsModalOpen(false);
      await fetchResumes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save resume');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetDefault = async (resume) => {
    setOpenMenuId(null);
    try {
      await API.patch(`/resumes/${resume._id}/default`);
      toast.success(`Set "${resume.title}" as default!`);
      await fetchResumes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to set default resume');
    }
  };

  const handleDelete = async (id) => {
    try {
      setIsSubmitting(true);
      await API.delete(`/resumes/${id}`);
      toast.success('Resume deleted from vault!');
      setDeleteConfirmId(null);
      if (activeAnalysis?.resumeId === id) {
        setActiveAnalysis(null);
      }
      await fetchResumes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete resume');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenPdf = async (resume, download = false) => {
    try {
      setBusyFileId(resume._id);
      const res = await API.get(
        `/resumes/${resume._id}/file${download ? '?download=true' : ''}`,
        { responseType: 'blob' }
      );
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const blobUrl = window.URL.createObjectURL(blob);

      if (download) {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.setAttribute('download', resume.fileName || `${resume.title}.pdf`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
      } else {
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
        window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
      }
    } catch {
      toast.error('Unable to load PDF file');
    } finally {
      setBusyFileId(null);
    }
  };

  const handleCopyUrl = async (url) => {
    setOpenMenuId(null);
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Resume URL copied!');
    } catch {
      toast.info(url);
    }
  };

  const handleOpenCheckerForResume = (resume) => {
    setOpenMenuId(null);
    if (resume) {
      setSelectedResumeId(resume._id);
      if (!jobTitle) setJobTitle(resume.targetRole || '');
    }
    setActiveSection('checker');
  };

  const handleRunAnalysis = async (e) => {
    e.preventDefault();
    if (!selectedResumeId) {
      toast.error('Please upload or select a resume first');
      return;
    }

    try {
      setAnalyzing(true);
      const res = await API.post(`/resumes/${selectedResumeId}/analyze`, {
        jobTitle: jobTitle.trim(),
        jobDescription: jobDescription.trim(),
      });
      if (res.data?.success) {
        setActiveAnalysis(res.data.data);
        toast.success(res.data.message || 'ATS compatibility analysis complete!');
        await fetchResumes();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to analyze resume');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDeleteAnalysis = async (analysisId) => {
    try {
      await API.delete(`/resumes/analyses/${analysisId}`);
      toast.success('Analysis removed from history!');
      if (activeAnalysis?._id === analysisId) {
        setActiveAnalysis(null);
      }
      await fetchResumes();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove analysis');
    }
  };

  const filteredResumes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resumes.filter((r) => {
      if (domainFilter !== 'all' && r.domain !== domainFilter) return false;
      if (!q) return true;
      const hay = `${r.title} ${r.targetRole || ''} ${r.notes || ''} ${(r.tags || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [resumes, domainFilter, search]);

  const mernResumes = resumes.filter((r) => r.domain === 'mern');
  const analystResumes = resumes.filter((r) => r.domain === 'data_analyst');
  const generalResumes = resumes.filter((r) => r.domain === 'general');

  const computedSummary = useMemo(() => {
    const totalResumes = resumes.length;
    if (analyses.length === 0) {
      const scored = resumes.filter((r) => typeof r.latestAtsScore === 'number');
      const avg =
        scored.length > 0
          ? Math.round(scored.reduce((s, r) => s + r.latestAtsScore, 0) / scored.length)
          : 0;
      return {
        totalResumes,
        analyzedCount: scored.length,
        avgCompatibility: avg,
        improvementDelta: 0,
        trend: [],
      };
    }
    return {
      ...analyticsSummary,
      totalResumes,
    };
  }, [resumes, analyses, analyticsSummary]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-50/95 via-white to-cyan-50/80 dark:from-[#0F1B33] dark:via-[#131B2E] dark:to-[#0C192E] border border-sky-200/80 dark:border-slate-800 p-6 sm:p-7 shadow-[0_6px_24px_-12px_rgba(14,165,233,0.18)] ct-app-card-enter">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-sky-300/20 dark:bg-sky-500/10 blur-3xl ct-blob-drift"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="w-12 h-12 rounded-2xl bg-white/95 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/30 flex items-center justify-center text-[#0284C7] dark:text-sky-400 shadow-xs shrink-0">
              <FileText className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Resume Vault
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Manage, analyze and improve your resumes — all in one place.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start lg:self-center">
            <div className="hidden sm:flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white/85 dark:bg-slate-900/70 border border-sky-200/70 dark:border-slate-800 shadow-2xs">
              <div className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="text-xs">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  {resumes.length} Vault {resumes.length === 1 ? 'Resume' : 'Resumes'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {computedSummary.analyzedCount} ATS Checked
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section Switcher Pills (single balanced row on mobile) */}
      <div className="flex items-center sm:flex-wrap gap-2 sm:gap-2.5 overflow-x-auto ct-no-scrollbar pb-0.5 sm:pb-0">
        {[
          { key: 'vault', label: 'My Resumes', icon: FolderOpen },
          { key: 'checker', label: 'ATS Checker', icon: ShieldCheck },
          {
            key: 'history',
            label: `Analysis History${analyses.length > 0 ? ` (${analyses.length})` : ''}`,
            icon: History,
          },
        ].map(({ key, label, icon: Icon }) => {
          const active = activeSection === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSection(key)}
              className={`inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                active
                  ? 'bg-[#0369A1] border-[#0369A1] text-white shadow-xs shadow-sky-600/20'
                  : 'bg-white dark:bg-[#131B2E] border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-200 hover:bg-sky-50/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Loading & Error Handling */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : loadError ? (
        <NetworkErrorState
          title="Could not load Resume Vault"
          message={loadError}
          onRetry={fetchResumes}
        />
      ) : activeSection === 'vault' ? (
        <div key="section-vault" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start ct-section-enter">
          {/* ── Left Column: My Resumes + Resume Analytics ── */}
          <div className="xl:col-span-8 space-y-6">
            {/* My Resumes Panel */}
            <section className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                {/* Panel Header */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                      <FolderOpen className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        My Resumes
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Your uploaded resumes and their status
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenAddModal}
                    className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 rounded-full text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-xs shadow-sky-500/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Resume</span>
                  </button>
                </div>

                {/* Domain Filter Tabs (single swipeable row on mobile) + Search */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 pt-1">
                  <div className="flex items-center lg:flex-wrap gap-1.5 overflow-x-auto ct-no-scrollbar pb-0.5 lg:pb-0">
                    {[
                      { key: 'all', label: `All (${resumes.length})` },
                      { key: 'mern', label: `MERN Developer (${mernResumes.length})` },
                      { key: 'data_analyst', label: `Data Analyst (${analystResumes.length})` },
                      { key: 'general', label: `General (${generalResumes.length})` },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setDomainFilter(tab.key)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                          domainFilter === tab.key
                            ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white shadow-2xs'
                            : 'bg-slate-50/80 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full lg:w-56">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Search className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search resumes, roles, tags..."
                      className="w-full bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white focus:border-[#0EA5E9] outline-none"
                    />
                  </div>
                </div>

                {/* Resume Cards Grid */}
                {resumes.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="Your Resume Vault is empty"
                    hint="Upload tailored PDF resumes or save Google Drive / Overleaf links organized by MERN Developer, Data Analyst, or General domains."
                    actionLabel="Add First Resume"
                    onAction={handleOpenAddModal}
                  />
                ) : filteredResumes.length === 0 ? (
                  <EmptyState
                    icon={Search}
                    title="No matching resumes found"
                    hint="Try clearing your search or switching domain filters."
                    actionLabel="Show All Resumes"
                    onAction={() => {
                      setDomainFilter('all');
                      setSearch('');
                    }}
                  />
                ) : (
                  <div
                    className={`grid grid-cols-1 gap-4 ${
                      filteredResumes.length === 1 ||
                      filteredResumes.length === 2 ||
                      filteredResumes.length === 4
                        ? 'md:grid-cols-2'
                        : 'md:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {filteredResumes.map((resume) => {
                      const domainMeta = getDomainMeta(resume.domain);
                      const isPdf = resume.storageType === 'pdf';
                      const isBusy = busyFileId === resume._id;
                      const menuOpen = openMenuId === resume._id;

                      return (
                        <article
                          key={resume._id}
                          className={`relative rounded-2xl border p-4 flex flex-col justify-between space-y-3.5 transition-all ct-card-hover ${
                            resume.isDefault
                              ? 'bg-sky-50/25 dark:bg-sky-500/10 border-[#0EA5E9]/60 dark:border-sky-500/50 shadow-xs'
                              : 'bg-white dark:bg-slate-900/60 border-slate-200/85 dark:border-slate-800 hover:border-sky-200'
                          }`}
                        >
                          {/* Top Row: Default/Version Badge + Three-Dot Actions */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {resume.isDefault ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/30">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Default</span>
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30">
                                  {resume.versionLabel || 'Alternative'}
                                </span>
                              )}

                              {typeof resume.latestAtsScore === 'number' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                  {resume.latestAtsScore}% Match
                                </span>
                              )}
                            </div>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setOpenMenuId(menuOpen ? null : resume._id)}
                                aria-label={`Actions for ${resume.title}`}
                                className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {menuOpen && (
                                <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-20 ct-panel-reveal">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenCheckerForResume(resume)}
                                    className="w-full px-3 py-1.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#0EA5E9]" />
                                    <span>Run ATS Check</span>
                                  </button>
                                  {!resume.isDefault && (
                                    <button
                                      type="button"
                                      onClick={() => handleSetDefault(resume)}
                                      className="w-full px-3 py-1.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                    >
                                      <Star className="w-3.5 h-3.5 text-amber-500" />
                                      <span>Set Default</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditModal(resume)}
                                    aria-label={`Edit resume ${resume.title}`}
                                    className="w-full px-3 py-1.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                                    <span>Edit Resume</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setDeleteConfirmId(resume._id);
                                    }}
                                    aria-label={`Delete resume ${resume.title}`}
                                    className="w-full px-3 py-1.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Document Illustration + Meta */}
                          <div className="text-center space-y-2 pt-1">
                            <div className="mx-auto w-12 h-14 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 flex flex-col items-center justify-center relative shadow-2xs">
                              <FileText className="w-6 h-6 text-slate-400 dark:text-slate-500" />
                              <span
                                className={`-mt-2 px-1.5 py-0.2 rounded text-[9px] font-extrabold tracking-wide text-white ${
                                  isPdf ? 'bg-rose-500' : 'bg-[#0284C7]'
                                }`}
                              >
                                {isPdf ? 'PDF' : 'LINK'}
                              </span>
                            </div>

                            <div className="space-y-0.5">
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                                {resume.title}
                              </h3>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {formatRelativeDate(resume.updatedAt)} •{' '}
                                {isPdf ? formatFileSize(resume.fileSize) : domainMeta.label}
                              </p>
                            </div>

                            {/* Tags (up to 3) */}
                            {resume.tags?.length > 0 && (
                              <div className="flex flex-wrap justify-center gap-1 pt-1">
                                {resume.tags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Bottom Action Buttons (Preview / Download or Open / Copy) */}
                          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            {isPdf ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdf(resume, false)}
                                  disabled={isBusy}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-sky-50 text-slate-700 hover:text-[#0284C7] dark:bg-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Preview</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenPdf(resume, true)}
                                  disabled={isBusy}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-sky-50 text-slate-700 hover:text-[#0284C7] dark:bg-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download</span>
                                </button>
                              </>
                            ) : (
                              <>
                                <a
                                  href={resume.fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-sky-50 text-slate-700 hover:text-[#0284C7] dark:bg-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>Open Link</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleCopyUrl(resume.fileUrl)}
                                  aria-label={`Copy URL for ${resume.title}`}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-sky-50 text-slate-700 hover:text-[#0284C7] dark:bg-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 transition-colors cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy Link</span>
                                </button>
                              </>
                            )}
                          </div>
                        </article>
                      );
                    })}
                    {filteredResumes.length === 1 && (
                      <button
                        type="button"
                        onClick={handleOpenAddModal}
                        className="min-h-[210px] rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-sky-300 dark:hover:border-sky-500/50 bg-slate-50/40 dark:bg-slate-900/30 hover:bg-sky-50/40 p-5 flex flex-col items-center justify-center text-center gap-2 transition-colors cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-full bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
                          <Plus className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Add Another Version
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[180px]">
                          Store role-specific PDFs or external links for targeted applications
                        </p>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Resume Analytics */}
            <section className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Resume Analytics
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Track your resume compatibility over time
                    </p>
                  </div>
                </div>

                <select
                  value={analyticsDays}
                  onChange={(e) => {
                    const nextDays = Number(e.target.value);
                    setAnalyticsDays(nextDays);
                    fetchAnalyses(nextDays);
                  }}
                  aria-label="Analytics timeframe"
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none cursor-pointer self-start sm:self-auto"
                >
                  <option value={90}>Last 3 Months</option>
                  <option value={180}>Last 6 Months</option>
                </select>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                {/* Donut + 3 Mini Metrics */}
                <div className="lg:col-span-6 flex flex-wrap sm:flex-nowrap items-center justify-center sm:justify-start gap-4 sm:gap-5">
                  <CompatibilityRing score={computedSummary.avgCompatibility} />

                  <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full flex-1 min-w-0">
                    <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3 text-center space-y-1">
                      <FileText className="w-4 h-4 text-[#0284C7] mx-auto" />
                      <p className="text-lg font-extrabold text-slate-900 dark:text-white leading-none">
                        {computedSummary.totalResumes}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Resumes</p>
                    </div>

                    <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3 text-center space-y-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
                      <p className="text-lg font-extrabold text-slate-900 dark:text-white leading-none">
                        {computedSummary.analyzedCount}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Analyzed</p>
                    </div>

                    <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3 text-center space-y-1">
                      <TrendingUp className="w-4 h-4 text-emerald-600 mx-auto" />
                      <p className="text-lg font-extrabold text-slate-900 dark:text-white leading-none">
                        {computedSummary.improvementDelta > 0
                          ? `+${computedSummary.improvementDelta}%`
                          : `${computedSummary.improvementDelta}%`}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Improvement</p>
                    </div>
                  </div>
                </div>

                {/* Trend Chart */}
                <div className="lg:col-span-6 h-40">
                  {computedSummary.trend.length > 0 ? (
                    <ResponsiveContainer width="100%" height={160} minWidth={0}>
                      <AreaChart
                        data={computedSummary.trend}
                        margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="resumeAtsGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke={isDark ? '#1E293B' : '#F1F5F9'}
                        />
                        <XAxis
                          dataKey="label"
                          stroke={isDark ? '#94A3B8' : '#64748B'}
                          fontSize={11}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          ticks={[0, 25, 50, 75, 100]}
                          stroke={isDark ? '#94A3B8' : '#64748B'}
                          fontSize={11}
                          tickLine={false}
                        />
                        <Tooltip content={<AnalyticsChartTooltip isDark={isDark} />} />
                        <Area
                          type="monotone"
                          dataKey="score"
                          stroke="#0284C7"
                          strokeWidth={2.5}
                          fill="url(#resumeAtsGrad)"
                          dot={{ r: 4, fill: '#0284C7', strokeWidth: 2, stroke: '#FFFFFF' }}
                          activeDot={{ r: 6 }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-center p-4">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        No ATS checks logged yet
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveSection('checker')}
                        className="mt-2 px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-[#0284C7] hover:bg-sky-100 cursor-pointer"
                      >
                        Run First Check →
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* ── Right Column: Compact ATS Resume Checker + Quick Tips ── */}
          <div className="xl:col-span-4 space-y-6">
            {/* Featured Dark Azure ATS Resume Checker Card */}
            <aside className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F172A] via-[#0B2347] to-[#0E3A6E] text-white p-5 sm:p-6 shadow-md space-y-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -bottom-10 w-40 h-40 rounded-full bg-sky-400/20 blur-2xl"
              />

              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white leading-snug">
                      ATS Resume Checker
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                      Check how well your resume performs against a job description.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('checker')}
                  aria-label="Open ATS Checker"
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Interactive Launch Zone */}
              <button
                type="button"
                onClick={() => setActiveSection('checker')}
                className="relative z-10 w-full rounded-2xl border border-dashed border-sky-300/35 bg-white/5 hover:bg-white/10 px-4 py-4 text-center space-y-1 transition-colors cursor-pointer"
              >
                <Upload className="w-6 h-6 text-sky-300 mx-auto mb-1" />
                <p className="text-xs sm:text-sm font-bold text-white">
                  Select Resume &amp; Add Job Description
                </p>
                <p className="text-[11px] text-slate-300">
                  Get detailed keyword matching &amp; suggestions
                </p>
              </button>

              <div className="relative z-10 flex items-end justify-between gap-3 pt-1">
                <ul className="space-y-1.5 text-xs text-slate-200">
                  {['Keyword Matching', 'Resume Quality', 'Improvement Tips'].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => setActiveSection('checker')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-sm transition-colors cursor-pointer shrink-0"
                >
                  <span>Start Analysis</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </aside>

            {/* Quick Tips */}
            <aside className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 flex items-center justify-center">
                      <Lightbulb className="w-4 h-4" />
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Quick Tips
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveSection('checker')}
                    className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>ATS Check</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <ul className="space-y-2.5">
                  {QUICK_TIPS.map((tip) => (
                    <li
                      key={tip}
                      className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-sky-50/90 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/30 p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-100/90 dark:bg-amber-500/20 text-amber-600 flex items-center justify-center shrink-0">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {computedSummary.avgCompatibility >= 75
                        ? "You're on track!"
                        : 'Boost your ATS match'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {computedSummary.analyzedCount > 0
                        ? `Current avg. compatibility is ${computedSummary.avgCompatibility}%.`
                        : 'Run an ATS check to score keyword coverage.'}
                    </p>
                  </div>
                </div>
                <BarChart3 className="w-5 h-5 text-[#0EA5E9] shrink-0" />
              </div>
            </aside>

            {/* Recent ATS Checks */}
            <aside className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
                    <History className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Recent ATS Checks
                  </h2>
                </div>
                {analyses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('history')}
                    className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>View All</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {analyses.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                  No compatibility checks run yet. Use the ATS Checker above to benchmark keyword coverage.
                </p>
              ) : (
                <div className="space-y-2">
                  {analyses.slice(0, 3).map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => {
                        setActiveAnalysis(item);
                        setSelectedResumeId(item.resumeId);
                        setActiveSection('checker');
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 hover:bg-sky-50/70 dark:hover:bg-sky-500/10 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.resumeTitle}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {item.jobTitle}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          item.overallScore >= 75
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                            : 'bg-sky-50 text-[#0284C7] border border-sky-200/80'
                        }`}
                      >
                        {item.overallScore}%
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </div>
      ) : activeSection === 'checker' ? (
        /* ── Dedicated ATS Resume Checker Workspace ── */
        <div key="section-checker" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start ct-section-enter">
          {/* Left Form */}
          <form
            onSubmit={handleRunAnalysis}
            className="lg:col-span-5 bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-5"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#0284C7]" />
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Run ATS Resume Check
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Compare a vault resume against your target job description
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-sky-50 text-[#0284C7] hover:bg-sky-100 border border-sky-200/80 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Upload</span>
              </button>
            </div>

            <div>
              <label
                htmlFor="ats-resume-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
              >
                Select Resume *
              </label>
              <select
                id="ats-resume-select"
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
              >
                {resumes.length === 0 && <option value="">No resumes in vault</option>}
                {resumes.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.title} ({getDomainMeta(r.domain).label})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ats-job-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
              >
                Target Job Title
              </label>
              <input
                id="ats-job-title"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Software Engineer – Full Stack (MERN)"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label
                  htmlFor="ats-job-description"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider"
                >
                  Job Description (Optional)
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  {JD_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setJobTitle(preset.jobTitle);
                        setJobDescription(preset.jobDescription);
                      }}
                      className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 hover:bg-sky-100 border border-sky-200/80 cursor-pointer"
                    >
                      Use {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                id="ats-job-description"
                rows={6}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste a job description here (or leave empty to benchmark against your target domain core skills)..."
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={analyzing || resumes.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing Resume...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Analyze Compatibility</span>
                </>
              )}
            </button>
          </form>

          {/* Right Analysis Breakdown */}
          <div className="lg:col-span-7 bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-6">
            {activeAnalysis ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-4">
                    <CompatibilityRing score={activeAnalysis.overallScore} size={104} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/80">
                          {activeAnalysis.extractionMode === 'pdf_text'
                            ? 'PDF Text Parsed'
                            : 'Metadata + Tags'}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {activeAnalysis.keywordSource === 'job_description'
                            ? 'JD Matched'
                            : 'Domain Benchmark'}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1.5">
                        {activeAnalysis.resumeTitle}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Role checked: {activeAnalysis.jobTitle}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3 Sub-scores */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {[
                    { label: 'Keyword Matching (50%)', value: activeAnalysis.keywordScore, color: 'bg-[#0284C7]' },
                    { label: 'ATS Structure (25%)', value: activeAnalysis.qualityScore, color: 'bg-emerald-500' },
                    { label: 'Impact & Metrics (25%)', value: activeAnalysis.impactScore, color: 'bg-amber-500' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
                        <span className="text-slate-900 dark:text-white font-bold">{item.value}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.color}`}
                          style={{ width: `${Math.min(100, item.value)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Matched vs Missing Keywords */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-500/10 p-4 space-y-2.5">
                    <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                      Matched Keywords ({activeAnalysis.matchedKeywords?.length || 0})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {(activeAnalysis.matchedKeywords || []).length > 0 ? (
                        activeAnalysis.matchedKeywords.map((kw) => (
                          <span
                            key={kw}
                            className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80"
                          >
                            {kw}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-500">No direct keyword matches yet</span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-amber-200/70 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-500/10 p-4 space-y-2.5">
                    <h4 className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                      Missing Keywords ({activeAnalysis.missingKeywords?.length || 0})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {(activeAnalysis.missingKeywords || []).length > 0 ? (
                        activeAnalysis.missingKeywords.map((kw) => (
                          <span
                            key={kw}
                            className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 border border-amber-200/80"
                          >
                            {kw}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-emerald-700 font-medium">
                          All target keywords covered!
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quality Checks & Suggestions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Quality Checks
                    </h4>
                    <ul className="space-y-2">
                      {(activeAnalysis.qualityChecks || []).map((qc) => (
                        <li
                          key={qc.label}
                          className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                        >
                          {qc.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">{qc.label}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{qc.detail}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Improvement Suggestions
                    </h4>
                    <ul className="space-y-2">
                      {(activeAnalysis.suggestions || []).map((tip, idx) => (
                        <li
                          key={idx}
                          className="p-3 rounded-xl bg-sky-50/70 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/20 text-xs text-slate-700 dark:text-slate-200 leading-relaxed"
                        >
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-12 text-center space-y-2">
                <ShieldCheck className="w-10 h-10 text-[#0EA5E9] mx-auto" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Ready to analyze your resume
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Choose a resume on the left and paste a target job description (or pick a quick preset) to inspect keyword match, structure quality, and improvement tips.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ── Analysis History Tab ── */
        <div key="section-history" className="bg-white/95 dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs space-y-5 ct-section-enter">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                ATS Analysis History
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect past compatibility checks or re-open any report
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('checker')}
              className="px-4 py-2 rounded-full text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white cursor-pointer"
            >
              + New ATS Check
            </button>
          </div>

          {analyses.length === 0 ? (
            <EmptyState
              icon={History}
              title="No ATS analyses recorded yet"
              hint="Run an ATS compatibility check on any vault resume to start tracking keyword match improvements."
              actionLabel="Go to ATS Checker"
              onAction={() => setActiveSection('checker')}
            />
          ) : (
            <div className="space-y-3">
              {analyses.map((item) => (
                <div
                  key={item._id}
                  className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80">
                        {item.overallScore}% Compatibility
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.resumeTitle}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Target: <strong className="text-slate-700 dark:text-slate-200">{item.jobTitle}</strong> •{' '}
                      Matched {item.matchedKeywords?.length || 0} /{' '}
                      {(item.matchedKeywords?.length || 0) + (item.missingKeywords?.length || 0)} keywords •{' '}
                      {new Date(item.analyzedAt || item.createdAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAnalysis(item);
                        setSelectedResumeId(item.resumeId);
                        setActiveSection('checker');
                      }}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#0284C7] hover:bg-sky-50 cursor-pointer"
                    >
                      View Report
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnalysis(item._id)}
                      aria-label={`Delete analysis for ${item.resumeTitle}`}
                      className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Resume Modal */}
      {isModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resume-modal-title"
            className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
          >
            <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg shadow-xl p-5 sm:p-6 space-y-4 ct-modal-pop max-h-[90dvh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#0EA5E9]" />
                  <h3
                    id="resume-modal-title"
                    className="text-lg font-bold text-slate-900 dark:text-white"
                  >
                    {editingResume ? 'Edit Vault Resume' : 'Add Resume to Vault'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  aria-label="Close resume modal"
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/80">
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, storageType: 'pdf' }));
                      setFormErrors((prev) => ({ ...prev, fileUrl: '' }));
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      formData.storageType === 'pdf'
                        ? 'bg-white dark:bg-[#131B2E] text-[#0284C7] shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormData((prev) => ({ ...prev, storageType: 'link' }));
                      setFormErrors((prev) => ({ ...prev, file: '' }));
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      formData.storageType === 'link'
                        ? 'bg-white dark:bg-[#131B2E] text-[#0284C7] shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>External Link</span>
                  </button>
                </div>

                {formData.storageType === 'pdf' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      PDF Document (Max 2 MB) {editingResume?.storageType === 'pdf' ? '(Optional replace)' : '*'}
                    </label>
                    <label className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl border border-dashed border-sky-300 dark:border-sky-700 bg-sky-50/50 dark:bg-sky-500/10 hover:bg-sky-50 transition-colors cursor-pointer text-center">
                      <Upload className="w-5 h-5 text-[#0284C7]" />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {formData.fileName || 'Choose a PDF file from your device'}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Application/PDF up to 2 MB
                      </span>
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={handleFilePick}
                        aria-label="Upload PDF file"
                        className="sr-only"
                      />
                    </label>
                    {formErrors.file && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.file}</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Resume Link URL *
                    </label>
                    <input
                      type="url"
                      value={formData.fileUrl}
                      onChange={(e) => {
                        setFormData({ ...formData, fileUrl: e.target.value });
                        if (formErrors.fileUrl) setFormErrors({ ...formErrors, fileUrl: '' });
                      }}
                      placeholder="https://drive.google.com/file/..."
                      className={`w-full bg-slate-50 dark:bg-slate-900 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none ${
                        formErrors.fileUrl
                          ? 'border-rose-400'
                          : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                      }`}
                    />
                    {formErrors.fileUrl && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.fileUrl}</p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Resume Title *
                    </label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => {
                        setFormData({ ...formData, title: e.target.value });
                        if (formErrors.title) setFormErrors({ ...formErrors, title: '' });
                      }}
                      placeholder="e.g. MERN Full-Stack Resume v2"
                      className={`w-full bg-slate-50 dark:bg-slate-900 border rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none ${
                        formErrors.title
                          ? 'border-rose-400'
                          : 'border-slate-200 dark:border-slate-700 focus:border-[#0EA5E9]'
                      }`}
                    />
                    {formErrors.title && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.title}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Applying Domain *
                    </label>
                    <select
                      value={formData.domain}
                      onChange={(e) => setFormData({ ...formData, domain: e.target.value })}
                      aria-label="Applying domain"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
                    >
                      {RESUME_DOMAINS.map((d) => (
                        <option key={d.key} value={d.key}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Version Tag
                    </label>
                    <input
                      type="text"
                      value={formData.versionLabel}
                      onChange={(e) => setFormData({ ...formData, versionLabel: e.target.value })}
                      placeholder="e.g. v2, 2026 Master"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Target Role
                    </label>
                    <input
                      type="text"
                      value={formData.targetRole}
                      onChange={(e) => setFormData({ ...formData, targetRole: e.target.value })}
                      placeholder="e.g. SDE Intern / Data Analyst"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Highlight Tags (Comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formData.tags}
                    onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                    placeholder="React, Node.js, SQL, Docker"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Tailored projects, keywords highlighted, or companies targeted..."
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#0EA5E9] outline-none resize-none"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isDefault}
                    onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-[#0EA5E9] focus:ring-[#0EA5E9]"
                  />
                  <span>Set as default resume for {getDomainMeta(formData.domain).label}</span>
                </label>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? 'Saving...' : editingResume ? 'Save Changes' : 'Save to Vault'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmId)}
        title="Delete Resume?"
        message="Delete this resume from your vault? Linked job applications will stay intact."
        confirmLabel="Delete"
        isDestructive={true}
        loading={isSubmitting}
        onConfirm={() => handleDelete(deleteConfirmId)}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};

export default Resumes;
