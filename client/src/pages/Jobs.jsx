import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import PageHeader from '../components/common/PageHeader';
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
  SlidersHorizontal,
  Check,
  ArrowUpRight,
} from 'lucide-react';

const LEVEL_OPTIONS = ['Intern', 'New Grad', 'Junior', 'Associate', 'Entry Level'];
const LOCATION_OPTIONS = ['India', 'Remote', 'Bengaluru', 'Hyderabad', 'Pune', 'Gurugram'];
const LIVE_LOCATION_OPTIONS = ['India', 'Remote', 'Bengaluru', 'Bangalore', 'Hyderabad', 'Pune'];
const INDIA_CITY_PATTERN = /india|bangalore|bengaluru|hyderabad|pune|mumbai|gurugram|gurgaon|noida|chennai|delhi/i;

const PASTEL_TINT_CLASSES = [
  'ct-pastel-peach',
  'ct-pastel-mint',
  'ct-pastel-lavender',
  'ct-pastel-sky',
  'ct-pastel-pink',
  'ct-pastel-mist',
];

const COMPANY_RING_CLASSES = [
  'bg-indigo-600 text-white',
  'bg-white text-slate-900 ring-1 ring-slate-900/10',
  'bg-rose-500 text-white',
  'bg-sky-500 text-white',
  'bg-amber-400 text-slate-950',
  'bg-emerald-500 text-white',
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

  // Per-card action state
  const [savingId, setSavingId] = useState(null);
  const [reportingId, setReportingId] = useState(null);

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
  const sortLabel =
    activeTab === 'curated'
      ? sortBy === 'match'
        ? 'Best Match'
        : 'Recommended Order'
      : liveSortBy === 'match'
        ? 'Best Match'
        : 'Most Recent';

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <PageHeader
        title="Jobs (Discover)"
        subtitle={`Curated & live entry-level roles tailored for your ${domain.name} profile.`}
        action={
          <Link
            to="/applications"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-all"
          >
            <Briefcase className="w-4 h-4 text-sky-200" />
            <span>View Applications</span>
          </Link>
        }
      />

      {/* Deep Slate-Indigo Hero Header & Filter Strip */}
      <div className="bg-gradient-to-br from-[#27375F] via-[#314475] to-[#233359] rounded-3xl text-white p-5 sm:p-6 shadow-lg border border-indigo-900/30 ct-panel-reveal ct-lucky-darkbar">
        {/* Top bar: Source tabs + Domain badge */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Job discovery source"
            className="inline-flex items-center p-1 bg-white/8 border border-white/10 rounded-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'curated'}
              onClick={() => setActiveTab('curated')}
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'curated'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Curated companies</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  activeTab === 'curated'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white/10 text-slate-200'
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
              className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'live'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Live openings</span>
              {liveLoadedDomain === domain.key && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    activeTab === 'live'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white/10 text-slate-200'
                  }`}
                >
                  {liveJobs.length}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/8 border border-white/10 text-slate-300">
              <span>Domain:</span>
              <span className="font-semibold text-[#7DD3FC]">{domain.name}</span>
            </span>

            {activeTab === 'live' && (
              <button
                type="button"
                disabled={liveLoading}
                onClick={handleRefreshLiveJobs}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#7DD3FC] hover:bg-[#38BDF8] text-slate-950 transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
                <span>{liveLoading ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Divided horizontal filter controls */}
        {activeTab === 'curated' ? (
          <div className="mt-5 pt-4 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-0 lg:divide-x lg:divide-white/10 items-center">
            <div className="flex items-center gap-2.5 lg:pr-4">
              <span className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-slate-300 shrink-0">
                <Search className="w-3.5 h-3.5" />
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by role, company, or skill..."
                aria-label="Search curated jobs"
                className="w-full text-sm font-medium focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2.5 lg:px-4">
              <span className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-slate-300 shrink-0">
                <MapPin className="w-3.5 h-3.5" />
              </span>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                aria-label="Filter by location"
                className="w-full text-xs sm:text-sm font-medium cursor-pointer focus:outline-none"
              >
                <option value="">All Locations</option>
                {LOCATION_OPTIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2.5 lg:px-4">
              <span className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-slate-300 shrink-0">
                <Briefcase className="w-3.5 h-3.5" />
              </span>
              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                aria-label="Filter by experience level"
                className="w-full text-xs sm:text-sm font-medium cursor-pointer focus:outline-none"
              >
                <option value="">All Levels</option>
                {LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2.5 lg:pl-4">
              <span className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-slate-300 shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort curated jobs"
                className="w-full text-xs sm:text-sm font-medium cursor-pointer focus:outline-none"
              >
                <option value="match">Best Match</option>
                <option value="order">Recommended Order</option>
              </select>
            </div>
          </div>
        ) : (
          <div className="mt-5 pt-4 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-3 lg:gap-0 lg:divide-x lg:divide-white/10 items-center">
            <div className="flex items-center gap-2.5 lg:pr-4">
              <span className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-slate-300 shrink-0">
                <Search className="w-3.5 h-3.5" />
              </span>
              <input
                type="text"
                value={liveSearch}
                onChange={(e) => setLiveSearch(e.target.value)}
                placeholder="Search live openings by title, company, or skill..."
                aria-label="Search live openings"
                className="w-full text-sm font-medium focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2.5 lg:px-4">
              <span className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-slate-300 shrink-0">
                <MapPin className="w-3.5 h-3.5" />
              </span>
              <select
                value={liveLocationFilter}
                onChange={(e) => setLiveLocationFilter(e.target.value)}
                aria-label="Filter live jobs by location"
                className="w-full text-xs sm:text-sm font-medium cursor-pointer focus:outline-none"
              >
                <option value="">All Locations</option>
                {LIVE_LOCATION_OPTIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2.5 lg:pl-4">
              <span className="w-8 h-8 rounded-full border border-white/15 flex items-center justify-center text-slate-300 shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </span>
              <select
                value={liveSortBy}
                onChange={(e) => setLiveSortBy(e.target.value)}
                aria-label="Sort live openings"
                className="w-full text-xs sm:text-sm font-medium cursor-pointer focus:outline-none"
              >
                <option value="recent">Most Recent</option>
                <option value="match">Best Match</option>
              </select>
            </div>
          </div>
        )}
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

      {/* Two-Column LuckyJob Layout: Left Promo + Filters Sidebar | Right Pastel Cards Grid */}
      <div className="flex flex-col lg:flex-row items-start gap-6">
        {/* Left Sidebar */}
        <aside className="w-full lg:w-64 shrink-0 space-y-6 ct-panel-reveal">
          {/* Indigo-Slate Geometric Promo Card */}
          <div className="rounded-3xl ct-lucky-promo-bg text-white p-5 border border-indigo-900/30 shadow-md relative overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute -right-8 -top-8 w-28 h-28 rounded-full border border-white/10 pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute -left-6 -bottom-10 w-24 h-24 rounded-full border border-white/10 pointer-events-none"
            />
            <div className="relative space-y-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 text-[#7DD3FC]">
                <Sparkles className="w-3 h-3" />
                <span>{domain.name}</span>
              </div>
              <h2 className="text-lg font-bold leading-snug tracking-tight">
                {activeTab === 'curated'
                  ? 'Find your next role with curated matching'
                  : 'Explore live boards & track every lead'}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                {activeTab === 'curated'
                  ? 'Compare skill overlap automatically and save roles in one click.'
                  : 'Live boards refresh from configured Greenhouse, Lever, and Adzuna feeds.'}
              </p>
              <button
                type="button"
                onClick={() =>
                  setActiveTab((prev) => (prev === 'curated' ? 'live' : 'curated'))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#7DD3FC] hover:bg-[#38BDF8] text-slate-950 transition-colors cursor-pointer"
              >
                <span>
                  {activeTab === 'curated' ? 'Explore Live openings' : 'Back to Curated'}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Left Sidebar Checkbox Filters */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Filters</h3>
              {(activeTab === 'curated' ? hasFilters : hasLiveFilters) && (
                <button
                  type="button"
                  onClick={resetCurrentFilters}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {activeTab === 'curated' && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-500">Experience level</div>
                <div className="space-y-2">
                  {LEVEL_OPTIONS.map((lvl) => {
                    const checked = levelFilter === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setLevelFilter(checked ? '' : lvl)}
                        className="w-full flex items-center gap-2.5 text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors cursor-pointer text-left"
                      >
                        <span
                          aria-hidden="true"
                          className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors ${
                            checked
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'bg-white border-slate-300 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                        <span>{lvl}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-3 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-500">Work location</div>
              <div className="space-y-2">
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
                        className="w-full flex items-center gap-2.5 text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors cursor-pointer text-left"
                      >
                        <span
                          aria-hidden="true"
                          className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors ${
                            checked
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'bg-white border-slate-300 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3" strokeWidth={3} />
                        </span>
                        <span>{loc}</span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {activeTab === 'curated' && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-xs font-semibold text-slate-500">Link quality</div>
                <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hideBroken}
                    onChange={(e) => setHideBroken(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 accent-indigo-600 cursor-pointer"
                  />
                  <span>Hide reported</span>
                </label>
              </div>
            )}
          </div>
        </aside>

        {/* Right Main Pastel Grid */}
        <div className="flex-1 w-full min-w-0 space-y-5">
          {/* Grid Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                {activeTab === 'curated' ? 'Recommended jobs' : 'Live openings'}
              </h2>
              <span className="inline-flex items-center justify-center px-3 py-0.5 rounded-full text-xs font-bold border border-slate-300 text-slate-700 bg-white">
                {activeCount}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Sort by:</span>
              <span className="font-bold text-slate-900">{sortLabel}</span>
            </div>
          </div>

          {activeTab === 'curated' ? (
            <>
              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl px-4 py-3 text-sm font-medium">
                  {error}
                </div>
              )}

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  <SkeletonCard />
                  <SkeletonCard />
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
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredJobs.map((job, index) => {
                    const matchedSet = new Set(
                      (job.matchedSkills || []).map((s) => s.toLowerCase())
                    );
                    const pastelTint = PASTEL_TINT_CLASSES[index % PASTEL_TINT_CLASSES.length];
                    const companyCircle = getCompanyCircleStyle(job.company);
                    const companyInitial = (job.company || '?').trim().charAt(0).toUpperCase();

                    return (
                      <div
                        key={job._id}
                        style={{ animationDelay: `${Math.min(index * 20, 120)}ms` }}
                        className="bg-white rounded-3xl border border-slate-200/80 p-2 shadow-xs flex flex-col justify-between ct-lucky-card ct-app-card-enter"
                      >
                        {/* Top Pastel Card Section */}
                        <div className={`rounded-2xl p-4 space-y-3.5 flex-1 flex flex-col justify-between ${pastelTint}`}>
                          <div className="space-y-3">
                            {/* Pill & Bookmark Row */}
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-slate-900 shadow-2xs">
                                {job.matchScore !== null && job.matchScore !== undefined ? (
                                  <>
                                    <Sparkles className="w-3 h-3 text-amber-500" />
                                    <span>{job.matchScore}% Match</span>
                                  </>
                                ) : (
                                  <span>{job.level}</span>
                                )}
                              </span>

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
                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                                  job.isSaved
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-white/95 text-slate-700 hover:bg-indigo-600 hover:text-white'
                                }`}
                              >
                                {job.isSaved ? (
                                  <BookmarkCheck className="w-3.5 h-3.5" />
                                ) : (
                                  <Bookmark className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>

                            {/* Company + Title + Monogram Circle */}
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-slate-700">
                                    {job.company}
                                  </span>
                                  {(job.isBroken || job.hasReported) && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/90 text-amber-800 border border-amber-300">
                                      <AlertTriangle className="w-2.5 h-2.5" />
                                      <span>{job.isBroken ? 'Link reported' : 'Reported by you'}</span>
                                    </span>
                                  )}
                                </div>
                                <h3 className="text-[17px] font-bold text-slate-900 leading-snug tracking-tight">
                                  {job.title}
                                </h3>
                              </div>

                              <div
                                aria-hidden="true"
                                className={`w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 shadow-xs ${companyCircle}`}
                              >
                                {companyInitial}
                              </div>
                            </div>

                            {/* Rounded Tag Pills inside Pastel Card */}
                            <div className="flex flex-wrap gap-1.5">
                              {job.level && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-slate-900/15 bg-white/45 text-slate-800">
                                  {job.level}
                                </span>
                              )}
                              {job.skills &&
                                job.skills.map((skill) => {
                                  const isMatched = matchedSet.has(skill.toLowerCase());
                                  return (
                                    <span
                                      key={skill}
                                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                                        isMatched
                                          ? 'border-emerald-600/30 bg-white/80 text-emerald-900 font-semibold'
                                          : 'border-slate-900/15 bg-white/35 text-slate-800'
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
                          </div>

                          {job.notes && (
                            <p className="text-[11px] text-slate-700/90 leading-relaxed line-clamp-2 pt-1">
                              {job.notes}
                            </p>
                          )}
                        </div>

                        {/* White Card Footer */}
                        <div className="px-3 pt-3 pb-2 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">
                                {job.matchScore !== null && job.matchScore !== undefined
                                  ? `${job.matchScore}% Skill Match`
                                  : 'Curated'}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                                <span className="truncate">{job.location}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={savingId === job._id || job.isSaved}
                                onClick={() => handleSaveJob(job)}
                                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                                  job.isSaved
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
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
                                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                                >
                                  <span>Open link</span>
                                  <ExternalLink className="w-3 h-3 opacity-80" />
                                </a>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end pt-1 border-t border-slate-100">
                            <button
                              type="button"
                              disabled={reportingId === job._id || Boolean(job.hasReported)}
                              onClick={() => handleReportBroken(job)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default disabled:hover:bg-transparent disabled:hover:text-slate-500"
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
              <div className="bg-sky-50 border border-sky-200/80 rounded-2xl px-4 py-3 text-xs font-medium text-slate-700 flex items-center gap-2 ct-panel-reveal">
                <Info className="w-4 h-4 text-sky-600 shrink-0" />
                <span>Possible fresher roles. Confirm details on the company site.</span>
              </div>

              {liveLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  <SkeletonCard />
                  <SkeletonCard />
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
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredLiveJobs.map((job, index) => {
                    const matchedSet = new Set(
                      (job.matchedSkills || []).map((s) => s.toLowerCase())
                    );
                    const pastelTint = PASTEL_TINT_CLASSES[index % PASTEL_TINT_CLASSES.length];
                    const companyCircle = getCompanyCircleStyle(job.company);
                    const companyInitial = (job.company || '?').trim().charAt(0).toUpperCase();

                    return (
                      <div
                        key={job._id}
                        style={{ animationDelay: `${Math.min(index * 20, 120)}ms` }}
                        className="bg-white rounded-3xl border border-slate-200/80 p-2 shadow-xs flex flex-col justify-between ct-lucky-card ct-app-card-enter"
                      >
                        <div className={`rounded-2xl p-4 space-y-3.5 flex-1 flex flex-col justify-between ${pastelTint}`}>
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/95 text-slate-900 shadow-2xs">
                                <Clock className="w-3 h-3 text-slate-500" />
                                <span>{formatFetchedHoursAgo(job.fetchedAt, referenceNowMs)}</span>
                              </span>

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
                                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                                  job.isSaved
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-white/95 text-slate-700 hover:bg-indigo-600 hover:text-white'
                                }`}
                              >
                                {job.isSaved ? (
                                  <BookmarkCheck className="w-3.5 h-3.5" />
                                ) : (
                                  <Bookmark className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>

                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-slate-700">
                                    {job.company}
                                  </span>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/90 text-emerald-700">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ct-dot-pulse" />
                                    <span>Live</span>
                                  </span>
                                </div>
                                <h3 className="text-[17px] font-bold text-slate-900 leading-snug tracking-tight">
                                  {job.title}
                                </h3>
                              </div>

                              <div
                                aria-hidden="true"
                                className={`w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 shadow-xs ${companyCircle}`}
                              >
                                {companyInitial}
                              </div>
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
                                          ? 'border-emerald-600/30 bg-white/80 text-emerald-900 font-semibold'
                                          : 'border-slate-900/15 bg-white/35 text-slate-800'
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
                        </div>

                        <div className="px-3 pt-3 pb-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {job.matchScore !== null && job.matchScore !== undefined
                                ? `${job.matchScore}% Match`
                                : 'Live Role'}
                            </div>
                            {job.location && (
                              <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                                <span className="truncate">{job.location}</span>
                              </div>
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
                                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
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
                                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                              >
                                <span>Apply on company site</span>
                                <ExternalLink className="w-3 h-3 opacity-80" />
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
      </div>
    </div>
  );
};

export default Jobs;
