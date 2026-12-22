import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import API from '../api/axios';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import NetworkErrorState from '../components/common/NetworkErrorState';
import { SkeletonCard, SkeletonStatCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { getDomain } from '../config/domains';
import {
  FolderGit2,
  Folder,
  Plus,
  Search,
  GitBranch,
  Edit2,
  Trash2,
  X,
  Globe,
  Check,
  CheckCircle2,
  Clock,
  Star,
  LayoutGrid,
  List,
  Code2,
  BarChart3,
  Layers,
  Sparkles,
  Calendar,
} from 'lucide-react';

const PROJECT_STATUSES = ['Planning', 'In Progress', 'Completed'];

const CARD_COVERS = [
  {
    bg: 'bg-gradient-to-br from-[#062825] via-[#0F3D36] to-[#081C1B]',
    badgeBg: 'bg-emerald-400/15 border-emerald-400/25 text-emerald-300',
    icon: Code2,
  },
  {
    bg: 'bg-gradient-to-br from-[#1E1B4B] via-[#312E81] to-[#1D4ED8]',
    badgeBg: 'bg-sky-300/15 border-sky-300/25 text-sky-200',
    icon: BarChart3,
  },
  {
    bg: 'bg-gradient-to-br from-[#0C4A6E] via-[#0369A1] to-[#0F172A]',
    badgeBg: 'bg-cyan-300/15 border-cyan-300/25 text-cyan-100',
    icon: Sparkles,
  },
  {
    bg: 'bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0F766E]',
    badgeBg: 'bg-teal-300/15 border-teal-300/25 text-teal-200',
    icon: FolderGit2,
  },
  {
    bg: 'bg-gradient-to-br from-[#E0E7FF] via-[#EDE9FE] to-[#DBEAFE]',
    badgeBg: 'bg-indigo-500/15 border-indigo-400/30 text-indigo-700',
    icon: Layers,
    light: true,
  },
  {
    bg: 'bg-gradient-to-br from-[#FCE7F3] via-[#FDE6D8] to-[#FFEDD5]',
    badgeBg: 'bg-rose-500/12 border-rose-400/25 text-rose-700',
    icon: Star,
    light: true,
  },
];

const TECH_DOT_COLORS = [
  'bg-sky-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-indigo-500',
  'bg-rose-500',
];

const Projects = () => {
  const toast = useToast();
  const { user } = useAuth();
  const activeDomainKey =
    user?.domain || (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
  const activeDomain = getDomain(activeDomainKey);
  const domainChecklist = activeDomain.projectChecklist || [];
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Search, Filter & View
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 180);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [viewMode, setViewMode] = useState('grid');

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    technologies: '',
    checklist: [],
    status: 'In Progress',
    githubUrl: '',
    liveUrl: '',
    startDate: '',
    endDate: '',
  });

  const fetchProjects = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const params = new URLSearchParams();
      if (debouncedSearch) params.append('search', debouncedSearch);
      if (selectedStatus) params.append('status', selectedStatus);

      const res = await API.get(`/projects?${params.toString()}`);
      if (res.data.success) {
        setProjects(res.data.data);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch projects';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    fetchProjects();
  }, [debouncedSearch, selectedStatus]);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      handleOpenAddModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  const handleOpenAddModal = () => {
    setEditingProject(null);
    setFormErrors({});
    setFormData({
      name: '',
      description: '',
      technologies: '',
      checklist: [],
      status: 'In Progress',
      githubUrl: '',
      liveUrl: '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (project) => {
    setEditingProject(project);
    setFormErrors({});
    setFormData({
      name: project.name,
      description: project.description || '',
      technologies: Array.isArray(project.technologies) ? project.technologies.join(', ') : '',
      checklist: Array.isArray(project.checklist) ? project.checklist : [],
      status: project.status,
      githubUrl: project.githubUrl || '',
      liveUrl: project.liveUrl || '',
      startDate: project.startDate ? new Date(project.startDate).toISOString().split('T')[0] : '',
      endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '',
    });
    setIsModalOpen(true);
  };

  const handleToggleChecklistItem = (item) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.checklist) ? prev.checklist : [];
      const exists = current.includes(item);
      return {
        ...prev,
        checklist: exists ? current.filter((entry) => entry !== item) : [...current, item],
      };
    });
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) {
      errors.name = 'Project title is required';
    }
    if (formData.githubUrl && !/^https?:\/\//i.test(formData.githubUrl)) {
      errors.githubUrl = 'GitHub URL must start with http:// or https://';
    }
    if (formData.liveUrl && !/^https?:\/\//i.test(formData.liveUrl)) {
      errors.liveUrl = 'Demo URL must start with http:// or https://';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      const payload = {
        ...formData,
        technologies: formData.technologies
          ? formData.technologies.split(',').map((t) => t.trim()).filter(Boolean)
          : [],
        checklist: Array.isArray(formData.checklist) ? formData.checklist : [],
      };

      if (editingProject) {
        const res = await API.put(`/projects/${editingProject._id}`, payload);
        if (res.data.success) {
          toast.success('Project updated successfully!');
        }
      } else {
        const res = await API.post('/projects', payload);
        if (res.data.success) {
          toast.success('Project added to portfolio!');
        }
      }

      setIsModalOpen(false);
      fetchProjects();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save project');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      setIsSubmitting(true);
      const res = await API.delete(`/projects/${id}`);
      if (res.data.success) {
        toast.success('Project removed from portfolio!');
        setDeleteConfirmId(null);
        fetchProjects();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete project');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Metrics
  const totalCount = projects.length;
  const completedCount = projects.filter((p) => p.status === 'Completed').length;
  const inProgressCount = projects.filter((p) => p.status === 'In Progress').length;
  const planningCount = projects.filter((p) => p.status === 'Planning').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-6">
      {/* Portfolio Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#EEF2FF]/90 via-white/95 to-[#E0F2FE]/85 dark:from-[#17203B] dark:via-[#131B2E] dark:to-[#0E2439] border border-slate-200/80 dark:border-slate-800 p-6 sm:p-7 shadow-[0_4px_24px_-10px_rgba(14,165,233,0.14)] ct-panel-reveal">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 w-64 h-64 rounded-full bg-gradient-to-br from-indigo-400/15 to-sky-400/20 blur-2xl"
        />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500/20 via-sky-400/20 to-sky-500/25 border border-indigo-200/70 dark:border-sky-500/30 flex items-center justify-center text-[#0284C7] dark:text-sky-400 shadow-sm shrink-0">
              <Folder className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50/90 text-indigo-700 border border-indigo-200/70">
                Your Portfolio
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Projects
              </h1>
              <p className="text-sm font-semibold text-slate-700">
                Build. Showcase. Grow.
              </p>
              <p className="text-xs sm:text-sm text-slate-500 max-w-xl leading-relaxed">
                Track your projects, manage checklists and build a strong portfolio for placements.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-5 shrink-0 self-start md:self-center">
            {/* Minimalist Laptop Illustration */}
            <div
              aria-hidden="true"
              className="hidden lg:flex items-center justify-center w-40 h-24 rounded-2xl bg-gradient-to-br from-indigo-50/70 to-sky-100/70 dark:from-slate-800/70 dark:to-sky-950/60 border border-white/70 dark:border-slate-700/60 shadow-inner relative"
            >
              <div className="w-24 h-16 rounded-lg bg-[#0F172A] border-2 border-slate-300 dark:border-slate-600 shadow-md flex items-center justify-center">
                <span className="text-sky-400 font-mono font-bold text-sm tracking-tight">&lt;/&gt;</span>
              </div>
              <div className="absolute bottom-2.5 w-28 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 shadow-xs" />
            </div>

            <button
              onClick={handleOpenAddModal}
              aria-label="Add project"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-sm shadow-sky-500/25 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add Project</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Bar (Pastel Sparkline KPI Tiles) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
        {loading && projects.length === 0 ? (
          <>
            <SkeletonStatCard />
            <SkeletonStatCard />
            <SkeletonStatCard />
            <SkeletonStatCard />
          </>
        ) : (
          <>
            <div className="relative overflow-hidden bg-gradient-to-br from-white via-indigo-50/35 to-sky-50/75 dark:from-[#131B2E] dark:to-[#18223C] rounded-2xl border border-slate-200/80 px-4 py-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] ct-card-hover grid grid-cols-[auto_1fr] items-center gap-x-3">
              <div
                aria-hidden="true"
                className="row-span-2 w-10 h-10 rounded-full bg-indigo-100/80 border border-indigo-200/60 text-indigo-600 flex items-center justify-center shrink-0"
              >
                <Folder className="w-[18px] h-[18px]" />
              </div>
              <div className="col-start-2 row-start-1 text-2xl font-bold text-slate-900 leading-tight relative z-10">
                {totalCount}
              </div>
              <span className="col-start-2 row-start-2 text-xs font-medium text-slate-500 block relative z-10">
                Total Projects
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 100 32"
                className="pointer-events-none absolute right-0 bottom-0 w-24 h-8 opacity-45"
                preserveAspectRatio="none"
              >
                <path
                  d="M0,26 Q20,18 38,22 T72,12 T100,16 L100,32 L0,32 Z"
                  fill="rgba(99, 102, 241, 0.16)"
                />
                <path
                  d="M0,26 Q20,18 38,22 T72,12 T100,16"
                  fill="none"
                  stroke="#6366F1"
                  strokeWidth="1.75"
                />
              </svg>
            </div>

            <div className="relative overflow-hidden bg-gradient-to-br from-white via-emerald-50/35 to-teal-50/75 dark:from-[#131B2E] dark:to-[#122629] rounded-2xl border border-slate-200/80 px-4 py-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] ct-card-hover grid grid-cols-[auto_1fr] items-center gap-x-3">
              <div
                aria-hidden="true"
                className="row-span-2 w-10 h-10 rounded-full bg-emerald-100/80 border border-emerald-200/60 text-emerald-600 flex items-center justify-center shrink-0"
              >
                <CheckCircle2 className="w-[18px] h-[18px]" />
              </div>
              <div className="col-start-2 row-start-1 text-2xl font-bold text-emerald-600 leading-tight relative z-10">
                {completedCount}
              </div>
              <span className="col-start-2 row-start-2 text-xs font-medium text-emerald-700 block relative z-10">
                Completed
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 100 32"
                className="pointer-events-none absolute right-0 bottom-0 w-24 h-8 opacity-45"
                preserveAspectRatio="none"
              >
                <path
                  d="M0,25 Q22,22 44,16 T76,14 T100,9 L100,32 L0,32 Z"
                  fill="rgba(16, 185, 129, 0.16)"
                />
                <path
                  d="M0,25 Q22,22 44,16 T76,14 T100,9"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="1.75"
                />
              </svg>
            </div>

            <div className="relative overflow-hidden bg-gradient-to-br from-white via-amber-50/35 to-orange-50/70 dark:from-[#131B2E] dark:to-[#281E14] rounded-2xl border border-slate-200/80 px-4 py-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] ct-card-hover grid grid-cols-[auto_1fr] items-center gap-x-3">
              <div
                aria-hidden="true"
                className="row-span-2 w-10 h-10 rounded-full bg-amber-100/80 border border-amber-200/60 text-amber-600 flex items-center justify-center shrink-0"
              >
                <Clock className="w-[18px] h-[18px]" />
              </div>
              <div className="col-start-2 row-start-1 text-2xl font-bold text-[#0284C7] leading-tight relative z-10">
                {inProgressCount}
              </div>
              <span className="col-start-2 row-start-2 text-xs font-medium text-sky-700 block relative z-10">
                In Progress
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 100 32"
                className="pointer-events-none absolute right-0 bottom-0 w-24 h-8 opacity-45"
                preserveAspectRatio="none"
              >
                <path
                  d="M0,26 Q25,20 45,23 T78,13 T100,15 L100,32 L0,32 Z"
                  fill="rgba(245, 158, 11, 0.16)"
                />
                <path
                  d="M0,26 Q25,20 45,23 T78,13 T100,15"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="1.75"
                />
              </svg>
            </div>

            <div className="relative overflow-hidden bg-gradient-to-br from-white via-sky-50/40 to-blue-50/75 dark:from-[#131B2E] dark:to-[#13223A] rounded-2xl border border-slate-200/80 px-4 py-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] ct-card-hover grid grid-cols-[auto_1fr] items-center gap-x-3">
              <div
                aria-hidden="true"
                className="row-span-2 w-10 h-10 rounded-full bg-sky-100/80 border border-sky-200/60 text-[#0284C7] flex items-center justify-center shrink-0"
              >
                <Star className="w-[18px] h-[18px]" />
              </div>
              <div className="col-start-2 row-start-1 text-2xl font-bold text-slate-700 leading-tight relative z-10">
                {planningCount}
              </div>
              <span className="col-start-2 row-start-2 text-xs font-medium text-slate-500 block relative z-10">
                Planning
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 100 32"
                className="pointer-events-none absolute right-0 bottom-0 w-24 h-8 opacity-45"
                preserveAspectRatio="none"
              >
                <path
                  d="M0,24 Q22,19 46,21 T74,11 T100,14 L100,32 L0,32 Z"
                  fill="rgba(14, 165, 233, 0.16)"
                />
                <path
                  d="M0,24 Q22,19 46,21 T74,11 T100,14"
                  fill="none"
                  stroke="#0EA5E9"
                  strokeWidth="1.75"
                />
              </svg>
            </div>
          </>
        )}
      </div>

      {/* Filter Pills + Search + View Switcher Bar */}
      <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Status Filter Pills (single balanced line on mobile) */}
        <div className="flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 overflow-x-auto ct-no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedStatus('')}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              !selectedStatus
                ? 'bg-[#0369A1] border-[#0369A1] text-white shadow-xs shadow-sky-600/20'
                : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-200 hover:text-slate-900'
            }`}
          >
            All
          </button>
          {['Completed', 'In Progress', 'Planning'].map((status) => {
            const active = selectedStatus === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setSelectedStatus(active ? '' : status)}
                className={`px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-200 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>

        {/* Search + Dropdown + Grid/List Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5 flex-1 lg:max-w-lg justify-end">
          <div className="relative flex-1 min-w-0 sm:min-w-[200px]">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects by title, stack, or description..."
              aria-label="Search projects by title, stack, or description"
              className="w-full bg-slate-50/70 border border-slate-200 rounded-full pl-9 pr-3 sm:pr-4 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0EA5E9] focus-visible:ring-2 focus-visible:ring-[#0EA5E9] outline-none transition-colors"
            />
          </div>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Filter projects by status"
            className="bg-white border border-slate-200/90 rounded-full px-3 sm:px-3.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#0EA5E9] focus-visible:ring-2 focus-visible:ring-[#0EA5E9] outline-none cursor-pointer shrink-0"
          >
            <option value="">All Statuses</option>
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Project layout view"
            className="hidden sm:inline-flex items-center p-0.5 bg-slate-100 rounded-xl border border-slate-200/70 shrink-0"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#0EA5E9] text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#0EA5E9] text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Projects Grid / List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : loadError ? (
        <NetworkErrorState title="Could not load projects" message={loadError} onRetry={fetchProjects} />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          title={search || selectedStatus ? 'No matching projects found' : 'No projects added yet'}
          hint={
            search || selectedStatus
              ? 'Try adjusting your search criteria or resetting the status filter.'
              : 'Add your full-stack applications, open-source work, and technical projects to showcase your hands-on experience.'
          }
          actionLabel={search || selectedStatus ? 'Clear Filters' : 'Add First Project'}
          onAction={
            search || selectedStatus
              ? () => {
                  setSearch('');
                  setSelectedStatus('');
                }
              : handleOpenAddModal
          }
        />
      ) : (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
              : 'space-y-4'
          }
        >
          {projects.map((proj, index) => {
            const cover = CARD_COVERS[index % CARD_COVERS.length];
            const CoverIcon = cover.icon;
            const projectItems = Array.isArray(proj.checklist) ? proj.checklist : [];
            const completedItems = domainChecklist.filter((item) =>
              projectItems.includes(item)
            );
            const checklistPct =
              domainChecklist.length > 0
                ? Math.round((completedItems.length / domainChecklist.length) * 100)
                : proj.status === 'Completed'
                ? 100
                : proj.status === 'In Progress'
                ? 50
                : 0;
            const barColor =
              checklistPct === 100 || proj.status === 'Completed'
                ? 'bg-emerald-500'
                : checklistPct > 0
                ? 'bg-[#0EA5E9]'
                : 'bg-slate-300';
            const dateLabel = proj.endDate || proj.startDate || proj.createdAt;

            return (
              <div
                key={proj._id}
                style={{ animationDelay: `${Math.min(index * 20, 120)}ms` }}
                className={`bg-white/95 rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] hover:border-sky-200 overflow-hidden ct-card-hover ct-app-card-enter flex ${
                  viewMode === 'grid' ? 'flex-col' : 'flex-col sm:flex-row'
                }`}
              >
                {/* Decorative Top Cover Banner */}
                <div
                  className={`relative overflow-hidden flex items-center justify-center shrink-0 ${cover.bg} ${
                    viewMode === 'grid' ? 'h-24 w-full' : 'h-24 sm:h-auto sm:w-44'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center backdrop-blur-xs shadow-sm ${cover.badgeBg}`}
                  >
                    <CoverIcon className="w-6 h-6" />
                  </div>

                  {/* Subtle decorative code/dots pattern */}
                  <div
                    aria-hidden="true"
                    className={`absolute left-3.5 bottom-2.5 text-[10px] font-mono opacity-40 ${
                      cover.light ? 'text-slate-600' : 'text-white'
                    }`}
                  >
                    {proj.technologies?.[0] || activeDomain.name}
                  </div>

                  <div className="absolute top-3 right-3">
                    <StatusBadge status={proj.status} />
                  </div>
                </div>

                {/* Card Body & Footer */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    {/* Title */}
                    <h3 className="font-bold text-base sm:text-[17px] text-slate-900 leading-snug tracking-tight">
                      {proj.name}
                    </h3>

                    {/* Description */}
                    <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed line-clamp-2">
                      {proj.description || 'No detailed description provided.'}
                    </p>

                    {/* Tech Stack Pills */}
                    {proj.technologies && proj.technologies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {proj.technologies.map((tech, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100/90 text-slate-700 border border-slate-200/70"
                          >
                            <span
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 rounded-full ${
                                TECH_DOT_COLORS[i % TECH_DOT_COLORS.length]
                              }`}
                            />
                            <span>{tech}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Domain Checklist Progress */}
                    {domainChecklist.length > 0 && (
                      <div className="pt-1 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-500">Checklist</span>
                          <span className="font-bold text-slate-800">
                            {completedItems.length}/{domainChecklist.length} done
                          </span>
                        </div>

                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                            style={{ width: `${checklistPct}%` }}
                          />
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {domainChecklist.map((item) => {
                            const isChecked = projectItems.includes(item);
                            return (
                              <span
                                key={item}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border capitalize ${
                                  isChecked
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-50 text-slate-500 border-slate-200/70'
                                }`}
                              >
                                {isChecked && <Check className="w-3 h-3" />}
                                <span>{item}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Footer: Links, Date and Actions */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-3 text-xs">
                      {dateLabel && (
                        <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            {new Date(dateLabel).toLocaleDateString('en-US', {
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </span>
                      )}

                      {proj.githubUrl && (
                        <a
                          href={proj.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#0284C7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] rounded"
                          title="GitHub Repository"
                          aria-label={`View GitHub repository for ${proj.name}`}
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          <span>Code</span>
                        </a>
                      )}

                      {proj.liveUrl && (
                        <a
                          href={proj.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#0284C7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] rounded"
                          title="Live Deployment"
                          aria-label={`View live demo for ${proj.name}`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>Demo</span>
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEditModal(proj)}
                        className="p-1.5 text-slate-500 hover:text-[#0284C7] hover:bg-sky-50 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                        title="Edit project"
                        aria-label={`Edit project ${proj.name}`}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(proj._id)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        title="Delete project"
                        aria-label={`Delete project ${proj.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Project Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
        >
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90dvh] overflow-y-auto shadow-xl p-5 sm:p-6 space-y-5 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 id="project-modal-title" className="text-lg font-bold text-slate-900">
                {editingProject ? 'Edit Project' : 'Add Project to Portfolio'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Project Title *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData({ ...formData, name: e.target.value });
                    if (formErrors.name) setFormErrors({ ...formErrors, name: '' });
                  }}
                  placeholder="e.g. AI-Powered Placement Prep App"
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none transition-colors ${
                    formErrors.name
                      ? 'border-rose-400 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus:border-[#0EA5E9] focus-visible:ring-[#0EA5E9]'
                  }`}
                />
                {formErrors.name && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Key features, architecture, and impact of the project..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-[#0EA5E9] focus-visible:ring-2 focus-visible:ring-[#0EA5E9] outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-[#0EA5E9] focus-visible:ring-2 focus-visible:ring-[#0EA5E9] outline-none"
                  >
                    {PROJECT_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Technologies (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formData.technologies}
                    onChange={(e) => setFormData({ ...formData, technologies: e.target.value })}
                    placeholder="React, Node.js, MongoDB"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-[#0EA5E9] focus-visible:ring-2 focus-visible:ring-[#0EA5E9] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    GitHub URL
                  </label>
                  <input
                    type="url"
                    value={formData.githubUrl}
                    onChange={(e) => {
                      setFormData({ ...formData, githubUrl: e.target.value });
                      if (formErrors.githubUrl) setFormErrors({ ...formErrors, githubUrl: '' });
                    }}
                    placeholder="https://github.com/..."
                    className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                      formErrors.githubUrl
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-[#0EA5E9] focus-visible:ring-[#0EA5E9]'
                    }`}
                  />
                  {formErrors.githubUrl && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.githubUrl}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Live Demo URL
                  </label>
                  <input
                    type="url"
                    value={formData.liveUrl}
                    onChange={(e) => {
                      setFormData({ ...formData, liveUrl: e.target.value });
                      if (formErrors.liveUrl) setFormErrors({ ...formErrors, liveUrl: '' });
                    }}
                    placeholder="https://myproject.vercel.app"
                    className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                      formErrors.liveUrl
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-[#0EA5E9] focus-visible:ring-[#0EA5E9]'
                    }`}
                  />
                  {formErrors.liveUrl && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.liveUrl}</p>
                  )}
                </div>
              </div>

              {domainChecklist.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    {activeDomain.name} Checklist
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {domainChecklist.map((item) => {
                      const isChecked =
                        Array.isArray(formData.checklist) && formData.checklist.includes(item);
                      return (
                        <label
                          key={item}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-sm cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-sky-50/70 border-sky-200 text-sky-900 font-medium'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/70'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleChecklistItem(item)}
                            className="w-4 h-4 rounded border-slate-300 text-[#0EA5E9] focus:ring-[#0EA5E9] cursor-pointer"
                          />
                          <span className="capitalize">{item}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
                >
                  {isSubmitting ? 'Saving...' : editingProject ? 'Save Changes' : 'Add Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reusable ConfirmDialog for deletion */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmId)}
        title="Delete Project?"
        message="Delete this project? This cannot be undone."
        confirmLabel="Delete Project"
        isDestructive={true}
        loading={isSubmitting}
        onConfirm={() => handleDelete(deleteConfirmId)}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};

export default Projects;
