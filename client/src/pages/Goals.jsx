import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import {
  Target,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  X,
  Calendar,
} from 'lucide-react';

const GOAL_CATEGORIES = ['DSA', 'Applications', 'Skills', 'Projects', 'Learning', 'Other'];

const Goals = () => {
  const { showToast } = useToast();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  // Form State
  const defaultWeekEnd = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  };

  const [formData, setFormData] = useState({
    title: '',
    category: 'DSA',
    target: 10,
    currentProgress: 0,
    weekEnd: defaultWeekEnd(),
  });

  const fetchGoals = async () => {
    try {
      setLoading(true);
      const res = await API.get('/goals');
      if (res.data.success) {
        setGoals(res.data.data);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to fetch weekly goals', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  const handleOpenAddModal = () => {
    setEditingGoal(null);
    setFormErrors({});
    setFormData({
      title: '',
      category: 'DSA',
      target: 10,
      currentProgress: 0,
      weekEnd: defaultWeekEnd(),
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (goal) => {
    setEditingGoal(goal);
    setFormErrors({});
    setFormData({
      title: goal.title,
      category: goal.category,
      target: goal.target,
      currentProgress: goal.currentProgress,
      weekEnd: goal.weekEnd ? new Date(goal.weekEnd).toISOString().split('T')[0] : defaultWeekEnd(),
    });
    setIsModalOpen(true);
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.title.trim()) {
      errors.title = 'Goal title is required';
    }
    if (!formData.target || formData.target < 1) {
      errors.target = 'Target must be at least 1';
    }
    if (formData.currentProgress < 0) {
      errors.currentProgress = 'Progress cannot be negative';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      if (editingGoal) {
        const res = await API.put(`/goals/${editingGoal._id}`, formData);
        if (res.data.success) {
          showToast('Goal progress updated!', 'success');
        }
      } else {
        const res = await API.post('/goals', formData);
        if (res.data.success) {
          showToast('New weekly goal created!', 'success');
        }
      }

      setIsModalOpen(false);
      fetchGoals();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save goal', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleIncrementProgress = async (goal) => {
    try {
      const nextProgress = Math.min(goal.target, (goal.currentProgress || 0) + 1);
      const res = await API.put(`/goals/${goal._id}`, {
        ...goal,
        currentProgress: nextProgress,
      });
      if (res.data.success) {
        showToast(`Incremented "${goal.title}" to ${nextProgress}/${goal.target}`, 'success');
        fetchGoals();
      }
    } catch (err) {
      showToast('Failed to update progress', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      setIsSubmitting(true);
      const res = await API.delete(`/goals/${id}`);
      if (res.data.success) {
        showToast('Goal deleted successfully!', 'success');
        setDeleteConfirmId(null);
        fetchGoals();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete goal', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Overall Weekly Progress Calculation
  const totalTarget = goals.reduce((acc, g) => acc + (g.target || 0), 0);
  const totalCurrent = goals.reduce((acc, g) => acc + (g.currentProgress || 0), 0);
  const overallPercentage = totalTarget > 0 ? Math.min(100, Math.round((totalCurrent / totalTarget) * 100)) : 0;
  const completedGoalsCount = goals.filter((g) => g.currentProgress >= g.target).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <PageHeader
        title="Weekly Placement Goals"
        subtitle="Turn your placement preparation into measurable weekly progress."
        action={
          <button
            onClick={handleOpenAddModal}
            aria-label="Set new weekly goal"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            <Plus className="w-4 h-4" />
            <span>Set New Goal</span>
          </button>
        }
      />

      {/* Current Week Overall Progress Hero Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
              <Calendar className="w-3.5 h-3.5" />
              <span>Current Week Sprint</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Overall Weekly Completion
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {goals.length === 0
                ? 'No active targets set for this week sprint.'
                : `${completedGoalsCount} of ${goals.length} target${goals.length === 1 ? '' : 's'} achieved so far.`}
            </p>
          </div>

          <div className="flex items-center gap-5 p-4 bg-slate-50/80 rounded-xl border border-slate-200/80 shrink-0">
            <div className="text-right">
              <div className="text-3xl font-extrabold text-slate-900">
                {overallPercentage}%
              </div>
              <span className="text-xs text-slate-600 font-medium">Sprint Progress</span>
            </div>
            <div className="w-28 sm:w-36 bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                style={{ width: `${overallPercentage}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Goal Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No weekly goals active"
          hint="Create measurable targets for DSA problems, applications, or skill study to maintain consistency throughout your preparation."
          actionLabel="Create Your First Goal"
          onAction={handleOpenAddModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {goals.map((goal) => {
            const pct = Math.min(
              100,
              Math.round(((goal.currentProgress || 0) / (goal.target || 1)) * 100)
            );
            const remaining = Math.max(0, (goal.target || 0) - (goal.currentProgress || 0));
            const isCompleted = goal.currentProgress >= goal.target;

            return (
              <div
                key={goal._id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  {/* Category & Status */}
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">
                      {goal.category}
                    </span>
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Completed</span>
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-slate-600">
                        {remaining} remaining
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className="font-bold text-base text-slate-900 leading-snug">
                    {goal.title}
                  </h3>

                  {/* Progress Numbers and Gauge */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">Current Progress</span>
                      <span className="font-bold text-slate-900">
                        {goal.currentProgress} / {goal.target}
                      </span>
                    </div>

                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isCompleted ? 'bg-emerald-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Deadline */}
                  {goal.weekEnd && (
                    <div className="text-xs text-slate-600 flex items-center gap-1 pt-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>Target: {new Date(goal.weekEnd).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  {/* Quick increment +1 */}
                  <button
                    onClick={() => handleIncrementProgress(goal)}
                    disabled={isCompleted}
                    aria-label={`Log 1 more completed unit for ${goal.title}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    title="Log 1 more completed unit"
                  >
                    <span>+1 Done</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditModal(goal)}
                      className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      title="Edit goal"
                      aria-label={`Edit goal ${goal.title}`}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setDeleteConfirmId(goal._id)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                      title="Delete goal"
                      aria-label={`Delete goal ${goal.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Goal Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 id="goal-modal-title" className="text-lg font-bold text-slate-900">
                {editingGoal ? 'Edit Weekly Goal' : 'Create Weekly Goal'}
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
                  Goal Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => {
                    setFormData({ ...formData, title: e.target.value });
                    if (formErrors.title) setFormErrors({ ...formErrors, title: '' });
                  }}
                  placeholder="e.g. Solve 10 Dynamic Programming Problems"
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                    formErrors.title
                      ? 'border-rose-400 focus-visible:ring-rose-500'
                      : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                  }`}
                />
                {formErrors.title && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.title}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Category
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                >
                  {GOAL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Target Count *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.target}
                    onChange={(e) => {
                      setFormData({ ...formData, target: parseInt(e.target.value) || 0 });
                      if (formErrors.target) setFormErrors({ ...formErrors, target: '' });
                    }}
                    className={`w-full bg-slate-50 border rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                      formErrors.target
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                    }`}
                  />
                  {formErrors.target && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.target}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Current Progress
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.currentProgress}
                    onChange={(e) => {
                      setFormData({ ...formData, currentProgress: parseInt(e.target.value) || 0 });
                      if (formErrors.currentProgress) setFormErrors({ ...formErrors, currentProgress: '' });
                    }}
                    className={`w-full bg-slate-50 border rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus-visible:ring-2 outline-none ${
                      formErrors.currentProgress
                        ? 'border-rose-400 focus-visible:ring-rose-500'
                        : 'border-slate-200 focus:border-indigo-500 focus-visible:ring-indigo-500'
                    }`}
                  />
                  {formErrors.currentProgress && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.currentProgress}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Target Deadline
                </label>
                <input
                  type="date"
                  value={formData.weekEnd}
                  onChange={(e) => setFormData({ ...formData, weekEnd: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 outline-none"
                />
              </div>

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
                  {isSubmitting ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmId)}
        title="Delete Weekly Goal?"
        message="Delete this goal? This cannot be undone."
        confirmLabel="Delete Goal"
        isDestructive={true}
        loading={isSubmitting}
        onConfirm={() => handleDelete(deleteConfirmId)}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};

export default Goals;
