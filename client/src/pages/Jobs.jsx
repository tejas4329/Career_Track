import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import EmptyState from '../components/common/EmptyState';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { getDomain } from '../config/domains';
import {
  Briefcase,
  Building2,
  Search,
  MapPin,
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  Flag,
  Sparkles,
  AlertTriangle,
  Radio,
  Clock,
  Info,
  RefreshCw,
  Check,
  Zap,
  LayoutGrid,
  List,
  RotateCcw,
  Filter,
  BadgeCheck,
  Rocket,
  BarChart2,
  ArrowRight,
  Target,
  ChevronDown,
} from 'lucide-react';

const LEVEL_OPTIONS = ['Intern', 'New Grad', 'Junior', 'Associate', 'Entry Level'];
const LOCATION_OPTIONS = ['India', 'Remote', 'Bengaluru', 'Hyderabad', 'Pune', 'Gurugram'];
const LIVE_LOCATION_OPTIONS = ['India', 'Remote', 'Bengaluru', 'Bangalore', 'Hyderabad', 'Pune'];
const INDIA_CITY_PATTERN = /india|bangalore|bengaluru|hyderabad|pune|mumbai|gurugram|gurgaon|noida|chennai|delhi/i;

const COMPANY_RING_CLASSES = [
  'bg-sky-50 text-[#0284C7] border border-sky-200/80',
  'bg-indigo-50 text-indigo-700 border border-indigo-200/80',
  'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
  'bg-amber-50 text-amber-700 border border-amber-200/80',
  'bg-rose-50 text-rose-700 border border-rose-200/80',
  'bg-violet-50 text-violet-700 border border-violet-200/80',
];

const getCompanyCircleStyle = (company = '') => {
  const clean = String(company).trim();
  if (!clean) return COMPANY_RING_CLASSES[0];
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) % COMPANY_RING_CLASSES.length;
  }
  return COMPANY_RING_CLASSES[Math.abs(hash) % COMPANY_RING_CLASSES.length];
};

const formatFetchedHoursAgo = (fetchedAt, referenceNowMs) => {
  if (!fetchedAt) return 'Fetched recently';
  const fetchedMs = new Date(fetchedAt).getTime();
  if (Number.isNaN(fetchedMs)) return 'Fetched recently';
  const diffHours = Math.max(0, Math.floor((referenceNowMs - fetchedMs) / (1000 * 60 * 60)));
  if (diffHours === 0) return 'Fetched 0 hours ago';
  if (diffHours === 1) return 'Fetched 1 hour ago';
  return `Fetched ${diffHours} hours ago`;
};

const Jobs = () => {
  const toast = useToast();
  const { user } = useAuth();
  const domain = getDomain(user?.domain);

  // Tab: 'curated' | 'live'
  const [activeTab, setActiveTab] = useState('curated');

  // Curated jobs state
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Live jobs state
  const [liveJobs, setLiveJobs] = useState([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveLoadedDomain, setLiveLoadedDomain] = useState(null);
  const [liveFallbackError, setLiveFallbackError] = useState(null);
  const [referenceNowMs, setReferenceNowMs] = useState(() => Date.now());

  // Curated Filters
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [sortBy, setSortBy] = useState('match');
  const [hideBroken, setHideBroken] = useState(false);

  // Live Filters
  const [liveSearch, setLiveSearch] = useState('');
  const [liveLocationFilter, setLiveLocationFilter] = useState('');
  const [liveSortBy, setLiveSortBy] = useState('recent');

  // Per-card action & layout state
  const [savingId, setSavingId] = useState(null);
  const [reportingId, setReportingId] = useState(null);
  const [viewMode, setViewMode] = useState('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadCuratedJobs = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await API.get(`/jobs/catalog?domain=${encodeURIComponent(domain.key)}`);
        if (!cancelled && res.data.success) {
          setJobs(res.data.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to load curated jobs');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadCuratedJobs();
    return () => {
      cancelled = true;
    };
  }, [domain.key]);

  useEffect(() => {
    if (activeTab !== 'live' || liveLoadedDomain === domain.key) {
      return;
    }

    let cancelled = false;
    const loadLiveJobs = async () => {
      try {
        setLiveLoading(true);
        setLiveFallbackError(null);
        const res = await API.get(`/jobs/live?domain=${encodeURIComponent(domain.key)}`);
        if (!cancelled && res.data.success) {
          setLiveJobs(res.data.data || []);
          setLiveLoadedDomain(domain.key);
          setReferenceNowMs(Date.now());
        }
      } catch (err) {
        if (!cancelled) {
          const msg =
            err.response?.data?.message ||
            'Unable to fetch live openings right now.';
          setLiveFallbackError(`${msg} Falling back to Curated companies.`);
          setActiveTab('curated');
          toast.error('Live openings unavailable — fell back to Curated companies.');
        }
      } finally {
        if (!cancelled) setLiveLoading(false);
      }
    };

    loadLiveJobs();
    return () => {
      cancelled = true;
    };
  }, [activeTab, domain.key, liveLoadedDomain, toast]);

  const filteredJobs = useMemo(() => {
    const searchLower = search.trim().toLowerCase();
    const locLower = locationFilter.trim().toLowerCase();
    const lvlLower = levelFilter.trim().toLowerCase();

    const list = jobs.filter((job) => {
      if (hideBroken && (job.isBroken || job.hasReported)) return false;
      if (locLower && !(job.location || '').toLowerCase().includes(locLower)) return false;
      if (lvlLower && (job.level || '').toLowerCase() !== lvlLower) return false;
      if (searchLower) {
        const hay = [
          job.company,
          job.title,
          job.location,
          job.notes,
          ...(job.skills || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    if (sortBy === 'match') {
      return [...list].sort(
        (a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1) || (a.order || 0) - (b.order || 0)
      );
    }
    return [...list].sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [jobs, search, locationFilter, levelFilter, sortBy, hideBroken]);

  const filteredLiveJobs = useMemo(() => {
    const searchLower = liveSearch.trim().toLowerCase();
    const locLower = liveLocationFilter.trim().toLowerCase();

    const list = liveJobs.filter((job) => {
      if (locLower) {
        const loc = job.location || '';
        if (locLower === 'india') {
          if (!INDIA_CITY_PATTERN.test(loc)) return false;
        } else if (!loc.toLowerCase().includes(locLower)) {
          return false;
        }
      }
      if (searchLower) {
        const hay = [
          job.company,
          job.title,
          job.location,
          job.source,
          ...(job.inferredSkills || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    if (liveSortBy === 'match') {
      return [...list].sort((a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1));
    }
    return list;
  }, [liveJobs, liveSearch, liveLocationFilter, liveSortBy]);

  const handleRefreshLiveJobs = async () => {
    try {
      setLiveLoading(true);
      setLiveFallbackError(null);
      const res = await API.get(
        `/jobs/live?domain=${encodeURIComponent(domain.key)}&refresh=true`
      );
      if (res.data.success) {
        setLiveJobs(res.data.data || []);
        setLiveLoadedDomain(domain.key);
        setReferenceNowMs(Date.now());
        toast.success(`Refreshed ${res.data.data?.length || 0} live opening(s).`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to refresh live openings');
    } finally {
      setLiveLoading(false);
    }
  };

  const handleSaveJob = async (job) => {
    try {
      setSavingId(job._id);
      const res = await API.post(`/jobs/catalog/${job._id}/save`);
      if (res.data.success) {
        setJobs((prev) =>
          prev.map((j) =>
            j._id === job._id
              ? { ...j, isSaved: true, savedApplicationId: res.data.data?._id || j.savedApplicationId }
              : j
          )
        );
        if (res.data.alreadySaved) {
          toast.info(`${job.title} at ${job.company} is already in your Saved applications.`);
        } else {
          toast.success(`Saved "${job.title}" at ${job.company} to Applications!`);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save job');
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveLiveJob = async (job) => {
    try {
      setSavingId(job._id);
      const res = await API.post(`/jobs/live/${job._id}/save`);
      if (res.data.success) {
        setLiveJobs((prev) =>
          prev.map((j) =>
            j._id === job._id
              ? { ...j, isSaved: true, savedApplicationId: res.data.data?._id || j.savedApplicationId }
              : j
          )
        );
        if (res.data.alreadySaved) {
          toast.info(`${job.title} at ${job.company} is already in your Saved applications.`);
        } else {
          toast.success(`Saved "${job.title}" at ${job.company} to Applications!`);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save live job');
    } finally {
      setSavingId(null);
    }
  };

  const handleReportBroken = async (job) => {
    try {
      setReportingId(job._id);
      const res = await API.post(`/jobs/catalog/${job._id}/report-broken`, {
        reason: 'broken_link',
      });
      if (res.data.success) {
        const updated = res.data.data || {};
        setJobs((prev) =>
          prev.map((j) =>
            j._id === job._id
              ? {
                  ...j,
                  isBroken: updated.isBroken ?? j.isBroken,
                  hasReported: updated.hasReported ?? true,
                  brokenReports: updated.brokenReports ?? (j.brokenReports || 0) + 1,
                }
              : j
          )
        );
        toast.info(res.data.message || 'Reported broken link. Thank you for the feedback!');
      }
    } catch (err) {
      if (err.response?.status === 409 || err.response?.data?.alreadyReported) {
        setJobs((prev) =>
          prev.map((j) => (j._id === job._id ? { ...j, hasReported: true } : j))
        );
        toast.info(err.response?.data?.message || 'You have already reported this job link.');
      } else {
        toast.error(err.response?.data?.message || 'Failed to report broken link');
      }
    } finally {
      setReportingId(null);
    }
  };

  const hasFilters = Boolean(search || locationFilter || levelFilter || hideBroken);
  const hasLiveFilters = Boolean(liveSearch || liveLocationFilter);
  const activeCount = activeTab === 'curated' ? filteredJobs.length : filteredLiveJobs.length;
  const distinctCompanyCount = useMemo(() => {
    const source = activeTab === 'curated' ? jobs : liveJobs;
    return new Set(
      source.map((j) => String(j.company || '').trim().toLowerCase()).filter(Boolean)
    ).size;
  }, [activeTab, jobs, liveJobs]);

  const resetCurrentFilters = () => {
    if (activeTab === 'curated') {
      setSearch('');
      setLocationFilter('');
      setLevelFilter('');
      setHideBroken(false);
    } else {
      setLiveSearch('');
      setLiveLocationFilter('');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
      {/* Dream Bigger — Jobs (Discover) Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#EEF2FF]/90 via-white/95 to-[#E0F2FE]/85 dark:from-[#17203B] dark:via-[#131B2E] dark:to-[#0E2439] border border-slate-200/80 dark:border-slate-800 p-6 sm:p-7 shadow-[0_4px_24px_-10px_rgba(14,165,233,0.14)] ct-panel-reveal">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 w-72 h-72 rounded-full bg-gradient-to-br from-indigo-400/18 to-sky-400/22 blur-2xl"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50/90 text-indigo-700 border border-indigo-200/70">
              <Zap className="w-3.5 h-3.5 text-rose-500" />
              <span>Dream Bigger</span>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                Jobs <span className="text-[#0EA5E9]">(Discover)</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Explore curated and live opportunities tailored for your{' '}
                <strong className="text-slate-800 dark:text-white">{domain.name}</strong> track with automatic skill-match scoring.
              </p>
            </div>

            {/* 3 Hero Highlight Stats */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 pt-1">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200/70 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                    {activeTab === 'curated' ? jobs.length : liveJobs.length}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {activeTab === 'curated' ? 'Curated Roles' : 'Live Openings'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                    {distinctCompanyCount}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Companies</div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-500/15 border border-violet-200/70 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white leading-tight">Personalized</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">{domain.name} Matches</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Illustration + View Applications CTA */}
          <div className="flex items-center gap-4 shrink-0 self-start lg:self-center">
            <div
              aria-hidden="true"
              className="hidden xl:flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/70 dark:bg-slate-800/60 border border-white/80 dark:border-slate-700/60 shadow-sm backdrop-blur-xs"
            >
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 shadow-2xs text-[11px] font-semibold text-slate-700">
                <Rocket className="w-3.5 h-3.5 text-[#0EA5E9]" />
                <span>Build Your Career</span>
              </div>
              <div className="w-20 h-14 rounded-xl bg-gradient-to-br from-[#0EA5E9] to-[#2563EB] border border-sky-300/60 dark:border-sky-500/40 flex items-center justify-center shadow-sm shadow-sky-500/20">
                <span className="text-white font-mono font-bold text-xs">&lt;/&gt;</span>
              </div>
            </div>

            <Link
              to="/applications"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-sm shadow-sky-500/20 transition-all shrink-0"
            >
              <Briefcase className="w-4 h-4 text-sky-100" />
              <span>View Applications</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Horizontal Filter Pill & Search Control Row */}
      <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 ct-panel-reveal">
        {/* Source Tabs + Quick Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Job discovery source"
            className="inline-flex items-center p-1 bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 rounded-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'curated'}
              onClick={() => setActiveTab('curated')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'curated'
                  ? 'bg-[#0369A1] text-white shadow-xs shadow-sky-600/20'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Curated companies</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'curated' ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {jobs.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'live'}
              onClick={() => {
                setLiveFallbackError(null);
                setActiveTab('live');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'live'
                  ? 'bg-[#0EA5E9] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Live openings</span>
              {liveLoadedDomain === domain.key && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    activeTab === 'live' ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                  }`}
                >
                  {liveJobs.length}
                </span>
              )}
            </button>
          </div>

          {activeTab === 'curated' ? (
            <div className="hidden sm:flex flex-wrap items-center gap-1.5">
              {['Intern', 'Junior'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(levelFilter === lvl ? '' : lvl)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    levelFilter === lvl
                      ? 'bg-sky-50 border-[#0EA5E9] text-[#0284C7] font-semibold'
                      : 'bg-white border-slate-200/90 text-slate-600 hover:border-sky-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
              {['Remote', 'Bengaluru'].map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocationFilter(locationFilter === loc ? '' : loc)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    locationFilter === loc
                      ? 'bg-sky-50 border-[#0EA5E9] text-[#0284C7] font-semibold'
                      : 'bg-white border-slate-200/90 text-slate-600 hover:border-sky-200'
                  }`}
                >
                  {loc}
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              disabled={liveLoading}
              onClick={handleRefreshLiveJobs}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-[#0284C7] border border-sky-200 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
              <span>{liveLoading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          )}
        </div>

        {/* Search + Sort + Grid/List Toggle */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 flex-1 lg:max-w-md justify-end">
          <div className="relative w-full sm:flex-1 sm:min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            {activeTab === 'curated' ? (
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search role, company, or skill..."
                aria-label="Search curated jobs"
                className="w-full bg-slate-50/70 border border-slate-200 rounded-full pl-9 pr-3.5 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0EA5E9] focus:outline-none"
              />
            ) : (
              <input
                type="text"
                value={liveSearch}
                onChange={(e) => setLiveSearch(e.target.value)}
                placeholder="Search live openings..."
                aria-label="Search live openings"
                className="w-full bg-slate-50/70 border border-slate-200 rounded-full pl-9 pr-3.5 py-1.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-[#0EA5E9] focus:outline-none"
              />
            )}
          </div>

          {activeTab === 'curated' ? (
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort curated jobs"
              className="bg-white border border-slate-200/90 rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer focus:border-[#0EA5E9] focus:outline-none shrink-0"
            >
              <option value="match">Sort: Best Match</option>
              <option value="order">Sort: Recommended</option>
            </select>
          ) : (
            <select
              value={liveSortBy}
              onChange={(e) => setLiveSortBy(e.target.value)}
              aria-label="Sort live openings"
              className="bg-white border border-slate-200/90 rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer focus:border-[#0EA5E9] focus:outline-none shrink-0"
            >
              <option value="recent">Sort: Most Recent</option>
              <option value="match">Sort: Best Match</option>
            </select>
          )}

          <div
            role="group"
            aria-label="Job cards layout"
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

      {/* Live fallback notice shown when Live failed and fell back to Curated */}
      {liveFallbackError && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl px-4 py-3 text-sm font-medium flex flex-wrap items-center justify-between gap-2 ct-panel-reveal">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{liveFallbackError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setLiveFallbackError(null);
              setLiveLoadedDomain(null);
              setActiveTab('live');
            }}
            className="text-xs font-semibold text-amber-900 underline hover:no-underline cursor-pointer"
          >
            Retry Live openings
          </button>
        </div>
      )}

      {/* Two-Column Discover Layout: Filter Jobs first & collapsible on mobile, Right Sidebar on desktop */}
      <div className="flex flex-col lg:flex-row items-start gap-4 lg:gap-6">
        {/* Main Job Feed (Left Column on desktop, Below mobile Filter bar on mobile) */}
        <div className="flex-1 w-full min-w-0 order-2 lg:order-1 space-y-4">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                {activeTab === 'curated' ? 'Recommended Roles' : 'Live Openings'}
              </h2>
              <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900">
                {activeCount}
              </span>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Track: <strong className="text-slate-800 dark:text-slate-200">{domain.name}</strong>
            </span>
          </div>

          {activeTab === 'curated' ? (
            <>
              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl px-4 py-3 text-sm font-medium">
                  {error}
                </div>
              )}

              {loading ? (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                </div>
              ) : jobs.length === 0 ? (
                <EmptyState
                  icon={Briefcase}
                  title="No curated jobs seeded yet"
                  hint="Run `npm --prefix server run seed:jobs` to load the placeholder curated job catalog."
                  actionLabel="Go to Applications"
                  onAction={() => {
                    window.location.href = '/applications';
                  }}
                />
              ) : filteredJobs.length === 0 ? (
                <EmptyState
                  icon={Search}
                  title="No matching roles found"
                  hint={
                    hasFilters
                      ? 'Try clearing your search or adjusting the location and level filters.'
                      : 'No curated jobs available.'
                  }
                  actionLabel="Clear Filters"
                  onAction={() => {
                    setSearch('');
                    setLocationFilter('');
                    setLevelFilter('');
                    setHideBroken(false);
                  }}
                />
              ) : (
                <div
                  className={
                    viewMode === 'grid'
                      ? 'grid grid-cols-1 xl:grid-cols-2 gap-4'
                      : 'space-y-4'
                  }
                >
                  {filteredJobs.map((job, index) => {
                    const matchedSet = new Set(
                      (job.matchedSkills || []).map((s) => s.toLowerCase())
                    );
                    const companyCircle = getCompanyCircleStyle(job.company);
                    const companyInitial = (job.company || '?').trim().charAt(0).toUpperCase();
                    const matchPct =
                      job.matchScore !== null && job.matchScore !== undefined
                        ? Math.min(100, Math.max(0, job.matchScore))
                        : null;
                    const matchBarColor =
                      matchPct >= 75
                        ? 'bg-emerald-500'
                        : matchPct >= 50
                          ? 'bg-[#0EA5E9]'
                          : 'bg-amber-500';

                    return (
                      <div
                        key={job._id}
                        style={{ animationDelay: `${Math.min(index * 20, 120)}ms` }}
                        className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] hover:border-sky-300/80 flex flex-col justify-between space-y-4 ct-lucky-card ct-app-card-enter"
                      >
                        <div className="space-y-3">
                          {/* Card Top Row: Logo + Company + Title + Right Pills */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              <div
                                aria-hidden="true"
                                className={`w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-base shrink-0 ${companyCircle}`}
                              >
                                {companyInitial}
                              </div>

                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                    {job.company}
                                  </span>
                                  <BadgeCheck className="w-3.5 h-3.5 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                                  {(job.isBroken || job.hasReported) && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                      <AlertTriangle className="w-2.5 h-2.5" />
                                      <span>{job.isBroken ? 'Link reported' : 'Reported by you'}</span>
                                    </span>
                                  )}
                                </div>

                                <h3 className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-white leading-snug tracking-tight">
                                  {job.title}
                                </h3>

                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                                  {job.location && (
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3 h-3 text-slate-400" />
                                      <span>{job.location}</span>
                                    </span>
                                  )}
                                  {job.level && (
                                    <>
                                      <span className="text-slate-300">&bull;</span>
                                      <span className="font-medium text-slate-600 dark:text-slate-300">{job.level}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={savingId === job._id || job.isSaved}
                                onClick={() => handleSaveJob(job)}
                                title={job.isSaved ? 'Saved to Applications' : 'Save to Applications'}
                                aria-label={
                                  job.isSaved
                                    ? `${job.title} saved`
                                    : `Bookmark ${job.title} at ${job.company}`
                                }
                                className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all cursor-pointer disabled:cursor-default ${
                                  job.isSaved
                                    ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white'
                                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-sky-50 hover:text-[#0284C7] hover:border-sky-200'
                                }`}
                              >
                                {job.isSaved ? (
                                  <BookmarkCheck className="w-3.5 h-3.5" />
                                ) : (
                                  <Bookmark className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {job.notes && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                              {job.notes}
                            </p>
                          )}

                          {/* Skill Tags */}
                          {job.skills && job.skills.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {job.skills.map((skill) => {
                                const isMatched = matchedSet.has(skill.toLowerCase());
                                return (
                                  <span
                                    key={skill}
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                                      isMatched
                                        ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800 font-semibold'
                                        : 'border-slate-200/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                                    }`}
                                  >
                                    {isMatched && (
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    )}
                                    <span>{skill}</span>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Card Footer: Match Progress Bar + Save / Open Link / Report */}
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-2 min-w-0">
                              <BarChart2 className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                              {matchPct !== null ? (
                                <>
                                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                                    {matchPct}% Match
                                  </span>
                                  <div className="w-20 sm:w-24 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${matchBarColor}`}
                                      style={{ width: `${matchPct}%` }}
                                    />
                                  </div>
                                </>
                              ) : (
                                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                  Curated Fit
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={savingId === job._id || job.isSaved}
                                onClick={() => handleSaveJob(job)}
                                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                                  job.isSaved
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                {job.isSaved
                                  ? 'Saved'
                                  : savingId === job._id
                                    ? 'Saving...'
                                    : 'Save'}
                              </button>

                              {job.url && (
                                <a
                                  href={job.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white transition-colors shadow-2xs"
                                >
                                  <span>Open link</span>
                                  <ExternalLink className="w-3 h-3 opacity-85" />
                                </a>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              disabled={reportingId === job._id || Boolean(job.hasReported)}
                              onClick={() => handleReportBroken(job)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-slate-500 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default disabled:hover:bg-transparent disabled:hover:text-slate-500"
                              title={
                                job.hasReported
                                  ? 'You have already reported this link'
                                  : 'Report broken or outdated link'
                              }
                            >
                              <Flag className="w-3 h-3" />
                              <span>
                                {reportingId === job._id
                                  ? 'Reporting...'
                                  : job.hasReported
                                    ? 'Reported'
                                    : 'Report broken link'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {/* Disclaimer Note */}
              <div className="bg-sky-50/90 dark:bg-sky-500/15 border border-sky-200/80 rounded-2xl px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2 ct-panel-reveal">
                <Info className="w-4 h-4 text-[#0284C7] shrink-0" />
                <span>Possible fresher roles. Confirm details on the company site.</span>
              </div>

              {liveLoading ? (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                </div>
              ) : liveJobs.length === 0 ? (
                <EmptyState
                  icon={Radio}
                  title="No live openings found right now"
                  hint="Configure verified Greenhouse or Lever boards in server/config/jobSources.js (or optional Adzuna keys) to pull live fresher roles, or browse the curated catalog."
                  actionLabel="Browse Curated companies"
                  onAction={() => setActiveTab('curated')}
                />
              ) : filteredLiveJobs.length === 0 ? (
                <EmptyState
                  icon={Search}
                  title="No matching live openings"
                  hint={
                    hasLiveFilters
                      ? 'Try adjusting your search or location filter.'
                      : 'No live openings matched.'
                  }
                  actionLabel="Clear Filters"
                  onAction={() => {
                    setLiveSearch('');
                    setLiveLocationFilter('');
                  }}
                />
              ) : (
                <div
                  className={
                    viewMode === 'grid'
                      ? 'grid grid-cols-1 xl:grid-cols-2 gap-4'
                      : 'space-y-4'
                  }
                >
                  {filteredLiveJobs.map((job, index) => {
                    const matchedSet = new Set(
                      (job.matchedSkills || []).map((s) => s.toLowerCase())
                    );
                    const companyCircle = getCompanyCircleStyle(job.company);
                    const companyInitial = (job.company || '?').trim().charAt(0).toUpperCase();
                    const matchPct =
                      job.matchScore !== null && job.matchScore !== undefined
                        ? Math.min(100, Math.max(0, job.matchScore))
                        : null;
                    const matchBarColor =
                      matchPct >= 75
                        ? 'bg-emerald-500'
                        : matchPct >= 50
                          ? 'bg-[#0EA5E9]'
                          : 'bg-amber-500';

                    return (
                      <div
                        key={job._id}
                        style={{ animationDelay: `${Math.min(index * 20, 120)}ms` }}
                        className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] hover:border-sky-300/80 flex flex-col justify-between space-y-4 ct-lucky-card ct-app-card-enter"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              <div
                                aria-hidden="true"
                                className={`w-12 h-12 rounded-2xl flex items-center justify-center font-extrabold text-base shrink-0 ${companyCircle}`}
                              >
                                {companyInitial}
                              </div>

                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                    {job.company}
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ct-dot-pulse" />
                                    <span>Live</span>
                                  </span>
                                </div>

                                <h3 className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-white leading-snug tracking-tight">
                                  {job.title}
                                </h3>

                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                                  {job.location && (
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3 h-3 text-slate-400" />
                                      <span>{job.location}</span>
                                    </span>
                                  )}
                                  <span className="text-slate-300">&bull;</span>
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-slate-400" />
                                    <span>{formatFetchedHoursAgo(job.fetchedAt, referenceNowMs)}</span>
                                  </span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={savingId === job._id || job.isSaved}
                              onClick={() => handleSaveLiveJob(job)}
                              title={job.isSaved ? 'Saved to Applications' : 'Save to Applications'}
                              aria-label={
                                job.isSaved
                                  ? `${job.title} saved`
                                  : `Bookmark ${job.title} at ${job.company}`
                              }
                              className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all cursor-pointer disabled:cursor-default ${
                                job.isSaved
                                  ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-sky-50 hover:text-[#0284C7] hover:border-sky-200'
                              }`}
                            >
                              {job.isSaved ? (
                                <BookmarkCheck className="w-3.5 h-3.5" />
                              ) : (
                                <Bookmark className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          {job.inferredSkills && job.inferredSkills.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {job.inferredSkills.map((skill) => {
                                const isMatched = matchedSet.has(skill.toLowerCase());
                                return (
                                  <span
                                    key={skill}
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                                      isMatched
                                        ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800 font-semibold'
                                        : 'border-slate-200/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                                    }`}
                                  >
                                    {isMatched && (
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    )}
                                    <span>{skill}</span>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-2 min-w-0">
                            <BarChart2 className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                            {matchPct !== null ? (
                              <>
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                                  {matchPct}% Match
                                </span>
                                <div className="w-20 sm:w-24 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${matchBarColor}`}
                                    style={{ width: `${matchPct}%` }}
                                  />
                                </div>
                              </>
                            ) : (
                              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Live Role</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={savingId === job._id || job.isSaved}
                              onClick={() => handleSaveLiveJob(job)}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                                job.isSaved
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {job.isSaved
                                ? 'Saved'
                                : savingId === job._id
                                  ? 'Saving...'
                                  : 'Save'}
                            </button>

                            {job.url && (
                              <a
                                href={job.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white transition-colors shadow-2xs"
                              >
                                <span>Apply on company site</span>
                                <ExternalLink className="w-3 h-3 opacity-85" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Filter Jobs (collapsible top drawer on mobile, sticky sidebar on desktop) + Promo Card */}
        <aside
          aria-label="Job filters"
          className="w-full lg:w-72 xl:w-80 shrink-0 order-1 lg:order-2 flex flex-col gap-5 lg:sticky lg:top-6 ct-panel-reveal"
        >
          <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)]">
            <div
              className={`flex items-center justify-between gap-2 ${
                mobileFiltersOpen ? 'pb-3 border-b border-slate-100 dark:border-slate-800 mb-4' : 'lg:pb-3 lg:border-b lg:border-slate-100 dark:lg:border-slate-800 lg:mb-5'
              }`}
            >
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                aria-expanded={mobileFiltersOpen}
                className="flex-1 flex items-center gap-2 text-left cursor-pointer lg:pointer-events-none"
              >
                <Filter className="w-4 h-4 text-[#0284C7] dark:text-sky-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Filter Jobs</h3>
                {(() => {
                  const activeFilterCount =
                    activeTab === 'curated'
                      ? [levelFilter, locationFilter, hideBroken ? '1' : ''].filter(Boolean).length
                      : [liveLocationFilter].filter(Boolean).length;
                  return activeFilterCount > 0 ? (
                    <span className="lg:hidden inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-[#0284C7]">
                      {activeFilterCount} active
                    </span>
                  ) : null;
                })()}
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 lg:hidden ml-auto transition-transform duration-200 ${
                    mobileFiltersOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={resetCurrentFilters}
                disabled={!(activeTab === 'curated' ? hasFilters : hasLiveFilters)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline disabled:opacity-40 cursor-pointer disabled:cursor-default shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>

            <div className={`${mobileFiltersOpen ? 'block' : 'hidden lg:block'} space-y-5`}>
              {activeTab === 'curated' && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                    <span>Experience Level</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                    {LEVEL_OPTIONS.map((lvl) => {
                      const checked = levelFilter === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setLevelFilter(checked ? '' : lvl)}
                          className="w-full flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer text-left"
                        >
                          <span
                            aria-hidden="true"
                            className={`w-4 h-4 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                              checked
                                ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white'
                                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3" strokeWidth={3} />
                          </span>
                          <span className="truncate">{lvl}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>Location</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                  {(activeTab === 'curated' ? LOCATION_OPTIONS : LIVE_LOCATION_OPTIONS)
                    .slice(0, 5)
                    .map((loc) => {
                      const currentLoc =
                        activeTab === 'curated' ? locationFilter : liveLocationFilter;
                      const setLoc =
                        activeTab === 'curated' ? setLocationFilter : setLiveLocationFilter;
                      const checked = currentLoc === loc;
                      return (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setLoc(checked ? '' : loc)}
                          className="w-full flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer text-left"
                        >
                          <span
                            aria-hidden="true"
                            className={`w-4 h-4 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                              checked
                                ? 'bg-[#0EA5E9] border-[#0EA5E9] text-white'
                                : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3" strokeWidth={3} />
                          </span>
                          <span className="truncate">{loc}</span>
                        </button>
                      );
                    })}
                </div>
              </div>

              {activeTab === 'curated' && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Link Quality</div>
                  <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={hideBroken}
                      onChange={(e) => setHideBroken(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 accent-[#0EA5E9] cursor-pointer"
                    />
                    <span>Hide reported</span>
                  </label>
                </div>
              )}

              {(activeTab === 'curated' ? hasFilters : hasLiveFilters) && (
                <button
                  type="button"
                  onClick={resetCurrentFilters}
                  className="w-full py-2 px-4 rounded-full text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-xs transition-colors cursor-pointer"
                >
                  Clear Active Filters
                </button>
              )}
            </div>
          </div>

          {/* Pipeline Promo Card (desktop sidebar) */}
          <div className="hidden lg:block relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-50/95 via-white to-indigo-50/90 dark:from-[#0F1B33] dark:via-[#131B2E] dark:to-[#111C38] border border-sky-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-2 -bottom-2 flex items-end gap-1.5 opacity-25 dark:opacity-20"
            >
              <span className="w-3 h-7 rounded-t-md bg-sky-400" />
              <span className="w-3 h-11 rounded-t-md bg-sky-500" />
              <span className="w-3 h-16 rounded-t-md bg-indigo-500" />
              <span className="w-3 h-22 rounded-t-md bg-[#0284C7]" />
            </div>

            <div className="relative z-10 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-sky-100 dark:bg-sky-500/20 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Target className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Stay Prepared!</h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-[205px]">
                Save matching openings and manage every interview round inside your application tracker.
              </p>
            </div>

            <div className="relative z-10 pt-1">
              <Link
                to="/applications"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-[#0369A1] hover:bg-[#0284C7] text-white shadow-xs shadow-sky-600/20 transition-all"
              >
                <span>Open Applications</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Jobs;
