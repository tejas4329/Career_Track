import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import EmptyState from '../components/common/EmptyState';
import NetworkErrorState from '../components/common/NetworkErrorState';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { getDomain } from '../config/domains';
import {
  Code2,
  Sparkles,
  Star,
  FolderGit2,
  Award,
  X,
  Check,
  Server,
  Layout,
  Database,
  Wrench,
  AlertTriangle,
  Target,
  ArrowRight,
  CheckCircle2,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';

const SELF_RATINGS = ['Beginner', 'Intermediate', 'Advanced'];

const CATEGORIES = [
  {
    key: 'Backend',
    label: 'Backend Development',
    shortLabel: 'Backend',
    icon: Server,
    color: 'text-[#0284C7]',
    bg: 'bg-sky-50 border-sky-100',
    ringColor: '#0EA5E9',
    barClass: 'bg-[#0EA5E9]',
  },
  {
    key: 'Frontend',
    label: 'Frontend & UI',
    shortLabel: 'Frontend',
    icon: Layout,
    color: 'text-[#0369A1]',
    bg: 'bg-sky-50 border-sky-100',
    ringColor: '#0284C7',
    barClass: 'bg-[#0284C7]',
  },
  {
    key: 'Database',
    label: 'Database & Storage',
    shortLabel: 'Databases',
    icon: Database,
    color: 'text-[#0f766e]',
    bg: 'bg-teal-50 border-teal-100',
    ringColor: '#14b8a6',
    barClass: 'bg-[#14b8a6]',
  },
  {
    key: 'Analytics',
    label: 'Data & Analytics',
    shortLabel: 'Analytics',
    icon: Sparkles,
    color: 'text-[#0284C7]',
    bg: 'bg-sky-50 border-sky-100',
    ringColor: '#06b6d4',
    barClass: 'bg-cyan-500',
  },
  {
    key: 'Tools',
    label: 'Tools & DevOps',
    shortLabel: 'Tools & Core',
    icon: Wrench,
    color: 'text-amber-600',
    bg: 'bg-amber-50 border-amber-100',
    ringColor: '#f59e0b',
    barClass: 'bg-amber-500',
  },
];

const SKILL_CATEGORY_MAP = {
  // Backend
  'node.js': 'Backend',
  'nodejs': 'Backend',
  'express.js': 'Backend',
  'express': 'Backend',
  'python': 'Backend',
  'rest apis': 'Backend',
  'rest api': 'Backend',
  'api': 'Backend',
  'java': 'Backend',
  'c++': 'Backend',
  'c#': 'Backend',
  'golang': 'Backend',
  'ruby': 'Backend',
  'php': 'Backend',
  'django': 'Backend',
  'spring': 'Backend',

  // Frontend
  'javascript': 'Frontend',
  'react': 'Frontend',
  'react.js': 'Frontend',
  'html': 'Frontend',
  'css': 'Frontend',
  'tailwind': 'Frontend',
  'tailwind css': 'Frontend',
  'typescript': 'Frontend',
  'vue': 'Frontend',
  'angular': 'Frontend',
  'next.js': 'Frontend',
  'redux': 'Frontend',

  // Database
  'mongodb': 'Database',
  'sql': 'Database',
  'mysql': 'Database',
  'postgresql': 'Database',
  'postgres': 'Database',
  'redis': 'Database',
  'sqlite': 'Database',
  'prisma': 'Database',

  // Analytics & Data
  'excel': 'Analytics',
  'power bi': 'Analytics',
  'python (pandas)': 'Analytics',
  'pandas': 'Analytics',
  'tableau': 'Analytics',
  'statistics': 'Analytics',
  'data cleaning': 'Analytics',

  // Tools
  'git': 'Tools',
  'github': 'Tools',
  'dsa': 'Tools',
  'docker': 'Tools',
  'kubernetes': 'Tools',
  'postman': 'Tools',
  'linux': 'Tools',
  'aws': 'Tools',
  'jest': 'Tools',
  'ci/cd': 'Tools',
};

const getSkillCategory = (skillName) => {
  const normalized = (skillName || '').toLowerCase().trim();
  if (SKILL_CATEGORY_MAP[normalized]) return SKILL_CATEGORY_MAP[normalized];
  if (
    normalized.includes('front') ||
    normalized.includes('react') ||
    normalized.includes('css') ||
    normalized.includes('html') ||
    normalized.includes('ui')
  ) {
    return 'Frontend';
  }
  if (
    normalized.includes('back') ||
    normalized.includes('node') ||
    normalized.includes('express') ||
    normalized.includes('api') ||
    normalized.includes('server')
  ) {
    return 'Backend';
  }
  if (
    normalized.includes('excel') ||
    normalized.includes('power bi') ||
    normalized.includes('tableau') ||
    normalized.includes('pandas') ||
    normalized.includes('stat') ||
    normalized.includes('cleaning')
  ) {
    return 'Analytics';
  }
  if (
    normalized.includes('data') ||
    normalized.includes('db') ||
    normalized.includes('sql') ||
    normalized.includes('mongo')
  ) {
    return 'Database';
  }
  return 'Tools';
};

const Skills = () => {
  const toast = useToast();
  const { user } = useAuth();
  const [skills, setSkills] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'needsAttention' | 'coreOnly'

  // Rating Modal
  const [ratingSkill, setRatingSkill] = useState(null);
  const [selectedRating, setSelectedRating] = useState('Intermediate');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchSkills = async () => {
    try {
      setLoading(true);
      setLoadError('');
      const res = await API.get('/skills');
      if (res.data.success) {
        setSkills(res.data.data);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to fetch skill evidence';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSkills();
  }, [user?.domain]);

  useEffect(() => {
    if (!ratingSkill) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setRatingSkill(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ratingSkill]);

  const handleSelfRatingSubmit = async (e) => {
    e.preventDefault();
    if (!ratingSkill) return;

    try {
      setIsSubmitting(true);
      const res = await API.post('/skills/self-rating', {
        skillName: ratingSkill.name,
        rating: selectedRating,
      });

      if (res.data.success) {
        toast.success(`Updated self-rating for ${ratingSkill.name}`);
        setRatingSkill(null);
        fetchSkills();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update self-rating');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeDomainKey =
    user?.domain || (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
  const activeDomain = getDomain(activeDomainKey);
  const isAnalyst = activeDomainKey === 'data_analyst';
  const domainSkillNames = new Set((activeDomain?.skills || []).map((s) => s.name.toLowerCase()));

  const rawSkillList = skills ? Object.values(skills) : [];
  const skillList =
    domainSkillNames.size > 0
      ? rawSkillList.filter((s) => domainSkillNames.has((s.name || '').toLowerCase()))
      : rawSkillList;
  const needsAttentionCount = skillList.filter((s) => (s.calculatedLevel ?? 0) < 40).length;
  const coreCount = skillList.filter((s) => s.isCore).length;

  // Overview aggregates derived strictly from skillList
  const overallSkillScore =
    skillList.length > 0
      ? Math.round(
          skillList.reduce((sum, s) => sum + (s.calculatedLevel ?? 0), 0) / skillList.length
        )
      : 0;
  const strongCount = skillList.filter((s) => (s.calculatedLevel ?? 0) >= 70).length;
  const ratedCount = skillList.filter(
    (s) => s.selfRating && s.selfRating !== 'Not Set'
  ).length;
  const evidenceBackedCount = skillList.filter(
    (s) => Array.isArray(s.evidence) && s.evidence.length > 0
  ).length;

  const topSkills = [...skillList]
    .sort((a, b) => (b.calculatedLevel ?? 0) - (a.calculatedLevel ?? 0))
    .slice(0, 4);

  const lowestSkill =
    skillList.length > 0
      ? [...skillList].sort((a, b) => (a.calculatedLevel ?? 0) - (b.calculatedLevel ?? 0))[0]
      : null;

  // Category summaries (active categories in the current domain)
  const categoryBreakdown = CATEGORIES.map((cat) => {
    const allInCat = skillList.filter((s) => getSkillCategory(s.name) === cat.key);
    const avg =
      allInCat.length > 0
        ? Math.round(
            allInCat.reduce((sum, s) => sum + (s.calculatedLevel ?? 0), 0) / allInCat.length
          )
        : 0;
    return {
      ...cat,
      count: allInCat.length,
      avg,
    };
  }).filter((cat) => cat.count > 0);

  // Group by category for the detailed cards and sort each group by lowest level first
  const groupedCategories = CATEGORIES.map((cat) => {
    let items = skillList.filter((s) => getSkillCategory(s.name) === cat.key);
    if (filter === 'needsAttention') {
      items = items.filter((s) => (s.calculatedLevel ?? 0) < 40);
    } else if (filter === 'coreOnly') {
      items = items.filter((s) => s.isCore);
    }
    items.sort((a, b) => (a.calculatedLevel ?? 0) - (b.calculatedLevel ?? 0));
    return {
      ...cat,
      items,
    };
  });

  const heroPills = isAnalyst
    ? ['SQL', 'Python', 'Power BI', 'Excel']
    : ['React', 'Node.js', 'MongoDB', 'Express'];

  const heroRingRadius = 46;
  const heroRingCircumference = 2 * Math.PI * heroRingRadius;
  const heroRingOffset = heroRingCircumference * (1 - overallSkillScore / 100);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
      {/* Portfolio Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-50/95 via-white to-cyan-50/80 dark:from-[#0F1B33] dark:via-[#131B2E] dark:to-[#0C192E] border border-sky-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-[0_6px_24px_-12px_rgba(14,165,233,0.18)] ct-app-card-enter">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-sky-300/20 dark:bg-sky-500/10 blur-3xl ct-blob-drift"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/90 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30 shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
              <span>Skills Portfolio · {activeDomain.name}</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Technical Skills &amp; Evidence
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Track your skills, calibrate proficiency with self-ratings, and verify readiness with real project and practice evidence.
            </p>
          </div>

          {/* Floating Tech Pills + Clean Azure Code Preview (Desktop) */}
          <div className="hidden lg:flex items-center gap-3 shrink-0 pr-2">
            <div className="grid grid-cols-2 gap-2">
              {heroPills.map((pill, idx) => (
                <span
                  key={pill}
                  style={{ animationDelay: `${idx * 80}ms` }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/80 border border-sky-200/80 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs ct-app-card-enter"
                >
                  <span className="w-2 h-2 rounded-full bg-[#0EA5E9]" />
                  <span>{pill}</span>
                </span>
              ))}
            </div>
            <div className="w-24 h-20 rounded-2xl bg-gradient-to-br from-[#0369A1] via-[#0284C7] to-[#0EA5E9] border border-sky-300/40 shadow-md flex flex-col items-center justify-center text-white relative">
              <Code2 className="w-8 h-8 text-white/95" aria-hidden="true" />
              <span className="text-[10px] font-bold tracking-wider uppercase text-sky-100 mt-1">
                Verified
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Top Bento Overview Section (Shown once skills load) */}
      {!loading && !loadError && skillList.length > 0 && (
        <div className="space-y-5">
          {/* Row 1: Readiness Gradient Ring Card (5 cols) + Category Breakdown (7 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Deep Azure Ocean Readiness Card */}
            <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#0369A1] via-[#0284C7] to-[#0EA5E9] text-white p-6 shadow-md relative overflow-hidden flex flex-col justify-between gap-5 ct-app-card-enter">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-white/15 blur-2xl"
              />

              <div className="flex items-center justify-between gap-2 relative z-10">
                <div className="inline-flex items-center gap-2 text-sm font-bold text-white">
                  <span className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
                    <Target className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span>Your Skill Readiness</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/20 text-white">
                  {coreCount} Core
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-5 relative z-10">
                {/* Circular Score Ring */}
                <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                    <circle
                      cx="56"
                      cy="56"
                      r={heroRingRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.2)"
                      strokeWidth="10"
                    />
                    <circle
                      cx="56"
                      cy="56"
                      r={heroRingRadius}
                      fill="none"
                      stroke="#5eead4"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={heroRingCircumference}
                      strokeDashoffset={heroRingOffset}
                      className="transition-all duration-700"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-extrabold text-white leading-none">
                      {overallSkillScore}
                    </span>
                    <span className="text-[11px] font-semibold text-sky-100 mt-0.5">
                      avg pts
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 text-center sm:text-left">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/20 text-white">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-200" aria-hidden="true" />
                    <span>
                      {overallSkillScore >= 70
                        ? 'Strong Track Coverage'
                        : overallSkillScore >= 45
                        ? 'On Track'
                        : 'Building Foundation'}
                    </span>
                  </span>
                  <p className="text-xs text-sky-50/95 leading-relaxed">
                    {needsAttentionCount > 0
                      ? `${needsAttentionCount} skill${needsAttentionCount === 1 ? '' : 's'} below threshold can quickly lift your score.`
                      : 'All tracked skills are above baseline with verifiable proof.'}
                  </p>
                  <Link
                    to="/analytics"
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-white text-[#0369A1] hover:bg-sky-50 shadow-xs transition-all"
                  >
                    <span>View Detailed Report</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Category Skill Breakdown Card */}
            <div className="lg:col-span-7 bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between gap-4 ct-app-card-enter">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Skill Breakdown
                  </h2>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {categoryBreakdown.length} Categories
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {categoryBreakdown.slice(0, 4).map((cat) => {
                  const r = 30;
                  const c = 2 * Math.PI * r;
                  const offset = c * (1 - cat.avg / 100);
                  return (
                    <div
                      key={cat.key}
                      className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3.5 flex flex-col items-center text-center gap-2.5"
                    >
                      <div className="relative w-16 h-16 flex items-center justify-center">
                        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 72 72" aria-hidden="true">
                          <circle
                            cx="36"
                            cy="36"
                            r={r}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="6"
                            className="text-slate-200/80 dark:text-slate-800"
                          />
                          <circle
                            cx="36"
                            cy="36"
                            r={r}
                            fill="none"
                            stroke={cat.ringColor}
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeDasharray={c}
                            strokeDashoffset={offset}
                            className="transition-all duration-700"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center text-sm font-extrabold text-slate-900 dark:text-white">
                          <span>{cat.avg}</span>
                          <span className="text-[10px] font-semibold text-slate-400">%</span>
                        </div>
                      </div>

                      <div className="w-full space-y-1.5">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                          {cat.shortLabel}
                        </p>
                        <div className="w-full h-1.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${cat.barClass}`}
                            style={{ width: `${Math.min(100, cat.avg)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 2: 3-Column Bento Summary (Top Skills | Evidence Summary | Next Step) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
            {/* Top Skills Bar Summary */}
            <div className="lg:col-span-4 bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3.5 ct-app-card-enter">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                  <span>Top Skills</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Show All ({skillList.length})
                </button>
              </div>

              <div className="space-y-3">
                {topSkills.map((sk) => {
                  const lvl = sk.calculatedLevel ?? 0;
                  const levelTag =
                    lvl >= 70 ? 'Strong' : lvl >= 45 ? 'Proficient' : 'Developing';
                  return (
                    <div key={sk.name} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {sk.name}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              lvl >= 70
                                ? 'bg-emerald-50 text-emerald-700'
                                : lvl >= 45
                                ? 'bg-sky-50 text-[#0284C7]'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {levelTag}
                          </span>
                        </div>
                        <span className="font-bold text-slate-700 dark:text-slate-300 shrink-0">
                          <span>{lvl}</span>
                          <span className="text-[10px] text-slate-400">%</span>
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#14b8a6]"
                          style={{ width: `${Math.min(100, lvl)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Evidence Highlights (2x2 Bento Tiles) */}
            <div className="lg:col-span-4 bg-white dark:bg-[#131B2E] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3.5 ct-app-card-enter">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500" aria-hidden="true" />
                  <span>Evidence Highlights</span>
                </h2>
                <Link
                  to="/projects"
                  className="text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:underline"
                >
                  Projects →
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-sky-50/75 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/20 p-3 flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 text-[#0284C7] flex items-center justify-center shrink-0 shadow-2xs">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-base font-extrabold text-slate-900 dark:text-white leading-none">
                      {skillList.length}
                    </p>
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-1">
                      Tracked
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-emerald-50/75 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 p-3 flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 text-emerald-600 flex items-center justify-center shrink-0 shadow-2xs">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-base font-extrabold text-slate-900 dark:text-white leading-none">
                      {strongCount}
                    </p>
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-1">
                      Strong (70+)
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-amber-50/75 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 p-3 flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 text-amber-500 flex items-center justify-center shrink-0 shadow-2xs">
                    <Star className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-base font-extrabold text-slate-900 dark:text-white leading-none">
                      {ratedCount}
                    </p>
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-1">
                      Self-Rated
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-teal-50/75 dark:bg-[#14b8a6]/10 border border-teal-200/70 dark:border-[#14b8a6]/20 p-3 flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 text-[#0f766e] flex items-center justify-center shrink-0 shadow-2xs">
                    <FolderGit2 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-base font-extrabold text-slate-900 dark:text-white leading-none">
                      {evidenceBackedCount}
                    </p>
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-1">
                      With Proof
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Next Step Deep Ocean Azure Card */}
            <div className="md:col-span-2 lg:col-span-4 rounded-3xl bg-gradient-to-br from-[#075985] via-[#0369A1] to-[#0284C7] text-white p-5 shadow-md relative overflow-hidden flex flex-col justify-between gap-4 ct-app-card-enter">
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
                  {lowestSkill
                    ? `Strengthen your ${lowestSkill.name} skills`
                    : 'Build your skill portfolio'}
                </h2>
                <p className="text-xs text-sky-100/95 leading-relaxed">
                  {lowestSkill
                    ? `${lowestSkill.name} is currently your lowest-scoring skill. Add projects, practice exercises, or update your self-rating.`
                    : 'Log verified projects and exercises to raise your technical readiness score.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 relative z-10">
                {lowestSkill && (
                  <button
                    type="button"
                    onClick={() => {
                      setRatingSkill(lowestSkill);
                      setSelectedRating(
                        lowestSkill.selfRating !== 'Not Set'
                          ? lowestSkill.selfRating
                          : 'Intermediate'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white text-[#0369A1] hover:bg-sky-50 shadow-xs transition-all cursor-pointer"
                  >
                    <span>Calibrate {lowestSkill.name}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
                <Link
                  to="/dsa"
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/25 transition-colors"
                >
                  <span>{isAnalyst ? 'Practice SQL/Python' : 'Practice DSA'}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      {!loading && skillList.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/95 dark:bg-[#131B2E] p-3.5 sm:px-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                filter === 'all'
                  ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-200 hover:bg-sky-50/40'
              }`}
            >
              All Skills ({skillList.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter(filter === 'needsAttention' ? 'all' : 'needsAttention')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                filter === 'needsAttention'
                  ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-rose-200 hover:bg-rose-50/40'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Needs Attention (&lt; 40%)</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  filter === 'needsAttention'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {needsAttentionCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setFilter(filter === 'coreOnly' ? 'all' : 'coreOnly')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                filter === 'coreOnly'
                  ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-200 hover:bg-sky-50/40'
              }`}
            >
              <span>Core only</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  filter === 'coreOnly'
                    ? 'bg-white/20 text-white'
                    : 'bg-sky-100 text-sky-700'
                }`}
              >
                {coreCount}
              </span>
            </button>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Grouped by category • Sorted lowest level first
          </div>
        </div>
      )}

      {/* Skills Sections */}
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
        <NetworkErrorState title="Could not load skill evidence" message={loadError} onRetry={fetchSkills} />
      ) : skillList.length === 0 ? (
        <EmptyState
          icon={Code2}
          title="No skills tracked yet"
          hint={
            isAnalyst
              ? 'Add projects, solve SQL & Python exercises, or set self-ratings to generate comprehensive technical skill evidence.'
              : 'Add projects, solve DSA problems, or set self-ratings to generate comprehensive technical skill evidence.'
          }
          actionLabel="Explore Projects"
          actionLink="/projects"
        />
      ) : filter === 'needsAttention' && needsAttentionCount === 0 ? (
        <div className="p-8 bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center max-w-md mx-auto space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <Check className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Great Job!</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              All your skills are currently at 40% or higher. None require urgent attention.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="px-4 py-2 bg-[#0EA5E9] hover:bg-[#0284C7] text-white rounded-full text-xs font-semibold transition-colors cursor-pointer"
          >
            Show All Skills
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {groupedCategories.map((category) => {
            const Icon = category.icon;
            if (category.items.length === 0) return null;

            return (
              <section key={category.key} className="space-y-4">
                {/* Category Header */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${category.bg}`}
                    >
                      <Icon className={`w-4 h-4 ${category.color}`} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <span>{category.label}</span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                          {category.items.length} {category.items.length === 1 ? 'skill' : 'skills'}
                        </span>
                      </h3>
                    </div>
                  </div>
                </div>

                {/* Skills Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {category.items.map((skill) => (
                    <div
                      key={skill.name}
                      className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-xs hover:border-sky-200 ct-card-hover flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-4">
                        {/* Header: Skill Name & Score */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-slate-900 dark:text-white text-base">
                              {skill.name}
                            </h4>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                                skill.isCore
                                  ? 'bg-sky-50 text-sky-700 border border-sky-200/70'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200/60'
                              }`}
                            >
                              {skill.isCore ? 'Core' : 'Optional'}
                            </span>
                          </div>
                          <div className="flex items-baseline gap-1">
                            <span
                              className={`text-2xl font-extrabold tracking-tight ${
                                (skill.calculatedLevel ?? 0) < 40
                                  ? 'text-rose-600'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {skill.calculatedLevel}%
                            </span>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="space-y-1">
                          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                skill.calculatedLevel >= 70
                                  ? 'bg-emerald-500'
                                  : skill.calculatedLevel >= 45
                                  ? 'bg-[#0EA5E9]'
                                  : skill.calculatedLevel >= 40
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${Math.min(100, skill.calculatedLevel)}%` }}
                            />
                          </div>
                          {(skill.calculatedLevel ?? 0) < 40 && (
                            <span className="text-[10px] font-semibold text-rose-600 flex items-center gap-1 mt-1">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Needs attention (&lt; 40%)</span>
                            </span>
                          )}
                        </div>

                        {/* Self Rating Bar */}
                        <div className="flex items-center justify-between text-xs py-1">
                          <span className="text-slate-600 dark:text-slate-400 font-medium">
                            Self Rating:
                          </span>
                          <button
                            onClick={() => {
                              setRatingSkill(skill);
                              setSelectedRating(
                                skill.selfRating !== 'Not Set' ? skill.selfRating : 'Intermediate'
                              );
                            }}
                            aria-label={`Update self-rating for ${skill.name}. Currently ${skill.selfRating}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-sky-50 hover:text-[#0284C7] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                            title="Click to update self-rating"
                          >
                            <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                            <span>{skill.selfRating}</span>
                            <span className="text-[10px] text-slate-500">✎</span>
                          </button>
                        </div>

                        {/* Supporting Evidence List */}
                        <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                            Supporting Evidence:
                          </div>
                          <ul className="space-y-1.5">
                            {skill.evidence && skill.evidence.length > 0 ? (
                              skill.evidence.map((ev, idx) => (
                                <li
                                  key={idx}
                                  className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2"
                                >
                                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{ev}</span>
                                </li>
                              ))
                            ) : (
                              <li className="text-xs text-slate-500 italic">
                                No evidence recorded yet.
                              </li>
                            )}
                          </ul>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* SKILL EVIDENCE EXPLANATION SECTION */}
      <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#0284C7]" />
            <span>How CareerTrack Calculates Skill Evidence</span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Unlike static resume bullet points, placement readiness skills in CareerTrack are backed by quantifiable empirical artifacts:
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
            <div className="w-8 h-8 rounded-full bg-sky-50 border border-sky-100 text-[#0284C7] flex items-center justify-center font-bold text-xs">
              <Code2 className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {isAnalyst ? '1. SQL, Python & Problem Solving' : '1. DSA & Problem Solving'}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isAnalyst
                ? 'SQL querying, Python pandas wrangling, and analytical exercises demonstrate applied data fluency.'
                : 'Topics and algorithms solved on platforms like LeetCode and GeeksforGeeks demonstrate foundational fluency.'}
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-xs">
              <FolderGit2 className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              2. Real Project Code
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Technologies utilized in completed repositories with public GitHub links provide verifiable applied proof.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 text-[#0f766e] flex items-center justify-center font-bold text-xs">
              <Award className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              3. Certifications
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Standardized credential certificates verified by reputable industry issuers boost domain proficiency.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center font-bold text-xs">
              <Star className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">4. Self Rating</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Provides candidate self-assessment calibration alongside empirical project and{' '}
              {isAnalyst ? 'practice' : 'DSA'} metrics.
            </p>
          </div>
        </div>
      </div>

      {/* Self Rating Modal (Portaled to body so viewport centering is never trapped by ancestor transforms) */}
      {ratingSkill &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rating-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setRatingSkill(null);
              }
            }}
            className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 ct-backdrop-fade"
          >
            <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-sm shadow-xl p-6 space-y-4 ct-modal-pop">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3
                  id="rating-modal-title"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  Update Rating for {ratingSkill.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setRatingSkill(null)}
                  aria-label="Close rating dialog"
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSelfRatingSubmit} className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Choose your confidence level. This calibrates your overall skill readiness score.
                </p>

                <div className="space-y-2">
                  {SELF_RATINGS.map((r) => (
                    <label
                      key={r}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                        selectedRating === r
                          ? 'border-[#0EA5E9] bg-sky-50/60 dark:bg-sky-500/15 ring-2 ring-[#0EA5E9]/30'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {r}
                      </span>
                      <input
                        type="radio"
                        name="rating"
                        value={r}
                        checked={selectedRating === r}
                        onChange={() => setSelectedRating(r)}
                        className="accent-[#0EA5E9]"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setRatingSkill(null)}
                    className="px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-1.5 text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white rounded-full shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
                  >
                    {isSubmitting ? 'Saving...' : 'Save Rating'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default Skills;
