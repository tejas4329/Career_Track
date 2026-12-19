import React, { useState, useEffect, useMemo } from 'react';
import API from '../api/axios';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import NetworkErrorState from '../components/common/NetworkErrorState';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { getDomain } from '../config/domains';
import {
  Target,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  X,
  Calendar,
  RotateCcw,
  Sparkles,
  Clock,
  Link2,
  ExternalLink,
  ArrowLeftRight,
  BookOpen,
  ListTodo,
  CalendarPlus,
} from 'lucide-react';

const GOAL_CATEGORIES = ['DSA', 'Applications', 'Skills', 'Projects', 'Learning', 'Other'];

const METRIC_OPTIONS = [
  { value: 'problems_solved', label: 'Practice Problems Solved (Auto)' },
  { value: 'sheet_topic_solved', label: 'Catalog Sheet Topic Solved (Auto)' },
  { value: 'mock_tests_completed', label: 'Mock Tests Completed (Auto)' },
  { value: 'questions_answered', label: 'Interview Questions Answered (Auto)' },
  { value: 'applications_added', label: 'Job Applications Added (Auto)' },
  { value: 'projects_completed', label: 'Projects Completed (Auto)' },
  { value: 'rounds_completed', label: 'Interview Rounds Completed (Auto)' },
  { value: 'custom', label: 'Custom (Manual +1 Done / Task)' },
];

const METRIC_LABELS = {
  problems_solved: 'Practice Problems',
  sheet_topic_solved: 'Sheet Topic',
  mock_tests_completed: 'Mock Tests',
  questions_answered: 'Questions Answered',
  applications_added: 'Applications',
  projects_completed: 'Projects',
  rounds_completed: 'Interview Rounds',
  custom: 'Manual',
};

const TEMPLATE_DOMAINS = [
  { key: 'mern', label: 'MERN Developer' },
  { key: 'data_analyst', label: 'Data Analyst' },
  { key: 'java_backend', label: 'Java Backend' },
  { key: 'all', label: 'All Domains' },
];

const Goals = () => {
  const toast = useToast();
  const { user } = useAuth();
  const domain = getDomain(user?.domain);
  const userDomainKey = domain.key;

  const [goals, setGoals] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Weekly Plan state
  const [planData, setPlanData] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planMode, setPlanMode] = useState('current'); // 'current' | 'next'
  const [showPlanCard, setShowPlanCard] = useState(false);
  const [selectedPlanKeys, setSelectedPlanKeys] = useState(() => new Set());
  const [planItems, setPlanItems] = useState([]);
  const [acceptingPlan, setAcceptingPlan] = useState(false);

  // Template Browser Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [swapTargetIndex, setSwapTargetIndex] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [tplDomainFilter, setTplDomainFilter] = useState(userDomainKey);
  const [tplLevelFilter, setTplLevelFilter] = useState('');
  const [tplSkillFilter, setTplSkillFilter] = useState('');

  // Task completion / proof URL drafts
  const [proofDrafts, setProofDrafts] = useState({});
  const [completingId, setCompletingId] = useState(null);

  // Add/Edit Goal Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const defaultWeekEnd = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  };

  const [formData, setFormData] = useState(() => ({
    title: '',
    category: 'DSA',
    kind: 'auto',
    metric: 'problems_solved',
    topic: '',
    target: 10,
    currentProgress: 0,
    weekEnd: defaultWeekEnd(),
  }));

  const getItemId = (item, idx) => item.templateKey || item.sourceGoalId || `plan-${idx}`;

  const loadPlan = async (weekMode = 'current') => {
    try {
      setPlanLoading(true);
      const res = await API.get(`/goals/plan?week=${encodeURIComponent(weekMode)}`);
      if (res.data.success && res.data.data) {
        const data = res.data.data;
        setPlanData(data);
        setPlanItems(data.items || []);
        setSelectedPlanKeys(new Set((data.items || []).map((item, idx) => getItemId(item, idx))));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate weekly plan');
    } finally {
      setPlanLoading(false);
    }
  };

  const fetchGoalsAndSummary = async ({ reloadPlanIfEmpty = true } = {}) => {
    try {
      setLoading(true);
      setLoadError('');
      const [goalsRes, summaryRes] = await Promise.all([
        API.get('/goals'),
        API.get('/goals/summary?week=current'),
      ]);

      if (goalsRes.data.success) {
        setGoals(goalsRes.data.data || []);
      }

      if (summaryRes.data.success) {
        const sum = summaryRes.data.data;
        setSummary(sum);
        if (reloadPlanIfEmpty && (sum?.total || 0) === 0) {
          setPlanMode('current');
          setShowPlanCard(true);
          loadPlan('current');
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch weekly goals';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTplDomainFilter(userDomainKey);
    fetchGoalsAndSummary({ reloadPlanIfEmpty: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userDomainKey]);

  // Fetch templates when drawer opens or filter changes
  useEffect(() => {
    if (!isDrawerOpen) return;
    let cancelled = false;

    const loadTemplates = async () => {
      try {
        setTemplatesLoading(true);
        const params = new URLSearchParams();
        if (tplDomainFilter) params.append('domain', tplDomainFilter);
        if (tplLevelFilter) params.append('level', tplLevelFilter);
        if (tplSkillFilter) params.append('skill', tplSkillFilter);

        const res = await API.get(`/goals/templates?${params.toString()}`);
        if (!cancelled && res.data.success) {
          setTemplates(res.data.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(err.response?.data?.message || 'Failed to load templates');
        }
      } finally {
        if (!cancelled) setTemplatesLoading(false);
      }
    };

    loadTemplates();
    return () => {
      cancelled = true;
    };
  }, [isDrawerOpen, tplDomainFilter, tplLevelFilter, tplSkillFilter, toast]);

  const availableDrawerSkills = useMemo(() => {
    if (tplDomainFilter === 'mern' || tplDomainFilter === 'data_analyst') {
      return getDomain(tplDomainFilter).skills.map((s) => s.name);
    }
    const set = new Set();
    templates.forEach((t) => (t.focusSkills || []).forEach((s) => set.add(s)));
    return Array.from(set);
  }, [tplDomainFilter, templates]);

  const handleOpenDrawerForBrowse = () => {
    setSwapTargetIndex(null);
    setTplDomainFilter(userDomainKey);
    setTplLevelFilter('');
    setTplSkillFilter('');
    setIsDrawerOpen(true);
  };

  const handleOpenDrawerForSwap = (index) => {
    setSwapTargetIndex(index);
    setTplDomainFilter(userDomainKey);
    setTplLevelFilter('');
    setTplSkillFilter('');
    setIsDrawerOpen(true);
  };

  const handleSwapOrAddTemplate = async (tpl) => {
    if (swapTargetIndex !== null) {
      const replacement = {
        templateKey: tpl.key,
        domain: tpl.domain,
        title: tpl.title,
        description: tpl.description || '',
        kind: tpl.kind,
        metric: tpl.metric || (tpl.kind === 'auto' ? 'problems_solved' : 'custom'),
        target: tpl.target,
        minTarget: tpl.minTarget || 1,
        maxTarget: tpl.maxTarget || 50,
        topic: tpl.topic || '',
        level: tpl.level || 'beginner',
        focusSkills: tpl.focusSkills || [],
        priority: tpl.priority || 'medium',
        estimatedMinutes: tpl.estimatedMinutes || 30,
        carriedOver: false,
        reason: 'Swapped from template browser',
      };

      setPlanItems((prev) => {
        const next = [...prev];
        next[swapTargetIndex] = replacement;
        return next;
      });
      setSelectedPlanKeys((prev) => {
        const next = new Set(prev);
        next.add(getItemId(replacement, swapTargetIndex));
        return next;
      });
      setIsDrawerOpen(false);
      setSwapTargetIndex(null);
      toast.success(`Swapped in "${tpl.title}"`);
      return;
    }

    // Direct add to current week
    try {
      setAcceptingPlan(true);
      const res = await API.post('/goals/plan/accept', {
        week: planMode,
        items: [
          {
            templateKey: tpl.key,
            kind: tpl.kind,
            metric: tpl.metric,
            target: tpl.target,
            topic: tpl.topic,
            title: tpl.title,
            description: tpl.description,
            estimatedMinutes: tpl.estimatedMinutes,
            focusSkills: tpl.focusSkills,
          },
        ],
      });
      if (res.data.success) {
        if (res.data.createdCount > 0) {
          toast.success(`Added "${tpl.title}" to your week!`);
        } else {
          toast.info(`"${tpl.title}" is already in this week.`);
        }
        setIsDrawerOpen(false);
        await fetchGoalsAndSummary({ reloadPlanIfEmpty: false });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add template');
    } finally {
      setAcceptingPlan(false);
    }
  };

  const togglePlanItem = (id) => {
    setSelectedPlanKeys((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handlePlanItemTargetChange = (idx, value) => {
    const parsed = Math.max(1, parseInt(value, 10) || 1);
    setPlanItems((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, target: parsed } : item))
    );
  };

  const handleAcceptPlan = async () => {
    const chosen = planItems.filter((item, idx) =>
      selectedPlanKeys.has(getItemId(item, idx))
    );

    if (chosen.length === 0) {
      toast.error('Select at least one item to add to your week.');
      return;
    }

    try {
      setAcceptingPlan(true);
      const res = await API.post('/goals/plan/accept', {
        week: planMode,
        items: chosen,
      });
      if (res.data.success) {
        toast.success(
          res.data.createdCount > 0
            ? `Added ${res.data.createdCount} goal(s) to ${planMode === 'next' ? 'next week' : 'your week'}!`
            : 'Selected goals are already scheduled.'
        );
        setShowPlanCard(false);
        await fetchGoalsAndSummary({ reloadPlanIfEmpty: false });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save weekly plan');
    } finally {
      setAcceptingPlan(false);
    }
  };

  const handlePlanNextWeek = async () => {
    setPlanMode('next');
    setShowPlanCard(true);
    await loadPlan('next');
  };

  // Task completion handler
  const handleToggleTaskComplete = async (goal) => {
    const currentlyDone = goal.status === 'Completed' || (goal.currentProgress || 0) >= goal.target;
    const proofUrl = proofDrafts[goal._id] !== undefined ? proofDrafts[goal._id] : goal.proofUrl || '';

    try {
      setCompletingId(goal._id);
      const res = await API.post(`/goals/${goal._id}/complete`, {
        completed: !currentlyDone,
        proofUrl,
      });
      if (res.data.success) {
        toast.success(!currentlyDone ? `Completed "${goal.title}"!` : `Reopened "${goal.title}"`);
        await fetchGoalsAndSummary({ reloadPlanIfEmpty: false });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update task');
    } finally {
      setCompletingId(null);
    }
  };

  const handleSaveTaskProof = async (goal) => {
    const proofUrl = proofDrafts[goal._id] ?? goal.proofUrl ?? '';
    try {
      setCompletingId(goal._id);
      const res = await API.put(`/goals/${goal._id}`, {
        proofUrl,
      });
      if (res.data.success) {
        toast.success('Proof link saved!');
        await fetchGoalsAndSummary({ reloadPlanIfEmpty: false });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save proof link');
    } finally {
      setCompletingId(null);
    }
  };

  // Custom Add/Edit Modal handlers
  const handleOpenAddModal = () => {
    setEditingGoal(null);
    setFormErrors({});
    setFormData({
      title: '',
      category: 'DSA',
      kind: 'auto',
      metric: 'problems_solved',
      topic: '',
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
      kind: goal.kind || (goal.metric && goal.metric !== 'custom' ? 'auto' : 'custom'),
      metric: goal.metric || 'custom',
      topic: goal.topic || '',
      target: goal.target,
      currentProgress: goal.currentProgress || 0,
      weekEnd:
        goal.weekEnd || goal.endDate
          ? new Date(goal.weekEnd || goal.endDate).toISOString().split('T')[0]
          : defaultWeekEnd(),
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
      const payload = {
        ...formData,
        kind: formData.metric === 'custom' ? formData.kind || 'custom' : 'auto',
      };

      if (editingGoal) {
        const res = await API.put(`/goals/${editingGoal._id}`, payload);
        if (res.data.success) {
          toast.success('Goal updated!');
        }
      } else {
        const res = await API.post('/goals', payload);
        if (res.data.success) {
          toast.success('New weekly goal created!');
        }
      }

      setIsModalOpen(false);
      await fetchGoalsAndSummary({ reloadPlanIfEmpty: false });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save goal');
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
        toast.success(`Incremented "${goal.title}" to ${nextProgress}/${goal.target}`);
        await fetchGoalsAndSummary({ reloadPlanIfEmpty: false });
      }
    } catch {
      toast.error('Failed to update progress');
    }
  };

  const handleRepeatGoal = async (goal) => {
    try {
      setIsSubmitting(true);
      const res = await API.post(`/goals/${goal._id}/repeat`);
      if (res.data.success) {
        toast.success(`Repeated "${goal.title}" for next week!`);
        await fetchGoalsAndSummary({ reloadPlanIfEmpty: false });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to repeat goal');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      setIsSubmitting(true);
      const res = await API.delete(`/goals/${id}`);
      if (res.data.success) {
        toast.success('Goal deleted!');
        setDeleteConfirmId(null);
        await fetchGoalsAndSummary({ reloadPlanIfEmpty: false });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete goal');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Split goals into Targets vs Tasks
  const taskGoals = useMemo(
    () => goals.filter((g) => g.kind === 'task'),
    [goals]
  );
  const targetGoals = useMemo(
    () => goals.filter((g) => g.kind !== 'task'),
    [goals]
  );

  // Summary metrics
  const completedCount =
    summary && summary.total > 0
      ? summary.completed
      : goals.filter((g) => g.status === 'Completed' || (g.currentProgress || 0) >= g.target).length;
  const totalSummaryCount =
    summary && summary.total > 0 ? summary.total : goals.length;
  const averageProgress =
    goals.length > 0
      ? Math.min(
          100,
          Math.round(
            goals.reduce(
              (acc, g) =>
                acc +
                Math.min(100, Math.round(((g.currentProgress || 0) / (g.target || 1)) * 100)),
              0
            ) / goals.length
          )
        )
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <PageHeader
        title="Weekly Placement Goals"
        subtitle="Build a weekly plan from domain templates or set custom targets."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenDrawerForBrowse}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>Browse templates</span>
            </button>
            <button
              onClick={handleOpenAddModal}
              aria-label="Set new weekly goal"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4" />
              <span>Set New Goal</span>
            </button>
          </div>
        }
      />

      {/* "This week's plan" Card (shown automatically when user has no goals this week, or when "Plan next week" clicked) */}
      {showPlanCard && (
        <div className="bg-white rounded-2xl border border-indigo-200 dark:border-indigo-500/30 p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {planMode === 'next' ? "Next week's plan" : "This week's plan"} • {domain.name}
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Suggested Weekly Plan
              </h2>
              <p className="text-xs text-slate-500">
                Pick the targets and tasks you want to commit to, swap any item, or adjust counts.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              {goals.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPlanCard(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              )}
              <button
                type="button"
                disabled={acceptingPlan || planLoading || planItems.length === 0}
                onClick={handleAcceptPlan}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>{acceptingPlan ? 'Adding...' : 'Add to my week'}</span>
              </button>
            </div>
          </div>

          {planLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : planItems.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No new plan suggestions"
              hint={
                planData?.items?.length === 0
                  ? 'Seed templates with `npm --prefix server run seed:goals` or browse templates to add goals manually.'
                  : 'All suggested templates are already active for this week.'
              }
              actionLabel="Browse templates"
              onAction={handleOpenDrawerForBrowse}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {planItems.map((item, idx) => {
                const id = getItemId(item, idx);
                const checked = selectedPlanKeys.has(id);

                return (
                  <div
                    key={id}
                    className={`rounded-xl border p-4 transition-all space-y-2.5 ${
                      checked
                        ? 'bg-slate-50/70 border-indigo-200 dark:border-indigo-500/40'
                        : 'bg-white border-slate-200/80 opacity-65'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePlanItem(id)}
                        aria-label={`Include ${item.title}`}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider ${
                              item.kind === 'auto'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            }`}
                          >
                            {item.kind === 'auto' ? 'Target' : 'Task'}
                          </span>
                          {item.carriedOver && (
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                              Carried over
                            </span>
                          )}
                          {item.estimatedMinutes > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <Clock className="w-3 h-3" />
                              {item.estimatedMinutes} min
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {item.title}
                        </h3>

                        {item.reason && (
                          <p className="text-xs font-medium text-indigo-600">{item.reason}</p>
                        )}

                        {item.description && (
                          <p className="text-xs text-slate-500 line-clamp-2">{item.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                      {item.kind === 'auto' ? (
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                          <span>Target:</span>
                          <input
                            type="number"
                            min={item.minTarget || 1}
                            max={item.maxTarget || 100}
                            value={item.target}
                            onChange={(e) => handlePlanItemTargetChange(idx, e.target.value)}
                            className="w-16 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-900"
                          />
                        </label>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          {(item.focusSkills || []).join(', ') || 'Action task'}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenDrawerForSwap(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>Swap</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* End-of-week Summary Card & Plan Next Week */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
              <Calendar className="w-3.5 h-3.5" />
              <span>Current Week Sprint</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Overall Weekly Completion
            </h2>
            <p className="text-sm text-slate-600 font-medium">
              {totalSummaryCount === 0
                ? '0 of 0 done'
                : `${completedCount} of ${totalSummaryCount} done`}
            </p>
          </div>

          <div className="flex items-center gap-5 p-4 bg-slate-50/80 rounded-xl border border-slate-200/80 shrink-0">
            <div className="text-right">
              <div className="text-3xl font-extrabold text-slate-900">{averageProgress}%</div>
              <span className="text-xs text-slate-600 font-medium">Average progress</span>
            </div>
            <div className="w-28 sm:w-32 bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                style={{ width: `${averageProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* End of week summary + Plan next week card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Week Wrap-Up
            </span>
            <div className="text-2xl font-extrabold text-slate-900">
              {completedCount} of {totalSummaryCount} done
            </div>
            <p className="text-xs text-slate-500">
              Unfinished targets and tasks automatically carry over when you plan next week.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePlanNextWeek}
              className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Plan next week</span>
            </button>
            {!showPlanCard && (
              <button
                type="button"
                onClick={() => {
                  setPlanMode('current');
                  setShowPlanCard(true);
                  loadPlan('current');
                }}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Suggest plan
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Goals Content: Two Groups ("Targets" and "Tasks") */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : loadError ? (
        <NetworkErrorState title="Could not load weekly goals" message={loadError} onRetry={() => fetchGoalsAndSummary({ reloadPlanIfEmpty: false })} />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No weekly goals active"
          hint="Use the suggested weekly plan above, browse domain templates, or click Set New Goal to add a custom target."
          actionLabel="Set New Goal"
          onAction={handleOpenAddModal}
        />
      ) : (
        <div className="space-y-8">
          {/* Group 1: Targets (Auto & Custom Progress Bars) */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Targets ({targetGoals.length})
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                Auto-tracked from your solved problems & applications
              </span>
            </div>

            {targetGoals.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-xs text-slate-500">
                No weekly numeric targets active. Add one from templates or click Set New Goal.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {targetGoals.map((goal) => {
                  const pct = Math.min(
                    100,
                    Math.round(((goal.currentProgress || 0) / (goal.target || 1)) * 100)
                  );
                  const remaining = Math.max(0, (goal.target || 0) - (goal.currentProgress || 0));
                  const isCompleted =
                    (goal.currentProgress || 0) >= goal.target || goal.status === 'Completed';
                  const endRaw = goal.endDate || goal.weekEnd;
                  const endDateObj = endRaw ? new Date(endRaw) : null;
                  const endDay =
                    endDateObj && !Number.isNaN(endDateObj.getTime())
                      ? Date.UTC(
                          endDateObj.getUTCFullYear(),
                          endDateObj.getUTCMonth(),
                          endDateObj.getUTCDate()
                        )
                      : null;
                  const nowDate = new Date();
                  const todayDay = Date.UTC(
                    nowDate.getUTCFullYear(),
                    nowDate.getUTCMonth(),
                    nowDate.getUTCDate()
                  );
                  const isExpired =
                    !isCompleted &&
                    (goal.status === 'Expired' || (endDay !== null && endDay < todayDay));
                  const isFinished = isCompleted || isExpired;
                  const isAuto = goal.metric && goal.metric !== 'custom';

                  return (
                    <div
                      key={goal._id}
                      className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">
                              {goal.category}
                            </span>
                            {isAuto && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100/80">
                                <Sparkles className="w-3 h-3 text-indigo-600" />
                                <span>
                                  {goal.metric === 'sheet_topic_solved' && goal.topic
                                    ? `${goal.topic} Sheet`
                                    : METRIC_LABELS[goal.metric] || 'Auto'}
                                </span>
                              </span>
                            )}
                            {goal.carriedOver && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                Carried over
                              </span>
                            )}
                          </div>
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Completed</span>
                            </span>
                          ) : isExpired ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 shrink-0">
                              <span>Expired</span>
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-slate-600 shrink-0">
                              {remaining} remaining
                            </span>
                          )}
                        </div>

                        <h3 className="font-bold text-base text-slate-900 leading-snug">
                          {goal.title}
                        </h3>

                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-600">
                              {isAuto ? 'Auto Progress' : 'Current Progress'}
                            </span>
                            <span className="font-bold text-slate-900">
                              {goal.currentProgress || 0} / {goal.target}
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

                        {(goal.endDate || goal.weekEnd) && (
                          <div className="text-xs text-slate-600 flex items-center gap-1 pt-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-500" />
                            <span>
                              Target: {new Date(goal.endDate || goal.weekEnd).toLocaleDateString()}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        {isFinished ? (
                          <button
                            onClick={() => handleRepeatGoal(goal)}
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Repeat for next week</span>
                          </button>
                        ) : !isAuto ? (
                          <button
                            onClick={() => handleIncrementProgress(goal)}
                            disabled={isCompleted}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            <span>+1 Done</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60">
                            <Sparkles className="w-3 h-3 text-indigo-500" />
                            <span>Auto-tracked</span>
                          </span>
                        )}

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenEditModal(goal)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit goal"
                            aria-label={`Edit goal ${goal.title}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(goal._id)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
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
          </section>

          {/* Group 2: Tasks (Checkbox, Optional Proof Link, Estimated Time) */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListTodo className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Tasks ({taskGoals.length})
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                Check off hands-on tasks and attach an optional proof link
              </span>
            </div>

            {taskGoals.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-xs text-slate-500">
                No action tasks this week yet. Browse templates to add skill-building or interview prep tasks.
              </div>
            ) : (
              <div className="space-y-3">
                {taskGoals.map((task) => {
                  const isDone =
                    task.status === 'Completed' || (task.currentProgress || 0) >= task.target;
                  const draftProof =
                    proofDrafts[task._id] !== undefined
                      ? proofDrafts[task._id]
                      : task.proofUrl || '';

                  return (
                    <div
                      key={task._id}
                      className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs transition-all space-y-3 ${
                        isDone
                          ? 'border-emerald-200/90 bg-emerald-50/20'
                          : 'border-slate-200/80 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={isDone}
                            disabled={completingId === task._id}
                            onChange={() => handleToggleTaskComplete(task)}
                            aria-label={`Mark task "${task.title}" as completed`}
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                          />
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`font-bold text-sm sm:text-base ${
                                  isDone ? 'line-through text-slate-500' : 'text-slate-900'
                                }`}
                              >
                                {task.title}
                              </span>
                              {task.estimatedMinutes > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                                  <Clock className="w-3 h-3" />
                                  <span>{task.estimatedMinutes} min</span>
                                </span>
                              )}
                              {task.carriedOver && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                  Carried over
                                </span>
                              )}
                            </div>

                            {task.description && (
                              <p className="text-xs text-slate-500 leading-relaxed">
                                {task.description}
                              </p>
                            )}

                            {(task.focusSkills || []).length > 0 && (
                              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                {task.focusSkills.map((sk) => (
                                  <span
                                    key={sk}
                                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100"
                                  >
                                    {sk}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 self-end sm:self-start shrink-0">
                          {isDone && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Done</span>
                            </span>
                          )}
                          <button
                            onClick={() => handleOpenEditModal(task)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit task"
                            aria-label={`Edit task ${task.title}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(task._id)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete task"
                            aria-label={`Delete task ${task.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Optional Proof Link Field */}
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pl-7 pt-2 border-t border-slate-100">
                        <div className="relative flex-1">
                          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                            <Link2 className="w-3.5 h-3.5" />
                          </div>
                          <input
                            type="url"
                            value={draftProof}
                            onChange={(e) =>
                              setProofDrafts((prev) => ({
                                ...prev,
                                [task._id]: e.target.value,
                              }))
                            }
                            placeholder="Optional proof URL (GitHub PR, commit, notebook, or blog link)..."
                            aria-label={`Proof URL for ${task.title}`}
                            className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={completingId === task._id}
                            onClick={() => handleSaveTaskProof(task)}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                          >
                            Save link
                          </button>
                          {task.proofUrl && (
                            <a
                              href={task.proofUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Browse Templates Slide-Over Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs ct-backdrop-fade"
            onClick={() => setIsDrawerOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Browse goal templates"
            className="relative z-10 w-full max-w-lg bg-white border-l border-slate-200 h-full flex flex-col shadow-2xl ct-drawer-slide-right"
          >
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {swapTargetIndex !== null ? 'Swap Plan Item' : 'Browse Goal Templates'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {swapTargetIndex !== null
                    ? 'Choose a template to swap into your weekly plan.'
                    : 'Filter curated targets and tasks by domain, level, and skill.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Close templates drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Filters */}
            <div className="p-4 border-b border-slate-100 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={tplDomainFilter}
                onChange={(e) => {
                  setTplDomainFilter(e.target.value);
                  setTplSkillFilter('');
                }}
                aria-label="Filter templates by domain"
                className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 outline-none"
              >
                {TEMPLATE_DOMAINS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>

              <select
                value={tplLevelFilter}
                onChange={(e) => setTplLevelFilter(e.target.value)}
                aria-label="Filter templates by level"
                className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 outline-none"
              >
                <option value="">All Levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="all">General</option>
              </select>

              <select
                value={tplSkillFilter}
                onChange={(e) => setTplSkillFilter(e.target.value)}
                aria-label="Filter templates by skill"
                className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 outline-none"
              >
                <option value="">All Skills</option>
                {availableDrawerSkills.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Drawer Template List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {templatesLoading ? (
                <div className="space-y-3">
                  <SkeletonCard />
                  <SkeletonCard />
                </div>
              ) : templates.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No templates found"
                  hint="Run `npm --prefix server run seed:goals` or clear your drawer filters."
                  actionLabel="Reset Filters"
                  onAction={() => {
                    setTplDomainFilter(userDomainKey);
                    setTplLevelFilter('');
                    setTplSkillFilter('');
                  }}
                />
              ) : (
                templates.map((tpl) => (
                  <div
                    key={tpl.key}
                    className="rounded-xl border border-slate-200/80 p-4 bg-white hover:border-indigo-200 transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                              tpl.kind === 'auto'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-100'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            }`}
                          >
                            {tpl.kind === 'auto' ? 'Target' : 'Task'}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600 capitalize">
                            {tpl.level}
                          </span>
                          {tpl.estimatedMinutes > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <Clock className="w-3 h-3" />
                              {tpl.estimatedMinutes}m
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-sm text-slate-900">{tpl.title}</h4>
                      </div>

                      <button
                        type="button"
                        disabled={acceptingPlan}
                        onClick={() => handleSwapOrAddTemplate(tpl)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer shrink-0"
                      >
                        {swapTargetIndex !== null ? 'Swap in' : 'Add'}
                      </button>
                    </div>

                    {tpl.description && (
                      <p className="text-xs text-slate-500 leading-relaxed">{tpl.description}</p>
                    )}

                    {(tpl.focusSkills || []).length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {tpl.focusSkills.map((sk) => (
                          <span
                            key={sk}
                            className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-50 text-slate-600 border border-slate-200"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Add / Edit Custom Goal Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-xl p-6 space-y-5 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 id="goal-modal-title" className="text-lg font-bold text-slate-900">
                {editingGoal ? 'Edit Weekly Goal' : 'Create Weekly Goal'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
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
                  className={`w-full bg-slate-50 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white outline-none ${
                    formErrors.title
                      ? 'border-rose-400'
                      : 'border-slate-200 focus:border-indigo-500'
                  }`}
                />
                {formErrors.title && (
                  <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.title}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Tracking Metric *
                </label>
                <select
                  value={formData.metric}
                  onChange={(e) => setFormData({ ...formData, metric: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                >
                  {METRIC_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {formData.metric === 'sheet_topic_solved' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Catalog Sheet Topic
                  </label>
                  <input
                    type="text"
                    value={formData.topic}
                    onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                    placeholder="e.g. Graphs or Window functions"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>
              )}

              {formData.metric === 'custom' && !editingGoal && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Goal Type
                  </label>
                  <select
                    value={formData.kind}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        kind: e.target.value,
                        target: e.target.value === 'task' ? 1 : formData.target,
                      })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  >
                    <option value="custom">Numeric Target (+1 Done)</option>
                    <option value="task">Checklist Task (Checkbox + Proof URL)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Category
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                >
                  {GOAL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className={formData.metric === 'custom' ? 'grid grid-cols-2 gap-3' : 'space-y-1'}>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Target Count *
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.target}
                    onChange={(e) => {
                      setFormData({ ...formData, target: parseInt(e.target.value, 10) || 0 });
                      if (formErrors.target) setFormErrors({ ...formErrors, target: '' });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                  {formErrors.target && (
                    <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.target}</p>
                  )}
                </div>

                {formData.metric === 'custom' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                      Current Progress
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.currentProgress}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          currentProgress: parseInt(e.target.value, 10) || 0,
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Target Deadline
                </label>
                <input
                  type="date"
                  value={formData.weekEnd}
                  onChange={(e) => setFormData({ ...formData, weekEnd: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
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
