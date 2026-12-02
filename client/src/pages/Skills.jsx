import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import PageHeader from '../components/common/PageHeader';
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
} from 'lucide-react';

const SELF_RATINGS = ['Beginner', 'Intermediate', 'Advanced'];

const CATEGORIES = [
  { key: 'Backend', label: 'Backend Development', icon: Server, color: 'text-indigo-600', bg: 'bg-indigo-50 border-indigo-100' },
  { key: 'Frontend', label: 'Frontend & UI', icon: Layout, color: 'text-sky-600', bg: 'bg-sky-50 border-sky-100' },
  { key: 'Database', label: 'Database & Storage', icon: Database, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-100' },
  { key: 'Analytics', label: 'Data & Analytics', icon: Sparkles, color: 'text-purple-600', bg: 'bg-purple-50 border-purple-100' },
  { key: 'Tools', label: 'Tools & DevOps', icon: Wrench, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-100' },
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
  if (normalized.includes('front') || normalized.includes('react') || normalized.includes('css') || normalized.includes('html') || normalized.includes('ui')) return 'Frontend';
  if (normalized.includes('back') || normalized.includes('node') || normalized.includes('express') || normalized.includes('api') || normalized.includes('server')) return 'Backend';
  if (normalized.includes('excel') || normalized.includes('power bi') || normalized.includes('tableau') || normalized.includes('pandas') || normalized.includes('stat') || normalized.includes('cleaning')) return 'Analytics';
  if (normalized.includes('data') || normalized.includes('db') || normalized.includes('sql') || normalized.includes('mongo')) return 'Database';
  return 'Tools';
};

const Skills = () => {
  const { showToast } = useToast();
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
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSkills();
  }, [user?.domain]);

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
        showToast(`Updated self-rating for ${ratingSkill.name}`, 'success');
        setRatingSkill(null);
        fetchSkills();
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update self-rating', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeDomainKey = user?.domain || (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
  const activeDomain = getDomain(activeDomainKey);
  const domainSkillNames = new Set((activeDomain?.skills || []).map((s) => s.name.toLowerCase()));

  const rawSkillList = skills ? Object.values(skills) : [];
  const skillList =
    domainSkillNames.size > 0
      ? rawSkillList.filter((s) => domainSkillNames.has((s.name || '').toLowerCase()))
      : rawSkillList;
  const needsAttentionCount = skillList.filter((s) => (s.calculatedLevel ?? 0) < 40).length;
  const coreCount = skillList.filter((s) => s.isCore).length;

  // Group by category (Backend, Frontend, Database, Tools) and sort each group by lowest level first
  const groupedCategories = CATEGORIES.map((cat) => {
    let items = skillList.filter((s) => getSkillCategory(s.name) === cat.key);
    if (filter === 'needsAttention') {
      items = items.filter((s) => (s.calculatedLevel ?? 0) < 40);
    } else if (filter === 'coreOnly') {
      items = items.filter((s) => s.isCore);
    }
    // Sort each group by lowest level first
    items.sort((a, b) => (a.calculatedLevel ?? 0) - (b.calculatedLevel ?? 0));
    return {
      ...cat,
      items,
    };
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <PageHeader
        title="Technical Skills & Evidence"
        subtitle="Skill levels are calculated transparently using project evidence, solved DSA problems, verified certifications, and self-ratings."
        badge="Evidence Engine"
      />

      {/* Filter Bar */}
      {!loading && skillList.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 sm:px-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filter === 'all'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              All Skills ({skillList.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter(filter === 'needsAttention' ? 'all' : 'needsAttention')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filter === 'needsAttention'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filter === 'coreOnly'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              <span>Core only</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  filter === 'coreOnly'
                    ? 'bg-white/20 text-white'
                    : 'bg-indigo-100 text-indigo-700'
                }`}
              >
                {coreCount}
              </span>
            </button>
          </div>

          <div className="text-xs text-slate-500 font-medium">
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
          hint="Add projects, solve DSA problems, or set self-ratings to generate comprehensive technical skill evidence."
          actionLabel="Explore Projects"
          actionLink="/projects"
        />
      ) : filter === 'needsAttention' && needsAttentionCount === 0 ? (
        <div className="p-8 bg-white rounded-2xl border border-slate-200/80 text-center max-w-md mx-auto space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <Check className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Great Job!</h3>
            <p className="text-xs text-slate-600 mt-1">
              All your skills are currently at 40% or higher. None require urgent attention.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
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
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${category.bg}`}>
                      <Icon className={`w-4 h-4 ${category.color}`} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-slate-900 tracking-tight flex items-center gap-2">
                        <span>{category.label}</span>
                        <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                          {category.items.length} {category.items.length === 1 ? 'skill' : 'skills'}
                        </span>
                      </h3>
                    </div>
                  </div>
                </div>

                {/* Skills Grid */}
                {category.items.length === 0 ? (
                  <p className="text-xs text-slate-400 italic py-2">
                    No {category.key.toLowerCase()} skills tracked yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {category.items.map((skill) => (
                      <div
                        key={skill.name}
                        className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-4">
                          {/* Header: Skill Name & Score */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-slate-900 text-base">{skill.name}</h4>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                                  skill.isCore
                                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/60'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200/60'
                                }`}
                              >
                                {skill.isCore ? 'Core' : 'Optional'}
                              </span>
                            </div>
                            <div className="flex items-baseline gap-1">
                              <span
                                className={`text-2xl font-extrabold tracking-tight ${
                                  (skill.calculatedLevel ?? 0) < 40 ? 'text-rose-600' : 'text-slate-900'
                                }`}
                              >
                                {skill.calculatedLevel}%
                              </span>
                            </div>
                          </div>

                          {/* Progress Bar */}
                          <div className="space-y-1">
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  skill.calculatedLevel >= 70
                                    ? 'bg-emerald-500'
                                    : skill.calculatedLevel >= 45
                                    ? 'bg-indigo-600'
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
                            <span className="text-slate-600 font-medium">Self Rating:</span>
                            <button
                              onClick={() => {
                                setRatingSkill(skill);
                                setSelectedRating(
                                  skill.selfRating !== 'Not Set' ? skill.selfRating : 'Intermediate'
                                );
                              }}
                              aria-label={`Update self-rating for ${skill.name}. Currently ${skill.selfRating}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200/80 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                              title="Click to update self-rating"
                            >
                              <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                              <span>{skill.selfRating}</span>
                              <span className="text-[10px] text-slate-500">✎</span>
                            </button>
                          </div>

                          {/* Supporting Evidence List */}
                          <div className="space-y-2 pt-3 border-t border-slate-100">
                            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                              Supporting Evidence:
                            </div>
                            <ul className="space-y-1.5">
                              {skill.evidence && skill.evidence.length > 0 ? (
                                skill.evidence.map((ev, idx) => (
                                  <li key={idx} className="text-xs text-slate-700 flex items-start gap-2">
                                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                    <span>{ev}</span>
                                  </li>
                                ))
                              ) : (
                                <li className="text-xs text-slate-500 italic">No evidence recorded yet.</li>
                              )}
                            </ul>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* SKILL EVIDENCE EXPLANATION SECTION */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            <span>How CareerTrack Calculates Skill Evidence</span>
          </h2>
          <p className="text-sm text-slate-600">
            Unlike static resume bullet points, placement readiness skills in CareerTrack are backed by quantifiable empirical artifacts:
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center font-bold text-xs">
              <Code2 className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">1. DSA & Problem Solving</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Topics and algorithms solved on platforms like LeetCode and GeeksforGeeks demonstrate foundational fluency.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center font-bold text-xs">
              <FolderGit2 className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">2. Real Project Code</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Technologies utilized in completed repositories with public GitHub links provide verifiable applied proof.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-purple-50 border border-purple-100 text-purple-600 flex items-center justify-center font-bold text-xs">
              <Award className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">3. Certifications</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Standardized credential certificates verified by reputable industry issuers boost domain proficiency.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center font-bold text-xs">
              <Star className="w-4 h-4" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">4. Self Rating</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Provides candidate self-assessment calibration alongside empirical project and DSA metrics.
            </p>
          </div>
        </div>
      </div>

      {/* Self Rating Modal */}
      {ratingSkill && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rating-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 id="rating-modal-title" className="text-base font-bold text-slate-900">
                Update Rating for {ratingSkill.name}
              </h3>
              <button
                onClick={() => setRatingSkill(null)}
                aria-label="Close rating dialog"
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSelfRatingSubmit} className="space-y-4">
              <p className="text-xs text-slate-600">
                Choose your confidence level. This calibrates your overall skill readiness score.
              </p>

              <div className="space-y-2">
                {SELF_RATINGS.map((r) => (
                  <label
                    key={r}
                    className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                      selectedRating === r
                        ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/30'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-sm font-semibold text-slate-800">{r}</span>
                    <input
                      type="radio"
                      name="rating"
                      value={r}
                      checked={selectedRating === r}
                      onChange={() => setSelectedRating(r)}
                      className="accent-indigo-600"
                    />
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRatingSkill(null)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  {isSubmitting ? 'Saving...' : 'Save Rating'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Skills;
