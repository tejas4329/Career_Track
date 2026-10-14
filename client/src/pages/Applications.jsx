import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import {
  Briefcase,
  Plus,
  Search,
  ExternalLink,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  Calendar,
  MapPin,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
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

const PIPELINE_STAGES = [
  { key: 'Saved', label: 'Saved' },
  { key: 'Applied', label: 'Applied' },
  { key: 'Online Assessment', label: 'OA' },
  { key: 'Interview', label: 'Interview' },
  { key: 'Selected', label: 'Selected' },
  { key: 'Rejected', label: 'Rejected' },
];

const Applications = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');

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

  // Modals for Embedded Interview Round
  const [isRoundModalOpen, setIsRoundModalOpen] = useState(false);
  const [targetAppIdForRound, setTargetAppIdForRound] = useState(null);
  const [editingRound, setEditingRound] = useState(null);
  const [deleteRoundConfirm, setDeleteRoundConfirm] = useState(null); // { appId, roundId }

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
    date: new Date().toISOString().split('T')[0],
    status: 'Upcoming',
    notes: '',
  });

  const fetchApplications = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (selectedStatus) params.append('status', selectedStatus);
      if (sort) params.append('sort', sort);

      const res = await API.get(`/applications?${params.toString()}`);
      if (res.data.success) {
        setApplications(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch applications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, [search, selectedStatus, sort]);

  // Toggle expanded accordion for rounds
  const toggleAccordion = (id) => {
    setExpandedAppIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Open Application Add/Edit
  const handleOpenAddAppModal = () => {
    setEditingApp(null);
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
    setAppFormData({
      company: app.company,
      role: app.role,
      jobUrl: app.jobUrl || '',
      location: app.location || '',
      dateApplied: app.dateApplied ? new Date(app.dateApplied).toISOString().split('T')[0] : '',
      status: app.status,
      notes: app.notes || '',
    });
    setIsAppModalOpen(true);
  };

  const handleAppSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      setError(null);

      if (editingApp) {
        const res = await API.put(`/applications/${editingApp._id}`, appFormData);
        if (res.data.success) {
          setSuccessMessage('Application updated successfully!');
        }
      } else {
        const res = await API.post('/applications', appFormData);
        if (res.data.success) {
          setSuccessMessage('Application added to pipeline!');
        }
      }

      setIsAppModalOpen(false);
      fetchApplications();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save application');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteApp = async (id) => {
    try {
      setIsSubmitting(true);
      const res = await API.delete(`/applications/${id}`);
      if (res.data.success) {
        setSuccessMessage('Application deleted!');
        setDeleteAppConfirmId(null);
        fetchApplications();
        setTimeout(() => setSuccessMessage(''), 3000);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete application');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Round Add/Edit
  const handleOpenAddRoundModal = (appId) => {
    setTargetAppIdForRound(appId);
    setEditingRound(null);
    setRoundFormData({
      roundName: '',
      date: new Date().toISOString().split('T')[0],
      status: 'Upcoming',
      notes: '',
    });
    setIsRoundModalOpen(true);
  };

  const handleOpenEditRoundModal = (appId, round) => {
    setTargetAppIdForRound(appId);
    setEditingRound(round);
    setRoundFormData({
      roundName: round.roundName,
      date: round.date ? new Date(round.date).toISOString().split('T')[0] : '',
      status: round.status,
      notes: round.notes || '',
    });
    setIsRoundModalOpen(true);
  };

  const handleRoundSubmit = async (e) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      setError(null);

      if (editingRound) {
        const res = await API.put(
          `/applications/${targetAppIdForRound}/rounds/${editingRound._id}`,
          roundFormData
        );
        if (res.data.success) {
          setSuccessMessage('Interview round updated!');
        }
      } else {
        const res = await API.post(
          `/applications/${targetAppIdForRound}/rounds`,
          roundFormData
        );
        if (res.data.success) {
          setSuccessMessage('Interview round scheduled!');
        }
      }

      setIsRoundModalOpen(false);
      fetchApplications();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save round');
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
        setSuccessMessage('Interview round removed!');
        setDeleteRoundConfirm(null);
        fetchApplications();
        setTimeout(() => setSuccessMessage(''), 3000);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete round');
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
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Application</span>
          </button>
        }
      />

      {/* Notifications */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Pipeline Visualization Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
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
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isFilterActive
                    ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/20'
                    : 'border-slate-200/80 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-medium text-slate-500 truncate">{stage.label}</div>
                <div className="text-xl font-bold text-slate-900 mt-1">{count}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by company, role, or location..."
            className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
          >
            <option value="">All Statuses</option>
            {APPLICATION_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="company">Company (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Applications List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center">
          <LoadingSpinner fullScreen={false} label="Loading your applications..." />
        </div>
      ) : applications.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No applications found"
          description={search || selectedStatus ? "No job applications match your current filters." : "Track your placement process by logging your submitted applications and interviews."}
          action={
            <button
              onClick={handleOpenAddAppModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Your First Application</span>
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const isExpanded = expandedAppIds.includes(app._id);
            const roundCount = app.rounds?.length || 0;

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
                      {app.jobUrl && (
                        <a
                          href={app.jobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-400 hover:text-indigo-600 transition-colors"
                          title="Open job posting"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">{app.role}</span>
                      {app.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{app.location}</span>
                        </span>
                      )}
                      {app.dateApplied && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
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
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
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
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                      title="Edit application"
                      aria-label="Edit application"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setDeleteAppConfirmId(app._id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="Delete application"
                      aria-label="Delete application"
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
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors shadow-xs cursor-pointer"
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
                        {app.rounds.map((round) => (
                          <div
                            key={round._id}
                            className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-xs flex flex-col justify-between space-y-2"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-900 text-sm">
                                  {round.roundName}
                                </span>
                                <StatusBadge status={round.status} />
                              </div>

                              <div className="text-xs text-slate-500 flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                <span>Date: {new Date(round.date).toLocaleDateString()}</span>
                              </div>

                              {round.notes && (
                                <p className="text-xs text-slate-600 pt-0.5">{round.notes}</p>
                              )}
                            </div>

                            <div className="flex items-center justify-end gap-1 pt-2 border-t border-slate-100">
                              <button
                                onClick={() => handleOpenEditRoundModal(app._id, round)}
                                className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer"
                                title="Edit round"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeleteRoundConfirm({ appId: app._id, roundId: round._id })}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                title="Delete round"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {editingApp ? 'Edit Job Application' : 'Add Job Application'}
              </h3>
              <button
                onClick={() => setIsAppModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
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
                    required
                    value={appFormData.company}
                    onChange={(e) => setAppFormData({ ...appFormData, company: e.target.value })}
                    placeholder="e.g. Google / Microsoft"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Job Role *
                  </label>
                  <input
                    type="text"
                    required
                    value={appFormData.role}
                    onChange={(e) => setAppFormData({ ...appFormData, role: e.target.value })}
                    placeholder="e.g. SDE 1 / Full Stack Intern"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Application Date
                  </label>
                  <input
                    type="date"
                    value={appFormData.dateApplied}
                    onChange={(e) => setAppFormData({ ...appFormData, dateApplied: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Application Status
                  </label>
                  <select
                    value={appFormData.status}
                    onChange={(e) => setAppFormData({ ...appFormData, status: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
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
                    onChange={(e) => setAppFormData({ ...appFormData, jobUrl: e.target.value })}
                    placeholder="https://company.careers/..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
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
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAppModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingApp ? 'Save Changes' : 'Add Application'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Application Modal */}
      {deleteAppConfirmId && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm shadow-xl p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">Delete Application?</h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to delete this application and its interview rounds?
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteAppConfirmId(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteApp(deleteAppConfirmId)}
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Interview Round Modal */}
      {isRoundModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingRound ? 'Edit Interview Round' : 'Schedule Interview Round'}
              </h3>
              <button
                onClick={() => setIsRoundModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRoundSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Round Name *
                </label>
                <input
                  type="text"
                  required
                  value={roundFormData.roundName}
                  onChange={(e) => setRoundFormData({ ...roundFormData, roundName: e.target.value })}
                  placeholder="e.g. Technical Round 1, System Design, HR"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={roundFormData.date}
                    onChange={(e) => setRoundFormData({ ...roundFormData, date: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Round Status
                  </label>
                  <select
                    value={roundFormData.status}
                    onChange={(e) => setRoundFormData({ ...roundFormData, status: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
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
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRoundModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingRound ? 'Save Round' : 'Schedule Round'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Round Modal */}
      {deleteRoundConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xs shadow-xl p-5 space-y-3 text-center">
            <h4 className="text-sm font-bold text-slate-900">Delete Interview Round?</h4>
            <p className="text-xs text-slate-500">
              Are you sure you want to remove this round?
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteRoundConfirm(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteRound}
                disabled={isSubmitting}
                className="px-3 py-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Applications;
