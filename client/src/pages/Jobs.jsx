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
} from 'lucide-react';

const LEVEL_OPTIONS = ['Intern', 'New Grad', 'Junior', 'Associate', 'Entry Level'];
const LOCATION_OPTIONS = ['India', 'Remote', 'Bengaluru', 'Hyderabad', 'Pune', 'Gurugram'];
const LIVE_LOCATION_OPTIONS = ['India', 'Remote', 'Bengaluru', 'Bangalore', 'Hyderabad', 'Pune'];
const INDIA_CITY_PATTERN = /india|bangalore|bengaluru|hyderabad|pune|mumbai|gurugram|gurgaon|noida|chennai|delhi/i;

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

  const getMatchBadgeClass = (score) => {
    if (score >= 70) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (score >= 40) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const hasFilters = Boolean(search || locationFilter || levelFilter || hideBroken);
  const hasLiveFilters = Boolean(liveSearch || liveLocationFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <PageHeader
        title="Jobs (Discover)"
        subtitle={`Curated & live entry-level roles tailored for your ${domain.name} profile.`}
        action={
          <Link
            to="/applications"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 shadow-xs transition-colors"
          >
            <Briefcase className="w-4 h-4 text-indigo-600" />
            <span>View Applications</span>
          </Link>
        }
      />

      {/* Tabs: Curated companies | Live openings */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Job discovery source"
          className="inline-flex items-center p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'curated'}
            onClick={() => setActiveTab('curated')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'curated'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Curated companies</span>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                activeTab === 'curated'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'bg-slate-200/70 text-slate-600'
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
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              activeTab === 'live'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>Live openings</span>
            {liveLoadedDomain === domain.key && (
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  activeTab === 'live'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-200/70 text-slate-600'
                }`}
              >
                {liveJobs.length}
              </span>
            )}
          </button>
        </div>

        <div className="text-xs font-medium text-slate-500">
          Domain: <span className="font-semibold text-slate-700">{domain.name}</span>
        </div>
      </div>

      {/* Live fallback notice shown when Live failed and fell back to Curated */}
      {liveFallbackError && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-4 py-3 text-sm font-medium flex flex-wrap items-center justify-between gap-2">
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

      {activeTab === 'curated' ? (
        <>
          {/* Curated Filters */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by role, company, or skill..."
                aria-label="Search curated jobs"
                className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-center">
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                aria-label="Filter by location"
                className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
              >
                <option value="">All Locations</option>
                {LOCATION_OPTIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>

              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                aria-label="Filter by experience level"
                className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
              >
                <option value="">All Levels</option>
                {LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort curated jobs"
                className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
              >
                <option value="match">Best Match</option>
                <option value="order">Recommended Order</option>
              </select>

              <label className="inline-flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hideBroken}
                  onChange={(e) => setHideBroken(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Hide reported</span>
              </label>
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-sm font-medium">
              {error}
            </div>
          )}

          {/* Curated Results */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredJobs.map((job) => {
                const matchedSet = new Set(
                  (job.matchedSkills || []).map((s) => s.toLowerCase())
                );

                return (
                  <div
                    key={job._id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                              {job.company}
                            </span>
                            <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                              {job.level}
                            </span>
                            {(job.isBroken || job.hasReported) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                <AlertTriangle className="w-3 h-3" />
                                <span>{job.isBroken ? 'Link reported' : 'Reported by you'}</span>
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-slate-900 leading-snug">
                            {job.title}
                          </h3>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{job.location}</span>
                          </div>
                        </div>

                        {job.matchScore !== null && job.matchScore !== undefined && (
                          <div
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border shrink-0 ${getMatchBadgeClass(
                              job.matchScore
                            )}`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{job.matchScore}% Match</span>
                          </div>
                        )}
                      </div>

                      {job.skills && job.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {job.skills.map((skill) => {
                            const isMatched = matchedSet.has(skill.toLowerCase());
                            return (
                              <span
                                key={skill}
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${
                                  isMatched
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                                }`}
                              >
                                {skill}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {job.notes && (
                        <p className="text-xs text-slate-500 leading-relaxed">{job.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingId === job._id || job.isSaved}
                          onClick={() => handleSaveJob(job)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                            job.isSaved
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-700'
                          }`}
                        >
                          {job.isSaved ? (
                            <>
                              <BookmarkCheck className="w-3.5 h-3.5" />
                              <span>Saved</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-3.5 h-3.5" />
                              <span>{savingId === job._id ? 'Saving...' : 'Save'}</span>
                            </>
                          )}
                        </button>

                        {job.url && (
                          <a
                            href={job.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
                          >
                            <span>Open link</span>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                          </a>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={reportingId === job._id || Boolean(job.hasReported)}
                        onClick={() => handleReportBroken(job)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default disabled:hover:bg-transparent disabled:hover:text-slate-500"
                        title={job.hasReported ? 'You have already reported this link' : 'Report broken or outdated link'}
                      >
                        <Flag className="w-3.5 h-3.5" />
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
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {/* Disclaimer Note */}
          <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl px-4 py-3 text-xs font-medium text-indigo-800 flex items-center gap-2">
            <Info className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Possible fresher roles. Confirm details on the company site.</span>
          </div>

          {/* Live Filters */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={liveSearch}
                onChange={(e) => setLiveSearch(e.target.value)}
                placeholder="Search live openings by title, company, or skill..."
                aria-label="Search live openings"
                className="w-full bg-slate-50/70 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <select
                value={liveLocationFilter}
                onChange={(e) => setLiveLocationFilter(e.target.value)}
                aria-label="Filter live jobs by location"
                className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
              >
                <option value="">All Locations</option>
                {LIVE_LOCATION_OPTIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>

              <select
                value={liveSortBy}
                onChange={(e) => setLiveSortBy(e.target.value)}
                aria-label="Sort live openings"
                className="bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-indigo-500 outline-none cursor-pointer"
              >
                <option value="recent">Most Recent</option>
                <option value="match">Best Match</option>
              </select>

              <button
                type="button"
                disabled={liveLoading}
                onClick={handleRefreshLiveJobs}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
                <span>{liveLoading ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {liveLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredLiveJobs.map((job) => {
                const matchedSet = new Set(
                  (job.matchedSkills || []).map((s) => s.toLowerCase())
                );

                return (
                  <div
                    key={job._id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>Live</span>
                            </span>
                            <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                              {job.company}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>{formatFetchedHoursAgo(job.fetchedAt, referenceNowMs)}</span>
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 leading-snug">
                            {job.title}
                          </h3>
                          {job.location && (
                            <div className="flex items-center gap-1.5 text-xs text-slate-500">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{job.location}</span>
                            </div>
                          )}
                        </div>

                        {job.matchScore !== null && job.matchScore !== undefined && (
                          <div
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border shrink-0 ${getMatchBadgeClass(
                              job.matchScore
                            )}`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{job.matchScore}% Match</span>
                          </div>
                        )}
                      </div>

                      {job.inferredSkills && job.inferredSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {job.inferredSkills.map((skill) => {
                            const isMatched = matchedSet.has(skill.toLowerCase());
                            return (
                              <span
                                key={skill}
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${
                                  isMatched
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                                }`}
                              >
                                {skill}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingId === job._id || job.isSaved}
                          onClick={() => handleSaveLiveJob(job)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:cursor-default ${
                            job.isSaved
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-700'
                          }`}
                        >
                          {job.isSaved ? (
                            <>
                              <BookmarkCheck className="w-3.5 h-3.5" />
                              <span>Saved</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-3.5 h-3.5" />
                              <span>{savingId === job._id ? 'Saving...' : 'Save'}</span>
                            </>
                          )}
                        </button>

                        {job.url && (
                          <a
                            href={job.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
                          >
                            <span>Apply on company site</span>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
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
  );
};

export default Jobs;
