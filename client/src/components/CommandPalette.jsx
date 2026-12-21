import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import {
  Search,
  LayoutDashboard,
  Code2,
  FolderGit2,
  Briefcase,
  Sparkles,
  Target,
  BarChart3,
  UserCircle2,
  Compass,
  Plus,
  Sun,
  Moon,
  Monitor,
  ArrowRight,
  Command,
  CornerDownLeft,
  X,
  GraduationCap,
  FileText,
} from 'lucide-react';

const CommandPalette = ({ isOpen, setIsOpen }) => {
  const navigate = useNavigate();
  const { setTheme } = useTheme();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const isAnalyst = user?.domain === 'data_analyst';

  // Command items definition
  const COMMAND_ITEMS = [
    // Quick Actions
    {
      id: 'action-problem',
      category: 'Quick Actions',
      title: isAnalyst ? 'Add SQL/Python Practice' : 'Add DSA Problem',
      subtitle: isAnalyst ? 'Log a new solved SQL query or Python data problem' : 'Log a new solved algorithm or practice problem',
      icon: Plus,
      badge: 'Action',
      badgeColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
      keywords: ['dsa', 'sql', 'python', 'problem', 'solve', 'leetcode', 'hackerrank', 'code', 'add'],
      perform: () => navigate('/dsa?action=add'),
    },
    {
      id: 'action-project',
      category: 'Quick Actions',
      title: 'Add Project',
      subtitle: 'Add a new repository or portfolio project',
      icon: Plus,
      badge: 'Action',
      badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
      keywords: ['project', 'portfolio', 'repo', 'github', 'add', 'code'],
      perform: () => navigate('/projects?action=add'),
    },
    {
      id: 'action-application',
      category: 'Quick Actions',
      title: 'Add Job Application',
      subtitle: 'Track a new internship or full-time opportunity',
      icon: Plus,
      badge: 'Action',
      badgeColor: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
      keywords: ['job', 'application', 'apply', 'company', 'interview', 'add'],
      perform: () => navigate('/applications?action=add'),
    },
    {
      id: 'action-resume',
      category: 'Quick Actions',
      title: 'Add Resume to Vault',
      subtitle: 'Upload a PDF or save a tailored resume link by domain',
      icon: Plus,
      badge: 'Action',
      badgeColor: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
      keywords: ['resume', 'cv', 'vault', 'pdf', 'upload', 'add'],
      perform: () => navigate('/resumes?action=add'),
    },
    {
      id: 'action-goal',
      category: 'Quick Actions',
      title: 'Add Weekly Goal',
      subtitle: 'Set a new target for practice or applications',
      icon: Target,
      badge: 'Action',
      badgeColor: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
      keywords: ['goal', 'target', 'weekly', 'habit', 'add'],
      perform: () => navigate('/goals?action=add'),
    },

    // Pages
    {
      id: 'page-dashboard',
      category: 'Pages',
      title: 'Dashboard',
      subtitle: 'Readiness score, recommendations, and recent activity',
      icon: LayoutDashboard,
      badge: 'Page',
      keywords: ['dashboard', 'home', 'overview', 'readiness', 'score'],
      perform: () => navigate('/dashboard'),
    },
    {
      id: 'page-dsa',
      category: 'Pages',
      title: isAnalyst ? 'SQL & Python Practice' : 'DSA Practice',
      subtitle: isAnalyst ? 'Browse and filter SQL queries and Python exercises' : 'Browse and filter your problem-solving tracker',
      icon: Code2,
      badge: 'Page',
      keywords: ['dsa', 'sql', 'python', 'practice', 'leetcode', 'hackerrank', 'algorithms', 'data structures'],
      perform: () => navigate('/dsa'),
    },
    {
      id: 'page-projects',
      category: 'Pages',
      title: 'Projects & Portfolio',
      subtitle: 'Manage your portfolio repositories and tech stacks',
      icon: FolderGit2,
      badge: 'Page',
      keywords: ['projects', 'repositories', 'portfolio', 'git', 'full stack'],
      perform: () => navigate('/projects'),
    },
    {
      id: 'page-jobs',
      category: 'Pages',
      title: 'Jobs (Discover)',
      subtitle: 'Browse curated entry-level roles matched to your skills',
      icon: Compass,
      badge: 'Page',
      keywords: ['jobs', 'discover', 'curated', 'openings', 'careers'],
      perform: () => navigate('/jobs'),
    },
    {
      id: 'page-applications',
      category: 'Pages',
      title: 'Job Applications',
      subtitle: 'Funnel stages, OA tracking, and interview rounds',
      icon: Briefcase,
      badge: 'Page',
      keywords: ['applications', 'jobs', 'pipeline', 'interviews', 'status'],
      perform: () => navigate('/applications'),
    },
    {
      id: 'page-resumes',
      category: 'Pages',
      title: 'Resume Vault',
      subtitle: 'Store and manage domain-tailored PDFs and resume links',
      icon: FileText,
      badge: 'Page',
      keywords: ['resumes', 'cv', 'vault', 'pdf', 'domains'],
      perform: () => navigate('/resumes'),
    },
    {
      id: 'page-skills',
      category: 'Pages',
      title: 'Skills & Evidence',
      subtitle: 'Calculated proficiencies, certifications, and self-ratings',
      icon: Sparkles,
      badge: 'Page',
      keywords: ['skills', 'evidence', 'ratings', 'technologies', 'certifications'],
      perform: () => navigate('/skills'),
    },
    {
      id: 'page-goals',
      category: 'Pages',
      title: 'Weekly Goals',
      subtitle: 'Active goals and weekly milestone tracking',
      icon: Target,
      badge: 'Page',
      keywords: ['goals', 'targets', 'habits', 'milestones'],
      perform: () => navigate('/goals'),
    },
    {
      id: 'page-interview',
      category: 'Pages',
      title: 'Interview Prep',
      subtitle: 'Question bank, topic quizzes, and accuracy progress',
      icon: GraduationCap,
      badge: 'Page',
      keywords: ['interview', 'prep', 'questions', 'quiz', 'revision'],
      perform: () => navigate('/interview'),
    },
    {
      id: 'page-analytics',
      category: 'Pages',
      title: 'Performance Analytics',
      subtitle: 'Funnel conversion, difficulty distribution, and charts',
      icon: BarChart3,
      badge: 'Page',
      keywords: ['analytics', 'metrics', 'conversion', 'charts', 'stats'],
      perform: () => navigate('/analytics'),
    },
    {
      id: 'page-account',
      category: 'Pages',
      title: 'Account & Settings',
      subtitle: 'Profile settings, target role, and account security',
      icon: UserCircle2,
      badge: 'Page',
      keywords: ['account', 'profile', 'settings', 'role', 'email', 'password'],
      perform: () => navigate('/account'),
    },

    // Theme Switches
    {
      id: 'theme-light',
      category: 'Preferences',
      title: 'Switch to Light Theme',
      subtitle: 'Set interface appearance to bright theme',
      icon: Sun,
      badge: 'Theme',
      keywords: ['theme', 'light', 'white', 'bright', 'mode'],
      perform: () => setTheme('light'),
    },
    {
      id: 'theme-dark',
      category: 'Preferences',
      title: 'Switch to Dark Theme',
      subtitle: 'Set interface appearance to dark slate theme',
      icon: Moon,
      badge: 'Theme',
      keywords: ['theme', 'dark', 'night', 'black', 'mode'],
      perform: () => setTheme('dark'),
    },
    {
      id: 'theme-system',
      category: 'Preferences',
      title: 'Use System Theme',
      subtitle: 'Synchronize theme with operating system settings',
      icon: Monitor,
      badge: 'Theme',
      keywords: ['theme', 'system', 'auto', 'default'],
      perform: () => setTheme('system'),
    },
  ];

  // Filter items matching query
  const cleanQuery = query.toLowerCase().trim();
  const filteredItems = COMMAND_ITEMS.filter((item) => {
    if (!cleanQuery) return true;
    const matchTitle = item.title.toLowerCase().includes(cleanQuery);
    const matchSub = item.subtitle.toLowerCase().includes(cleanQuery);
    const matchCat = item.category.toLowerCase().includes(cleanQuery);
    const matchKeywords = item.keywords.some((k) => k.includes(cleanQuery));
    return matchTitle || matchSub || matchCat || matchKeywords;
  });

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen]);

  // Keyboard navigation inside palette
  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filteredItems.length ? (prev + 1) % filteredItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (filteredItems.length ? (prev - 1 + filteredItems.length) % filteredItems.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        executeItem(filteredItems[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  const executeItem = (item) => {
    setIsOpen(false);
    item.perform();
  };

  // Scroll active item into view
  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-index="${selectedIndex}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs ct-backdrop-fade"
        onClick={() => setIsOpen(false)}
      />

      {/* Palette Modal */}
      <div className="relative bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xl max-w-xl w-full z-10 overflow-hidden ct-modal-pop flex flex-col max-h-[80dvh]">
        {/* Search Input Bar */}
        <div className="p-3.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-3 bg-slate-50/50 dark:bg-slate-900/60">
          <Search className="w-5 h-5 text-slate-400 shrink-0 ml-1" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a page, command, or action (e.g. 'Add problem')..."
            className="flex-1 bg-transparent border-none text-slate-900 dark:text-white placeholder:text-slate-400 text-sm focus:outline-none focus:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedIndex(0);
                inputRef.current?.focus();
              }}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-semibold text-slate-400 bg-slate-200/70 border border-slate-300/60 shadow-2xs">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div ref={listRef} className="overflow-y-auto p-2 space-y-1 flex-1">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-slate-500 space-y-1">
              <p className="text-sm font-semibold text-slate-700">No matching commands</p>
              <p className="text-xs text-slate-400">
                Try searching for 'problem', 'project', 'application', or 'analytics'
              </p>
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === selectedIndex;

              return (
                <button
                  key={item.id}
                  data-index={index}
                  type="button"
                  onClick={() => executeItem(item)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 text-sky-950 font-medium'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                        isSelected
                          ? 'bg-[#0EA5E9] text-white border-[#0EA5E9]'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold truncate leading-tight text-slate-900">
                          {item.title}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.2 rounded-full ${
                            item.badgeColor || 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate leading-tight mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isSelected && (
                      <span className="text-[11px] font-semibold text-[#0284C7] flex items-center gap-1">
                        <span>Select</span>
                        <CornerDownLeft className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer info bar */}
        <div className="p-2.5 px-4 bg-slate-50/80 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">↑</kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">↓</kbd>
              <span>to navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">↵</kbd>
              <span>to select</span>
            </span>
          </div>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px]">Ctrl+K</kbd>
            <span>shortcut</span>
          </span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
