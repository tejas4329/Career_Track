import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import API from '../api/axios';
import PageHeader from '../components/common/PageHeader';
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
  Plus,
  Search,
  GitBranch,
  Edit2,
  Trash2,
  X,
  Globe,
  Check,
} from 'lucide-react';

const PROJECT_STATUSES = ['Planning', 'In Progress', 'Completed'];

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

  // Search & Filter
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');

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
      if (search) params.append('search', search);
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
  }, [search, selectedStatus]);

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <PageHeader
        title="Projects"
        subtitle="Showcase your projects and technical experience."
        action={
          <button
            onClick={handleOpenAddModal}
            aria-label="Add project"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add Project</span>
          </button>
        }
      />

      {/* Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {loading && projects.length === 0 ? (
          <>
            <SkeletonStatCard />
            <SkeletonStatCard />
            <SkeletonStatCard />
            <SkeletonStatCard />
          </>
        ) : (
          <>
            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
              <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">Total Projects</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{totalCount}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block">Completed</span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{completedCount}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
              <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wider block">In Progress</span>
              <div className="text-2xl font-bold text-indigo-600 mt-1">{inProgressCount}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
              <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">Planning</span>
              <div className="text-2xl font-bold text-slate-700 mt-1">{planningCount}</div>
            </div>
          </>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by title, stack, or description..."
            aria-label="Search projects by title, stack, or description"
            className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Filter projects by status"
            className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none cursor-pointer"
          >
            <option value="">All Statuses</option>
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Projects Grid */}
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((proj) => (
            <div
              key={proj._id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-slate-300 ct-card-hover flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                {/* Header: Title and Status */}
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-base text-slate-900 leading-snug">
                    {proj.name}
                  </h3>
                  <StatusBadge status={proj.status} />
                </div>

                {/* Description */}
                <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">
                  {proj.description || 'No detailed description provided.'}
                </p>

                {/* Tech Stack Pills */}
                {proj.technologies && proj.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {proj.technologies.map((tech, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/60"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}

                {/* Domain Checklist Progress */}
                {domainChecklist.length > 0 && (() => {
                  const projectItems = Array.isArray(proj.checklist) ? proj.checklist : [];
                  const completedItems = domainChecklist.filter((item) =>
                    projectItems.includes(item)
                  );

                  return (
                    <div className="pt-1 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600">Checklist</span>
                        <span className="font-semibold text-slate-700">
                          {completedItems.length}/{domainChecklist.length} done
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {domainChecklist.map((item) => {
                          const isChecked = projectItems.includes(item);
                          return (
                            <span
                              key={item}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border capitalize ${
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
                  );
                })()}
              </div>

              {/* Footer: Links and Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {proj.githubUrl && (
                    <a
                      href={proj.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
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
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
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
                    className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    title="Edit project"
                    aria-label={`Edit project ${proj.name}`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteConfirmId(proj._id)}
                    className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    title="Delete project"
                    aria-label={`Delete project ${proj.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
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
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl p-6 space-y-5 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 id="project-modal-title" className="text-lg font-bold text-slate-900">
                {editingProject ? 'Edit Project' : 'Add Project to Portfolio'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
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
                      : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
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
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none resize-none"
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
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
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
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
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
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
                              ? 'bg-indigo-50/70 border-indigo-200 text-indigo-900 font-medium'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/70'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleChecklistItem(item)}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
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
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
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
