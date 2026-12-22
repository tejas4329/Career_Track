import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import API from '../api/axios';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import NetworkErrorState from '../components/common/NetworkErrorState';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { getDomain } from '../config/domains';
import {
  Briefcase,
  Plus,
  Search,
  ExternalLink,
  Edit2,
  Trash2,
  X,
  Calendar,
  MapPin,
  ChevronDown,
  ChevronUp,
  Clock,
  Play,
  SlidersHorizontal,
  Bookmark,
  CheckCircle2,
  RotateCcw,
  FileText,
  Send,
  Target,
  LayoutGrid,
  Code2,
  XCircle,
  ArrowRight,
  Award,
} from 'lucide-react';

const APPLICATION_STATUSES = [
  'Saved',
  'Applied',
  'Online Assessment',
  'Interview',
  'Selected',
  'Rejected',
  'Withdrawn',
];

const ROUND_STATUSES = ['Upcoming', 'Completed', 'Cancelled', 'Passed', 'Failed'];
const ROUND_TYPES = ['Technical', 'OA', 'System Design', 'HR', 'Behavioral', 'Other'];

const PIPELINE_STAGES = [
  { key: 'Saved', label: 'Saved' },
  { key: 'Applied', label: 'Applied' },
  { key: 'Online Assessment', label: 'OA' },
  { key: 'Interview', label: 'Interview' },
  { key: 'Selected', label: 'Selected' },
  { key: 'Rejected', label: 'Rejected' },
];

const COMPANY_AVATAR_PALETTES = [
  'bg-gradient-to-br from-[#0EA5E9] to-[#0284C7] text-white shadow-sky-500/20',
  'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-indigo-500/20',
  'bg-gradient-to-br from-slate-800 to-slate-900 text-white shadow-slate-900/20',
  'bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-amber-500/20',
  'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/20',
  'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-rose-500/20',
];

const getCompanyAvatarStyle = (company = '') => {
  const clean = String(company).trim();
  if (!clean) return COMPANY_AVATAR_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) % COMPANY_AVATAR_PALETTES.length;
  }
  return COMPANY_AVATAR_PALETTES[Math.abs(hash) % COMPANY_AVATAR_PALETTES.length];
};

const KpiSparkline = ({ id, strokeColor, fillColor, points = 'M2 24 C14 22, 22 14, 34 17 C46 20, 56 8, 70 6' }) => (
  <svg
    viewBox="0 0 72 30"
    className="w-16 h-8 shrink-0 overflow-visible"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={fillColor} stopOpacity="0.28" />
        <stop offset="100%" stopColor={fillColor} stopOpacity="0.0" />
      </linearGradient>
    </defs>
    <path d={`${points} L70 29 L2 29 Z`} fill={`url(#${id})`} />
    <path
      d={points}
      fill="none"
      stroke={strokeColor}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ApplicationsHeroIllustration = () => (
  <div className="hidden md:flex items-center gap-3 relative select-none" aria-hidden="true">
    <div className="w-40 rounded-2xl bg-white/95 dark:bg-slate-900/90 border border-sky-200/80 dark:border-slate-700/80 shadow-sm p-3 space-y-2 backdrop-blur-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
        </div>
        <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider">Pipeline</span>
      </div>
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-sky-50 dark:bg-sky-500/15 border border-sky-100 dark:border-sky-500/30 flex items-center justify-center text-[#0284C7]">
          <Briefcase className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1 space-y-1">
          <div className="h-1.5 w-16 rounded-full bg-slate-200 dark:bg-slate-700" />
          <div className="h-1.5 w-10 rounded-full bg-slate-100 dark:bg-slate-800" />
        </div>
      </div>
      <div className="flex justify-center pt-0.5">
        <span className="px-4 py-1 rounded-full text-[10px] font-bold bg-gradient-to-r from-[#0EA5E9] to-[#0284C7] text-white shadow-xs shadow-sky-500/25">
          Apply
        </span>
      </div>
    </div>
    <div className="w-9 h-9 rounded-full bg-sky-100/90 dark:bg-sky-500/20 border border-sky-200/80 dark:border-sky-500/30 flex items-center justify-center text-[#0284C7] dark:text-sky-400 shadow-xs -ml-5 -mt-12">
      <Send className="w-4 h-4" />
    </div>
  </div>
);

const Applications = () => {
  const toast = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const domainCfg = getDomain(user?.domain);
  const [applications, setApplications] = useState([]);
  const [preppingRoundId, setPreppingRoundId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Filters & Search
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 180);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [showFilterPanel, setShowFilterPanel] = useState(true);

  // Expanded application IDs for accordion interview rounds
  const [expandedAppIds, setExpandedAppIds] = useState([]);

  // Modals for Application
  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [deleteAppConfirmId, setDeleteAppConfirmId] = useState(null);
  const [appFormErrors, setAppFormErrors] = useState({});

  // Modals for Embedded Interview Round
  const [isRoundModalOpen, setIsRoundModalOpen] = useState(false);
  const [targetAppIdForRound, setTargetAppIdForRound] = useState(null);
  const [editingRound, setEditingRound] = useState(null);
  const [deleteRoundConfirm, setDeleteRoundConfirm] = useState(null); // { appId, roundId }
  const [roundFormErrors, setRoundFormErrors] = useState({});

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Vault Resume Picker state (loaded lazily only when user opens picker)
  const [vaultResumes, setVaultResumes] = useState([]);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [showResumePicker, setShowResumePicker] = useState(false);

  // Form State for Application
  const [appFormData, setAppFormData] = useState({
    company: '',
    role: '',
    jobUrl: '',
    location: '',
    dateApplied: new Date().toISOString().split('T')[0],
    status: 'Applied',
    notes: '',
    resumeId: '',
    resumeTitle: '',
  });

  // Form State for Interview Round
  const [roundFormData, setRoundFormData] = useState({
    roundName: '',
    roundType: 'Technical',
    date: new Date().toISOString().split('T')[0],
    status: 'Upcoming',
    notes: '',
  });

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const params = new URLSearchParams();
      if (debouncedSearch) params.append('search', debouncedSearch);
      if (selectedStatus) params.append('status', selectedStatus);
      if (sort) params.append('sort', sort);

      const res = await API.get(`/applications?${params.toString()}`);
      if (res.data.success) {
        setApplications(res.data.data);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch applications';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    fetchApplications();
  }, [debouncedSearch, selectedStatus, sort]);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      handleOpenAddAppModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  // Toggle expanded accordion for rounds
  const toggleAccordion = (id) => {
    setExpandedAppIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Open Application Add/Edit
  const handleOpenAddAppModal = () => {
    setEditingApp(null);
    setAppFormErrors({});
    setShowResumePicker(false);
    setAppFormData({
      company: '',
      role: '',
      jobUrl: '',
      location: '',
      dateApplied: new Date().toISOString().split('T')[0],
      status: 'Applied',
      notes: '',
      resumeId: '',
      resumeTitle: '',
    });
    setIsAppModalOpen(true);
  };

  const handleOpenEditAppModal = (app) => {
    setEditingApp(app);
    setAppFormErrors({});
    setShowResumePicker(false);
    setAppFormData({
      company: app.company,
      role: app.role,
      jobUrl: app.jobUrl || '',
      location: app.location || '',
      dateApplied:
        app.status !== 'Saved' && app.dateApplied
          ? new Date(app.dateApplied).toISOString().split('T')[0]
          : '',
      status: app.status,
      notes: app.notes || '',
      resumeId: app.resumeId || '',
      resumeTitle: app.resumeTitle || '',
    });
    setIsAppModalOpen(true);
  };

  const handleToggleResumePicker = async () => {
    const nextOpen = !showResumePicker;
    setShowResumePicker(nextOpen);
    if (!nextOpen) return;

    try {
      setVaultLoading(true);
      const res = await API.get('/resumes');
      if (res.data?.success) {
        setVaultResumes(res.data.data || []);
      }
    } catch {
      toast.error('Unable to load Resume Vault');
    } finally {
      setVaultLoading(false);
    }
  };

  const validateAppForm = () => {
    const errors = {};
    if (!appFormData.company.trim()) {
      errors.company = 'Company name is required';
    }
    if (!appFormData.role.trim()) {
      errors.role = 'Role title is required';
    }
    if (appFormData.jobUrl && !/^https?:\/\//i.test(appFormData.jobUrl)) {
      errors.jobUrl = 'Job URL must start with http:// or https://';
    }
    setAppFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAppSubmit = async (e) => {
    e.preventDefault();
    if (!validateAppForm()) return;

    try {
      setIsSubmitting(true);
      const { resumeId, resumeTitle: _resumeTitle, ...restAppFields } = appFormData;
      const payload = {
        ...restAppFields,
        dateApplied: appFormData.status === 'Saved' ? null : appFormData.dateApplied,
        ...(resumeId
          ? { resumeId }
          : editingApp?.resumeId
          ? { resumeId: null }
          : {}),
      };

      if (editingApp) {
        const res = await API.put(`/applications/${editingApp._id}`, payload);
        if (res.data.success) {
          toast.success('Application updated successfully!');
        }
      } else {
        const res = await API.post('/applications', payload);
        if (res.data.success) {
          toast.success('Application added to pipeline!');
        }
      }

      setIsAppModalOpen(false);
      fetchApplications();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save application');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteApp = async (id) => {
    try {
      setIsSubmitting(true);
      const res = await API.delete(`/applications/${id}`);
      if (res.data.success) {
        toast.success('Application deleted!');
        setDeleteAppConfirmId(null);
        fetchApplications();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete application');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Round Add/Edit
  const handleOpenAddRoundModal = (appId) => {
    setTargetAppIdForRound(appId);
    setEditingRound(null);
    setRoundFormErrors({});
    setRoundFormData({
      roundName: '',
      roundType: 'Technical',
      date: new Date().toISOString().split('T')[0],
      status: 'Upcoming',
      notes: '',
    });
    setIsRoundModalOpen(true);
  };

  const handleOpenEditRoundModal = (appId, round) => {
    setTargetAppIdForRound(appId);
    setEditingRound(round);
    setRoundFormErrors({});
    setRoundFormData({
      roundName: round.roundName,
      roundType: round.roundType || 'Technical',
      date: round.date ? new Date(round.date).toISOString().split('T')[0] : '',
      status: round.status,
      notes: round.notes || '',
    });
    setIsRoundModalOpen(true);
  };

  const validateRoundForm = () => {
    const errors = {};
    if (!roundFormData.roundName.trim()) {
      errors.roundName = 'Round name is required';
    }
    setRoundFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRoundSubmit = async (e) => {
    e.preventDefault();
    if (!validateRoundForm()) return;

    try {
      setIsSubmitting(true);
      if (editingRound) {
        const res = await API.put(
          `/applications/${targetAppIdForRound}/rounds/${editingRound._id}`,
          roundFormData
        );
        if (res.data.success) {
          toast.success('Interview round updated!');
        }
      } else {
        const res = await API.post(
          `/applications/${targetAppIdForRound}/rounds`,
          roundFormData
        );
        if (res.data.success) {
          toast.success('Interview round scheduled!');
        }
      }

      setIsRoundModalOpen(false);
      fetchApplications();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save round');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRound = async () => {
    if (!deleteRoundConfirm) return;
    const { appId, roundId } = deleteRoundConfirm;
    try {
      setIsSubmitting(true);
      const res = await API.delete(`/applications/${appId}/rounds/${roundId}`);
      if (res.data.success) {
        toast.success('Interview round removed!');
        setDeleteRoundConfirm(null);
        fetchApplications();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete round');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Pipeline stage counts
  const stageCounts = PIPELINE_STAGES.reduce((acc, stage) => {
    acc[stage.key] = applications.filter((a) => a.status === stage.key).length;
    return acc;
  }, {});

  const hasActiveFilters = Boolean(search || selectedStatus);
  const totalUpcomingRounds = applications.reduce((sum, app) => {
    const appRounds = app.rounds || app.interviewRounds || [];
    const upcomingCount = appRounds.filter((r) => {
      const s = (r.status || '').toLowerCase();
      return s === 'upcoming' || s === 'scheduled';
    }).length;
    return sum + upcomingCount;
  }, 0);

  const [weekCutoffMs] = useState(() => Date.now() - 7 * 24 * 60 * 60 * 1000);

  const recentAppsThisWeek = useMemo(() => {
    return applications.filter((app) => {
      const rawDate = app.dateApplied || app.createdAt;
      if (!rawDate) return false;
      const ms = new Date(rawDate).getTime();
      return !Number.isNaN(ms) && ms >= weekCutoffMs;
    }).length;
  }, [applications, weekCutoffMs]);

  const activeInterviewCount = (stageCounts.Interview || 0) + (stageCounts['Online Assessment'] || 0);

  const quickFilterRows = [
    {
      key: '',
      label: 'All Applications',
      count: applications.length,
      icon: LayoutGrid,
      iconClass: 'bg-sky-100/90 text-[#0284C7] dark:bg-sky-500/15 dark:text-sky-400',
    },
    {
      key: 'Saved',
      label: 'Saved',
      count: stageCounts.Saved || 0,
      icon: Bookmark,
      iconClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    },
    {
      key: 'Applied',
      label: 'Applied',
      count: stageCounts.Applied || 0,
      icon: Send,
      iconClass: 'bg-sky-50 text-[#0284C7] dark:bg-sky-500/15 dark:text-sky-400',
    },
    {
      key: 'Online Assessment',
      label: 'OA',
      count: stageCounts['Online Assessment'] || 0,
      icon: Code2,
      iconClass: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
    },
    {
      key: 'Interview',
      label: 'Interview',
      count: stageCounts.Interview || 0,
      icon: Calendar,
      iconClass: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    },
    {
      key: 'Selected',
      label: 'Selected',
      count: stageCounts.Selected || 0,
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    },
    {
      key: 'Rejected',
      label: 'Rejected',
      count: stageCounts.Rejected || 0,
      icon: XCircle,
      iconClass: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-50/95 via-white to-indigo-50/85 dark:from-[#0F1B33] dark:via-[#131B2E] dark:to-[#111C38] border border-sky-200/80 dark:border-slate-800 px-6 py-5 sm:px-7 sm:py-6 shadow-[0_8px_26px_-12px_rgba(14,165,233,0.18)] ct-app-card-enter">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-sky-300/20 dark:bg-sky-500/10 blur-3xl ct-blob-drift"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="w-12 h-12 rounded-2xl bg-sky-100/90 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/30 flex items-center justify-center text-[#0284C7] dark:text-sky-400 shadow-xs shrink-0">
              <Briefcase className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Job Applications
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Track your job search, manage applications and stay ahead in your placement journey.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0 self-start sm:self-center">
            <ApplicationsHeroIllustration />
            <button
              onClick={handleOpenAddAppModal}
              aria-label="Add job application"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-sm shadow-sky-500/25 hover:shadow-md hover:shadow-sky-500/30 active:scale-[0.98] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add Application</span>
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal 4-Card KPI Summary Strip (2x2 compact grid on mobile) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 ct-panel-reveal">
        <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 px-3.5 py-3 sm:px-5 sm:py-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex items-center justify-between gap-2 sm:gap-3 ct-card-hover">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-sky-50 dark:bg-sky-500/15 border border-sky-100 dark:border-sky-500/30 flex items-center justify-center text-[#0284C7] dark:text-sky-400 shrink-0">
              <Briefcase className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                {applications.length}
              </div>
              <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 truncate">
                Total Applications
              </div>
              <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5 sm:mt-1 text-emerald-600 dark:text-emerald-400 truncate">
                {recentAppsThisWeek > 0 ? `+${recentAppsThisWeek} this week` : 'Pipeline active'}
              </div>
            </div>
          </div>
          <div className="hidden sm:block shrink-0">
            <KpiSparkline
              id="kpi-spark-total"
              strokeColor="#0EA5E9"
              fillColor="#0EA5E9"
              points="M2 23 C14 21, 24 14, 36 16 C48 18, 58 9, 70 5"
            />
          </div>
        </div>

        <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 px-3.5 py-3 sm:px-5 sm:py-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex items-center justify-between gap-2 sm:gap-3 ct-card-hover">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-violet-50 dark:bg-violet-500/15 border border-violet-100 dark:border-violet-500/30 flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
              <Send className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                {activeInterviewCount}
              </div>
              <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 truncate">
                Active Interviews
              </div>
              <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5 sm:mt-1 text-violet-600 dark:text-violet-400 truncate">
                {activeInterviewCount > 0 ? 'OA & interviews' : '— No active rounds'}
              </div>
            </div>
          </div>
          <div className="hidden sm:block shrink-0">
            <KpiSparkline
              id="kpi-spark-active"
              strokeColor="#7C3AED"
              fillColor="#7C3AED"
              points="M2 22 C16 20, 26 24, 38 15 C50 7, 60 12, 70 7"
            />
          </div>
        </div>

        <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 px-3.5 py-3 sm:px-5 sm:py-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex items-center justify-between gap-2 sm:gap-3 ct-card-hover">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-100 dark:border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <Award className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                {stageCounts.Selected || 0}
              </div>
              <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 truncate">
                Selected Offers
              </div>
              <div className="text-[10px] sm:text-[11px] font-medium mt-0.5 sm:mt-1 text-slate-500 dark:text-slate-400 truncate">
                {(stageCounts.Selected || 0) > 0 ? 'Offer stage reached' : '— No change'}
              </div>
            </div>
          </div>
          <div className="hidden sm:block shrink-0">
            <KpiSparkline
              id="kpi-spark-offers"
              strokeColor="#10B981"
              fillColor="#10B981"
              points="M2 24 C15 24, 28 19, 40 16 C52 13, 60 10, 70 8"
            />
          </div>
        </div>

        <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 px-3.5 py-3 sm:px-5 sm:py-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex items-center justify-between gap-2 sm:gap-3 ct-card-hover">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-100 dark:border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                {totalUpcomingRounds}
              </div>
              <div className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 mt-1 truncate">
                Upcoming Rounds
              </div>
              <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5 sm:mt-1 text-amber-600 dark:text-amber-400 truncate">
                {totalUpcomingRounds > 0 ? 'Scheduled ahead' : '— All caught up'}
              </div>
            </div>
          </div>
          <div className="hidden sm:block shrink-0">
            <KpiSparkline
              id="kpi-spark-rounds"
              strokeColor="#F59E0B"
              fillColor="#F59E0B"
              points="M2 22 C15 23, 25 14, 38 17 C50 20, 59 11, 70 7"
            />
          </div>
        </div>
      </div>

      {/* Main Two-Column Workspace */}
      <div className="flex flex-col lg:flex-row items-start gap-6">
        <div className="flex-1 w-full min-w-0 space-y-4">
          {/* Unified Filter Pills + Sort + Search Bar */}
          <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-2.5 sm:space-y-3 ct-panel-reveal">
            {/* Stage Filter Pills (single swipeable row on mobile) + Sort Row (desktop) */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex items-center sm:flex-wrap gap-1.5 overflow-x-auto ct-no-scrollbar pb-0.5 sm:pb-0">
                <button
                  type="button"
                  onClick={() => setSelectedStatus('')}
                  className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    !selectedStatus
                      ? 'bg-[#0369A1] border-[#0369A1] text-white shadow-xs shadow-sky-600/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-200 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>All Applications ({applications.length})</span>
                </button>

                {PIPELINE_STAGES.map((stage) => {
                  const count = stageCounts[stage.key] || 0;
                  const isFilterActive = selectedStatus === stage.key;
                  const dotColorMap = {
                    Saved: 'bg-sky-400',
                    Applied: 'bg-[#0EA5E9]',
                    'Online Assessment': 'bg-violet-500',
                    Interview: 'bg-amber-500',
                    Selected: 'bg-emerald-500',
                    Rejected: 'bg-rose-500',
                  };
                  const dotColor = dotColorMap[stage.key] || 'bg-slate-400';

                  return (
                    <button
                      key={stage.key}
                      onClick={() => setSelectedStatus(isFilterActive ? '' : stage.key)}
                      aria-label={`Filter by stage ${stage.label}, ${count} applications`}
                      className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ct-stage-pill focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                        isFilterActive
                          ? 'ct-stage-pill-active'
                          : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-300 hover:bg-sky-50/40'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full ${isFilterActive ? 'bg-white' : dotColor}`}
                      />
                      <span>{stage.label}</span>
                      <span
                        className={`text-[11px] font-bold ${
                          isFilterActive ? 'text-white/90' : 'text-slate-400'
                        }`}
                      >
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="hidden sm:flex items-center gap-2 shrink-0">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="Sort applications"
                  className="bg-slate-50/80 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:border-[#0EA5E9] focus-visible:ring-2 focus-visible:ring-[#0EA5E9] outline-none cursor-pointer"
                >
                  <option value="newest">Sort by: Latest</option>
                  <option value="oldest">Sort by: Oldest</option>
                  <option value="company">Company (A-Z)</option>
                </select>
              </div>
            </div>

            {/* Search & Paired Controls Row (balanced 2-col controls on mobile) */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by company, role, or location..."
                  aria-label="Search applications by company, role, or location"
                  className="w-full bg-slate-50/70 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 rounded-xl pl-10 pr-9 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white focus:border-[#0EA5E9] focus-visible:ring-2 focus-visible:ring-[#0EA5E9] outline-none transition-all"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search query"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="Sort applications mobile"
                  className="sm:hidden w-full bg-slate-50/80 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 rounded-full px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:border-[#0EA5E9] focus-visible:ring-2 focus-visible:ring-[#0EA5E9] outline-none cursor-pointer"
                >
                  <option value="newest">Sort by: Latest</option>
                  <option value="oldest">Sort by: Oldest</option>
                  <option value="company">Company (A-Z)</option>
                </select>

                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  aria-label="Filter applications by status"
                  className="w-full sm:w-auto bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 rounded-full px-3 sm:px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus:border-[#0EA5E9] focus-visible:ring-2 focus-visible:ring-[#0EA5E9] outline-none cursor-pointer"
                >
                  <option value="">All Statuses</option>
                  {APPLICATION_STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setSelectedStatus('');
                    }}
                    className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowFilterPanel((prev) => !prev)}
                  aria-expanded={showFilterPanel}
                  className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>{showFilterPanel ? 'Hide Sidebar' : 'Show Sidebar'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Results Count Heading Bar */}
          {!loading && !loadError && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {search ? (
                  <>
                    <span>&ldquo;{search}&rdquo;</span>{' '}
                    <span className="text-slate-500 font-medium">Results</span>
                  </>
                ) : selectedStatus ? (
                  <>
                    <span>{selectedStatus}</span>{' '}
                    <span className="text-slate-500 font-medium">Applications</span>
                  </>
                ) : (
                  <span>Application Pipeline</span>
                )}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{applications.length}</span>{' '}
                {applications.length === 1 ? 'application' : 'applications'}
                {selectedStatus && (
                  <>
                    {' '}in <span className="text-[#0284C7] font-semibold">{selectedStatus}</span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Applications List */}
          {loading ? (
            <div className="space-y-4">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : loadError ? (
            <NetworkErrorState title="Could not load applications" message={loadError} onRetry={fetchApplications} />
          ) : applications.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title={search || selectedStatus ? 'No matching applications' : 'No applications tracked yet'}
              hint={
                search || selectedStatus
                  ? 'Try adjusting your search criteria or resetting the stage filter.'
                  : 'Keep your recruitment pipeline organized by logging job applications, referral contacts, and interview rounds.'
              }
              actionLabel={search || selectedStatus ? 'Clear Filters' : 'Add First Application'}
              onAction={
                search || selectedStatus
                  ? () => {
                      setSearch('');
                      setSelectedStatus('');
                    }
                  : handleOpenAddAppModal
              }
            />
          ) : (
            <div className="space-y-3.5">
              {applications.map((app, index) => {
                const isExpanded = expandedAppIds.includes(app._id);
                const rounds = app.rounds || app.interviewRounds || [];
                const roundCount = app.rounds ? app.rounds.length : rounds.length;
                const avatarStyle = getCompanyAvatarStyle(app.company);
                const companyInitial = (app.company || '?').trim().charAt(0).toUpperCase();
                const isActiveStage = ['Interview', 'Online Assessment', 'Selected'].includes(app.status);
                const isTrackedSource =
                  app.source === 'catalog' ||
                  Boolean(app.catalogJobId) ||
                  app.source === 'live' ||
                  Boolean(app.liveJobId);

                return (
                  <div
                    key={app._id}
                    style={{ animationDelay: `${Math.min(index * 20, 120)}ms` }}
                    className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/85 dark:border-slate-800 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] hover:border-sky-300/80 overflow-hidden ct-job-card ct-app-card-enter"
                  >
                    {/* Modern CRM Card Body */}
                    <div className="p-4 sm:p-5 space-y-3.5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 flex-1">
                          {/* Rounded-Square Company Monogram Tile */}
                          <div
                            aria-hidden="true"
                            className={`w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-lg shrink-0 shadow-xs ${avatarStyle}`}
                          >
                            {companyInitial}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-bold text-base sm:text-[17px] text-slate-900 dark:text-white tracking-tight leading-snug">
                                {app.role}
                              </h3>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                              <span className="font-semibold text-slate-800 dark:text-slate-100">
                                {app.company}
                              </span>
                              {isTrackedSource && (
                                <CheckCircle2
                                  className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {app.location && (
                                <>
                                  <span aria-hidden="true" className="text-slate-300">&bull;</span>
                                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                                    <MapPin className="w-3 h-3" />
                                    <span>{app.location}</span>
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                              {app.status !== 'Saved' && app.dateApplied && (
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                  <span>Applied: {new Date(app.dateApplied).toLocaleDateString()}</span>
                                </span>
                              )}

                              {app.jobUrl && (
                                <>
                                  {app.status !== 'Saved' && app.dateApplied && (
                                    <span aria-hidden="true" className="text-slate-300">|</span>
                                  )}
                                  <a
                                    href={app.jobUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[#0284C7] hover:underline font-medium rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                                    title="Open job posting"
                                    aria-label={`Open job posting for ${app.role} at ${app.company}`}
                                  >
                                    <span>Posting</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </>
                              )}

                              {app.resumeTitle && (
                                <>
                                  <span aria-hidden="true" className="text-slate-300">|</span>
                                  <Link
                                    to="/resumes"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/70 font-medium hover:bg-sky-100 transition-colors"
                                  >
                                    <FileText className="w-3 h-3" />
                                    <span>{app.resumeTitle}</span>
                                  </Link>
                                </>
                              )}
                            </div>

                            {app.notes && (
                              <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2 pt-1">
                                {app.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Right Action Cluster: Status Pill + Rounds Toggle + Quick Actions */}
                        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2 shrink-0 pt-1 sm:pt-0">
                          <StatusBadge status={app.status} />

                          <button
                            onClick={() => toggleAccordion(app._id)}
                            aria-expanded={isExpanded}
                            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} interview rounds (${roundCount}) for ${app.company}`}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                              roundCount > 0
                                ? 'bg-sky-50/90 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-[#0284C7] dark:text-sky-300 hover:bg-sky-100/80'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-300 hover:text-[#0284C7]'
                            }`}
                          >
                            <span>Interview Rounds ({roundCount})</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          <div className="flex items-center gap-0.5">
                            <span
                              aria-hidden="true"
                              className={`p-1.5 rounded-lg transition-colors ${
                                isActiveStage || app.status === 'Saved'
                                  ? 'text-rose-500'
                                  : 'text-slate-300 dark:text-slate-600'
                              }`}
                            >
                              <Bookmark
                                className="w-3.5 h-3.5"
                                fill={isActiveStage || app.status === 'Saved' ? 'currentColor' : 'none'}
                              />
                            </span>

                            <button
                              onClick={() => handleOpenEditAppModal(app)}
                              className="p-1.5 text-slate-500 hover:text-[#0284C7] hover:bg-sky-50 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                              title="Edit application"
                              aria-label={`Edit application for ${app.company}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => setDeleteAppConfirmId(app._id)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                              title="Delete application"
                              aria-label={`Delete application for ${app.company}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Subtle Origin & Metadata Bar */}
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {(app.source === 'catalog' || Boolean(app.catalogJobId)) && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-[#0284C7] border border-sky-200/80">
                            From catalog
                          </span>
                        )}
                        {(app.source === 'live' || Boolean(app.liveJobId)) && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ct-dot-pulse" />
                            <span>Live</span>
                          </span>
                        )}
                        {!(app.source === 'catalog' || Boolean(app.catalogJobId)) &&
                          !(app.source === 'live' || Boolean(app.liveJobId)) && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              Manual entry
                            </span>
                          )}
                        {roundCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{roundCount} {roundCount === 1 ? 'round' : 'rounds'} logged</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Expanded Accordion for Embedded Interview Rounds */}
                    {isExpanded && (
                      <div className="bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 p-5 space-y-4 ct-panel-reveal">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                            Scheduled Interview Rounds
                          </div>
                          <button
                            onClick={() => handleOpenAddRoundModal(app._id)}
                            aria-label={`Schedule new interview round for ${app.company}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-sky-50 hover:border-sky-200 hover:text-[#0284C7] transition-colors shadow-2xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#0EA5E9]" />
                            <span>Schedule Round</span>
                          </button>
                        </div>

                        {roundCount === 0 ? (
                          <p className="text-xs text-slate-500 italic py-2">
                            No interview rounds scheduled yet. Click &quot;+ Schedule Round&quot; to add technical or HR rounds.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {rounds.map((round) => {
                              const statusLower = (round.status || '').toLowerCase();
                              const roundDate = round.date ? new Date(round.date) : null;
                              const roundDay =
                                roundDate && !Number.isNaN(roundDate.getTime())
                                  ? Date.UTC(
                                      roundDate.getUTCFullYear(),
                                      roundDate.getUTCMonth(),
                                      roundDate.getUTCDate()
                                    )
                                  : null;
                              const nowDate = new Date();
                              const todayDay = Date.UTC(
                                nowDate.getUTCFullYear(),
                                nowDate.getUTCMonth(),
                                nowDate.getUTCDate()
                              );
                              const isNeedsUpdate =
                                (statusLower === 'upcoming' || statusLower === 'scheduled') &&
                                roundDay !== null &&
                                roundDay < todayDay;

                              return (
                                <div
                                  key={round._id}
                                  className="bg-white rounded-xl border border-slate-200/80 dark:border-slate-700 p-3.5 shadow-xs hover:border-sky-200 transition-colors flex flex-col justify-between space-y-2"
                                >
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="font-bold text-slate-900 dark:text-white text-sm truncate">
                                          {round.roundName}
                                        </span>
                                        {round.roundType && (
                                          <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                                            {round.roundType}
                                          </span>
                                        )}
                                      </div>
                                      <StatusBadge status={isNeedsUpdate ? 'Needs update' : round.status} />
                                    </div>

                                    <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1">
                                      <Calendar className="w-3 h-3 text-slate-500" />
                                      <span>Date: {new Date(round.date).toLocaleDateString()}</span>
                                    </div>

                                    {round.notes && (
                                      <p className="text-xs text-slate-600 dark:text-slate-300 pt-0.5">{round.notes}</p>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                    {(statusLower === 'upcoming' || statusLower === 'scheduled') &&
                                    (round.roundType === 'Technical' ||
                                      round.roundType === 'OA' ||
                                      (!round.roundType &&
                                        /\b(technical|tech|oa|online assessment|coding|sql)\b/i.test(
                                          round.roundName || ''
                                        ))) ? (
                                      <button
                                        type="button"
                                        disabled={preppingRoundId === round._id}
                                        onClick={async () => {
                                          setPreppingRoundId(round._id);
                                          try {
                                            const res = await API.post('/mocks', {
                                              preset: 'quick_10',
                                              topics: domainCfg.questionTopics || [],
                                              sourceLabel: `${app.company} · ${round.roundName}`,
                                            });
                                            const attemptId = res.data?.data?.attemptId;
                                            navigate(
                                              attemptId
                                                ? `/interview?tab=mocks&mockId=${attemptId}`
                                                : '/interview?tab=mocks'
                                            );
                                          } catch (err) {
                                            toast.error(
                                              err.response?.data?.message || 'Could not start mock prep'
                                            );
                                          } finally {
                                            setPreppingRoundId(null);
                                          }
                                        }}
                                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-sky-50 text-[#0284C7] border border-sky-200 hover:bg-sky-100 disabled:opacity-50 transition-colors cursor-pointer"
                                      >
                                        <Play className="w-3 h-3" />
                                        {preppingRoundId === round._id
                                          ? 'Starting...'
                                          : 'Prep for this round'}
                                      </button>
                                    ) : (
                                      <span />
                                    )}

                                    <div className="flex items-center gap-1">
                                      <button
                                        onClick={() => handleOpenEditRoundModal(app._id, round)}
                                        className="p-1 text-slate-500 hover:text-[#0284C7] hover:bg-sky-50 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                                        title="Edit round"
                                        aria-label={`Edit ${round.roundName}`}
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => setDeleteRoundConfirm({ appId: app._id, roundId: round._id })}
                                        className="p-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                                        title="Delete round"
                                        aria-label={`Delete ${round.roundName}`}
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sidebar: Quick Filters Card + Keep Going Promo Card */}
        {showFilterPanel && (
          <aside
            aria-label="Application filters"
            className="hidden lg:flex lg:flex-col w-72 xl:w-80 shrink-0 gap-5 lg:sticky lg:top-6 ct-panel-reveal"
          >
            {/* Quick Filters Card */}
            <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Quick Filters</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFilterPanel(false)}
                  aria-label="Hide filter panel"
                  className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                {quickFilterRows.map(({ key, label, count, icon: RowIcon, iconClass }) => {
                  const isRowActive = selectedStatus === key;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setSelectedStatus(key && isRowActive ? '' : key)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                        isRowActive
                          ? 'bg-sky-50/90 dark:bg-sky-500/15 border-sky-200/90 dark:border-sky-500/40 text-[#0284C7] dark:text-sky-300 shadow-2xs'
                          : 'bg-slate-50/50 dark:bg-slate-900/50 border-transparent hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${iconClass}`}
                        >
                          <RowIcon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs font-semibold truncate">{label}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          isRowActive
                            ? 'bg-white dark:bg-slate-900 text-[#0284C7] dark:text-sky-300 shadow-2xs'
                            : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedStatus('');
                  }}
                  className="w-full py-2 px-3 rounded-full text-xs font-semibold text-[#0284C7] bg-sky-50 hover:bg-sky-100/80 transition-colors cursor-pointer"
                >
                  Clear All Filters
                </button>
              )}
            </div>

            {/* Keep Going! Placement Promo Card */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-50/95 via-white to-indigo-50/90 dark:from-[#0F1B33] dark:via-[#131B2E] dark:to-[#111C38] border border-sky-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-2 -bottom-2 flex items-end gap-1.5 opacity-25 dark:opacity-20"
              >
                <span className="w-3 h-7 rounded-t-md bg-sky-400" />
                <span className="w-3 h-11 rounded-t-md bg-sky-500" />
                <span className="w-3 h-16 rounded-t-md bg-indigo-500" />
                <span className="w-3 h-22 rounded-t-md bg-[#0284C7]" />
              </div>

              <div className="relative z-10 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-sky-100 dark:bg-sky-500/20 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Target className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Keep Going!</h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-[205px]">
                  {totalUpcomingRounds > 0
                    ? `You have ${totalUpcomingRounds} upcoming ${totalUpcomingRounds === 1 ? 'round' : 'rounds'} ahead. Stay sharp and track every step.`
                    : "You're on track with your placement journey. Keep building momentum."}
                </p>
              </div>

              <div className="relative z-10 pt-1">
                <Link
                  to="/jobs"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-[#0369A1] hover:bg-[#0284C7] text-white shadow-xs shadow-sky-600/20 transition-all"
                >
                  <span>Explore Jobs</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Add / Edit Application Modal (Portaled to body so viewport centering is never trapped by ancestor transforms) */}
      {isAppModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="app-modal-title"
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
          >
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90dvh] overflow-y-auto shadow-xl p-5 sm:p-6 space-y-5 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 id="app-modal-title" className="text-lg font-bold text-slate-900">
                {editingApp ? 'Edit Job Application' : 'Add Job Application'}
              </h3>
              <button
                onClick={() => setIsAppModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAppSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    value={appFormData.company}
                    onChange={(e) => {
                      setAppFormData({ ...appFormData, company: e.target.value });
                      if (appFormErrors.company) setAppFormErrors({ ...appFormErrors, company: '' });
                    }}
                    placeholder="e.g. Google / Microsoft"
                    className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                      appFormErrors.company
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                    }`}
                  />
                  {appFormErrors.company && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{appFormErrors.company}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Job Role *
                  </label>
                  <input
                    type="text"
                    value={appFormData.role}
                    onChange={(e) => {
                      setAppFormData({ ...appFormData, role: e.target.value });
                      if (appFormErrors.role) setAppFormErrors({ ...appFormErrors, role: '' });
                    }}
                    placeholder="e.g. SDE 1 / Full Stack Intern"
                    className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                      appFormErrors.role
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                    }`}
                  />
                  {appFormErrors.role && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{appFormErrors.role}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={appFormData.location}
                    onChange={(e) => setAppFormData({ ...appFormData, location: e.target.value })}
                    placeholder="e.g. Remote / Bengaluru"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                  />
                </div>

                {appFormData.status !== 'Saved' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Application Date
                    </label>
                    <input
                      type="date"
                      value={appFormData.dateApplied}
                      onChange={(e) => setAppFormData({ ...appFormData, dateApplied: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Application Status
                  </label>
                  <select
                    value={appFormData.status}
                    onChange={(e) => {
                      const newStatus = e.target.value;
                      setAppFormData((prev) => ({
                        ...prev,
                        status: newStatus,
                        dateApplied:
                          newStatus === 'Saved'
                            ? ''
                            : prev.dateApplied || new Date().toISOString().split('T')[0],
                      }));
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                  >
                    {APPLICATION_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Job Posting URL
                  </label>
                  <input
                    type="url"
                    value={appFormData.jobUrl}
                    onChange={(e) => {
                      setAppFormData({ ...appFormData, jobUrl: e.target.value });
                      if (appFormErrors.jobUrl) setAppFormErrors({ ...appFormErrors, jobUrl: '' });
                    }}
                    placeholder="https://company.careers/..."
                    className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                      appFormErrors.jobUrl
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                    }`}
                  />
                  {appFormErrors.jobUrl && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{appFormErrors.jobUrl}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Notes / Referral Info
                </label>
                <textarea
                  rows={3}
                  value={appFormData.notes}
                  onChange={(e) => setAppFormData({ ...appFormData, notes: e.target.value })}
                  placeholder="Referral contacts, salary info, recruiter name, or requirements..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none resize-none"
                />
              </div>

              {/* Optional Resume Vault Attachment */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span className="text-xs font-semibold text-slate-700 truncate">
                      {appFormData.resumeId
                        ? `Resume: ${appFormData.resumeTitle || 'Attached'}`
                        : 'Resume Used (Optional)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {appFormData.resumeId && (
                      <button
                        type="button"
                        onClick={() =>
                          setAppFormData((prev) => ({
                            ...prev,
                            resumeId: '',
                            resumeTitle: '',
                          }))
                        }
                        className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleToggleResumePicker}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white border border-sky-200 text-[#0284C7] hover:bg-sky-50 transition-colors cursor-pointer"
                    >
                      {showResumePicker ? 'Hide Vault' : 'Choose from Vault'}
                    </button>
                  </div>
                </div>

                {showResumePicker && (
                  <div className="space-y-1.5 pt-1 border-t border-slate-200/70 max-h-36 overflow-y-auto">
                    {vaultLoading ? (
                      <p className="text-xs text-slate-500 py-1">Loading Resume Vault...</p>
                    ) : vaultResumes.length === 0 ? (
                      <div className="flex items-center justify-between text-xs text-slate-500 py-1">
                        <span>No resumes in vault yet.</span>
                        <Link
                          to="/resumes?action=add"
                          className="font-semibold text-[#0284C7] hover:underline"
                        >
                          Add Resume →
                        </Link>
                      </div>
                    ) : (
                      vaultResumes.map((resItem) => {
                        const selected = appFormData.resumeId === resItem._id;
                        return (
                          <button
                            key={resItem._id}
                            type="button"
                            onClick={() => {
                              setAppFormData((prev) => ({
                                ...prev,
                                resumeId: resItem._id,
                                resumeTitle: resItem.title,
                              }));
                              setShowResumePicker(false);
                            }}
                            className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                              selected
                                ? 'bg-sky-50 border-[#0EA5E9] text-slate-900 font-semibold'
                                : 'bg-white border-slate-200/80 hover:border-sky-200 text-slate-700'
                            }`}
                          >
                            <span className="truncate">{resItem.title}</span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                              {resItem.domain === 'data_analyst'
                                ? 'Data Analyst'
                                : resItem.domain === 'mern'
                                ? 'MERN'
                                : 'General'}
                              {resItem.isDefault ? ' · Default' : ''}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAppModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
                >
                  {isSubmitting ? 'Saving...' : editingApp ? 'Save Changes' : 'Add Application'}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}

      {/* Delete Application ConfirmDialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteAppConfirmId)}
        title="Delete Application?"
        message="Delete this application and its interview rounds? This cannot be undone."
        confirmLabel="Delete Application"
        isDestructive={true}
        loading={isSubmitting}
        onConfirm={() => handleDeleteApp(deleteAppConfirmId)}
        onCancel={() => setDeleteAppConfirmId(null)}
      />

      {/* Add / Edit Interview Round Modal (Portaled to body so viewport centering is never trapped by ancestor transforms) */}
      {isRoundModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="round-modal-title"
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
          >
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-xl p-5 sm:p-6 space-y-4 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 id="round-modal-title" className="text-base font-bold text-slate-900">
                {editingRound ? 'Edit Interview Round' : 'Schedule Interview Round'}
              </h3>
              <button
                onClick={() => setIsRoundModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRoundSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Round Name *
                </label>
                <input
                  type="text"
                  value={roundFormData.roundName}
                  onChange={(e) => {
                    setRoundFormData({ ...roundFormData, roundName: e.target.value });
                    if (roundFormErrors.roundName) setRoundFormErrors({ ...roundFormErrors, roundName: '' });
                  }}
                  placeholder="e.g. Technical Round 1, System Design, HR"
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                    roundFormErrors.roundName
                      ? 'border-rose-400 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                  }`}
                />
                {roundFormErrors.roundName && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{roundFormErrors.roundName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Round Type
                  </label>
                  <select
                    value={roundFormData.roundType}
                    onChange={(e) => setRoundFormData({ ...roundFormData, roundType: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                  >
                    {ROUND_TYPES.map((rt) => (
                      <option key={rt} value={rt}>{rt}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={roundFormData.date}
                    onChange={(e) => setRoundFormData({ ...roundFormData, date: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Round Status
                  </label>
                  <select
                    value={roundFormData.status}
                    onChange={(e) => setRoundFormData({ ...roundFormData, status: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                  >
                    {ROUND_STATUSES.map((rst) => (
                      <option key={rst} value={rst}>{rst}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Round Notes & Feedback
                </label>
                <textarea
                  rows={2}
                  value={roundFormData.notes}
                  onChange={(e) => setRoundFormData({ ...roundFormData, notes: e.target.value })}
                  placeholder="Questions asked, topics covered, interviewer feedback..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRoundModalOpen(false)}
                  className="px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
                >
                  {isSubmitting ? 'Saving...' : editingRound ? 'Save Round' : 'Schedule Round'}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}

      {/* Delete Round ConfirmDialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteRoundConfirm)}
        title="Delete Interview Round?"
        message="Delete this interview round? This cannot be undone."
        confirmLabel="Delete Round"
        isDestructive={true}
        loading={isSubmitting}
        onConfirm={handleDeleteRound}
        onCancel={() => setDeleteRoundConfirm(null)}
      />
    </div>
  );
};

export default Applications;
