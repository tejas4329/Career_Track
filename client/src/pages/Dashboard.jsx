import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/common/StatusBadge';
import { SkeletonCard, SkeletonStatCard } from '../components/common/Skeleton';
import { getDomain } from '../config/domains';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Compass,
  Target,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Code2,
  FolderGit2,
  Briefcase,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  Clock,
  Activity as ActivityIcon,
  Flame,
  Award,
  ChevronRight,
  Calendar,
  Trophy,
  User,
  Star,
  CalendarClock,
  HelpCircle,
  X,
  Calculator,
  Info,
  ArrowUp,
  ArrowDown,
  GraduationCap,
  Minus,
  Zap,
} from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const { error: showToastError } = useToast();
  const [dashboardData, setDashboardData] = useState(null);
  const [heatmapData, setHeatmapData] = useState(null);
  const [activities, setActivities] = useState([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isCalculationModalOpen, setIsCalculationModalOpen] = useState(false);
  const [startingDailyFive, setStartingDailyFive] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsCalculationModalOpen(false);
      }
    };
    if (isCalculationModalOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCalculationModalOpen]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [dashRes, heatmapRes] = await Promise.allSettled([
        API.get('/dashboard'),
        API.get('/dashboard/heatmap'),
      ]);

      if (dashRes.status === 'fulfilled' && dashRes.value.data.success) {
        setDashboardData(dashRes.value.data.data);
      } else if (dashRes.status === 'rejected') {
        throw dashRes.reason;
      }

      if (heatmapRes.status === 'fulfilled' && heatmapRes.value.data.success) {
        setHeatmapData(heatmapRes.value.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load placement dashboard');
    } finally {
      setLoading(false);
    }
  };

  const fetchActivities = async () => {
    try {
      setActivityLoading(true);
      const res = await API.get('/activity?limit=6');
      if (res.data.success) {
        setActivities(res.data.data || []);
      }
    } catch {
      // non-critical — silently leave activities empty
    } finally {
      setActivityLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    fetchActivities();
  }, [authUser?.domain]);

  const readinessHistory = dashboardData?.readinessHistory || [];

  const sparklineData = React.useMemo(() => {
    if (!readinessHistory || readinessHistory.length < 2) return null;
    const scores = readinessHistory.map((s) => s.score);
    const min = Math.min(...scores);
    const max = Math.max(...scores);
    const range = max - min || 1;
    const width = 64;
    const height = 20;

    const points = scores.map((val, idx) => {
      const x = (idx / (scores.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const lastScore = scores[scores.length - 1];
    const lastX = width;
    const lastY = height - ((lastScore - min) / range) * (height - 6) - 3;

    return {
      pointsStr: points.join(' '),
      lastX,
      lastY,
    };
  }, [readinessHistory]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <SkeletonCard />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (error || !dashboardData) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-rose-200 text-rose-700 p-8 rounded-2xl max-w-md mx-auto shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Dashboard Unavailable</h3>
            <p className="text-sm text-slate-600 mt-1">{error || 'Unable to load dashboard data.'}</p>
          </div>
          <button
            onClick={fetchDashboardData}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-semibold transition-colors cursor-pointer shadow-xs"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  const {
    user,
    readiness,
    suggestions,
    upcomingInterviews,
    dsaSummary,
    projectSummary,
    applicationSummary,
    weeklyGoals,
    interviewSummary = null,
    readinessWeeklyChange = null,
  } = dashboardData;

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const formatTimeAgo = (dateStr) => {
    const now = new Date();
    const date = new Date(dateStr);
    const diffSec = Math.floor((now - date) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    const diffDays = Math.floor(diffSec / 86400);
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays}d ago`;
  };

  const ACTIVITY_ICON = {
    problem: { icon: Code2, bg: 'bg-sky-50 border-sky-100', color: 'text-[#0284C7]' },
    project: { icon: FolderGit2, bg: 'bg-emerald-50 border-emerald-100', color: 'text-emerald-600' },
    application: { icon: Briefcase, bg: 'bg-purple-50 border-purple-100', color: 'text-purple-600' },
    goal: { icon: Trophy, bg: 'bg-amber-50 border-amber-100', color: 'text-amber-600' },
    skill: { icon: Star, bg: 'bg-sky-50 border-sky-100', color: 'text-sky-600' },
    profile: { icon: User, bg: 'bg-rose-50 border-rose-100', color: 'text-rose-500' },
    round: { icon: CalendarClock, bg: 'bg-teal-50 border-teal-100', color: 'text-teal-600' },
    quiz: { icon: GraduationCap, bg: 'bg-sky-50 border-sky-100', color: 'text-[#0284C7]' },
  };

  const getActivityIcon = (type) => {
    const cfg = ACTIVITY_ICON[type] || { icon: ActivityIcon, bg: 'bg-slate-50 border-slate-100', color: 'text-slate-500' };
    const Icon = cfg.icon;
    return (
      <div className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 ${cfg.bg}`}>
        <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
      </div>
    );
  };

  const activeDomainKey =
    readiness?.domain ||
    authUser?.domain ||
    user?.domain ||
    (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
  const activeDomain = getDomain(activeDomainKey);
  const roleLabel = readiness?.domainName || activeDomain.name;

  // Readiness breakdown array: render each readiness area once using the domain's display label
  const areaRows = readiness?.calculationDetails?.areas || [];
  const breakdownEntries =
    areaRows.length > 0
      ? areaRows.map((row) => [
        row.key === 'practice' ? activeDomain.practice?.label || row.area : row.area,
        row.score ?? 0,
      ])
      : readiness?.breakdown
        ? [
          [
            activeDomain.practice?.label || 'DSA',
            readiness.breakdown.practice ?? readiness.breakdown.DSA ?? 0,
          ],
          ['Core & Domain Skills', readiness.breakdown.skills ?? readiness.skillsScore ?? 0],
          [
            'Projects & Portfolio',
            readiness.breakdown.projects ?? readiness.breakdown.Projects ?? 0,
          ],
          [
            'Job Applications',
            readiness.breakdown.applications ?? readiness.breakdown.Applications ?? 0,
          ],
        ]
        : [];

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8">
      {/* 1. Header & Hero Readiness Card */}
      <div className="space-y-6">
        {/* Top Greeting */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ct-app-card-enter">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Target Role: <strong className="text-slate-800">{roleLabel}</strong></span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {getGreeting()}, {user?.name || 'Student'} 👋
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Here's your placement progress and what you should focus on next.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <Link
              to="/dsa"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 shadow-xs shadow-sky-500/20"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>+ {user?.domain === 'data_analyst' ? 'Practice SQL/Python' : 'Practice DSA'}</span>
            </Link>
            <Link
              to="/applications"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white text-slate-700 border border-slate-200/90 hover:bg-slate-50 hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 shadow-2xs"
            >
              <Briefcase className="w-3.5 h-3.5 text-slate-500" />
              <span>Add Application</span>
            </Link>
          </div>
        </div>

        {/* Hero Card: Placement Readiness */}
        <div
          style={{ animationDelay: '30ms' }}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-7 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] relative overflow-hidden ct-card-hover ct-app-card-enter"
        >
          <div className="flex flex-col lg:flex-row lg:items-stretch justify-between gap-5 lg:gap-6 xl:gap-8">
            <div className="order-2 lg:order-1 flex-1 min-w-0 flex flex-col justify-between space-y-4 sm:space-y-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-100">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>Placement Readiness Engine</span>
                  </div>

                  {readiness?.hasSufficientData ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {readiness.overallReadiness >= 75
                        ? 'Excellent Preparedness 🎉'
                        : readiness.overallReadiness >= 50
                          ? 'Good Progress — On Track'
                          : 'Building Foundation'}
                    </span>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Add your first DSA problem or project to compute an accurate score.</span>
                    </div>
                  )}

                  <span className="text-xs text-slate-500 font-medium">
                    Weighted for <strong className="text-slate-700">{roleLabel}</strong>
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                    Placement Readiness Assessment
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                    Evaluated across solved {readiness?.practiceLabel ? readiness.practiceLabel.toLowerCase() : 'problem'} exercises, verified projects, real job applications, and core skill evidence tailored for your target role.
                  </p>
                </div>
              </div>

              {/* 4-Pillar Contribution Mini Grid */}
              {(() => {
                const heroPillars =
                  areaRows.length > 0
                    ? areaRows.map((row) => ({
                      key: row.key || row.area,
                      label:
                        row.key === 'practice'
                          ? activeDomain.practice?.label || row.area
                          : row.area,
                      score: row.score ?? 0,
                      weight: row.weightPercentage || null,
                      contribution:
                        row.contribution !== undefined && row.contribution !== null
                          ? row.contribution
                          : null,
                    }))
                    : breakdownEntries.map(([name, score]) => ({
                      key: name,
                      label: name,
                      score: score ?? 0,
                      weight: null,
                      contribution: null,
                    }));

                const scoreNow = readiness?.overallReadiness || 0;
                const ptsToReady = Math.max(0, 75 - scoreNow);
                const topSuggestion = suggestions?.[0] || null;
                const topGap = (readiness?.skillGaps || []).find((g) => g.gap > 0) || null;

                return (
                  <div className="space-y-3">
                    {heroPillars.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {heroPillars.map((pillar) => {
                          const barColor =
                            pillar.score >= 70
                              ? 'bg-emerald-500'
                              : pillar.score >= 45
                                ? 'bg-[#0EA5E9]'
                                : 'bg-amber-500';
                          return (
                            <div
                              key={pillar.key}
                              className="rounded-xl bg-slate-50/85 dark:bg-slate-900/50 border border-slate-200/80 p-2.5 sm:p-3 space-y-1.5"
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <span
                                  className="text-[11px] font-semibold text-slate-600 leading-tight line-clamp-2 sm:truncate"
                                  title={pillar.label}
                                >
                                  {pillar.label}
                                </span>
                                {pillar.weight && (
                                  <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                                    {pillar.weight}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-baseline justify-between gap-1">
                                <span className="text-base font-bold text-slate-900">
                                  {pillar.score}%
                                </span>
                                {pillar.contribution !== null && (
                                  <span className="text-[11px] font-semibold text-[#0284C7]">
                                    +{pillar.contribution} pts
                                  </span>
                                )}
                              </div>
                              <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                                  style={{ width: `${Math.min(100, Math.max(0, pillar.score))}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Milestone & Fastest Score Boost Callout */}
                    <div className="rounded-xl bg-sky-50/75 dark:bg-sky-500/10 border border-sky-200/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-white border border-sky-200 text-[#0284C7] flex items-center justify-center shrink-0">
                          <Sparkles className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 text-xs leading-snug">
                          <span className="font-bold text-slate-900">
                            {ptsToReady > 0
                              ? `${ptsToReady} pts to Placement Ready (75+)`
                              : 'Placement Ready tier unlocked (75+)'}
                          </span>
                          <span className="text-slate-600 block sm:inline sm:ml-2 break-words sm:truncate">
                            {topSuggestion?.message
                              ? `· Next: ${topSuggestion.message}`
                              : topGap
                                ? `· Top gap: ${topGap.skillName} (${topGap.currentLevel}% / ${topGap.requiredLevel}% target)`
                                : '· Keep logging practice, projects, and applications.'}
                          </span>
                        </div>
                      </div>

                      {(topSuggestion?.actionUrl || topGap) && (
                        <Link
                          to={topSuggestion?.actionUrl || '/skills'}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white border border-sky-200 text-[#0284C7] hover:bg-[#0EA5E9] hover:text-white hover:border-[#0EA5E9] transition-colors shrink-0 self-start sm:self-center shadow-2xs"
                        >
                          <span>{topSuggestion?.actionLabel || 'Boost Skills'}</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Circular Progress Ring Hero (140px desktop, compact balanced card on mobile) */}
            <div className="order-1 lg:order-2 w-full lg:w-auto flex flex-row lg:flex-col items-center justify-center sm:justify-between lg:justify-center gap-4 sm:gap-6 lg:gap-4 p-4 sm:p-6 bg-slate-50/80 dark:bg-slate-900/50 rounded-2xl border border-slate-200/80 shrink-0 lg:self-center text-left lg:text-center">
              {/* Circular Progress Ring */}
              <div className="relative w-[108px] h-[108px] sm:w-[140px] sm:h-[140px] flex items-center justify-center shrink-0">
                <svg className="w-[108px] h-[108px] sm:w-[140px] sm:h-[140px] -rotate-90 transform" viewBox="0 0 140 140">
                  {/* Background Track */}
                  <circle
                    cx="70"
                    cy="70"
                    r="58"
                    stroke="currentColor"
                    strokeWidth="10"
                    fill="transparent"
                    className="text-slate-200"
                  />
                  {/* Foreground Progress Ring */}
                  <circle
                    cx="70"
                    cy="70"
                    r="58"
                    stroke={
                      (readiness?.overallReadiness || 0) >= 75
                        ? '#10B981'
                        : (readiness?.overallReadiness || 0) >= 50
                          ? '#0EA5E9'
                          : (readiness?.overallReadiness || 0) >= 30
                            ? '#F59E0B'
                            : '#EF4444'
                    }
                    strokeWidth="10"
                    strokeDasharray={364.4}
                    strokeDashoffset={364.4 - (Math.min(100, Math.max(0, readiness?.overallReadiness || 0)) / 100) * 364.4}
                    strokeLinecap="round"
                    fill="transparent"
                    className="transition-all duration-1000 ease-out"
                  />
                </svg>

                {/* Score In Center */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <div className="flex items-baseline">
                    <span className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-none">
                      {readiness?.overallReadiness || 0}
                    </span>
                    <span className="text-[11px] sm:text-xs font-semibold text-slate-400 ml-0.5">/100</span>
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-1">
                    Score
                  </span>
                </div>
              </div>

              <div className="flex-1 min-w-0 lg:flex-none flex flex-col items-start lg:items-center gap-2">
                {/* Score Change Since Last Week & Sparkline */}
                {readinessWeeklyChange !== null && readinessWeeklyChange !== undefined && (
                  <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-white border border-slate-200/90 shadow-2xs max-w-full">
                    <div
                      className={`inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold whitespace-nowrap ${readinessWeeklyChange > 0
                        ? 'text-emerald-600'
                        : readinessWeeklyChange < 0
                          ? 'text-rose-600'
                          : 'text-slate-600'
                        }`}
                    >
                      {readinessWeeklyChange > 0 ? (
                        <ArrowUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[2.5]" />
                      ) : readinessWeeklyChange < 0 ? (
                        <ArrowDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[2.5]" />
                      ) : (
                        <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[2.5]" />
                      )}
                      <span>
                        {readinessWeeklyChange > 0
                          ? `+${readinessWeeklyChange} this week`
                          : `${readinessWeeklyChange} this week`}
                      </span>
                    </div>

                    {sparklineData && (
                      <svg
                        className="w-12 sm:w-16 h-4 sm:h-5 overflow-visible shrink-0 ml-0.5"
                        viewBox="0 0 64 20"
                        aria-label="Score sparkline"
                      >
                        <polyline
                          fill="none"
                          stroke={readinessWeeklyChange >= 0 ? '#10B981' : '#EF4444'}
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={sparklineData.pointsStr}
                        />
                        <circle
                          cx={sparklineData.lastX}
                          cy={sparklineData.lastY}
                          r="2.5"
                          fill={readinessWeeklyChange >= 0 ? '#10B981' : '#EF4444'}
                        />
                      </svg>
                    )}
                  </div>
                )}

                {/* Status Label, One-line Message, and Formula Link */}
                <div className="flex flex-col items-start lg:items-center max-w-[230px] lg:max-w-[210px] space-y-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 rounded-full text-[11px] sm:text-xs font-bold ${(readiness?.overallReadiness || 0) >= 75
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : (readiness?.overallReadiness || 0) >= 50
                        ? 'bg-sky-50 text-sky-700 border border-sky-200'
                        : (readiness?.overallReadiness || 0) >= 30
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${(readiness?.overallReadiness || 0) >= 75
                        ? 'bg-emerald-500'
                        : (readiness?.overallReadiness || 0) >= 50
                          ? 'bg-[#0EA5E9]'
                          : (readiness?.overallReadiness || 0) >= 30
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                    />
                    {(readiness?.overallReadiness || 0) >= 75
                      ? 'Placement Ready'
                      : (readiness?.overallReadiness || 0) >= 50
                        ? 'Good Progress'
                        : (readiness?.overallReadiness || 0) >= 30
                          ? 'Building Foundation'
                          : 'Early Stage'}
                  </span>

                  <p className="text-[11px] sm:text-xs text-slate-600 leading-snug">
                    {(readiness?.overallReadiness || 0) >= 75
                      ? 'Outstanding preparedness! Keep refining hard topics to seal interview offers.'
                      : (readiness?.overallReadiness || 0) >= 50
                        ? 'Consistent trajectory! Focus on recommended skill gaps to reach full readiness.'
                        : (readiness?.overallReadiness || 0) >= 30
                          ? 'Solid foundation underway! Solve more DSA topics and projects to level up.'
                          : 'Kickstart your preparation by solving beginner DSA problems and adding projects.'}
                  </p>

                  <button
                    type="button"
                    onClick={() => setIsCalculationModalOpen(true)}
                    className="mt-0.5 text-[11px] sm:text-xs font-semibold text-[#0284C7] hover:text-sky-800 hover:underline inline-flex items-center gap-1 cursor-pointer pt-0.5"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>How is this calculated?</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>


      {/* 2. 4 Compact Summary Metrics Cards (Horizontal CRM Metric Strip) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Practice Summary */}
        <div
          style={{ animationDelay: '50ms' }}
          className="group bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex flex-col justify-between ct-card-hover ct-app-card-enter"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-sky-50 border border-sky-100 text-[#0284C7] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
              <Code2 className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-medium text-slate-500 block truncate">
                {readiness?.practiceLabel || (user?.domain === 'data_analyst' ? 'SQL & Python Practice' : 'DSA Practice')}
              </span>
              <div className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">
                {dsaSummary?.solved ?? 0} / {user?.targets?.dsaProblems || dsaSummary?.target || (user?.domain === 'data_analyst' ? 100 : 150)}
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="text-emerald-600 font-medium">{dsaSummary?.easy || 0} Easy</span>
            <span className="text-amber-600 font-medium">{dsaSummary?.medium || 0} Med</span>
            <span className="text-rose-600 font-medium">{dsaSummary?.hard || 0} Hard</span>
          </div>
        </div>

        {/* Projects Summary */}
        <div
          style={{ animationDelay: '70ms' }}
          className="group bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex flex-col justify-between ct-card-hover ct-app-card-enter"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
              <FolderGit2 className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-medium text-slate-500 block">
                Projects
              </span>
              <div className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">
                {projectSummary?.total || 0}{' '}
                <span className="text-xs font-normal text-slate-500">total repositories</span>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="text-emerald-600 font-medium">{projectSummary?.completed || 0} Completed</span>
            <span className="text-[#0284C7] font-medium">{projectSummary?.inProgress || 0} In Progress</span>
          </div>
        </div>

        {/* Applications Summary */}
        <div
          style={{ animationDelay: '90ms' }}
          className="group bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex flex-col justify-between ct-card-hover ct-app-card-enter"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
              <Briefcase className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-medium text-slate-500 block">
                Applications
              </span>
              <div className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">
                {applicationSummary?.total || 0}{' '}
                <span className="text-xs font-normal text-slate-500">applied</span>
              </div>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span className="text-[#0284C7] font-medium">{applicationSummary?.onlineAssessment || 0} OA</span>
            <span className="text-amber-600 font-medium">{applicationSummary?.interview || 0} Interviews</span>
            <span className="text-emerald-600 font-medium">{applicationSummary?.selected || 0} Selected</span>
          </div>
        </div>

        {/* Weekly Goals Summary */}
        {(() => {
          const totalGoals = weeklyGoals?.length || 0;
          const doneGoals = (weeklyGoals || []).filter(
            (g) => g.status === 'Completed' || (g.currentProgress || 0) >= (g.target || 1)
          ).length;
          const unfinished = (weeklyGoals || []).filter(
            (g) => g.status !== 'Completed' && (g.currentProgress || 0) < (g.target || 1)
          );
          const nextUnfinished =
            unfinished.find((g) => g.kind === 'task') || unfinished[0] || null;

          return (
            <div
              style={{ animationDelay: '110ms' }}
              className="group bg-white rounded-2xl border border-slate-200/80 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex flex-col justify-between ct-card-hover ct-app-card-enter"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200">
                  <Target className="w-[18px] h-[18px]" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-medium text-slate-500 block">
                    Weekly Goals
                  </span>
                  <div className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">
                    {doneGoals} / {totalGoals}{' '}
                    <span className="text-xs font-normal text-slate-500">done</span>
                  </div>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="text-slate-600 truncate max-w-[165px]" title={nextUnfinished?.title || ''}>
                  {totalGoals === 0
                    ? 'No goals active'
                    : nextUnfinished
                      ? `Next: ${nextUnfinished.title}`
                      : 'All goals completed!'}
                </span>
                <Link to="/goals" className="text-[#0284C7] font-semibold hover:underline shrink-0 transition-colors">
                  Manage →
                </Link>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Interview Prep Highlight Card */}
      <div
        style={{ animationDelay: '125ms' }}
        className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 ct-card-hover ct-app-card-enter"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5 text-[#0284C7]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Interview prep</h2>
              {interviewSummary?.needsRevisionCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  {interviewSummary.needsRevisionCount} need revision
                </span>
              )}
            </div>
            {interviewSummary?.weakestTopics?.length > 0 ? (
              <p className="text-xs text-slate-500 mt-0.5">
                Weakest topic:{' '}
                <span className="font-semibold text-slate-700">
                  {interviewSummary.weakestTopics[0].topic}
                </span>
                {interviewSummary.weakestTopics[0].accuracy !== null
                  ? ` (${interviewSummary.weakestTopics[0].accuracy}% accuracy)`
                  : ' (not practiced yet)'}
                {interviewSummary.averageQuizScore !== null
                  ? ` · Avg quiz score ${interviewSummary.averageQuizScore}%`
                  : ''}
              </p>
            ) : (
              <p className="text-xs text-slate-500 mt-0.5">
                Build confidence with topic quizzes and spaced revision flashcards.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            disabled={startingDailyFive}
            onClick={async () => {
              setStartingDailyFive(true);
              try {
                const res = await API.post('/mocks/daily-five');
                const attemptId = res.data?.data?.attemptId;
                navigate(attemptId ? `/interview?tab=mocks&mockId=${attemptId}` : '/interview?tab=mocks');
              } catch (err) {
                showToastError(err.response?.data?.message || 'Could not start Daily 5');
              } finally {
                setStartingDailyFive(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-50 transition-all duration-200 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-amber-600" />
            {startingDailyFive ? 'Starting...' : 'Daily 5'}
          </button>

          <Link
            to={
              interviewSummary?.weakestTopics?.[0]?.topic
                ? `/interview?tab=quizzes&topic=${encodeURIComponent(interviewSummary.weakestTopics[0].topic)}`
                : '/interview?tab=quizzes'
            }
            className="group inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 shadow-xs shadow-sky-500/20"
          >
            Take a quick quiz
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform duration-200" />
          </Link>
        </div>
      </div>

      {/* 3. Readiness Breakdown & Skill Gap Analysis */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Readiness Breakdown (Horizontal Progress Bars) */}
        <div
          style={{ animationDelay: '140ms' }}
          className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between space-y-5 ct-card-hover ct-app-card-enter"
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0284C7]" />
                <h3 className="text-base font-bold text-slate-900">Readiness Breakdown</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCalculationModalOpen(true)}
                className="text-xs font-semibold text-[#0284C7] hover:text-sky-800 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Formula & weights →</span>
              </button>
            </div>

            <div className="space-y-4 pt-4">
              {breakdownEntries.length > 0 ? (
                breakdownEntries.map(([name, score]) => (
                  <div key={name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{name}</span>
                      <span className="font-bold text-slate-900">{score}%</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${score >= 70 ? 'bg-emerald-500' : score >= 45 ? 'bg-[#0EA5E9]' : 'bg-amber-500'
                          }`}
                        style={{ width: `${Math.min(100, score)}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 italic py-4">No breakdown dimensions available.</p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
            <span>Dimensions scored based on active evidence & weight</span>
            <Link to="/skills" className="text-[#0284C7] font-semibold hover:underline">
              View Evidence →
            </Link>
          </div>
        </div>

        {/* Skill Gap Analysis */}
        <div
          style={{ animationDelay: '155ms' }}
          className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex flex-col justify-between space-y-5 ct-card-hover ct-app-card-enter"
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#0284C7]" />
                <h3 className="text-base font-bold text-slate-900">Skill Gap Analysis</h3>
              </div>
              <Link to="/skills" className="text-xs font-semibold text-[#0284C7] hover:underline">
                All Skills →
              </Link>
            </div>

            <div className="space-y-3 pt-3 overflow-y-auto max-h-72 pr-1">
              {readiness?.skillGaps && readiness.skillGaps.length > 0 ? (
                readiness.skillGaps.map((item) => (
                  <div
                    key={item.skillName}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50/60 hover:bg-white hover:border-sky-200/80 transition-all duration-200 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-sm">{item.skillName}</span>
                      <StatusBadge status={item.priority} />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>Current: <strong className="text-slate-800">{item.currentLevel}%</strong></span>
                      <span>Target: <strong className="text-slate-800">{item.requiredLevel}%</strong></span>
                      <span>Gap: <strong className={item.gap > 0 ? 'text-rose-600' : 'text-emerald-600'}>{item.gap}%</strong></span>
                    </div>

                    <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${item.priority === 'Strong' ? 'bg-emerald-500' : item.priority === 'High Priority' ? 'bg-rose-500' : 'bg-amber-500'
                          }`}
                        style={{ width: `${Math.min(100, item.currentLevel)}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 italic py-4">No skill requirements configured.</p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
            Priority assigned based on role requirements and skill gap depth
          </div>
        </div>
      </div>

      {/* 4. DSA Activity Heatmap */}
      {(() => {
        // Compute current streak from heatmap data (consecutive days with count > 0, ending today)
        const days = heatmapData?.heatmapData ?? [];
        let streak = 0;
        for (let i = days.length - 1; i >= 0; i--) {
          if (days[i].count > 0) streak++;
          else break;
        }

        return (
          <div
            style={{ animationDelay: '170ms' }}
            className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4 ct-card-hover ct-app-card-enter"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">DSA Activity Heatmap</h3>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Active Days:{' '}
                  <strong className="text-emerald-600 font-semibold">
                    {heatmapData?.activeDays || 0}
                  </strong>
                </span>
                <span>
                  Current Streak:{' '}
                  <strong className={streak > 0 ? 'text-orange-500 font-semibold' : 'text-slate-500 font-semibold'}>
                    {streak > 0 ? `🔥 ${streak}d` : '0d'}
                  </strong>
                </span>
                <span>
                  Total (90d):{' '}
                  <strong className="text-slate-900 dark:text-white font-semibold">
                    {heatmapData?.totalSolved || 0}
                  </strong>
                </span>
              </div>
            </div>

            {days.length > 0 ? (
              <div className="space-y-4">
                <div className="overflow-x-auto pb-2">
                  <div className="grid grid-flow-col grid-rows-7 gap-1.5 min-w-[700px] py-1">
                    {days.map((day) => {
                      const c = day.count;
                      let bgClass = 'bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/80';
                      if (c === 1) bgClass = 'bg-emerald-200 dark:bg-emerald-900/70 border border-emerald-300 dark:border-emerald-700';
                      else if (c === 2) bgClass = 'bg-emerald-400 dark:bg-emerald-600 border border-emerald-500';
                      else if (c >= 3) bgClass = 'bg-emerald-600 dark:bg-emerald-500 border border-emerald-700 dark:border-emerald-400';

                      // Format date for tooltip: "Mon, Oct 13 · 2 problems solved"
                      const dateLabel = new Date(day.date).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      });
                      const tooltip =
                        c === 0
                          ? `${dateLabel} · No problems solved`
                          : `${dateLabel} · ${c} problem${c === 1 ? '' : 's'} solved`;

                      return (
                        <div
                          key={day.date}
                          className={`w-3.5 h-3.5 rounded-xs ${bgClass} transition-transform hover:scale-125 cursor-pointer`}
                          title={tooltip}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
                  <span>Last 90 days · hover a cell for the date &amp; count</span>
                  <div className="flex items-center gap-2">
                    <span>Less</span>
                    <div className="w-3 h-3 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xs" title="0 problems" />
                    <div className="w-3 h-3 bg-emerald-200 dark:bg-emerald-900/70 border border-emerald-300 dark:border-emerald-700 rounded-xs" title="1 problem" />
                    <div className="w-3 h-3 bg-emerald-400 dark:bg-emerald-600 rounded-xs" title="2 problems" />
                    <div className="w-3 h-3 bg-emerald-600 dark:bg-emerald-500 rounded-xs" title="3+ problems" />
                    <span>More</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                <p>No DSA problem activity recorded in the last 90 days.</p>
              </div>
            )}
          </div>
        );
      })()}

      {/* 5. Recommended Next Steps (Actionable Cards) */}
      <div
        style={{ animationDelay: '180ms' }}
        className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4 ct-card-hover ct-app-card-enter"
      >
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
          <Sparkles className="w-4 h-4 text-[#0284C7]" />
          <h3 className="text-base font-bold text-slate-900">Recommended Next Steps</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {suggestions && suggestions.length > 0 ? (
            suggestions.map((sug) => (
              <div
                key={sug.id}
                className="rounded-xl border border-slate-200/80 p-4 bg-slate-50/50 hover:bg-white hover:-translate-y-0.5 hover:border-sky-200/80 hover:shadow-xs transition-all duration-200 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider bg-white px-2.5 py-0.5 rounded-full border border-slate-200">
                      {sug.type}
                    </span>
                    <StatusBadge status={sug.priority === 'High' ? 'High Priority' : sug.priority} />
                  </div>

                  <p className="text-sm font-medium text-slate-800 leading-snug">
                    {sug.message}
                  </p>
                </div>

                {sug.actionUrl && (
                  <Link
                    to={sug.actionUrl}
                    className="group inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:text-sky-800 transition-colors pt-1 cursor-pointer"
                  >
                    <span>{sug.actionLabel || 'Take Action'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-200" />
                  </Link>
                )}
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-400 italic py-2">No recommendations available at this time.</p>
          )}
        </div>
      </div>

      {/* 6. Recent Activity Log & Upcoming Interviews */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Activity Log */}
        <div
          style={{ animationDelay: '190ms' }}
          className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4 ct-card-hover ct-app-card-enter"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <ActivityIcon className="w-4 h-4 text-[#0284C7]" />
              <h3 className="text-base font-bold text-slate-900">Recent Activity Feed</h3>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ct-dot-pulse" />
              Live
            </span>
          </div>

          <div className="space-y-2 overflow-y-auto max-h-64 pr-1">
            {activityLoading ? (
              // Loading skeleton
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center gap-3 animate-pulse">
                  <div className="w-7 h-7 rounded-lg bg-slate-200 shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-2.5 bg-slate-200 rounded-full w-3/4" />
                    <div className="h-2 bg-slate-100 rounded-full w-1/3" />
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full w-10 shrink-0" />
                </div>
              ))
            ) : activities && activities.length > 0 ? (
              activities.map((act) => (
                <div
                  key={act._id}
                  className="p-3 rounded-xl border border-slate-100 bg-slate-50/40 hover:bg-white hover:shadow-xs transition-all flex items-start gap-3 text-xs"
                >
                  {getActivityIcon(act.type)}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="font-semibold text-slate-800 leading-snug truncate">{act.message}</p>
                    <span className="text-[11px] text-slate-400 capitalize">{act.type} · {act.action}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 font-medium whitespace-nowrap">
                    {formatTimeAgo(act.createdAt)}
                  </span>
                </div>
              ))
            ) : (
              <div className="py-8 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-sky-50 border border-sky-100 text-sky-500 flex items-center justify-center mx-auto">
                  <ActivityIcon className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium text-slate-600">No recent activity yet</p>
                <p className="text-xs text-slate-400">Add a problem or project to see activity here.</p>
              </div>
            )}
          </div>
        </div>

        {/* Upcoming Interviews */}
        <div
          style={{ animationDelay: '200ms' }}
          className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4 ct-card-hover ct-app-card-enter"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <h3 className="text-base font-bold text-slate-900">Upcoming Interview Rounds</h3>
            </div>
            <Link to="/applications" className="text-xs font-semibold text-[#0284C7] hover:underline">
              Applications →
            </Link>
          </div>

          <div className="space-y-2.5 overflow-y-auto max-h-64 pr-1">
            {upcomingInterviews && upcomingInterviews.length > 0 ? (
              upcomingInterviews.map((item) => (
                <div
                  key={item.roundId}
                  className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-white hover:border-sky-200/80 transition-all duration-200 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">{item.company}</span>
                    <StatusBadge status="Upcoming" />
                  </div>
                  <div className="flex items-center justify-between text-slate-500 text-xs">
                    <span>Round: <strong className="text-slate-700">{item.roundName}</strong></span>
                    <span>Date: {new Date(item.date).toLocaleDateString()}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 italic py-4">No upcoming interviews scheduled.</p>
            )}
          </div>
        </div>
      </div>

      {/* 4. Readiness Calculation Transparency Modal */}
      {isCalculationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs ct-backdrop-fade"
            onClick={() => setIsCalculationModalOpen(false)}
          />

          {/* Modal Card */}
          <div className="relative bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-3xl w-full max-h-[90dvh] flex flex-col z-10 overflow-hidden ct-modal-pop">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#0EA5E9] text-white flex items-center justify-center shadow-xs">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                    Readiness Score Calculation
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Empirical weighted assessment tailored specifically to your target role
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCalculationModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close calculation modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {/* Target Role & Weight Context Callout */}
              <div className="p-4 rounded-xl bg-sky-50/80 border border-sky-100 flex items-start gap-3 text-xs leading-relaxed text-sky-950">
                <Info className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-sky-900 uppercase tracking-wider text-[11px]">
                      Target Role:
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#0EA5E9] text-white font-bold text-xs shadow-2xs">
                      {roleLabel}
                    </span>
                  </div>
                  <p className="text-sky-900/80">
                    <strong>Weights depend on your domain:</strong> Different career tracks prioritize different competencies. For example, {roleLabel === 'Data Analyst' ? 'Data Analyst tracks emphasize SQL/Python practice, analytics projects, and data tooling' : 'MERN Developer tracks emphasize full-stack projects, DSA fundamentals, and Node.js/React/Express.js skills'}.
                  </p>
                </div>
              </div>

              {/* Breakdown Table */}
              <div className="border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-600 font-semibold text-[11px] uppercase tracking-wider">
                        <th className="py-3 px-4">Area</th>
                        <th className="py-3 px-3 text-right">Your Score</th>
                        <th className="py-3 px-3 text-right">Weight</th>
                        <th className="py-3 px-3 text-right">Contribution</th>
                        <th className="py-3 px-4">How It's Evaluated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {readiness?.calculationDetails?.areas && readiness.calculationDetails.areas.length > 0 ? (
                        readiness.calculationDetails.areas.map((row) => (
                          <tr key={row.key} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                              {row.area}
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-slate-900 whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-xs ${row.score >= 70
                                  ? 'text-emerald-700 bg-emerald-50'
                                  : row.score >= 45
                                    ? 'text-sky-700 bg-sky-50'
                                    : 'text-amber-700 bg-amber-50'
                                  }`}
                              >
                                {row.score}%
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right text-slate-600 font-medium whitespace-nowrap">
                              {row.weightPercentage}
                              <span className="text-[10px] text-slate-400 block font-normal">({row.weight})</span>
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-[#0284C7] whitespace-nowrap">
                              +{row.contribution} pts
                            </td>
                            <td className="py-3 px-4 text-slate-500 text-[11px] leading-normal min-w-[220px]">
                              {row.explanation}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="5" className="py-6 text-center text-slate-400 italic">
                            No calculation details available yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-900">
                      <tr>
                        <td className="py-3.5 px-4 text-xs uppercase tracking-wider text-slate-800">
                          Total Weighted Score
                        </td>
                        <td className="py-3.5 px-3 text-right text-slate-400 font-normal">
                          —
                        </td>
                        <td className="py-3.5 px-3 text-right text-slate-700">
                          {readiness?.calculationDetails?.totalWeight
                            ? `${Math.round(readiness.calculationDetails.totalWeight * 100)}%`
                            : '100%'}
                        </td>
                        <td className="py-3.5 px-3 text-right text-[#0284C7] text-sm font-extrabold whitespace-nowrap">
                          {readiness?.calculationDetails?.weightedSum ?? readiness?.overallReadiness ?? 0} pts
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          Final Total:{' '}
                          <span className="text-sm font-extrabold text-slate-900">
                            {readiness?.calculationDetails?.finalTotal ?? readiness?.overallReadiness ?? 0}/100
                          </span>{' '}
                          <span className="text-[11px] text-slate-400 font-normal">
                            (weighted average)
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Exact Formula Explanation */}
              <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <Calculator className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>The Exact Formula:</span>
                </div>
                <div className="font-mono text-xs text-sky-900 bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
                  Overall Score = Σ (Your Area Score × Area Weight) ={' '}
                  {readiness?.calculationDetails?.weightedSum ?? readiness?.overallReadiness ?? 0} →{' '}
                  <span className="font-bold text-[#0284C7]">
                    {readiness?.calculationDetails?.finalTotal ?? readiness?.overallReadiness ?? 0}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Every area score is multiplied by its role-specific weight. Because weights sum to 100%, the total is the exact weighted average. Higher scores in low-weighted areas (e.g., applications for technical roles) contribute proportionally less than core role competencies.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                To maximize your score, focus on high-weight areas with the lowest current scores.
              </span>
              <button
                type="button"
                onClick={() => setIsCalculationModalOpen(false)}
                className="px-5 py-2 rounded-full text-xs font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] transition-colors shadow-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
