import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getDomain } from '../config/domains';
import StatusBadge from '../components/common/StatusBadge';
import PageHeader from '../components/common/PageHeader';
import { SkeletonCard } from '../components/common/Skeleton';
import MockTestRunner from '../components/interview/MockTestRunner';
import MockResultsView from '../components/interview/MockResultsView';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  GraduationCap,
  Bookmark,
  Eye,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  RotateCcw,
  BarChart2,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Sparkles,
  Clock,
  Timer,
  Zap,
  TrendingUp,
  ShieldCheck,
} from 'lucide-react';

const TABS = [
  { id: 'overview', label: 'Prep Hub', icon: Sparkles },
  { id: 'mocks', label: 'Mock tests', icon: Timer },
  { id: 'quizzes', label: 'Quizzes', icon: Play },
  { id: 'bank', label: 'Question bank', icon: BookOpen },
  { id: 'progress', label: 'My progress', icon: BarChart2 },
];

const MOCK_PRESET_CARDS = [
  {
    key: 'quick_10',
    title: 'Quick 10',
    meta: '10 questions · 15 min',
    description: 'Fast timed sprint with mixed difficulty across your domain.',
  },
  {
    key: 'standard_30',
    title: 'Standard 30 in 40 minutes',
    meta: '30 questions · 40 min',
    description: 'Full-length placement screening simulation under time pressure.',
  },
  {
    key: 'domain_mix',
    title: 'Domain Mix',
    meta: '15 questions · 25 min',
    description: 'Balanced rotation across every core topic in your domain.',
  },
];

const ACTIVE_MOCK_STORAGE_KEY = 'ct_active_mock_id';

const CONFIDENCE_LABELS = [
  { value: 1, label: '1 · Lost' },
  { value: 2, label: '2 · Shaky' },
  { value: 3, label: '3 · Okay' },
  { value: 4, label: '4 · Solid' },
  { value: 5, label: '5 · Nailed' },
];

const InterviewPrep = () => {
  const { user } = useAuth();
  const { success, error } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const domainKey = user?.domain || 'mern';
  const domainCfg = getDomain(domainKey);
  const topics = domainCfg.questionTopics || [];

  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'overview'
  );

  // Question Bank state
  const [questions, setQuestions] = useState([]);
  const [loadingBank, setLoadingBank] = useState(true);
  const [filters, setFilters] = useState({
    topic: searchParams.get('topic') || 'all',
    difficulty: 'all',
    status: 'all',
    bookmarked: false,
  });
  const [selectedOptions, setSelectedOptions] = useState({});
  const [revealedIds, setRevealedIds] = useState({});
  const [updatingQuestionId, setUpdatingQuestionId] = useState(null);

  // Quiz state
  const [quizConfig, setQuizConfig] = useState({
    topic: searchParams.get('topic') || 'all',
    count: 5,
    difficulty: 'all',
  });
  const [activeQuiz, setActiveQuiz] = useState(null); // { attemptId, topic, difficulty, questions, startedAt }
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState({}); // { [questionId]: { selectedIndex, textAnswer, selfRatedConfidence } }
  const [quizResult, setQuizResult] = useState(null);
  const [startingQuiz, setStartingQuiz] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [showAllReview, setShowAllReview] = useState(false);

  // Progress / Summary / Trend state
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(true);

  // Mock test state
  const [mockConfig, setMockConfig] = useState({
    preset: 'quick_10',
    topics: [],
    negativeMarking: false,
    negativePenalty: 0.25,
  });
  const [activeMock, setActiveMock] = useState(null);
  const [mockResult, setMockResult] = useState(null);
  const [loadingMock, setLoadingMock] = useState(false);

  const switchTab = (tabId, { force = false } = {}) => {
    if (
      !force &&
      activeTab === 'mocks' &&
      tabId !== 'mocks' &&
      activeMock &&
      activeMock.status === 'in_progress'
    ) {
      const confirmed = window.confirm(
        'You have a timed mock test in progress (the countdown continues on the server). Leave this screen?'
      );
      if (!confirmed) return;
    }
    setActiveTab(tabId);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    if (tabId !== 'mocks') {
      next.delete('mockId');
    }
    setSearchParams(next, { replace: true });
  };

  const fetchQuestions = useCallback(async () => {
    setLoadingBank(true);
    try {
      const params = new URLSearchParams();
      if (filters.topic !== 'all') params.set('topic', filters.topic);
      if (filters.difficulty !== 'all') params.set('difficulty', filters.difficulty);
      if (filters.status !== 'all') params.set('status', filters.status);
      if (filters.bookmarked) params.set('bookmarked', 'true');

      const res = await API.get(`/questions?${params.toString()}`);
      setQuestions(res.data?.data || []);
    } catch (err) {
      error(err.response?.data?.message || 'Failed to load question bank.');
    } finally {
      setLoadingBank(false);
    }
  }, [filters, error]);

  const fetchSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const [summaryRes, trendRes] = await Promise.all([
        API.get('/interview/summary'),
        API.get('/interview/trend'),
      ]);
      setSummary(summaryRes.data?.data || null);
      setTrend(trendRes.data?.data || null);
    } catch (err) {
      error(err.response?.data?.message || 'Failed to load interview progress.');
    } finally {
      setLoadingSummary(false);
    }
  }, [error]);

  const resumeMockById = useCallback(
    async (mockId) => {
      if (!mockId) return;
      setLoadingMock(true);
      try {
        const res = await API.get(`/mocks/${mockId}/state`);
        const state = res.data?.data;
        if (!state) return;

        if (state.status === 'in_progress') {
          localStorage.setItem(ACTIVE_MOCK_STORAGE_KEY, String(state.attemptId));
          setActiveMock(state);
          setMockResult(null);
        } else {
          localStorage.removeItem(ACTIVE_MOCK_STORAGE_KEY);
          const submitRes = await API.post(`/mocks/${mockId}/submit`, {});
          setMockResult(submitRes.data?.data || null);
          setActiveMock(null);
        }
      } catch (err) {
        localStorage.removeItem(ACTIVE_MOCK_STORAGE_KEY);
        error(err.response?.data?.message || 'Could not resume mock test.');
      } finally {
        setLoadingMock(false);
      }
    },
    [error]
  );

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      topic: prev.topic !== 'all' && !topics.includes(prev.topic) ? 'all' : prev.topic,
    }));
  }, [domainKey]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions, domainKey]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary, domainKey]);

  // Resume active mock test on refresh via ?mockId=... or stored mock ID
  useEffect(() => {
    const urlMockId = searchParams.get('mockId');
    const savedMockId = localStorage.getItem(ACTIVE_MOCK_STORAGE_KEY);
    const idToResume = urlMockId || (activeTab === 'mocks' ? savedMockId : null);
    if (idToResume && !activeMock && !mockResult) {
      resumeMockById(idToResume);
    }
  }, [searchParams, activeTab, activeMock, mockResult, resumeMockById]);

  const patchQuestionProgress = async (questionId, payload, toastMsg) => {
    setUpdatingQuestionId(questionId);
    try {
      const res = await API.patch(`/questions/${questionId}/progress`, payload);
      const updated = res.data?.data;
      if (updated) {
        setQuestions((prev) => prev.map((q) => (q._id === questionId ? updated : q)));
        if (updated.correctIndex !== null || updated.modelAnswer) {
          setRevealedIds((prev) => ({ ...prev, [questionId]: true }));
        }
      }
      if (toastMsg) success(toastMsg);
      fetchSummary();
      return res.data;
    } catch (err) {
      error(err.response?.data?.message || 'Failed to update question progress.');
      return null;
    } finally {
      setUpdatingQuestionId(null);
    }
  };

  const handleRevealCard = async (q) => {
    const selectedIdx = selectedOptions[q._id];
    const payload =
      q.type === 'mcq' && selectedIdx !== undefined
        ? { selectedIndex: selectedIdx }
        : { reveal: true };
    const result = await patchQuestionProgress(q._id, payload);
    if (result) {
      setRevealedIds((prev) => ({ ...prev, [q._id]: true }));
    }
  };

  const handleToggleBookmark = (q) => {
    patchQuestionProgress(
      q._id,
      { bookmarked: !q.progress?.bookmarked },
      q.progress?.bookmarked ? 'Removed bookmark' : 'Bookmarked question'
    );
  };

  const handleConfidenceSelect = (q, value) => {
    const msg =
      value <= 2
        ? 'Marked for revision tomorrow'
        : `Saved confidence (${value}/5)`;
    patchQuestionProgress(q._id, { confidence: value }, msg);
  };

  const handleToggleNeedsRevision = (q) => {
    const currentlyNeeds = q.progress?.status === 'needs revision';
    const nextStatus = currentlyNeeds ? 'practiced' : 'needs revision';
    patchQuestionProgress(
      q._id,
      { status: nextStatus },
      currentlyNeeds ? 'Marked as practiced' : 'Added to revision queue for tomorrow'
    );
  };

  const handleStartQuiz = async (overrideTopic) => {
    const chosenTopic = overrideTopic ?? quizConfig.topic;
    setStartingQuiz(true);
    setQuizResult(null);
    setShowAllReview(false);
    try {
      const res = await API.post('/quizzes', {
        topic: chosenTopic,
        count: quizConfig.count,
        difficulty: quizConfig.difficulty,
      });
      const data = res.data?.data;
      setActiveQuiz(data);
      setQuizIndex(0);
      setQuizAnswers({});
      if (overrideTopic) {
        setQuizConfig((prev) => ({ ...prev, topic: overrideTopic }));
      }
      switchTab('quizzes');
    } catch (err) {
      error(err.response?.data?.message || 'Could not start quiz.');
    } finally {
      setStartingQuiz(false);
    }
  };

  const handleQuizAnswerChange = (questionId, patch) => {
    setQuizAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...(prev[questionId] || {}),
        questionId,
        ...patch,
      },
    }));
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    setSubmittingQuiz(true);
    try {
      const formattedAnswers = activeQuiz.questions.map((q) => {
        const entry = quizAnswers[q._id] || {};
        return {
          questionId: q._id,
          selectedIndex: entry.selectedIndex ?? null,
          textAnswer: entry.textAnswer || '',
          selfRatedConfidence: entry.selfRatedConfidence ?? null,
        };
      });

      const res = await API.post(`/quizzes/${activeQuiz.attemptId}/submit`, {
        answers: formattedAnswers,
      });
      setQuizResult(res.data?.data || null);
      setActiveQuiz(null);
      success(`Quiz graded: ${res.data?.data?.score ?? 0}%`);
      fetchQuestions();
      fetchSummary();
    } catch (err) {
      error(err.response?.data?.message || 'Failed to submit quiz.');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const handlePracticeWeakTopic = (topicName) => {
    setQuizConfig((prev) => ({ ...prev, topic: topicName }));
    switchTab('quizzes');
  };

  const handleToggleMockTopic = (topicName) => {
    setMockConfig((prev) => {
      const exists = prev.topics.includes(topicName);
      return {
        ...prev,
        topics: exists
          ? prev.topics.filter((t) => t !== topicName)
          : [...prev.topics, topicName],
      };
    });
  };

  const handleStartMock = async () => {
    setLoadingMock(true);
    setMockResult(null);
    try {
      const selectedTopics = mockConfig.topics.length > 0 ? mockConfig.topics : topics;
      const res = await API.post('/mocks', {
        preset: mockConfig.preset,
        topics: selectedTopics,
        negativeMarking: mockConfig.negativeMarking,
        negativePenalty: mockConfig.negativePenalty,
      });
      const data = res.data?.data;
      if (data?.attemptId) {
        localStorage.setItem(ACTIVE_MOCK_STORAGE_KEY, String(data.attemptId));
        setActiveMock(data);
        const next = new URLSearchParams(searchParams);
        next.set('tab', 'mocks');
        next.set('mockId', String(data.attemptId));
        setSearchParams(next, { replace: true });
      }
    } catch (err) {
      error(err.response?.data?.message || 'Could not start mock test.');
    } finally {
      setLoadingMock(false);
    }
  };

  const handleStartDailyFive = async () => {
    setLoadingMock(true);
    setMockResult(null);
    try {
      const res = await API.post('/mocks/daily-five');
      const data = res.data?.data;
      if (data?.attemptId) {
        localStorage.setItem(ACTIVE_MOCK_STORAGE_KEY, String(data.attemptId));
        setActiveMock(data);
        setActiveTab('mocks');
        const next = new URLSearchParams(searchParams);
        next.set('tab', 'mocks');
        next.set('mockId', String(data.attemptId));
        setSearchParams(next, { replace: true });
      }
    } catch (err) {
      error(err.response?.data?.message || 'Could not start Daily 5.');
    } finally {
      setLoadingMock(false);
    }
  };

  const handleMockSubmitted = (gradedData) => {
    localStorage.removeItem(ACTIVE_MOCK_STORAGE_KEY);
    setActiveMock(null);
    setMockResult(gradedData);
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'mocks');
    next.delete('mockId');
    setSearchParams(next, { replace: true });
    success(`Mock graded: ${gradedData.score}%`);
    fetchQuestions();
    fetchSummary();
  };

  const handleAbandonMock = () => {
    const confirmed = window.confirm(
      'Pause and leave this screen? Your timer keeps running until the server deadline, and you can resume from the URL.'
    );
    if (!confirmed) return;
    localStorage.removeItem(ACTIVE_MOCK_STORAGE_KEY);
    setActiveMock(null);
    const next = new URLSearchParams(searchParams);
    next.delete('mockId');
    setSearchParams(next, { replace: true });
  };

  const currentQuizQuestion = activeQuiz?.questions?.[quizIndex] || null;
  const wrongResults = (quizResult?.results || []).filter((r) => !r.isCorrect);
  const reviewItems = showAllReview ? quizResult?.results || [] : wrongResults;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <PageHeader
        title="Interview Prep"
        badge={domainCfg.name}
        subtitle={`Practice ${domainCfg.name} concepts, run timed mock tests, and drill weak topics before interviews.`}
        className="pb-5 mb-2"
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={loadingMock}
              onClick={handleStartDailyFive}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 disabled:opacity-50 shadow-2xs transition-colors cursor-pointer"
            >
              <Zap className="w-4 h-4 text-amber-600" />
              <span>Daily 5</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('mocks')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-xs shadow-sky-500/20 transition-colors cursor-pointer"
            >
              <Timer className="w-4 h-4" />
              <span>Mock Test</span>
            </button>
          </div>
        }
      />

      {/* Section Navigation Bar (single-row swipeable on mobile) & Quick Prep Status */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3">
        <div
          role="tablist"
          aria-label="Interview prep sections"
          className="flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 rounded-full overflow-x-auto ct-no-scrollbar w-full lg:w-auto lg:self-start max-w-full"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badgeCount =
              tab.id === 'bank' && summary?.totalQuestions != null
                ? summary.totalQuestions
                : tab.id === 'progress' && summary?.quizAttemptCount > 0
                ? summary.quizAttemptCount
                : null;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchTab(tab.id)}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0EA5E9] text-white shadow-xs shadow-sky-500/20'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>{tab.label}</span>
                {badgeCount !== null && (
                  <span
                    className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-slate-600'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Compact Status Chips (single balanced swipeable row on mobile) */}
        {summary && (
          <div className="flex items-center sm:flex-wrap gap-1.5 sm:gap-2 overflow-x-auto ct-no-scrollbar text-[11px] sm:text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/95 border border-slate-200/80 text-slate-600 font-medium whitespace-nowrap shrink-0 shadow-2xs">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              Practiced{' '}
              <strong className="text-slate-900">
                {summary.practicedCount}/{summary.totalQuestions}
              </strong>
            </span>

            {summary.needsRevisionCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilters((f) => ({ ...f, status: 'needs revision' }));
                  switchTab('bank');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-semibold whitespace-nowrap shrink-0 hover:bg-rose-100 transition-colors cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{summary.needsRevisionCount} due for revision</span>
              </button>
            )}

            {summary.averageQuizScore !== null && (
              <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-white/95 border border-slate-200/80 text-slate-600 font-medium whitespace-nowrap shrink-0 shadow-2xs">
                <TrendingUp className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                Avg score <strong className="text-slate-900">{summary.averageQuizScore}%</strong>
              </span>
            )}
          </div>
        )}
      </div>

      {/* TAB 0: PREP HUB OVERVIEW (Default Landing View) */}
      {activeTab === 'overview' && (
        <div key="tab-overview" className="space-y-6 ct-section-enter">
          {/* Hero Focus Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#EEF2FF]/90 via-white/95 to-[#E0F2FE]/85 dark:from-[#17203B] dark:via-[#131B2E] dark:to-[#0E2439] border border-slate-200/80 dark:border-slate-800 p-6 sm:p-7 shadow-[0_4px_24px_-10px_rgba(14,165,233,0.14)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-14 -top-14 w-64 h-64 rounded-full bg-gradient-to-br from-indigo-400/18 to-sky-400/22 blur-2xl"
            />
            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3.5 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-[#0284C7] border border-sky-200/80">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Daily Practice Hub</span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  Choose how you want to prep today
                </h2>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {summary?.needsRevisionCount > 0 ? (
                    <>
                      You have{' '}
                      <strong className="text-rose-600">
                        {summary.needsRevisionCount} question
                        {summary.needsRevisionCount === 1 ? '' : 's'} due for revision
                      </strong>
                      {summary.weakestTopics?.[0]
                        ? ` and your top focus topic is ${summary.weakestTopics[0].topic}.`
                        : '.'}
                    </>
                  ) : summary?.weakestTopics?.[0] ? (
                    <>
                      Recommended focus:{' '}
                      <strong className="text-slate-900">
                        {summary.weakestTopics[0].topic}
                      </strong>
                      {summary.weakestTopics[0].accuracy !== null
                        ? ` (${summary.weakestTopics[0].accuracy}% accuracy).`
                        : ' (not practiced yet).'}
                    </>
                  ) : (
                    `Start with a timed mock simulation, drill a specific ${domainCfg.name} topic quiz, or browse flashcards on demand.`
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={loadingMock}
                    onClick={handleStartDailyFive}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-sm shadow-sky-500/20 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <Zap className="w-4 h-4" />
                    <span>Start Daily 5 Sprint</span>
                  </button>

                  {summary?.needsRevisionCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilters((f) => ({ ...f, status: 'needs revision' }));
                        switchTab('bank');
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors cursor-pointer"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      <span>Drill Revision Queue ({summary.needsRevisionCount})</span>
                    </button>
                  )}

                  {summary?.weakestTopics?.[0] && (
                    <button
                      type="button"
                      onClick={() => handlePracticeWeakTopic(summary.weakestTopics[0].topic)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:border-sky-300 hover:text-[#0284C7] transition-colors cursor-pointer shadow-2xs"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Quiz: {summary.weakestTopics[0].topic}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Compact Prep Metrics Grid */}
              <div className="grid grid-cols-2 gap-3 shrink-0 lg:w-72">
                <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
                  <span className="text-[11px] font-medium text-slate-500 block">Practiced</span>
                  <span className="text-xl font-bold text-slate-900 mt-0.5 block">
                    {summary?.practicedCount ?? 0}
                    <span className="text-xs font-normal text-slate-400">
                      /{summary?.totalQuestions ?? questions.length}
                    </span>
                  </span>
                </div>
                <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
                  <span className="text-[11px] font-medium text-slate-500 block">Avg Score</span>
                  <span className="text-xl font-bold text-[#0284C7] mt-0.5 block">
                    {summary?.averageQuizScore !== null && summary?.averageQuizScore !== undefined
                      ? `${summary.averageQuizScore}%`
                      : '—'}
                  </span>
                </div>
                <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
                  <span className="text-[11px] font-medium text-slate-500 block">Attempts</span>
                  <span className="text-xl font-bold text-slate-900 mt-0.5 block">
                    {summary?.quizAttemptCount ?? 0}
                  </span>
                </div>
                <div className="bg-white/90 rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
                  <span className="text-[11px] font-medium text-slate-500 block">Needs Revision</span>
                  <span className="text-xl font-bold text-rose-600 mt-0.5 block">
                    {summary?.needsRevisionCount ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Mode Launcher Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => switchTab('mocks')}
              className="text-left bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] hover:border-sky-300 ct-card-hover flex flex-col justify-between space-y-4 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-sky-50 border border-sky-100 text-[#0284C7] flex items-center justify-center">
                  <Timer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Timed Mock Tests</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Full placement simulations with countdown timer, review flags, and optional negative marking.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7]">
                <span>Open Mock Tests</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('quizzes')}
              className="text-left bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] hover:border-sky-300 ct-card-hover flex flex-col justify-between space-y-4 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
                  <Play className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Topic Quizzes</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Configure topic, difficulty, and question count without seeing answers until grading.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                <span>Configure Quiz</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('progress')}
              className="text-left bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] hover:border-sky-300 ct-card-hover flex flex-col justify-between space-y-4 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center">
                  <BarChart2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">My Progress</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Track attempt score trends, topic accuracy bars, and weakest topics to prioritize next.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600">
                <span>View Analytics</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('bank')}
              className="text-left bg-white/95 rounded-2xl border border-slate-200/80 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] hover:border-sky-300 ct-card-hover flex flex-col justify-between space-y-4 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Question Bank</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Browse {summary?.totalQuestions ?? questions.length} domain flashcards with self-rating, bookmarks, and notes.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                <span>Browse Questions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>

          {/* Topic Explorer Grid */}
          <div className="bg-white/95 rounded-2xl border border-slate-200/80 p-6 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Practice by Topic</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Jump directly into a focused topic quiz or filtered flashcards.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {topics.length} {domainCfg.name} topics
              </span>
            </div>

            {loadingSummary ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {(summary?.accuracyByTopic?.length
                  ? summary.accuracyByTopic
                  : topics.map((topicName) => ({
                      topic: topicName,
                      accuracy: null,
                      practicedCount: 0,
                      questionCount: null,
                    }))
                ).map((item) => {
                  const pct = item.accuracy ?? 0;
                  const barColor =
                    item.accuracy === null
                      ? 'bg-slate-200'
                      : pct >= 75
                      ? 'bg-emerald-500'
                      : pct >= 50
                      ? 'bg-[#0EA5E9]'
                      : 'bg-amber-500';

                  return (
                    <div
                      key={item.topic}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-sky-200 p-4 transition-all flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {item.topic}
                          </span>
                          <span className="text-xs font-semibold text-[#0284C7] shrink-0">
                            {item.accuracy !== null ? `${item.accuracy}%` : 'New'}
                          </span>
                        </div>

                        <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                            style={{ width: `${item.accuracy !== null ? pct : 0}%` }}
                          />
                        </div>

                        {item.questionCount !== null && (
                          <p className="text-[11px] text-slate-500">
                            {item.practicedCount}/{item.questionCount} practiced
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handlePracticeWeakTopic(item.topic)}
                          className="flex-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white transition-colors cursor-pointer"
                        >
                          Quiz
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFilters((f) => ({
                              ...f,
                              topic: item.topic,
                              status: 'all',
                              difficulty: 'all',
                              bookmarked: false,
                            }));
                            switchTab('bank');
                          }}
                          className="flex-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:border-sky-300 hover:text-[#0284C7] transition-colors cursor-pointer"
                        >
                          Cards
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: QUESTION BANK */}
      {activeTab === 'bank' && (
        <div key="tab-bank" className="space-y-5 ct-section-enter">
          {/* Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Topic</label>
                <select
                  value={filters.topic}
                  onChange={(e) => setFilters((f) => ({ ...f, topic: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">All topics</option>
                  {topics.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Difficulty</label>
                <select
                  value={filters.difficulty}
                  onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">All difficulties</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Status</label>
                <select
                  value={filters.status}
                  onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="all">All statuses</option>
                  <option value="not_started">Not Started</option>
                  <option value="practiced">Practiced</option>
                  <option value="mastered">Mastered</option>
                  <option value="needs revision">Needs Revision</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, bookmarked: !f.bookmarked }))}
                  className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${
                    filters.bookmarked
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${filters.bookmarked ? 'fill-amber-500 text-amber-600' : ''}`} />
                  Bookmarked only
                </button>
              </div>
            </div>
          </div>

          {/* Question List */}
          {loadingBank ? (
            <div className="space-y-4">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : questions.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-slate-800">No interview questions found</h3>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                {filters.topic !== 'all' ||
                filters.difficulty !== 'all' ||
                filters.status !== 'all' ||
                filters.bookmarked
                  ? 'No questions match your active filters. Try clearing a filter to see more.'
                  : 'This domain does not have seeded questions yet. Run seed:questions on the server to populate sample questions.'}
              </p>
              {(filters.topic !== 'all' ||
                filters.difficulty !== 'all' ||
                filters.status !== 'all' ||
                filters.bookmarked) && (
                <button
                  type="button"
                  onClick={() =>
                    setFilters({ topic: 'all', difficulty: 'all', status: 'all', bookmarked: false })
                  }
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#0284C7] bg-sky-50 hover:bg-sky-100 rounded-full transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((q) => {
                const isRevealed = Boolean(revealedIds[q._id] || q.answered);
                const selectedIdx = selectedOptions[q._id];
                const progress = q.progress || {};
                const isUpdating = updatingQuestionId === q._id;

                return (
                  <div
                    key={q._id}
                    className="bg-white/95 border border-slate-200/80 rounded-2xl p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-4"
                  >
                    {/* Meta Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                          {q.topic}
                        </span>
                        <StatusBadge status={q.difficulty} />
                        <StatusBadge status={progress.status || 'not_started'} />
                        <span className="text-xs font-medium text-slate-400 uppercase tracking-wide">
                          {q.type === 'mcq' ? 'Multiple Choice' : 'Explain'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleToggleNeedsRevision(q)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                            progress.status === 'needs revision'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                          title="Flag for tomorrow's revision queue"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {progress.status === 'needs revision' ? 'Needs revision' : 'Mark revision'}
                        </button>

                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleToggleBookmark(q)}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            progress.bookmarked
                              ? 'bg-amber-50 border-amber-200 text-amber-600'
                              : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-700'
                          }`}
                          aria-label={progress.bookmarked ? 'Remove bookmark' : 'Bookmark question'}
                        >
                          <Bookmark className={`w-4 h-4 ${progress.bookmarked ? 'fill-amber-500' : ''}`} />
                        </button>
                      </div>
                    </div>

                    {/* Prompt */}
                    <h3 className="text-base font-semibold text-slate-900 leading-snug">{q.prompt}</h3>

                    {/* MCQ options */}
                    {q.type === 'mcq' && Array.isArray(q.options) && q.options.length > 0 && (
                      <div className="grid grid-cols-1 gap-2">
                        {q.options.map((opt, idx) => {
                          const isSelected = selectedIdx === idx;
                          const isCorrectOption = isRevealed && q.correctIndex === idx;
                          const isWrongSelected = isRevealed && isSelected && q.correctIndex !== idx;

                          let btnStyle =
                            'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-300';
                          if (isCorrectOption) {
                            btnStyle = 'bg-emerald-50 border-emerald-300 text-emerald-900';
                          } else if (isWrongSelected) {
                            btnStyle = 'bg-rose-50 border-rose-300 text-rose-900';
                          } else if (isSelected) {
                            btnStyle = 'bg-sky-50 border-[#0EA5E9] text-sky-950';
                          }

                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() =>
                                setSelectedOptions((prev) => ({ ...prev, [q._id]: idx }))
                              }
                              className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-sm font-medium flex items-center justify-between gap-2 transition-colors ${btnStyle}`}
                            >
                              <span>
                                <span className="font-semibold mr-2">
                                  {String.fromCharCode(65 + idx)}.
                                </span>
                                {opt}
                              </span>
                              {isCorrectOption && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              )}
                              {isWrongSelected && (
                                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Reveal / Answer Panel */}
                    {!isRevealed ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleRevealCard(q)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                          {q.type === 'mcq' && selectedIdx !== undefined
                            ? 'Check & Reveal Answer'
                            : 'Reveal Answer'}
                        </button>
                        <span className="text-xs text-slate-400">
                          Answers stay hidden until you attempt or reveal.
                        </span>
                      </div>
                    ) : (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5">
                        {q.type === 'mcq' && q.correctIndex !== null && q.options?.[q.correctIndex] && (
                          <p className="text-sm font-semibold text-emerald-700">
                            Correct answer: {String.fromCharCode(65 + q.correctIndex)}.{' '}
                            {q.options[q.correctIndex]}
                          </p>
                        )}
                        {q.type === 'explain' && q.modelAnswer && (
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">
                              Model answer
                            </p>
                            <p className="text-sm text-slate-800 leading-relaxed">{q.modelAnswer}</p>
                          </div>
                        )}
                        {q.explanation && (
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-0.5">
                              Explanation
                            </p>
                            <p className="text-sm text-slate-600 leading-relaxed">{q.explanation}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Confidence Rating Footer */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-slate-500 mr-1">Confidence:</span>
                        {CONFIDENCE_LABELS.map((item) => {
                          const selected = progress.confidence === item.value;
                          return (
                            <button
                              key={item.value}
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleConfidenceSelect(q, item.value)}
                              className={`px-2 py-1 rounded-md text-xs font-medium border transition-colors ${
                                selected
                                  ? item.value <= 2
                                    ? 'bg-rose-50 text-rose-700 border-rose-300'
                                    : item.value === 3
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>

                      {progress.nextReviewDate && (
                        <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Next review: {new Date(progress.nextReviewDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: QUIZZES */}
      {activeTab === 'quizzes' && (
        <div key="tab-quizzes" className="space-y-5 ct-section-enter">
          {/* Active Quiz Runner (one question per screen) */}
          {activeQuiz && currentQuizQuestion ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
              {/* Progress header */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                  <span>
                    Question {quizIndex + 1} of {activeQuiz.questions.length}
                  </span>
                  <span>
                    {activeQuiz.topic} · {activeQuiz.difficulty === 'all' ? 'Mixed difficulty' : activeQuiz.difficulty}
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0EA5E9] transition-all duration-300"
                    style={{
                      width: `${Math.round(((quizIndex + 1) / activeQuiz.questions.length) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  {currentQuizQuestion.topic}
                </span>
                <StatusBadge status={currentQuizQuestion.difficulty} />
              </div>

              <h2 className="text-lg font-semibold text-slate-900">
                {currentQuizQuestion.prompt}
              </h2>

              {currentQuizQuestion.type === 'mcq' ? (
                <div className="space-y-2.5">
                  {currentQuizQuestion.options.map((opt, idx) => {
                    const chosen = quizAnswers[currentQuizQuestion._id]?.selectedIndex === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          handleQuizAnswerChange(currentQuizQuestion._id, { selectedIndex: idx })
                        }
                        className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                          chosen
                            ? 'bg-sky-50 border-[#0EA5E9] text-sky-950'
                            : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-300'
                        }`}
                      >
                        <span className="font-semibold mr-2">{String.fromCharCode(65 + idx)}.</span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Your explanation
                    </label>
                    <textarea
                      rows={4}
                      value={quizAnswers[currentQuizQuestion._id]?.textAnswer || ''}
                      onChange={(e) =>
                        handleQuizAnswerChange(currentQuizQuestion._id, {
                          textAnswer: e.target.value,
                        })
                      }
                      placeholder="Write your concise explanation here before rating confidence..."
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-1.5">
                      Self-rated confidence (3+ counts as solid; 1-2 schedules revision)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {CONFIDENCE_LABELS.map((c) => {
                        const selected =
                          quizAnswers[currentQuizQuestion._id]?.selfRatedConfidence === c.value;
                        return (
                          <button
                            key={c.value}
                            type="button"
                            onClick={() =>
                              handleQuizAnswerChange(currentQuizQuestion._id, {
                                selfRatedConfidence: c.value,
                              })
                            }
                            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-sky-50 border-[#0EA5E9] text-sky-800'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Quiz Navigation */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={quizIndex === 0}
                  onClick={() => setQuizIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveQuiz(null)}
                    className="px-3 py-2 rounded-lg text-sm font-medium text-slate-500 hover:text-slate-700"
                  >
                    Cancel
                  </button>

                  {quizIndex < activeQuiz.questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setQuizIndex((i) => Math.min(activeQuiz.questions.length - 1, i + 1))
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] cursor-pointer"
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submittingQuiz}
                      onClick={handleSubmitQuiz}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      {submittingQuiz ? 'Grading...' : 'Submit Quiz'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : quizResult ? (
            /* Graded Quiz Results View */
            <div className="space-y-5">
              <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-6 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wide text-[#0284C7]">
                    Quiz Completed
                  </span>
                  <h2 className="text-2xl font-bold text-slate-900 mt-1">
                    Score: {quizResult.score}% ({quizResult.correctCount}/{quizResult.totalQuestions}{' '}
                    correct)
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">
                    Topic: {quizResult.topic} · Missed questions have been scheduled for revision tomorrow.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setQuizResult(null)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Take another quiz
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('progress')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    My progress
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Topic breakdown */}
              {Array.isArray(quizResult.topicBreakdown) && quizResult.topicBreakdown.length > 0 && (
                <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-3">
                  <h3 className="text-sm font-semibold text-slate-800">Topic Breakdown</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {quizResult.topicBreakdown.map((tb) => (
                      <div
                        key={tb.topic}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-sm font-medium">
                          <span className="text-slate-800">{tb.topic}</span>
                          <span className="text-[#0284C7] font-bold">{tb.accuracy}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0EA5E9]"
                            style={{ width: `${tb.accuracy}%` }}
                          />
                        </div>
                        <p className="text-xs text-slate-500">
                          {tb.correct} of {tb.total} correct
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Wrong answers review */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-800">
                    {showAllReview
                      ? `All Questions (${quizResult.results.length})`
                      : `Wrong Answers to Review (${wrongResults.length})`}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAllReview((v) => !v)}
                    className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    {showAllReview ? 'Show wrong answers only' : 'Show all questions'}
                  </button>
                </div>

                {reviewItems.length === 0 ? (
                  <div className="p-6 text-center rounded-lg bg-emerald-50 border border-emerald-200">
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-emerald-900">
                      Perfect score — nothing missed in this quiz!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {reviewItems.map((item) => (
                      <div
                        key={item.questionId}
                        className={`p-4 rounded-xl border space-y-2 ${
                          item.isCorrect
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-rose-50/60 border-rose-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-600">{item.topic}</span>
                          {item.isCorrect ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                              <XCircle className="w-3.5 h-3.5" /> Needs Review
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{item.prompt}</p>
                        {item.type === 'mcq' && (
                          <div className="text-xs space-y-1">
                            <p className="text-slate-600">
                              Your choice:{' '}
                              <span className="font-medium">
                                {item.selectedIndex !== null && item.options?.[item.selectedIndex]
                                  ? item.options[item.selectedIndex]
                                  : 'Not answered'}
                              </span>
                            </p>
                            {item.correctIndex !== null && item.options?.[item.correctIndex] && (
                              <p className="text-emerald-700 font-medium">
                                Correct answer: {item.options[item.correctIndex]}
                              </p>
                            )}
                          </div>
                        )}
                        {item.type === 'explain' && item.modelAnswer && (
                          <p className="text-xs text-slate-700">
                            <span className="font-semibold">Model answer:</span> {item.modelAnswer}
                          </p>
                        )}
                        {item.explanation && (
                          <p className="text-xs text-slate-600 bg-white/80 p-2.5 rounded-lg border border-slate-200/80">
                            {item.explanation}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Quiz Launcher Form */
            <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs max-w-2xl space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Start a Topic Quiz</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Test yourself without seeing answers upfront. Missed questions are automatically
                  queued for tomorrow.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Topic</label>
                  <select
                    value={quizConfig.topic}
                    onChange={(e) => setQuizConfig((c) => ({ ...c, topic: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="all">All topics (mixed)</option>
                    {topics.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Questions</label>
                  <select
                    value={quizConfig.count}
                    onChange={(e) =>
                      setQuizConfig((c) => ({ ...c, count: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value={3}>3 questions</option>
                    <option value={5}>5 questions</option>
                    <option value={8}>8 questions</option>
                    <option value={10}>10 questions</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Difficulty</label>
                  <select
                    value={quizConfig.difficulty}
                    onChange={(e) =>
                      setQuizConfig((c) => ({ ...c, difficulty: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="all">All difficulties</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={startingQuiz}
                onClick={() => handleStartQuiz()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                {startingQuiz ? 'Starting quiz...' : 'Start Quiz'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TIMED MOCK TESTS */}
      {activeTab === 'mocks' && (
        <div key="tab-mocks" className="space-y-5 ct-section-enter">
          {loadingMock ? (
            <div className="space-y-4">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : activeMock ? (
            <MockTestRunner
              initialMock={activeMock}
              onSubmitted={handleMockSubmitted}
              onAbandon={handleAbandonMock}
            />
          ) : mockResult ? (
            <MockResultsView
              result={mockResult}
              onRetake={() => setMockResult(null)}
              onViewProgress={() => switchTab('progress')}
            />
          ) : (
            <div className="space-y-5">
              {/* Presets */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {MOCK_PRESET_CARDS.map((card) => {
                  const selected = mockConfig.preset === card.key;
                  return (
                    <button
                      key={card.key}
                      type="button"
                      onClick={() => setMockConfig((p) => ({ ...p, preset: card.key }))}
                      className={`text-left p-5 rounded-2xl border transition-all space-y-2 cursor-pointer ${
                        selected
                          ? 'bg-sky-50/70 border-[#0EA5E9] ring-2 ring-[#0EA5E9]/20'
                          : 'bg-white/95 border-slate-200/80 hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-bold text-slate-900">{card.title}</span>
                        <Timer
                          className={`w-4 h-4 shrink-0 ${
                            selected ? 'text-[#0284C7]' : 'text-slate-400'
                          }`}
                        />
                      </div>
                      <p className="text-xs font-semibold text-[#0284C7]">{card.meta}</p>
                      <p className="text-xs text-slate-600 leading-relaxed">{card.description}</p>
                    </button>
                  );
                })}
              </div>

              {/* Topic selection & Marking rule */}
              <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Topics Included ({mockConfig.topics.length === 0 ? 'All domain topics' : `${mockConfig.topics.length} selected`})
                    </label>
                    {mockConfig.topics.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMockConfig((p) => ({ ...p, topics: [] }))}
                        className="text-xs font-medium text-[#0284C7] hover:underline cursor-pointer"
                      >
                        Reset to all
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {topics.map((topicName) => {
                      const active = mockConfig.topics.includes(topicName);
                      return (
                        <button
                          key={topicName}
                          type="button"
                          onClick={() => handleToggleMockTopic(topicName)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0EA5E9] text-white border-[#0EA5E9]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {topicName}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Marking Rule */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                      Marking Scheme
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setMockConfig((p) => ({ ...p, negativeMarking: false }))
                        }
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          !mockConfig.negativeMarking
                            ? 'bg-sky-50 border-[#0EA5E9] text-sky-950'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <p className="text-xs font-bold">Standard Marking</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">+1 correct · 0 wrong</p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMockConfig((p) => ({
                            ...p,
                            negativeMarking: true,
                            negativePenalty: 0.25,
                          }))
                        }
                        className={`p-3 rounded-lg border text-left transition-colors ${
                          mockConfig.negativeMarking
                            ? 'bg-amber-50 border-amber-400 text-amber-900'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <p className="text-xs font-bold">Negative Marking</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          +1 correct · -0.25 wrong
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Rules Preview */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wide">
                      <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
                      Test Rules & Controls
                    </div>
                    <ul className="text-xs text-slate-600 space-y-1">
                      <li>
                        • Server-enforced timer (auto-submits saved answers at 00:00; alerts at 5m
                        and 1m).
                      </li>
                      <li>
                        • Progress and flags autosave every change so a page refresh resumes your
                        test.
                      </li>
                      <li>
                        • Marking rule:{' '}
                        {mockConfig.negativeMarking
                          ? '+1 per correct, -0.25 per wrong attempt, 0 for unanswered.'
                          : '+1 per correct answer, no penalty for guessing or skipping.'}
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleStartMock}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    Start Mock Test
                  </button>

                  <button
                    type="button"
                    onClick={handleStartDailyFive}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                  >
                    <Zap className="w-4 h-4 text-amber-600" />
                    Daily 5 (Weakest Topics)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MY PROGRESS */}
      {activeTab === 'progress' && (
        <div key="tab-progress" className="space-y-6 ct-section-enter">
          {loadingSummary ? (
            <div className="space-y-4">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : !summary ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <p className="text-sm text-slate-500">No interview prep progress recorded yet.</p>
            </div>
          ) : (
            <>
              {/* Top Stats */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Questions Practiced</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">
                    {summary.practicedCount}
                    <span className="text-sm font-normal text-slate-400">
                      {' '}
                      / {summary.totalQuestions}
                    </span>
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Quizzes Taken</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">
                    {summary.quizAttemptCount}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Average Quiz Score</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">
                    {summary.averageQuizScore !== null ? `${summary.averageQuizScore}%` : '—'}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                  <p className="text-xs font-medium text-slate-500">Needs Revision</p>
                  <p className="text-2xl font-bold text-rose-600 mt-1">
                    {summary.needsRevisionCount}
                  </p>
                </div>
              </div>

              {/* Trend Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Score Trend Line Chart (Last 10 Attempts) */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#0284C7]" />
                      <h3 className="text-base font-semibold text-slate-900">
                        Score Trend (Last 10 Attempts)
                      </h3>
                    </div>
                  </div>
                  {trend?.attemptTrend?.length > 0 ? (
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={trend.attemptTrend}
                          margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: '#64748b' }}
                            interval="preserveStartEnd"
                          />
                          <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          <Line
                            type="monotone"
                            dataKey="score"
                            name="Score %"
                            stroke="#6366f1"
                            strokeWidth={2.5}
                            dot={{ r: 3.5 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="accuracy"
                            name="Accuracy %"
                            stroke="#10b981"
                            strokeWidth={2}
                            strokeDasharray="4 4"
                            dot={{ r: 3 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 py-8 text-center">
                      Complete a topic quiz or mock test to visualize your score trend.
                    </p>
                  )}
                </div>

                {/* Accuracy by Topic Over Time */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
                  <h3 className="text-base font-semibold text-slate-900">
                    Accuracy by Topic Over Time
                  </h3>
                  {trend?.topicTrend?.some((t) => t.points.length > 0) ? (
                    <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                      {trend.topicTrend
                        .filter((t) => t.points.length > 0)
                        .map((t) => (
                          <div
                            key={t.topic}
                            className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
                          >
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-semibold text-slate-800">{t.topic}</span>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-semibold text-slate-900">
                                  {t.latestAccuracy}%
                                </span>
                                {t.delta !== null && (
                                  <span
                                    className={`font-semibold ${
                                      t.delta > 0
                                        ? 'text-emerald-600'
                                        : t.delta < 0
                                        ? 'text-rose-600'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {t.delta > 0 ? `+${t.delta}%` : `${t.delta}%`}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-end gap-1 h-8">
                              {t.points.map((pt, i) => (
                                <div
                                  key={`${t.topic}-${i}`}
                                  title={`${new Date(pt.date).toLocaleDateString()}: ${pt.accuracy}% (${pt.correct}/${pt.total})`}
                                  className="flex-1 bg-[#0EA5E9]/85 rounded-t-xs transition-all"
                                  style={{
                                    height: `${Math.max(12, pt.accuracy)}%`,
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 py-8 text-center">
                      No per-topic progression history yet. Take quizzes or mocks across topics.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Accuracy per topic bars */}
                <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                  <h3 className="text-base font-semibold text-slate-900">Accuracy by Topic</h3>
                  {summary.accuracyByTopic.length === 0 ? (
                    <p className="text-sm text-slate-500">No topics configured for this domain.</p>
                  ) : (
                    <div className="space-y-3.5">
                      {summary.accuracyByTopic.map((item) => {
                        const pct = item.accuracy ?? 0;
                        const barColor =
                          item.accuracy === null
                            ? 'bg-slate-300'
                            : pct >= 75
                            ? 'bg-emerald-500'
                            : pct >= 50
                            ? 'bg-amber-500'
                            : 'bg-rose-500';
                        return (
                          <div key={item.topic} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-slate-800">{item.topic}</span>
                              <span className="text-xs text-slate-500">
                                {item.accuracy !== null ? `${item.accuracy}% accuracy` : 'Not attempted'}{' '}
                                · {item.practicedCount}/{item.questionCount} practiced
                              </span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${barColor}`}
                                style={{ width: `${item.accuracy !== null ? pct : 0}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Weakest Topics */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <h3 className="text-base font-semibold text-slate-900">Weakest Topics</h3>
                  </div>

                  {summary.weakestTopics.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Start practicing questions or take a quiz to identify weak topics.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {summary.weakestTopics.map((wt) => (
                        <div
                          key={wt.topic}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{wt.topic}</p>
                            <p className="text-xs text-slate-500">
                              {wt.accuracy !== null
                                ? `${wt.accuracy}% accuracy`
                                : 'Not practiced yet'}
                              {wt.needsRevisionCount > 0
                                ? ` · ${wt.needsRevisionCount} need revision`
                                : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePracticeWeakTopic(wt.topic)}
                            className="shrink-0 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] cursor-pointer"
                          >
                            Practice this
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Quiz Attempts */}
              <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-4">
                <h3 className="text-base font-semibold text-slate-900">Recent Quiz Attempts</h3>
                {summary.recentAttempts.length === 0 ? (
                  <div className="py-6 text-center">
                    <p className="text-sm text-slate-500">
                      You have not completed a topic quiz yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => switchTab('quizzes')}
                      className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      Take your first quiz
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {summary.recentAttempts.map((attempt) => (
                      <div
                        key={attempt._id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-800">
                            {attempt.topic}{' '}
                            <span className="text-xs font-normal text-slate-500">
                              ({attempt.difficulty === 'all' ? 'Mixed' : attempt.difficulty})
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {attempt.correctCount}/{attempt.totalQuestions} correct ·{' '}
                            {new Date(attempt.submittedAt).toLocaleString()}
                          </p>
                        </div>
                        <span
                          className={`self-start sm:self-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                            attempt.score >= 75
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : attempt.score >= 50
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {attempt.score}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default InterviewPrep;

