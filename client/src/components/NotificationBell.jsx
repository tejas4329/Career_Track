import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import {
  getNotificationCacheKey,
  getCachedNotifications,
  setCachedNotifications,
  getInFlightNotificationPromise,
  setInFlightNotificationPromise,
} from '../utils/notificationCache';
import {
  Bell,
  CalendarClock,
  AlertTriangle,
  Target,
  GraduationCap,
  Sparkles,
  CheckCheck,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';

const startOfUtcDay = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

const formatScheduleBadge = (diffDays, dateInput) => {
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays > 1 && diffDays <= 7) return `In ${diffDays}d`;
  if (diffDays === -1) return '1d overdue';
  if (diffDays < -1) return `${Math.abs(diffDays)}d overdue`;
  return new Date(dateInput).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
};

const readStoredSet = (storageKey) => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
};

const writeStoredSet = (storageKey, setObj) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...setObj].slice(-100)));
  } catch {
    // Ignore storage errors in restricted environments
  }
};

const NotificationBell = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const containerRef = useRef(null);

  const storageKey = `ct_read_notifications_${user?._id || 'guest'}`;

  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'schedules' | 'prep'
  const [items, setItems] = useState([]);
  const [readIds, setReadIds] = useState(() => readStoredSet(storageKey));

  useEffect(() => {
    setReadIds(readStoredSet(storageKey));
  }, [storageKey]);

  const fetchNotifications = useCallback(
    async ({ force = false } = {}) => {
      if (!user) return;
      const cacheKey = getNotificationCacheKey(user);

      if (!force) {
        const cached = getCachedNotifications(cacheKey);
        if (cached) {
          setItems(cached);
          return;
        }
        const existingPromise = getInFlightNotificationPromise(cacheKey);
        if (existingPromise) {
          setLoading(true);
          try {
            const sharedItems = await existingPromise;
            if (sharedItems) setItems(sharedItems);
          } finally {
            setLoading(false);
          }
          return;
        }
      }

      setLoading(true);
      const loadPromise = (async () => {
        const [appsRes, dashRes, analyticsRes] = await Promise.allSettled([
          API.get('/applications'),
          API.get('/dashboard'),
          API.get('/analytics'),
        ]);

        const todayDay = startOfUtcDay(new Date());
        const msPerDay = 1000 * 60 * 60 * 24;
        const built = [];

        // 1. Job Schedules & Interview Rounds (Upcoming + Needs Status Update)
        const rawApplications =
          appsRes.status === 'fulfilled' && appsRes.value?.data?.success
            ? appsRes.value.data.data
            : null;
        const applications = Array.isArray(rawApplications) ? rawApplications : [];

        const scheduleNotifs = [];
        applications.forEach((app) => {
          const rounds = app.rounds || app.interviewRounds || [];
          rounds.forEach((round) => {
            const statusLower = String(round.status || '').toLowerCase();
            if (statusLower !== 'upcoming' && statusLower !== 'scheduled') return;
            const roundDay = round.date ? startOfUtcDay(round.date) : null;
            if (roundDay === null || todayDay === null) return;

            const diffDays = Math.round((roundDay - todayDay) / msPerDay);
            const dateStr = new Date(round.date).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            });

            if (diffDays < 0) {
              scheduleNotifs.push({
                id: `round-overdue-${round._id || `${app._id}-${round.roundName}`}`,
                group: 'schedules',
                priority: diffDays >= -2 ? 1 : 2,
                tone: 'amber',
                category: 'Needs Update',
                badge: formatScheduleBadge(diffDays, round.date),
                title: `${app.company} · ${round.roundName}`,
                message: `Round scheduled on ${dateStr} needs a status update.`,
                actionUrl: '/applications',
                sortTs: roundDay,
              });
            } else {
              scheduleNotifs.push({
                id: `round-upcoming-${round._id || `${app._id}-${round.roundName}`}`,
                group: 'schedules',
                priority: diffDays <= 1 ? 0 : 1,
                tone: diffDays === 0 ? 'rose' : 'sky',
                category: 'Job Schedule',
                badge: formatScheduleBadge(diffDays, round.date),
                title: `${round.roundName} · ${app.company}`,
                message: `${app.role}${round.roundType ? ` (${round.roundType})` : ''} on ${dateStr}`,
                actionUrl: '/applications',
                sortTs: roundDay,
              });
            }
          });
        });

        scheduleNotifs.sort((a, b) => a.priority - b.priority || a.sortTs - b.sortTs);
        built.push(...scheduleNotifs);

        // Fallback from dashboard upcomingInterviews if /applications failed
        const dashData =
          dashRes.status === 'fulfilled' && dashRes.value?.data?.success
            ? dashRes.value.data.data
            : null;

        if (scheduleNotifs.length === 0 && dashData?.upcomingInterviews?.length > 0) {
          dashData.upcomingInterviews.forEach((item) => {
            const roundDay = item.date ? startOfUtcDay(item.date) : todayDay;
            const diffDays =
              roundDay !== null && todayDay !== null
                ? Math.round((roundDay - todayDay) / msPerDay)
                : 0;
            const dateStr = item.date
              ? new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : 'Upcoming';

            built.push({
              id: `dash-round-${item.roundId}`,
              group: 'schedules',
              priority: diffDays <= 1 ? 0 : 1,
              tone: diffDays === 0 ? 'rose' : 'sky',
              category: 'Job Schedule',
              badge: item.date ? formatScheduleBadge(diffDays, item.date) : 'Upcoming',
              title: `${item.roundName} · ${item.company}`,
              message: `${item.role || 'Interview round'} on ${dateStr}`,
              actionUrl: '/applications',
              sortTs: roundDay || 0,
            });
          });
        }

        // 2. Weekly Goal Deadlines (due within 3 days and not completed)
        if (dashData?.weeklyGoals?.length > 0 && todayDay !== null) {
          dashData.weeklyGoals.forEach((goal) => {
            const done =
              goal.status === 'Completed' || (goal.currentProgress || 0) >= (goal.target || 1);
            if (done || goal.status === 'Expired') return;
            const endRaw = goal.endDate || goal.weekEnd;
            const endDay = endRaw ? startOfUtcDay(endRaw) : null;
            if (endDay === null) return;
            const diffDays = Math.round((endDay - todayDay) / msPerDay);
            if (diffDays >= 0 && diffDays <= 3) {
              built.push({
                id: `goal-due-${goal._id}`,
                group: 'prep',
                priority: diffDays === 0 ? 1 : 2,
                tone: 'indigo',
                category: 'Goal Deadline',
                badge:
                  diffDays === 0
                    ? 'Due Today'
                    : diffDays === 1
                    ? 'Due Tomorrow'
                    : `${diffDays}d left`,
                title: goal.title,
                message: `Progress: ${goal.currentProgress || 0} / ${goal.target} completed`,
                actionUrl: '/goals',
                sortTs: endDay,
              });
            }
          });
        }

        // 3. Interview Prep Revision Queue
        const needsRevision = dashData?.interviewSummary?.needsRevisionCount || 0;
        if (needsRevision > 0) {
          built.push({
            id: `interview-revision-${needsRevision}`,
            group: 'prep',
            priority: 2,
            tone: 'violet',
            category: 'Interview Prep',
            badge: `${needsRevision} due`,
            title: `${needsRevision} question${needsRevision === 1 ? '' : 's'} due for revision`,
            message: 'Review missed or flagged questions in your Interview Bank.',
            actionUrl: '/interview',
            sortTs: todayDay || 0,
          });
        }

        // 4. Stale / Heads-up Notices
        const staleNotices =
          analyticsRes.status === 'fulfilled' && analyticsRes.value?.data?.success
            ? analyticsRes.value.data.data?.staleNotices || []
            : [];
        staleNotices.slice(0, 2).forEach((notice, idx) => {
          built.push({
            id: `stale-${notice.id || idx}`,
            group: 'prep',
            priority: 3,
            tone: 'amber',
            category: notice.category || 'Heads Up',
            badge: 'Reminder',
            title: notice.category ? `${notice.category} reminder` : 'Activity reminder',
            message: notice.message,
            actionUrl: notice.actionUrl || '/dashboard',
            sortTs: (todayDay || 0) + idx,
          });
        });

        if ([appsRes, dashRes, analyticsRes].some((res) => res.status === 'fulfilled')) {
          setCachedNotifications(cacheKey, built);
        }
        return built;
      })();

      setInFlightNotificationPromise(cacheKey, loadPromise);
      try {
        const built = await loadPromise;
        setItems(built);
      } finally {
        setInFlightNotificationPromise(cacheKey, null);
        setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications, location.pathname]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const unreadCount = useMemo(
    () => items.filter((item) => !readIds.has(item.id)).length,
    [items, readIds]
  );

  const scheduleCount = useMemo(
    () => items.filter((item) => item.group === 'schedules').length,
    [items]
  );

  const prepCount = useMemo(
    () => items.filter((item) => item.group === 'prep').length,
    [items]
  );

  const filteredItems = useMemo(() => {
    if (filterTab === 'schedules') return items.filter((i) => i.group === 'schedules');
    if (filterTab === 'prep') return items.filter((i) => i.group === 'prep');
    return items;
  }, [items, filterTab]);

  const markAsRead = (id) => {
    setReadIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      writeStoredSet(storageKey, next);
      return next;
    });
  };

  const handleMarkAllRead = () => {
    const next = new Set(readIds);
    items.forEach((item) => next.add(item.id));
    setReadIds(next);
    writeStoredSet(storageKey, next);
  };

  const handleSelectItem = (item) => {
    markAsRead(item.id);
    setIsOpen(false);
    if (item.actionUrl) {
      navigate(item.actionUrl);
    }
  };

  const getItemIcon = (item) => {
    if (item.category === 'Needs Update' || item.category === 'Heads Up') {
      return <AlertTriangle className="w-4 h-4 text-amber-600" />;
    }
    if (item.group === 'schedules') {
      return <CalendarClock className="w-4 h-4 text-[#0284C7]" />;
    }
    if (item.category === 'Goal Deadline') {
      return <Target className="w-4 h-4 text-indigo-600" />;
    }
    if (item.category === 'Interview Prep') {
      return <GraduationCap className="w-4 h-4 text-violet-600" />;
    }
    return <Sparkles className="w-4 h-4 text-[#0284C7]" />;
  };

  const getIconBg = (item) => {
    if (item.tone === 'rose') return 'bg-rose-50 border-rose-200/80';
    if (item.tone === 'amber') return 'bg-amber-50 border-amber-200/80';
    if (item.tone === 'indigo') return 'bg-indigo-50 border-indigo-200/80';
    if (item.tone === 'violet') return 'bg-violet-50 border-violet-200/80';
    return 'bg-sky-50 border-sky-200/80';
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const nextOpen = !isOpen;
          setIsOpen(nextOpen);
          if (nextOpen) fetchNotifications();
        }}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="relative w-9 h-9 rounded-full bg-white/95 border border-slate-200/80 text-slate-600 hover:text-[#0284C7] hover:border-sky-200 flex items-center justify-center shadow-2xs transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
        title="Job schedules & reminders"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center shadow-xs ring-2 ring-white dark:ring-[#0B1120]"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notification center"
          className="fixed sm:absolute inset-x-2 sm:inset-x-auto sm:right-0 mt-2.5 sm:w-[380px] sm:max-w-[92vw] bg-white/95 dark:bg-[#131B2E] backdrop-blur-md rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xl z-50 overflow-hidden ct-panel-reveal"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/60">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-[#0284C7] border border-sky-200/80">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#0284C7] hover:bg-sky-50 transition-colors cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => fetchNotifications({ force: true })}
                disabled={loading}
                aria-label="Refresh notifications"
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filterTab === 'all'
                  ? 'bg-[#0EA5E9] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('schedules')}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filterTab === 'schedules'
                  ? 'bg-[#0EA5E9] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Schedules ({scheduleCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('prep')}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filterTab === 'prep'
                  ? 'bg-[#0EA5E9] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Prep &amp; Goals ({prepCount})
            </button>
          </div>

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {filteredItems.length === 0 ? (
              <div className="py-10 px-5 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-sky-50 border border-sky-100 text-[#0284C7] flex items-center justify-center mx-auto">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {filterTab === 'schedules'
                    ? 'No upcoming job schedules'
                    : 'All caught up!'}
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Upcoming interview rounds, overdue updates, goal deadlines, and revision reminders appear here.
                </p>
              </div>
            ) : (
              filteredItems.map((item) => {
                const isUnread = !readIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      isUnread
                        ? 'bg-sky-50/45 hover:bg-sky-50/80 dark:bg-sky-500/10 dark:hover:bg-sky-500/15'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${getIconBg(
                        item
                      )}`}
                    >
                      {getItemIcon(item)}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-500 truncate">
                          {item.category}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              item.tone === 'rose'
                                ? 'bg-rose-100 text-rose-700'
                                : item.tone === 'amber'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-sky-100 text-sky-700'
                            }`}
                          >
                            {item.badge}
                          </span>
                          {isUnread && (
                            <span
                              aria-label="Unread notification"
                              className="w-2 h-2 rounded-full bg-[#0EA5E9]"
                            />
                          )}
                        </div>
                      </div>

                      <p className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-snug truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-300 leading-snug line-clamp-2">
                        {item.message}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer Quick Links */}
          <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate('/applications');
              }}
              className="inline-flex items-center gap-1 font-semibold text-[#0284C7] hover:underline cursor-pointer"
            >
              <span>Job schedules</span>
              <ArrowRight className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate('/goals');
              }}
              className="font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Weekly goals
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
