import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import PageHeader from '../components/common/PageHeader';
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

const Applications = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const domainCfg = getDomain(user?.domain);
  const [applications, setApplications] = useState([]);
  const [preppingRoundId, setPreppingRoundId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Filters & Search
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [sort, setSort] = useState('newest');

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

  // Form State for Application
  const [appFormData, setAppFormData] = useState({
    company: '',
    role: '',
    jobUrl: '',
    location: '',
    dateApplied: new Date().toISOString().split('T')[0],
    status: 'Applied',
    notes: '',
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
      if (search) params.append('search', search);
      if (selectedStatus) params.append('status', selectedStatus);
      if (sort) params.append('sort', sort);

      const res = await API.get(`/applications?${params.toString()}`);
      if (res.data.success) {
        setApplications(res.data.data);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch applications';
      setLoadError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    fetchApplications();
  }, [search, selectedStatus, sort]);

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
    setAppFormData({
      company: '',
      role: '',
      jobUrl: '',
      location: '',
      dateApplied: new Date().toISOString().split('T')[0],
      status: 'Applied',
      notes: '',
    });
    setIsAppModalOpen(true);
  };

  const handleOpenEditAppModal = (app) => {
    setEditingApp(app);
    setAppFormErrors({});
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
    });
    setIsAppModalOpen(true);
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
      const payload = {
        ...appFormData,
        dateApplied: appFormData.status === 'Saved' ? null : appFormData.dateApplied,
      };

      if (editingApp) {
        const res = await API.put(`/applications/${editingApp._id}`, payload);
        if (res.data.success) {
          showToast('Application updated successfully!', 'success');
        }
      } else {
        const res = await API.post('/applications', payload);
        if (res.data.success) {
          showToast('Application added to pipeline!', 'success');
        }
      }

      setIsAppModalOpen(false);
      fetchApplications();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save application', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteApp = async (id) => {
    try {
      setIsSubmitting(true);
      const res = await API.delete(`/applications/${id}`);
      if (res.data.success) {
        showToast('Application deleted!', 'success');
        setDeleteAppConfirmId(null);
        fetchApplications();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete application', 'error');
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
          showToast('Interview round updated!', 'success');
        }
      } else {
        const res = await API.post(
          `/applications/${targetAppIdForRound}/rounds`,
          roundFormData
        );
        if (res.data.success) {
          showToast('Interview round scheduled!', 'success');
        }
      }

      setIsRoundModalOpen(false);
      fetchApplications();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save round', 'error');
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
        showToast('Interview round removed!', 'success');
        setDeleteRoundConfirm(null);
        fetchApplications();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete round', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Pipeline stage counts
  const stageCounts = PIPELINE_STAGES.reduce((acc, stage) => {
    acc[stage.key] = applications.filter((a) => a.status === stage.key).length;
    return acc;
  }, {});

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <PageHeader
        title="Job Applications"
        subtitle="Track your job search from application to interview."
        action={
          <button
            onClick={handleOpenAddAppModal}
            aria-label="Add job application"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add Application</span>
          </button>
        }
      />

      {/* Pipeline Visualization Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
        <div className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-3">
          Application Funnel Pipeline
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {PIPELINE_STAGES.map((stage) => {
            const count = stageCounts[stage.key] || 0;
            const isFilterActive = selectedStatus === stage.key;
            return (
              <button
                key={stage.key}
                onClick={() => setSelectedStatus(isFilterActive ? '' : stage.key)}
                aria-label={`Filter by stage ${stage.label}, ${count} applications`}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isFilterActive
                    ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/20'
                    : 'border-slate-200/80 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-medium text-slate-600 truncate">{stage.label}</div>
                <div className="text-xl font-bold text-slate-900 mt-1">{count}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company, role, or location..."
            aria-label="Search applications by company, role, or location"
            className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Filter applications by status"
            className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none cursor-pointer"
          >
            <option value="">All Statuses</option>
            {APPLICATION_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort applications"
            className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none cursor-pointer"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="company">Company (A-Z)</option>
          </select>
        </div>
      </div>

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
        <div className="space-y-4">
          {applications.map((app) => {
            const isExpanded = expandedAppIds.includes(app._id);
            const rounds = app.rounds || app.interviewRounds || [];
            const roundCount = app.rounds ? app.rounds.length : rounds.length;

            return (
              <div
                key={app._id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:border-slate-300 transition-all overflow-hidden"
              >
                {/* Application Header Row */}
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-bold text-base text-slate-900 tracking-tight">
                        {app.company}
                      </h3>
                      <StatusBadge status={app.status} />
                      {(app.source === 'catalog' || Boolean(app.catalogJobId)) && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          From catalog
                        </span>
                      )}
                      {(app.source === 'live' || Boolean(app.liveJobId)) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>Live</span>
                        </span>
                      )}
                      {app.jobUrl && (
                        <a
                          href={app.jobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-500 hover:text-indigo-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
                          title="Open job posting"
                          aria-label={`Open job posting for ${app.role} at ${app.company}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">{app.role}</span>
                      {app.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" />
                          <span>{app.location}</span>
                        </span>
                      )}
                      {app.status !== 'Saved' && app.dateApplied && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span>Applied: {new Date(app.dateApplied).toLocaleDateString()}</span>
                        </span>
                      )}
                    </div>

                    {app.notes && (
                      <p className="text-xs text-slate-600 pt-1 line-clamp-2">
                        {app.notes}
                      </p>
                    )}
                  </div>

                  {/* Actions & Rounds toggle */}
                  <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                    <button
                      onClick={() => toggleAccordion(app._id)}
                      aria-expanded={isExpanded}
                      aria-label={`${isExpanded ? 'Collapse' : 'Expand'} interview rounds (${roundCount}) for ${app.company}`}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        roundCount > 0
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Interview Rounds ({roundCount})</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      onClick={() => handleOpenEditAppModal(app)}
                      className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      title="Edit application"
                      aria-label={`Edit application for ${app.company}`}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setDeleteAppConfirmId(app._id)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                      title="Delete application"
                      aria-label={`Delete application for ${app.company}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Expanded Accordion for Embedded Interview Rounds */}
                {isExpanded && (
                  <div className="bg-slate-50/70 border-t border-slate-100 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Scheduled Interview Rounds
                      </div>
                      <button
                        onClick={() => handleOpenAddRoundModal(app._id)}
                        aria-label={`Schedule new interview round for ${app.company}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        <Plus className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Schedule Round</span>
                      </button>
                    </div>

                    {roundCount === 0 ? (
                      <p className="text-xs text-slate-500 italic py-2">
                        No interview rounds scheduled yet. Click "+ Schedule Round" to add technical or HR rounds.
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
                              className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-xs flex flex-col justify-between space-y-2"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="font-bold text-slate-900 text-sm truncate">
                                      {round.roundName}
                                    </span>
                                    {round.roundType && (
                                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                                        {round.roundType}
                                      </span>
                                    )}
                                  </div>
                                  <StatusBadge status={isNeedsUpdate ? 'Needs update' : round.status} />
                                </div>

                                <div className="text-xs text-slate-600 flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-500" />
                                  <span>Date: {new Date(round.date).toLocaleDateString()}</span>
                                </div>

                                {round.notes && (
                                  <p className="text-xs text-slate-600 pt-0.5">{round.notes}</p>
                                )}
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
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
                                        showToast(
                                          err.response?.data?.message || 'Could not start mock prep',
                                          'error'
                                        );
                                      } finally {
                                        setPreppingRoundId(null);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 disabled:opacity-50 transition-colors cursor-pointer"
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
                                    className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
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

      {/* Add / Edit Application Modal */}
      {isAppModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-xl p-6 space-y-5">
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

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAppModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  {isSubmitting ? 'Saving...' : editingApp ? 'Save Changes' : 'Add Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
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

      {/* Add / Edit Interview Round Modal */}
      {isRoundModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="round-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-xl p-6 space-y-4">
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
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  {isSubmitting ? 'Saving...' : editingRound ? 'Save Round' : 'Schedule Round'}
                </button>
              </div>
            </form>
          </div>
        </div>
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
