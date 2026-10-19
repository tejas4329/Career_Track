import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import { SkeletonCard } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import {
  Code2,
  Sparkles,
  Star,
  FolderGit2,
  Award,
  X,
  Check,
} from 'lucide-react';

const SELF_RATINGS = ['Beginner', 'Intermediate', 'Advanced'];

const Skills = () => {
  const { showToast } = useToast();
  const [skills, setSkills] = useState(null);
  const [loading, setLoading] = useState(true);

  // Rating Modal
  const [ratingSkill, setRatingSkill] = useState(null);
  const [selectedRating, setSelectedRating] = useState('Intermediate');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchSkills = async () => {
    try {
      setLoading(true);
      const res = await API.get('/skills');
      if (res.data.success) {
        setSkills(res.data.data);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to fetch skill evidence', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSkills();
  }, []);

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

  const skillList = skills ? Object.values(skills) : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <PageHeader
        title="Technical Skills & Evidence"
        subtitle="Skill levels are calculated transparently using project evidence, solved DSA problems, verified certifications, and self-ratings."
        badge="Evidence Engine"
      />

      {/* Skills Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : skillList.length === 0 ? (
        <EmptyState
          icon={Code2}
          title="No skills tracked yet"
          hint="Add projects, solve DSA problems, or set self-ratings to generate comprehensive technical skill evidence."
          actionLabel="Explore Projects"
          actionLink="/projects"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {skillList.map((skill) => (
            <div
              key={skill.name}
              className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-4">
                {/* Header: Skill Name & Score */}
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-base">{skill.name}</h3>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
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
                          : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, skill.calculatedLevel)}%` }}
                    />
                  </div>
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
