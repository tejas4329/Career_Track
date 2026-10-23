import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonStatCard, SkeletonTableRow } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { getDomain } from '../config/domains';
import {
  Code2,
  Plus,
  Search,
  ExternalLink,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles,
  BookOpen,
  Filter,
} from 'lucide-react';

const TOPICS = [
  'Arrays',
  'Strings',
  'Hashing',
  'Two Pointers',
  'Sliding Window',
  'Binary Search',
  'Linked List',
  'Stack',
  'Queue',
  'Trees',
  'Graphs',
  'DP',
  'Greedy',
  'Backtracking',
  'Other',
];

const PLATFORMS = [
  'LeetCode',
  'GeeksforGeeks',
  'HackerRank',
  'Codeforces',
  'CodeChef',
  'InterviewBit',
  'Other',
];

const DSA = () => {
  const toast = useToast();
  const { user } = useAuth();
  const domain = getDomain(user?.domain);
  const domainPracticeLabel = domain.practice?.label || 'DSA';
  const domainTopics = domain.practice?.topics || TOPICS;
  const isDataAnalyst = domain.key === 'data_analyst';
  const defaultType = isDataAnalyst ? 'sql' : 'dsa';

  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [sort, setSort] = useState('newest');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProblem, setEditingProblem] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  // Form State
  const [formData, setFormData] = useState({
    problemName: '',
    type: defaultType,
    platform: 'LeetCode',
    problemUrl: '',
    topic: domainTopics[0] || 'Arrays',
    difficulty: 'Easy',
    status: 'Solved',
    solvedDate: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const availableTopics = Array.from(
    new Set([...domainTopics, ...(editingProblem?.topic ? [editingProblem.topic] : [])])
  );

  const fetchProblems = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (selectedTopic) params.append('topic', selectedTopic);
      if (selectedDifficulty) params.append('difficulty', selectedDifficulty);
      if (selectedStatus) params.append('status', selectedStatus);
      if (sort) params.append('sort', sort);

      const res = await API.get(`/dsa?${params.toString()}`);
      if (res.data.success) {
        setProblems(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch practice problems');
    } finally {
      setLoading(false);
    }
  };

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    fetchProblems();
  }, [search, selectedTopic, selectedDifficulty, selectedStatus, sort]);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      handleOpenAddModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  const handleOpenAddModal = () => {
    setEditingProblem(null);
    setFormErrors({});
    setFormData({
      problemName: '',
      type: defaultType,
      platform: 'LeetCode',
      problemUrl: '',
      topic: domainTopics[0] || 'Arrays',
      difficulty: 'Easy',
      status: 'Solved',
      solvedDate: new Date().toISOString().split('T')[0],
      notes: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (problem) => {
    setEditingProblem(problem);
    setFormErrors({});
    setFormData({
      problemName: problem.problemName,
      type: problem.type || defaultType,
      platform: problem.platform,
      problemUrl: problem.problemUrl || '',
      topic: problem.topic,
      difficulty: problem.difficulty,
      status: problem.status,
      solvedDate: problem.solvedDate ? new Date(problem.solvedDate).toISOString().split('T')[0] : '',
      notes: problem.notes || '',
    });
    setIsModalOpen(true);
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.problemName.trim()) {
      errors.problemName = 'Problem name is required';
    }
    if (formData.problemUrl && !/^https?:\/\/.+/i.test(formData.problemUrl.trim())) {
      errors.problemUrl = 'Please enter a valid URL (starting with http:// or https://)';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      setError(null);

      if (editingProblem) {
        const res = await API.put(`/dsa/${editingProblem._id}`, formData);
        if (res.data.success) {
          toast.success('Problem updated successfully!');
        }
      } else {
        const res = await API.post('/dsa', formData);
        if (res.data.success) {
          toast.success('Problem added successfully!');
        }
      }

      setIsModalOpen(false);
      fetchProblems();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save problem';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      setIsSubmitting(true);
      const res = await API.delete(`/dsa/${id}`);
      if (res.data.success) {
        toast.success('Problem deleted successfully!');
        setDeleteConfirmId(null);
        fetchProblems();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete problem';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Stats calculation
  const totalProblems = problems.length;
  const solvedCount = problems.filter((p) => p.status === 'Solved').length;
  const easySolved = problems.filter((p) => p.difficulty === 'Easy' && p.status === 'Solved').length;
  const mediumSolved = problems.filter((p) => p.difficulty === 'Medium' && p.status === 'Solved').length;
  const hardSolved = problems.filter((p) => p.difficulty === 'Hard' && p.status === 'Solved').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <PageHeader
        title={domainPracticeLabel === 'DSA' ? 'DSA Practice' : domainPracticeLabel}
        subtitle={
          isDataAnalyst
            ? 'Track SQL queries, Python data cleaning exercises, and analytics practice.'
            : 'Track your problem-solving journey and build consistency.'
        }
        action={
          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Problem</span>
          </button>
        }
      />

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
        {loading ? (
          <>
            <SkeletonStatCard />
            <SkeletonStatCard />
            <SkeletonStatCard />
            <SkeletonStatCard />
            <SkeletonStatCard />
          </>
        ) : (
          <>
            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Total Logged</span>
              <div className="text-2xl font-bold text-slate-900 mt-1">{totalProblems}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Total Solved</span>
              <div className="text-2xl font-bold text-indigo-600 mt-1">{solvedCount}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block">Easy Solved</span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{easySolved}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
              <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider block">Medium Solved</span>
              <div className="text-2xl font-bold text-amber-600 mt-1">{mediumSolved}</div>
            </div>

            <div className="col-span-2 sm:col-span-1 bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
              <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider block">Hard Solved</span>
              <div className="text-2xl font-bold text-rose-600 mt-1">{hardSolved}</div>
            </div>
          </>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search problems by name or notes..."
            className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500"
          />
        </div>

        {/* Dropdowns */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* Topic */}
          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            aria-label="Filter by Topic"
            className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <option value="">All Topics</option>
            {availableTopics.map((topic) => (
              <option key={topic} value={topic}>{topic}</option>
            ))}
          </select>

          {/* Difficulty */}
          <select
            value={selectedDifficulty}
            onChange={(e) => setSelectedDifficulty(e.target.value)}
            aria-label="Filter by Difficulty"
            className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <option value="">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>

          {/* Status */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Filter by Status"
            className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="Solved">Solved</option>
            <option value="Attempted">Attempted</option>
            <option value="Revisit">Revisit</option>
            <option value="Todo">Todo</option>
          </select>

          {/* Sort */}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort problems"
            className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="difficulty">Difficulty</option>
          </select>
        </div>
      </div>

      {/* Problems Table & States */}
      {!loading && problems.length === 0 ? (
        <EmptyState
          icon={Code2}
          title={search || selectedTopic || selectedDifficulty || selectedStatus ? 'No matching problems found' : 'No DSA problems logged yet'}
          hint={search || selectedTopic || selectedDifficulty || selectedStatus ? 'Try adjusting your search query or reset your difficulty/topic filters.' : 'Start your DSA preparation journey by logging your first solved problem.'}
          actionLabel="+ Add Problem"
          onAction={handleOpenAddModal}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/75 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-5">Problem</th>
                  <th className="py-3.5 px-4">Topic</th>
                  <th className="py-3.5 px-4">Difficulty</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 hidden md:table-cell">Notes</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <SkeletonTableRow key={i} columns={6} />
                  ))
                ) : (
                  problems.map((prob) => (
                    <tr key={prob._id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 px-5">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 font-semibold text-slate-900">
                            <span>{prob.problemName}</span>
                            {prob.problemUrl && (
                              <a
                                href={prob.problemUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-slate-400 hover:text-indigo-600 transition-colors p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                                aria-label={`Open ${prob.problemName} link`}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 font-medium">
                            {prob.platform}
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            prob.type === 'sql'
                              ? 'bg-sky-50 text-sky-700 border border-sky-200'
                              : prob.type === 'python'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          }`}>
                            {prob.type || 'dsa'}
                          </span>
                          <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                            {prob.topic}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <StatusBadge status={prob.difficulty} />
                      </td>

                      <td className="py-4 px-4">
                        <StatusBadge status={prob.status} />
                      </td>

                      <td className="py-4 px-4 hidden md:table-cell max-w-xs truncate text-xs text-slate-500">
                        {prob.notes || <span className="text-slate-300 italic">—</span>}
                      </td>

                      <td className="py-4 px-5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenEditModal(prob)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                            title="Edit problem"
                            aria-label={`Edit ${prob.problemName}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(prob._id)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                            title="Delete problem"
                            aria-label={`Delete ${prob.problemName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {editingProblem
                  ? `Edit ${domainPracticeLabel === 'DSA' ? 'DSA' : 'Practice'} Problem`
                  : `Add ${domainPracticeLabel === 'DSA' ? 'DSA' : 'Practice'} Problem`}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Problem Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.problemName}
                  onChange={(e) => {
                    setFormData({ ...formData, problemName: e.target.value });
                    if (formErrors.problemName) setFormErrors({ ...formErrors, problemName: null });
                  }}
                  placeholder="e.g. Trapping Rain Water or Department Top Salaries"
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white outline-none transition-colors focus-visible:ring-2 ${
                    formErrors.problemName
                      ? 'border-rose-300 focus:border-rose-500 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                  }`}
                />
                {formErrors.problemName && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.problemName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Type
                  </label>
                  <select
                    value={formData.type || defaultType}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                  >
                    <option value="dsa">DSA</option>
                    <option value="sql">SQL</option>
                    <option value="python">Python</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Platform
                  </label>
                  <select
                    value={formData.platform}
                    onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                  >
                    {PLATFORMS.map((plat) => (
                      <option key={plat} value={plat}>{plat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Topic
                  </label>
                  <select
                    value={formData.topic}
                    onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                  >
                    {availableTopics.map((top) => (
                      <option key={top} value={top}>{top}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Problem URL
                </label>
                <input
                  type="url"
                  value={formData.problemUrl}
                  onChange={(e) => {
                    setFormData({ ...formData, problemUrl: e.target.value });
                    if (formErrors.problemUrl) setFormErrors({ ...formErrors, problemUrl: null });
                  }}
                  placeholder="https://leetcode.com/problems/..."
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white outline-none transition-colors focus-visible:ring-2 ${
                    formErrors.problemUrl
                      ? 'border-rose-300 focus:border-rose-500 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                  }`}
                />
                {formErrors.problemUrl && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.problemUrl}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Difficulty
                  </label>
                  <select
                    value={formData.difficulty}
                    onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                  >
                    <option value="Solved">Solved</option>
                    <option value="Attempted">Attempted</option>
                    <option value="Revisit">Revisit</option>
                    <option value="Todo">Todo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Notes & Approach
                </label>
                <textarea
                  rows={3}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Key observations, edge cases, time complexity..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none resize-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  {isSubmitting ? 'Saving...' : editingProblem ? 'Save Changes' : 'Add Problem'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmId)}
        title={`Delete ${domainPracticeLabel === 'DSA' ? 'DSA' : 'Practice'} Problem`}
        message="Delete this problem? This cannot be undone."
        confirmText="Delete"
        loading={isSubmitting}
        onConfirm={() => handleDelete(deleteConfirmId)}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};

export default DSA;
