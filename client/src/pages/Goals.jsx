import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import API from '../api/axios';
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
  Flame,
  Trophy,
  TrendingUp,
  ArrowRight,
  Lock,
  Zap,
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
    const currentlyDone =
      goal.status === 'Completed' || (goal.currentProgress || 0) >= goal.target;
    const proofUrl =
      proofDrafts[goal._id] !== undefined ? proofDrafts[goal._id] : goal.proofUrl || '';

    try {
      setCompletingId(goal._id);
      const res = await API.post(`/goals/${goal._id}/complete`, {
        completed: !currentlyDone,
        proofUrl,
      });
      if (res.data.success) {
        toast.success(
          !currentlyDone ? `Completed "${goal.title}"!` : `Reopened "${goal.title}"`
        );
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
  const taskGoals = useMemo(() => goals.filter((g) => g.kind === 'task'), [goals]);
  const targetGoals = useMemo(() => goals.filter((g) => g.kind !== 'task'), [goals]);

  // Summary metrics
  const completedCount =
    summary && summary.total > 0
      ? summary.completed
      : goals.filter((g) => g.status === 'Completed' || (g.currentProgress || 0) >= g.target)
          .length;
  const totalSummaryCount = summary && summary.total > 0 ? summary.total : goals.length;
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

  // Derived sprint window label + trend curve + next focus goal
  const weekWindowLabel = useMemo(() => {
    const today = new Date();
    const day = today.getDay();
    const mondayDiff = day === 0 ? -6 : 1 - day;
    const start = new Date(today);
    start.setDate(today.getDate() + mondayDiff);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const fmt = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${fmt(start)} – ${fmt(end)}`;
  }, []);

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - averageProgress / 100);

  const nextFocusGoal = useMemo(() => {
    const unfinished = goals.filter(
      (g) => g.status !== 'Completed' && (g.currentProgress || 0) < (g.target || 1)
    );
    if (unfinished.length === 0) return null;
    return [...unfinished].sort((a, b) => {
      const pctA = (a.currentProgress || 0) / (a.target || 1);
      const pctB = (b.currentProgress || 0) / (b.target || 1);
      return pctB - pctA; // closest to completion first
    })[0];
  }, [goals]);

  const trendPolylinePoints = useMemo(() => {
    const values =
      goals.length > 0
        ? goals
            .slice(0, 6)
            .map((g) => Math.min(100, Math.round(((g.currentProgress || 0) / (g.target || 1)) * 100)))
        : [0, 0];
    const series = values.length === 1 ? [0, values[0]] : values;
    const width = 220;
    const height = 74;
    return series
      .map((val, idx) => {
        const x = (idx / Math.max(1, series.length - 1)) * (width - 16) + 8;
        const y = height - 10 - (val / 100) * (height - 20);
        return { x, y, val };
      });
  }, [goals]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Productivity Hub Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-50/95 via-white to-cyan-50/80 dark:from-[#0F1B33] dark:via-[#131B2E] dark:to-[#0C192E] border border-sky-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-[0_6px_24px_-12px_rgba(14,165,233,0.18)] ct-app-card-enter">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-sky-300/20 dark:bg-sky-500/10 blur-3xl ct-blob-drift"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/90 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30 shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
              <span>Your Productivity Hub · {domain.name}</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Weekly Placement Goals
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Plan your weekly targets, build steady consistency, and track measurable progress toward placement.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 w-full lg:w-auto shrink-0">
            <button
              type="button"
              onClick={handleOpenDrawerForBrowse}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-sky-50/70 hover:border-sky-200 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[#0284C7] shrink-0" />
              <span>Browse templates</span>
            </button>
            <button
              onClick={handleOpenAddModal}
              aria-label="Set new weekly goal"
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-xs shadow-sky-500/20 transition-colors cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Set New Goal</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column Bento KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Overall Progress Ring (preserves Overall Weekly Completion + 1 of 3 done + averageProgress%) */}
        <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex items-center gap-4 ct-card-hover">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                className="text-slate-100 dark:text-slate-800"
              />
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="#0EA5E9"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-sm font-extrabold text-slate-900 dark:text-white">
              {averageProgress}%
            </div>
          </div>

          <div className="min-w-0 space-y-0.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate">
              Overall Weekly Completion
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold">
              {totalSummaryCount === 0
                ? '0 of 0 done'
                : `${completedCount} of ${totalSummaryCount} done`}
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0284C7] dark:text-sky-400">
              Average progress
            </span>
          </div>
        </div>

        {/* KPI 2: This Week Window */}
        <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex items-center justify-between gap-3 ct-card-hover">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-100 dark:border-sky-500/30 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">This Week</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {weekWindowLabel}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Active 7-day sprint</p>
            </div>
          </div>
          {!showPlanCard && (
            <button
              type="button"
              onClick={() => {
                setPlanMode('current');
                setShowPlanCard(true);
                loadPlan('current');
              }}
              className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 hover:bg-sky-100 border border-sky-200/70 transition-colors cursor-pointer shrink-0"
            >
              Suggest plan
            </button>
          )}
        </div>

        {/* KPI 3: Active Mix */}
        <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex items-center gap-3 ct-card-hover">
          <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 border border-amber-100 dark:border-amber-500/30 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Sprint Breakdown
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {targetGoals.length} Targets · {taskGoals.length} Tasks
            </p>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              {completedCount} completed this week
            </p>
          </div>
        </div>

        {/* KPI 4: Week Wrap-Up + Plan Next Week (preserves Week Wrap-Up + 1 of 3 done) */}
        <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs flex items-center justify-between gap-3 ct-card-hover">
          <div className="min-w-0 space-y-0.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Week Wrap-Up
            </span>
            <div className="text-base font-extrabold text-slate-900 dark:text-white">
              {completedCount} of {totalSummaryCount} done
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Carry over unfinished
            </p>
          </div>

          <button
            type="button"
            onClick={handlePlanNextWeek}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-2xs transition-colors cursor-pointer shrink-0"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Plan next week</span>
          </button>
        </div>
      </div>

      {/* "This week's plan" Card */}
      {showPlanCard && (
        <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-sky-200 dark:border-sky-500/30 p-6 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-4 ct-panel-reveal">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-500/30">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {planMode === 'next' ? "Next week's plan" : "This week's plan"} • {domain.name}
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Suggested Weekly Plan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pick the targets and tasks you want to commit to, swap any item, or adjust counts.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              {goals.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPlanCard(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              )}
              <button
                type="button"
                disabled={acceptingPlan || planLoading || planItems.length === 0}
                onClick={handleAcceptPlan}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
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
                        ? 'bg-sky-50/50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/40'
                        : 'bg-white dark:bg-slate-900/50 border-slate-200/80 dark:border-slate-800 opacity-65'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePlanItem(id)}
                        aria-label={`Include ${item.title}`}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0EA5E9] focus:ring-[#0EA5E9] cursor-pointer"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider ${
                              item.kind === 'auto'
                                ? 'bg-sky-50 text-sky-700 border border-sky-100'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            }`}
                          >
                            {item.kind === 'auto' ? 'Target' : 'Task'}
                          </span>
                          {item.carriedOver && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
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

                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {item.title}
                        </h3>

                        {item.reason && (
                          <p className="text-xs font-medium text-[#0284C7] dark:text-sky-400">
                            {item.reason}
                          </p>
                        )}

                        {item.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      {item.kind === 'auto' ? (
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
                          <span>Target:</span>
                          <input
                            type="number"
                            min={item.minTarget || 1}
                            max={item.maxTarget || 100}
                            value={item.target}
                            onChange={(e) => handlePlanItemTargetChange(idx, e.target.value)}
                            className="w-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-slate-900 dark:text-white"
                          />
                        </label>
                      ) : (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {(item.focusSkills || []).join(', ') || 'Action task'}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenDrawerForSwap(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0284C7] hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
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

      {/* Goals Content: Two Groups ("Targets" and "Tasks") */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : loadError ? (
        <NetworkErrorState
          title="Could not load weekly goals"
          message={loadError}
          onRetry={() => fetchGoalsAndSummary({ reloadPlanIfEmpty: false })}
        />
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
                <Target className="w-4 h-4 text-[#0284C7]" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Targets ({targetGoals.length})
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Auto-tracked from your solved problems &amp; applications
              </span>
            </div>

            {targetGoals.length === 0 ? (
              <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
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
                      className={`rounded-2xl border p-5 shadow-xs ct-card-hover flex flex-col justify-between space-y-4 transition-all ${
                        isCompleted
                          ? 'bg-emerald-50/35 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/30'
                          : isExpired
                          ? 'bg-rose-50/20 dark:bg-rose-500/10 border-rose-200/70 dark:border-rose-500/30'
                          : 'bg-white dark:bg-[#131B2E] border-slate-200/80 dark:border-slate-800 hover:border-sky-200'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                              {goal.category}
                            </span>
                            {isAuto && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 px-2.5 py-0.5 rounded-full border border-sky-100/80 dark:border-sky-500/30">
                                <Sparkles className="w-3 h-3 text-[#0284C7]" />
                                <span>
                                  {goal.metric === 'sheet_topic_solved' && goal.topic
                                    ? `${goal.topic} Sheet`
                                    : METRIC_LABELS[goal.metric] || 'Auto'}
                                </span>
                              </span>
                            )}
                            {goal.carriedOver && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                Carried over
                              </span>
                            )}
                          </div>
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Completed</span>
                            </span>
                          ) : isExpired ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200 shrink-0">
                              <span>Expired</span>
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0">
                              {remaining} remaining
                            </span>
                          )}
                        </div>

                        <h3 className="font-bold text-base text-slate-900 dark:text-white leading-snug">
                          {goal.title}
                        </h3>

                        <div className="space-y-1.5 pt-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-600 dark:text-slate-400">
                              {isAuto ? 'Auto Progress' : 'Current Progress'}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {goal.currentProgress || 0} / {goal.target}
                            </span>
                          </div>

                          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isCompleted ? 'bg-emerald-500' : 'bg-[#0EA5E9]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {(goal.endDate || goal.weekEnd) && (
                          <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1 pt-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-500" />
                            <span>
                              Target: {new Date(goal.endDate || goal.weekEnd).toLocaleDateString()}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        {isFinished ? (
                          <button
                            onClick={() => handleRepeatGoal(goal)}
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-sky-50 text-sky-700 hover:bg-sky-100 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Repeat for next week</span>
                          </button>
                        ) : !isAuto ? (
                          <button
                            onClick={() => handleIncrementProgress(goal)}
                            disabled={isCompleted}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full bg-sky-50 text-sky-700 hover:bg-sky-100 disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            <span>+1 Done</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 rounded-full border border-slate-200/60 dark:border-slate-700">
                            <Sparkles className="w-3 h-3 text-[#0284C7]" />
                            <span>Auto-tracked</span>
                          </span>
                        )}

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenEditModal(goal)}
                            className="p-1.5 text-slate-500 hover:text-[#0284C7] hover:bg-sky-50 rounded-full transition-colors cursor-pointer"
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
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Tasks ({taskGoals.length})
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Check off hands-on tasks and attach an optional proof link
              </span>
            </div>

            {taskGoals.length === 0 ? (
              <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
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
                      className={`rounded-2xl border p-4 sm:p-5 shadow-xs transition-all space-y-3 ${
                        isDone
                          ? 'border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/25 dark:bg-emerald-500/10'
                          : 'bg-white dark:bg-[#131B2E] border-slate-200/80 dark:border-slate-800 hover:border-sky-200'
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
                                  isDone
                                    ? 'line-through text-slate-500'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {task.title}
                              </span>
                              {task.estimatedMinutes > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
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
                              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                {task.description}
                              </p>
                            )}

                            {(task.focusSkills || []).length > 0 && (
                              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                                {task.focusSkills.map((sk) => (
                                  <span
                                    key={sk}
                                    className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-100"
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
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Done</span>
                            </span>
                          )}
                          <button
                            onClick={() => handleOpenEditModal(task)}
                            className="p-1.5 text-slate-500 hover:text-[#0284C7] hover:bg-sky-50 rounded-full transition-colors cursor-pointer"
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
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pl-7 pt-2 border-t border-slate-100 dark:border-slate-800">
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
                            className="w-full bg-slate-50/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:border-[#0EA5E9] outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={completingId === task._id}
                            onClick={() => handleSaveTaskProof(task)}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                          >
                            Save link
                          </button>
                          {task.proofUrl && (
                            <a
                              href={task.proofUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold text-[#0284C7] bg-sky-50 hover:bg-sky-100 border border-sky-200 transition-colors"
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

          {/* Bottom 3-Column Bento Insights Strip (Trend | Weekly Milestones | Next Step) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 pt-2">
            {/* Progress Trend Card */}
            <div className="lg:col-span-4 bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3 ct-card-hover">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                  <span>Goal Progress Trend</span>
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300">
                  {goals.length} active
                </span>
              </div>

              <div className="rounded-2xl bg-slate-50/85 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3">
                <svg className="w-full h-20" viewBox="0 0 220 74" aria-hidden="true">
                  <defs>
                    <linearGradient id="ctGoalTrendArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  {trendPolylinePoints.length > 1 && (
                    <>
                      <polygon
                        fill="url(#ctGoalTrendArea)"
                        points={`${trendPolylinePoints[0].x},68 ${trendPolylinePoints
                          .map((p) => `${p.x},${p.y}`)
                          .join(' ')} ${trendPolylinePoints[trendPolylinePoints.length - 1].x},68`}
                      />
                      <polyline
                        fill="none"
                        stroke="#0EA5E9"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={trendPolylinePoints.map((p) => `${p.x},${p.y}`).join(' ')}
                      />
                    </>
                  )}
                  {trendPolylinePoints.map((p, idx) => (
                    <circle
                      key={idx}
                      cx={p.x}
                      cy={p.y}
                      r="3.2"
                      fill="#ffffff"
                      stroke="#0284C7"
                      strokeWidth="2"
                    />
                  ))}
                </svg>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  <span>Across current week goals</span>
                  <span className="font-bold text-[#0284C7] dark:text-sky-400">
                    {averageProgress} avg
                  </span>
                </div>
              </div>
            </div>

            {/* Weekly Sprint Milestones */}
            <div className="lg:col-span-4 bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3 ct-card-hover">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" aria-hidden="true" />
                  <span>Sprint Milestones</span>
                </h2>
                <button
                  type="button"
                  onClick={handleOpenDrawerForBrowse}
                  className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Templates →
                </button>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    title: 'Kickstart Weekly Sprint (25%+)',
                    sub: averageProgress >= 25 ? "Great momentum — you're moving!" : 'Complete early exercises to unlock',
                    unlocked: averageProgress >= 25,
                  },
                  {
                    title: 'Reach Halfway Target (50%+)',
                    sub: averageProgress >= 50 ? 'Past halfway for the week!' : 'Aim for 50% average completion',
                    unlocked: averageProgress >= 50,
                  },
                  {
                    title: 'Clear All Weekly Goals (100%)',
                    sub: averageProgress === 100 ? 'Every goal cleared!' : 'Finish all targets & tasks',
                    unlocked: averageProgress === 100,
                  },
                ].map((ms) => (
                  <div
                    key={ms.title}
                    className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          ms.unlocked
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {ms.unlocked ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Lock className="w-3 h-3" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {ms.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {ms.sub}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Next Step Deep Ocean Azure Card */}
            <div className="md:col-span-2 lg:col-span-4 rounded-3xl bg-gradient-to-br from-[#075985] via-[#0369A1] to-[#0284C7] text-white p-5 shadow-md relative overflow-hidden flex flex-col justify-between gap-4">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-6 -bottom-6 w-32 h-32 rounded-full bg-white/10 blur-xl"
              />
              <div className="space-y-2 relative z-10">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-200">
                  <Zap className="w-3.5 h-3.5 text-teal-300" aria-hidden="true" />
                  <span>Next Step</span>
                </div>
                <h2 className="text-lg font-extrabold text-white leading-snug">
                  {nextFocusGoal
                    ? `Push "${nextFocusGoal.title}" across the finish line`
                    : 'All weekly goals completed!'}
                </h2>
                <p className="text-xs text-sky-100/95 leading-relaxed">
                  {nextFocusGoal
                    ? `Currently at ${nextFocusGoal.currentProgress || 0} of ${nextFocusGoal.target}. Keep momentum high this week.`
                    : 'Add another template or plan next week to stay ahead of placement deadlines.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 relative z-10">
                {nextFocusGoal && nextFocusGoal.metric === 'custom' && nextFocusGoal.kind !== 'task' ? (
                  <button
                    type="button"
                    onClick={() => handleIncrementProgress(nextFocusGoal)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white text-[#0369A1] hover:bg-sky-50 shadow-xs transition-all cursor-pointer"
                  >
                    <span>Log Progress</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={nextFocusGoal ? handleOpenDrawerForBrowse : handlePlanNextWeek}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white text-[#0369A1] hover:bg-sky-50 shadow-xs transition-all cursor-pointer"
                  >
                    <span>{nextFocusGoal ? 'Add Template' : 'Plan Next Week'}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Browse Templates Slide-Over Drawer (Portaled) */}
      {isDrawerOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs ct-backdrop-fade"
              onClick={() => setIsDrawerOpen(false)}
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Browse goal templates"
              className="relative z-10 w-full max-w-lg bg-white dark:bg-[#131B2E] border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl ct-drawer-slide-right"
            >
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {swapTargetIndex !== null ? 'Swap Plan Item' : 'Browse Goal Templates'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {swapTargetIndex !== null
                      ? 'Choose a template to swap into your weekly plan.'
                      : 'Filter curated targets and tasks by domain, level, and skill.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Close templates drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Filters */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={tplDomainFilter}
                  onChange={(e) => {
                    setTplDomainFilter(e.target.value);
                    setTplSkillFilter('');
                  }}
                  aria-label="Filter templates by domain"
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none"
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
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none"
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
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none"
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
                      className="rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 bg-white dark:bg-slate-900/50 hover:border-sky-200 transition-all space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                                tpl.kind === 'auto'
                                  ? 'bg-sky-50 text-sky-700 border border-sky-100'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                              }`}
                            >
                              {tpl.kind === 'auto' ? 'Target' : 'Task'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize">
                              {tpl.level}
                            </span>
                            {tpl.estimatedMinutes > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                <Clock className="w-3 h-3" />
                                {tpl.estimatedMinutes}m
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                            {tpl.title}
                          </h4>
                        </div>

                        <button
                          type="button"
                          disabled={acceptingPlan}
                          onClick={() => handleSwapOrAddTemplate(tpl)}
                          className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white transition-colors cursor-pointer shrink-0"
                        >
                          {swapTargetIndex !== null ? 'Swap in' : 'Add'}
                        </button>
                      </div>

                      {tpl.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          {tpl.description}
                        </p>
                      )}

                      {(tpl.focusSkills || []).length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {tpl.focusSkills.map((sk) => (
                            <span
                              key={sk}
                              className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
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
          </div>,
          document.body
        )}

      {/* Add / Edit Custom Goal Modal (Portaled) */}
      {isModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="goal-modal-title"
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
          >
            <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-xl p-5 sm:p-6 space-y-5 ct-modal-pop">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3
                  id="goal-modal-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  {editingGoal ? 'Edit Weekly Goal' : 'Create Weekly Goal'}
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  aria-label="Close modal"
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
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
                    className={`w-full bg-slate-50 dark:bg-slate-900 border rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 outline-none ${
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
                    Tracking Metric *
                  </label>
                  <select
                    value={formData.metric}
                    onChange={(e) => setFormData({ ...formData, metric: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#0EA5E9] outline-none"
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
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Catalog Sheet Topic
                    </label>
                    <input
                      type="text"
                      value={formData.topic}
                      onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                      placeholder="e.g. Graphs or Window functions"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#0EA5E9] outline-none"
                    />
                  </div>
                )}

                {formData.metric === 'custom' && !editingGoal && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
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
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#0EA5E9] outline-none"
                    >
                      <option value="custom">Numeric Target (+1 Done)</option>
                      <option value="task">Checklist Task (Checkbox + Proof URL)</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#0EA5E9] outline-none"
                  >
                    {GOAL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  className={formData.metric === 'custom' ? 'grid grid-cols-2 gap-3' : 'space-y-1'}
                >
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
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
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#0EA5E9] outline-none"
                    />
                    {formErrors.target && (
                      <p className="text-xs text-rose-600 mt-1 font-medium">{formErrors.target}</p>
                    )}
                  </div>

                  {formData.metric === 'custom' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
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
                        className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#0EA5E9] outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Target Deadline
                  </label>
                  <input
                    type="date"
                    value={formData.weekEnd}
                    onChange={(e) => setFormData({ ...formData, weekEnd: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:border-[#0EA5E9] outline-none"
                  />
                </div>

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
                    {isSubmitting ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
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
