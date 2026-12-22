import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import API from '../api/axios';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import PageHeader from '../components/common/PageHeader';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonStatCard, SkeletonTableRow, SkeletonCard } from '../components/common/Skeleton';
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
  X,
  ChevronDown,
  ChevronRight,
  StickyNote,
  Sparkles,
  BookOpen,
  Layers,
  CheckCircle2,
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
  'Dynamic Programming',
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

const CATALOG_STATUS_OPTIONS = [
  { value: 'Not Started', label: 'Not started' },
  { value: 'Attempted', label: 'Attempted' },
  { value: 'Solved', label: 'Solved' },
  { value: 'Revisit', label: 'Revisit' },
];

const STATUS_SELECT_STYLES = {
  Solved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Attempted: 'bg-amber-50 text-amber-700 border-amber-200',
  Revisit: 'bg-purple-50 text-purple-700 border-purple-200',
  'Not Started': 'bg-slate-50 text-slate-700 border-slate-200',
};

const DSA = () => {
  const toast = useToast();
  const { user } = useAuth();
  const domain = getDomain(user?.domain);
  const domainPracticeLabel = domain.practice?.label || 'DSA';
  const domainTopics = domain.practice?.topics || TOPICS;
  const isDataAnalyst = domain.key === 'data_analyst';
  const defaultType = isDataAnalyst ? 'sql' : 'dsa';
  const activeSheet = domain.practice?.catalogSheet || (isDataAnalyst ? 'sql30' : 'core75');
  const activeSheetLabel = domain.practice?.catalogSheetLabel || (isDataAnalyst ? 'SQL 30' : 'Core 75');

  // View toggle: 'catalog' | 'custom'
  const [activeView, setActiveView] = useState('catalog');

  // Catalog state
  const [catalogItems, setCatalogItems] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogTopic, setCatalogTopic] = useState('');
  const [catalogDifficulty, setCatalogDifficulty] = useState('');
  const [catalogStatus, setCatalogStatus] = useState('');
  const [expandedTopics, setExpandedTopics] = useState(() => new Set());
  const [filterCollapsedTopics, setFilterCollapsedTopics] = useState(() => new Set());
  const [updatingCatalogId, setUpdatingCatalogId] = useState(null);

  // Catalog notes modal state
  const [notesModalItem, setNotesModalItem] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [notesStatusDraft, setNotesStatusDraft] = useState('Not Started');
  const [notesDateDraft, setNotesDateDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  // Custom problems state
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Custom Filters & Search
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 180);
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [sort, setSort] = useState('newest');

  // Custom Add/Edit Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProblem, setEditingProblem] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const [formData, setFormData] = useState(() => ({
    problemName: '',
    type: defaultType,
    platform: 'LeetCode',
    problemUrl: '',
    topic: domainTopics[0] || 'Arrays',
    difficulty: 'Easy',
    status: 'Solved',
    solvedDate: new Date().toISOString().split('T')[0],
    notes: '',
  }));

  const availableTopics = Array.from(
    new Set([...domainTopics, ...(editingProblem?.topic ? [editingProblem.topic] : [])])
  );

  const fetchCustomProblems = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      params.append('customOnly', 'true');
      if (search) params.append('search', search);
      if (selectedTopic) params.append('topic', selectedTopic);
      if (selectedDifficulty) params.append('difficulty', selectedDifficulty);
      if (selectedStatus) params.append('status', selectedStatus);
      if (sort) params.append('sort', sort);

      const res = await API.get(`/dsa?${params.toString()}`);
      if (res.data.success) {
        setProblems(res.data.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch custom problems');
    } finally {
      setLoading(false);
    }
  };

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    let cancelled = false;
    const loadCatalog = async () => {
      try {
        setCatalogLoading(true);
        setCatalogError(null);
        setCatalogTopic('');
        setExpandedTopics(new Set());
        setFilterCollapsedTopics(new Set());
        const res = await API.get(`/catalog?sheet=${encodeURIComponent(activeSheet)}`);
        if (!cancelled && res.data.success) {
          setCatalogItems(res.data.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setCatalogError(err.response?.data?.message || 'Failed to load problem catalog');
        }
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    };
    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, [activeSheet]);

  useEffect(() => {
    let cancelled = false;
    const loadCustom = async () => {
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams();
        params.append('customOnly', 'true');
        if (debouncedSearch) params.append('search', debouncedSearch);
        if (selectedTopic) params.append('topic', selectedTopic);
        if (selectedDifficulty) params.append('difficulty', selectedDifficulty);
        if (selectedStatus) params.append('status', selectedStatus);
        if (sort) params.append('sort', sort);

        const res = await API.get(`/dsa?${params.toString()}`);
        if (!cancelled && res.data.success) {
          setProblems(res.data.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to fetch custom problems');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadCustom();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, selectedTopic, selectedDifficulty, selectedStatus, sort, domain.key]);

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

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      handleOpenAddModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  // Catalog derived data
  const catalogTopics = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const item of catalogItems) {
      if (item.topic && !seen.has(item.topic)) {
        seen.add(item.topic);
        list.push(item.topic);
      }
    }
    return list;
  }, [catalogItems]);

  const catalogStats = useMemo(() => {
    const total = catalogItems.length;
    const solvedItems = catalogItems.filter((i) => i.status === 'Solved');
    const solved = solvedItems.length;
    const easyTotal = catalogItems.filter((i) => i.difficulty === 'easy').length;
    const easySolved = solvedItems.filter((i) => i.difficulty === 'easy').length;
    const mediumTotal = catalogItems.filter((i) => i.difficulty === 'medium').length;
    const mediumSolved = solvedItems.filter((i) => i.difficulty === 'medium').length;
    const hardTotal = catalogItems.filter((i) => i.difficulty === 'hard').length;
    const hardSolved = solvedItems.filter((i) => i.difficulty === 'hard').length;
    const revisit = catalogItems.filter((i) => i.status === 'Revisit').length;
    const pct = total > 0 ? Math.round((solved / total) * 100) : 0;

    return {
      total,
      solved,
      easyTotal,
      easySolved,
      mediumTotal,
      mediumSolved,
      hardTotal,
      hardSolved,
      revisit,
      pct,
    };
  }, [catalogItems]);

  // Compute topic progress map across full active sheet
  const topicProgressMap = useMemo(() => {
    const map = new Map();
    for (const item of catalogItems) {
      if (!map.has(item.topic)) {
        map.set(item.topic, { topic: item.topic, total: 0, solved: 0, items: [] });
      }
      const entry = map.get(item.topic);
      entry.total += 1;
      if (item.status === 'Solved') entry.solved += 1;
      entry.items.push(item);
    }
    return map;
  }, [catalogItems]);

  // "Next up" suggestion: next unsolved problem in the weakest topic
  const nextUpSuggestion = useMemo(() => {
    if (catalogItems.length === 0) return null;

    const candidates = Array.from(topicProgressMap.values())
      .map((entry) => ({
        ...entry,
        unsolved: entry.items.filter((i) => i.status !== 'Solved'),
        completionRate: entry.total > 0 ? entry.solved / entry.total : 1,
      }))
      .filter((entry) => entry.unsolved.length > 0);

    if (candidates.length === 0) return null;

    candidates.sort((a, b) => {
      if (a.completionRate !== b.completionRate) {
        return a.completionRate - b.completionRate;
      }
      if (a.solved !== b.solved) {
        return a.solved - b.solved;
      }
      return (a.items[0]?.order || 0) - (b.items[0]?.order || 0);
    });

    const weakest = candidates[0];
    return {
      topic: weakest.topic,
      topicSolved: weakest.solved,
      topicTotal: weakest.total,
      problem: weakest.unsolved[0],
    };
  }, [catalogItems, topicProgressMap]);

  // Filtered catalog items grouped by topic
  const groupedCatalogSections = useMemo(() => {
    const searchLower = catalogSearch.trim().toLowerCase();
    const filtered = catalogItems.filter((item) => {
      if (catalogTopic && item.topic !== catalogTopic) return false;
      if (catalogDifficulty && item.difficulty !== catalogDifficulty) return false;
      if (catalogStatus && item.status !== catalogStatus) return false;
      if (searchLower) {
        const hay = `${item.title} ${item.platform} ${item.notes || ''}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    const sectionsMap = new Map();
    for (const item of filtered) {
      if (!sectionsMap.has(item.topic)) {
        const topicMeta = topicProgressMap.get(item.topic) || { solved: 0, total: 0 };
        sectionsMap.set(item.topic, {
          topic: item.topic,
          solved: topicMeta.solved,
          total: topicMeta.total,
          items: [],
        });
      }
      sectionsMap.get(item.topic).items.push(item);
    }

    return Array.from(sectionsMap.values());
  }, [catalogItems, catalogSearch, catalogTopic, catalogDifficulty, catalogStatus, topicProgressMap]);

  const hasCatalogFilters = Boolean(
    catalogSearch || catalogTopic || catalogDifficulty || catalogStatus
  );

  const isSectionExpanded = (topicName) =>
    hasCatalogFilters
      ? !filterCollapsedTopics.has(topicName)
      : expandedTopics.has(topicName);

  const allVisibleExpanded =
    groupedCatalogSections.length > 0 &&
    groupedCatalogSections.every((section) => isSectionExpanded(section.topic));

  const toggleTopicExpand = (topicName) => {
    if (hasCatalogFilters) {
      setFilterCollapsedTopics((prev) => {
        const next = new Set(prev);
        if (next.has(topicName)) {
          next.delete(topicName);
        } else {
          next.add(topicName);
        }
        return next;
      });
      return;
    }

    setExpandedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(topicName)) {
        next.delete(topicName);
      } else {
        next.add(topicName);
      }
      return next;
    });
  };

  const handleToggleAllTopics = (shouldExpand) => {
    if (hasCatalogFilters) {
      setFilterCollapsedTopics(
        shouldExpand
          ? new Set()
          : new Set(groupedCatalogSections.map((section) => section.topic))
      );
      return;
    }

    setExpandedTopics(
      shouldExpand
        ? new Set(groupedCatalogSections.map((section) => section.topic))
        : new Set()
    );
  };

  const handleCatalogStatusChange = async (item, newStatus) => {
    const previousItems = catalogItems;
    setCatalogItems((prev) =>
      prev.map((p) => (p._id === item._id ? { ...p, status: newStatus } : p))
    );
    setUpdatingCatalogId(item._id);

    try {
      const res = await API.patch(`/catalog/${item._id}/progress`, {
        status: newStatus,
      });
      if (res.data.success && res.data.data) {
        setCatalogItems((prev) =>
          prev.map((p) => (p._id === item._id ? res.data.data : p))
        );
        if (newStatus === 'Solved' && item.status !== 'Solved') {
          toast.success(`Marked "${item.title}" as Solved!`);
        }
      }
    } catch (err) {
      setCatalogItems(previousItems);
      toast.error(err.response?.data?.message || 'Failed to update problem status');
    } finally {
      setUpdatingCatalogId(null);
    }
  };

  const openNotesModal = (item) => {
    setNotesModalItem(item);
    setNotesDraft(item.notes || '');
    setNotesStatusDraft(item.status || 'Not Started');
    setNotesDateDraft(
      item.solvedDate ? new Date(item.solvedDate).toISOString().split('T')[0] : ''
    );
  };

  const handleSaveNotes = async (e) => {
    e.preventDefault();
    if (!notesModalItem) return;

    try {
      setSavingNotes(true);
      const payload = {
        status: notesStatusDraft,
        notes: notesDraft,
        solvedDate: notesDateDraft || null,
      };
      const res = await API.patch(`/catalog/${notesModalItem._id}/progress`, payload);
      if (res.data.success && res.data.data) {
        setCatalogItems((prev) =>
          prev.map((p) => (p._id === notesModalItem._id ? res.data.data : p))
        );
        toast.success('Notes and progress saved!');
        setNotesModalItem(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  // Custom problem modal handlers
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
          toast.success('Custom problem added!');
          setActiveView('custom');
        }
      }

      setIsModalOpen(false);
      fetchCustomProblems();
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
        fetchCustomProblems();
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete problem';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Custom stats calculation
  const totalProblems = problems.length;
  const solvedCount = problems.filter((p) => p.status === 'Solved').length;
  const easySolved = problems.filter((p) => p.difficulty === 'Easy' && p.status === 'Solved').length;
  const mediumSolved = problems.filter((p) => p.difficulty === 'Medium' && p.status === 'Solved').length;
  const hardSolved = problems.filter((p) => p.difficulty === 'Hard' && p.status === 'Solved').length;

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
      {/* Header */}
      <PageHeader
        title={domainPracticeLabel === 'DSA' ? 'DSA Practice' : domainPracticeLabel}
        subtitle={
          isDataAnalyst
            ? 'Master SQL queries in your curated sheet or log custom Python & analytics problems.'
            : 'Work through your curated problem sheet topic-by-topic or log custom problems.'
        }
        action={
          <button
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-xs shadow-sky-500/20 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add custom problem</span>
          </button>
        }
      />

      {/* Toggle: Catalog | My custom problems (single balanced row on mobile) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div
          role="tablist"
          aria-label="Problem source view"
          className="flex sm:inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 rounded-full overflow-x-auto ct-no-scrollbar w-full sm:w-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'catalog'}
            onClick={() => setActiveView('catalog')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeView === 'catalog'
                ? 'bg-[#0EA5E9] text-white shadow-xs shadow-sky-500/20'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>Catalog</span>
            <span
              className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${
                activeView === 'catalog'
                  ? 'bg-white/20 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {activeSheetLabel}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'custom'}
            onClick={() => setActiveView('custom')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeView === 'custom'
                ? 'bg-[#0EA5E9] text-white shadow-xs shadow-sky-500/20'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>My custom problems</span>
            <span
              className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold ${
                activeView === 'custom'
                  ? 'bg-white/20 text-white'
                  : 'bg-white text-slate-600'
              }`}
            >
              {totalProblems}
            </span>
          </button>
        </div>

        <div className="text-xs font-medium text-slate-500">
          Active domain: <span className="font-semibold text-slate-700">{domain.name}</span>
        </div>
      </div>

      {activeView === 'catalog' ? (
        <div key="view-catalog" className="space-y-6 ct-section-enter">
          {/* Catalog Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
            {catalogLoading ? (
              <>
                <SkeletonStatCard />
                <SkeletonStatCard />
                <SkeletonStatCard />
                <SkeletonStatCard />
                <SkeletonStatCard />
              </>
            ) : (
              <>
                <div className="col-span-2 sm:col-span-1 bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)]">
                  <span className="text-xs font-medium text-slate-500 block">
                    {activeSheetLabel} Progress
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-1">
                    <span className="text-2xl font-bold text-[#0284C7]">{catalogStats.solved}</span>
                    <span className="text-sm font-semibold text-slate-400">/ {catalogStats.total}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
                    <div
                      className="h-full bg-[#0EA5E9] rounded-full transition-all duration-300"
                      style={{ width: `${catalogStats.pct}%` }}
                    />
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
                  <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block">
                    Easy Solved
                  </span>
                  <div className="text-2xl font-bold text-emerald-600 mt-1">
                    {catalogStats.easySolved}
                    <span className="text-sm font-medium text-slate-400"> / {catalogStats.easyTotal}</span>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
                  <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider block">
                    Medium Solved
                  </span>
                  <div className="text-2xl font-bold text-amber-600 mt-1">
                    {catalogStats.mediumSolved}
                    <span className="text-sm font-medium text-slate-400"> / {catalogStats.mediumTotal}</span>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
                  <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider block">
                    Hard Solved
                  </span>
                  <div className="text-2xl font-bold text-rose-600 mt-1">
                    {catalogStats.hardSolved}
                    <span className="text-sm font-medium text-slate-400"> / {catalogStats.hardTotal}</span>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
                  <span className="text-xs font-semibold text-purple-700 uppercase tracking-wider block">
                    To Revisit
                  </span>
                  <div className="text-2xl font-bold text-purple-600 mt-1">{catalogStats.revisit}</div>
                </div>
              </>
            )}
          </div>

          {/* "Next up" Card */}
          {catalogLoading ? (
            <SkeletonCard />
          ) : nextUpSuggestion ? (
            <div className="bg-gradient-to-r from-sky-50/90 via-white to-slate-50 rounded-2xl border border-sky-200/80 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)]">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-700">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Next up</span>
                    <span className="text-sky-400">•</span>
                    <span>
                      Weakest topic: {nextUpSuggestion.topic} ({nextUpSuggestion.topicSolved} /{' '}
                      {nextUpSuggestion.topicTotal})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                    {nextUpSuggestion.problem.url ? (
                      <a
                        href={nextUpSuggestion.problem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900 hover:text-[#0284C7] transition-colors"
                      >
                        <span>{nextUpSuggestion.problem.title}</span>
                        <ExternalLink className="w-4 h-4 text-slate-400" />
                      </a>
                    ) : (
                      <span className="text-base font-bold text-slate-900">
                        {nextUpSuggestion.problem.title}
                      </span>
                    )}
                    <StatusBadge status={nextUpSuggestion.problem.difficulty} />
                    <span className="text-xs font-medium text-slate-500">
                      {nextUpSuggestion.problem.platform}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-start md:self-center">
                  <select
                    value={nextUpSuggestion.problem.status}
                    disabled={updatingCatalogId === nextUpSuggestion.problem._id}
                    onChange={(e) =>
                      handleCatalogStatusChange(nextUpSuggestion.problem, e.target.value)
                    }
                    aria-label={`Update status for ${nextUpSuggestion.problem.title}`}
                    className={`border rounded-xl px-3 py-1.5 text-xs font-semibold outline-none cursor-pointer transition-colors ${
                      STATUS_SELECT_STYLES[nextUpSuggestion.problem.status] ||
                      STATUS_SELECT_STYLES['Not Started']
                    }`}
                  >
                    {CATALOG_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => openNotesModal(nextUpSuggestion.problem)}
                    className={`p-2 rounded-full border transition-colors cursor-pointer ${
                      nextUpSuggestion.problem.notes
                        ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-[#0284C7] hover:border-sky-200'
                    }`}
                    title={nextUpSuggestion.problem.notes ? 'Edit notes' : 'Add notes'}
                    aria-label={`Notes for ${nextUpSuggestion.problem.title}`}
                  >
                    <StickyNote className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : catalogItems.length > 0 ? (
            <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-5 flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-emerald-900">
                  All {activeSheetLabel} problems solved!
                </h3>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Great job completing the sheet. Use Revisit status or custom problems to keep sharpening.
                </p>
              </div>
            </div>
          ) : null}

          {/* Catalog Filters */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Search catalog problems or notes..."
                className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <select
                value={catalogTopic}
                onChange={(e) => setCatalogTopic(e.target.value)}
                aria-label="Filter catalog by Topic"
                className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
              >
                <option value="">All Topics</option>
                {catalogTopics.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>

              <select
                value={catalogDifficulty}
                onChange={(e) => setCatalogDifficulty(e.target.value)}
                aria-label="Filter catalog by Difficulty"
                className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
              >
                <option value="">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>

              <select
                value={catalogStatus}
                onChange={(e) => setCatalogStatus(e.target.value)}
                aria-label="Filter catalog by Status"
                className="col-span-2 sm:col-span-1 bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
              >
                <option value="">All Statuses</option>
                {CATALOG_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Error banner */}
          {catalogError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-sm font-medium">
              {catalogError}
            </div>
          )}

          {/* Collapsible Topic Sections */}
          {catalogLoading ? (
            <div className="space-y-4">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : catalogItems.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={`No problems found in ${activeSheetLabel}`}
              hint="Run `npm run seed:catalog` in the server directory to populate the predefined catalog, or add a custom problem."
              actionLabel="+ Add custom problem"
              onAction={handleOpenAddModal}
            />
          ) : groupedCatalogSections.length === 0 ? (
            <EmptyState
              icon={Code2}
              title="No matching catalog problems"
              hint={
                hasCatalogFilters
                  ? 'Try adjusting or clearing your topic, difficulty, or status filters.'
                  : 'No catalog items matched.'
              }
              actionLabel="Clear filters"
              onAction={() => {
                setCatalogSearch('');
                setCatalogTopic('');
                setCatalogDifficulty('');
                setCatalogStatus('');
                setFilterCollapsedTopics(new Set());
              }}
            />
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 px-1">
                <p className="text-xs font-medium text-slate-500">
                  {groupedCatalogSections.length}{' '}
                  {groupedCatalogSections.length === 1 ? 'concept' : 'concepts'} · Click any concept to view problems
                </p>
                <button
                  type="button"
                  onClick={() => handleToggleAllTopics(!allVisibleExpanded)}
                  className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] hover:underline cursor-pointer"
                >
                  {allVisibleExpanded ? 'Collapse all' : 'Expand all'}
                </button>
              </div>

              {groupedCatalogSections.map((section) => {
                const isExpanded = isSectionExpanded(section.topic);
                const pct =
                  section.total > 0 ? Math.round((section.solved / section.total) * 100) : 0;

                return (
                  <div
                    key={section.topic}
                    className={`bg-white rounded-2xl border shadow-[0_2px_10px_-4px_rgba(15,23,42,0.04)] overflow-hidden transition-colors ${
                      isExpanded ? 'border-sky-200/90' : 'border-slate-200/80 hover:border-sky-200/80'
                    }`}
                  >
                    {/* Collapsible Concept Header */}
                    <button
                      type="button"
                      onClick={() => toggleTopicExpand(section.topic)}
                      aria-expanded={isExpanded}
                      className={`w-full px-3.5 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2.5 sm:gap-4 transition-colors cursor-pointer text-left ${
                        isExpanded
                          ? 'bg-sky-50/45 hover:bg-sky-50/75 dark:bg-sky-500/10'
                          : 'bg-white dark:bg-[#131B2E] hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 flex-wrap">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-[#0284C7] shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className="font-bold text-slate-900 dark:text-white text-sm sm:text-base truncate max-w-[175px] sm:max-w-none">
                          {section.topic}
                        </span>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-100 dark:border-sky-500/30 whitespace-nowrap">
                          {section.topic} {section.solved} / {section.total}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="hidden sm:block w-28 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              pct === 100 ? 'bg-emerald-500' : 'bg-[#0EA5E9]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-500 w-9 text-right">
                          {pct}%
                        </span>
                      </div>
                    </button>

                    {/* Problem Rows (rendered only when user clicks concept) */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 divide-y divide-slate-100 ct-panel-reveal">
                        {section.items.map((prob) => (
                          <div
                            key={prob._id}
                            className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {prob.url ? (
                                    <a
                                      href={prob.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1.5 font-semibold text-sm text-slate-900 hover:text-[#0284C7] transition-colors"
                                    >
                                      <span>{prob.title}</span>
                                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    </a>
                                  ) : (
                                    <span className="font-semibold text-sm text-slate-900">
                                      {prob.title}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-slate-500">
                                  <span>{prob.platform}</span>
                                  {prob.notes && (
                                    <>
                                      <span className="text-slate-300">•</span>
                                      <span className="truncate max-w-xs text-slate-500">
                                        {prob.notes}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-between sm:justify-end shrink-0">
                              <StatusBadge status={prob.difficulty} />

                              <select
                                value={prob.status}
                                disabled={updatingCatalogId === prob._id}
                                onChange={(e) =>
                                  handleCatalogStatusChange(prob, e.target.value)
                                }
                                aria-label={`Status for ${prob.title}`}
                                className={`border rounded-xl px-2.5 py-1.5 text-xs font-semibold outline-none cursor-pointer transition-colors ${
                                  STATUS_SELECT_STYLES[prob.status] ||
                                  STATUS_SELECT_STYLES['Not Started']
                                }`}
                              >
                                {CATALOG_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                onClick={() => openNotesModal(prob)}
                                className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
                                  prob.notes
                                    ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                                    : 'bg-white border-slate-200 text-slate-400 hover:text-[#0284C7] hover:border-sky-200'
                                }`}
                                title={prob.notes ? 'View/edit notes' : 'Add notes'}
                                aria-label={`Notes for ${prob.title}`}
                              >
                                <StickyNote className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div key="view-custom" className="space-y-6 ct-section-enter">
          {/* Custom Problems Statistics Cards */}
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
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                    Total Custom
                  </span>
                  <div className="text-2xl font-bold text-slate-900 mt-1">{totalProblems}</div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)]">
                  <span className="text-xs font-medium text-slate-500 block">
                    Total Solved
                  </span>
                  <div className="text-2xl font-bold text-[#0284C7] mt-1">{solvedCount}</div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
                  <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block">
                    Easy Solved
                  </span>
                  <div className="text-2xl font-bold text-emerald-600 mt-1">{easySolved}</div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
                  <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider block">
                    Medium Solved
                  </span>
                  <div className="text-2xl font-bold text-amber-600 mt-1">{mediumSolved}</div>
                </div>

                <div className="col-span-2 sm:col-span-1 bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
                  <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider block">
                    Hard Solved
                  </span>
                  <div className="text-2xl font-bold text-rose-600 mt-1">{hardSolved}</div>
                </div>
              </>
            )}
          </div>

          {/* Filter and Search Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search custom problems by name or notes..."
                className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                aria-label="Filter by Topic"
                className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <option value="">All Topics</option>
                {availableTopics.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>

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

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort problems"
                className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="name">Name</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-sm font-medium">
              {error}
            </div>
          )}

          {/* Problems Table & States */}
          {!loading && problems.length === 0 ? (
            <EmptyState
              icon={Code2}
              title={
                search || selectedTopic || selectedDifficulty || selectedStatus
                  ? 'No matching custom problems found'
                  : 'No custom problems logged yet'
              }
              hint={
                search || selectedTopic || selectedDifficulty || selectedStatus
                  ? 'Try adjusting your search query or reset your difficulty/topic filters.'
                  : 'Add any problems outside the predefined catalog here.'
              }
              actionLabel="+ Add custom problem"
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
                                    className="text-slate-400 hover:text-[#0284C7] transition-colors p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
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
                              <span
                                className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                  prob.type === 'sql'
                                    ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                    : prob.type === 'python'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-sky-50 text-sky-700 border border-sky-200'
                                }`}
                              >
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
                                className="p-1.5 text-slate-500 hover:text-[#0284C7] hover:bg-sky-50 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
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
        </div>
      )}

      {/* Catalog Notes Modal (Portaled to body so viewport centering is never trapped by ancestor transforms) */}
      {notesModalItem &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 ct-backdrop-fade">
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md max-h-[90dvh] overflow-y-auto shadow-xl p-5 sm:p-6 space-y-4 ct-modal-pop">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">{notesModalItem.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {notesModalItem.topic} • {notesModalItem.platform}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotesModalItem(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close notes modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNotes} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    value={notesStatusDraft}
                    onChange={(e) => setNotesStatusDraft(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
                  >
                    {CATALOG_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Solved Date
                  </label>
                  <input
                    type="date"
                    value={notesDateDraft}
                    onChange={(e) => setNotesDateDraft(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Notes & Approach
                </label>
                <textarea
                  rows={4}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Key insight, time/space complexity, edge cases..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-indigo-500 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNotesModalItem(null)}
                  disabled={savingNotes}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNotes}
                  className="px-5 py-2 text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingNotes ? 'Saving...' : 'Save Notes'}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}

      {/* Add / Edit Custom Problem Modal (Portaled to body so viewport centering is never trapped by ancestor transforms) */}
      {isModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 ct-backdrop-fade">
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90dvh] overflow-y-auto shadow-xl p-5 sm:p-6 space-y-5 ct-modal-pop">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {editingProblem
                  ? `Edit Custom ${domainPracticeLabel === 'DSA' ? 'DSA' : 'Practice'} Problem`
                  : `Add Custom ${domainPracticeLabel === 'DSA' ? 'DSA' : 'Practice'} Problem`}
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
                      <option key={plat} value={plat}>
                        {plat}
                      </option>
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
                      <option key={top} value={top}>
                        {top}
                      </option>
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
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
                >
                  {isSubmitting ? 'Saving...' : editingProblem ? 'Save Changes' : 'Add Problem'}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body
        )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirmId)}
        title={`Delete ${domainPracticeLabel === 'DSA' ? 'DSA' : 'Practice'} Problem`}
        message="Delete this custom problem? This cannot be undone."
        confirmText="Delete"
        loading={isSubmitting}
        onConfirm={() => handleDelete(deleteConfirmId)}
        onCancel={() => setDeleteConfirmId(null)}
      />
    </div>
  );
};

export default DSA;
