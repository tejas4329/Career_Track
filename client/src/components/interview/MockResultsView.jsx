import React, { useState } from 'react';
import API from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  RotateCcw,
  ArrowRight,
  BookmarkPlus,
} from 'lucide-react';

function formatDuration(seconds = 0) {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}m ${String(rem).padStart(2, '0')}s`;
}

const MockResultsView = ({ result, onRetake, onViewProgress }) => {
  const { success, error } = useToast();
  const [showAll, setShowAll] = useState(false);
  const [addedToRevision, setAddedToRevision] = useState({});
  const [updatingId, setUpdatingId] = useState(null);

  if (!result) return null;

  const wrongAnswers = (result.results || []).filter((r) => !r.isCorrect);
  const displayItems = showAll ? result.results || [] : wrongAnswers;

  const handleAddToRevision = async (questionId) => {
    setUpdatingId(String(questionId));
    try {
      await API.patch(`/questions/${questionId}/progress`, {
        status: 'needs revision',
      });
      setAddedToRevision((prev) => ({ ...prev, [String(questionId)]: true }));
      success('Added to revision queue for tomorrow.');
    } catch (err) {
      error(err.response?.data?.message || 'Failed to add question to revision queue.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              {result.type === 'daily_five' ? 'Daily 5 Complete' : 'Mock Test Results'}
            </span>
            {result.status === 'expired' ? (
              <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                Expired (graded saved answers)
              </span>
            ) : (
              <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Submitted
              </span>
            )}
          </div>

          <h2 className="text-2xl font-bold text-slate-900 mt-1">
            Score: {result.score}%
            {result.config?.negativeMarking && result.rawScore !== null && (
              <span className="text-sm font-medium text-slate-500 ml-2">
                ({result.rawScore} / {result.maxScore} pts with negative marking)
              </span>
            )}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {result.correctCount} of {result.totalQuestions} correct · Wrong answers queued for
            tomorrow&apos;s revision.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRetake}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] cursor-pointer shadow-xs"
          >
            <RotateCcw className="w-4 h-4" />
            New Mock Test
          </button>
          <button
            type="button"
            onClick={onViewProgress}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            My progress
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)]">
          <p className="text-xs font-medium text-slate-500">Accuracy</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{result.accuracy ?? result.score}%</p>
          <p className="text-xs text-slate-400 mt-0.5">
            {result.correctCount}/{result.totalQuestions} questions correct
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Time Used</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {formatDuration(result.timeUsedSeconds)}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            of {result.config?.durationMinutes || 0}m limit
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Flagged / Missed</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {result.flaggedCount || 0}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {wrongAnswers.length} missed
            </span>
          </p>
        </div>
      </div>

      {/* Topic Breakdown Chart + Slowest Questions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Topic Breakdown</h3>
          {Array.isArray(result.topicBreakdown) && result.topicBreakdown.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={result.topicBreakdown}
                  margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="topic" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                  <Tooltip
                    formatter={(value, _name, props) => [
                      `${value}% (${props.payload.correct}/${props.payload.total})`,
                      'Accuracy',
                    ]}
                  />
                  <Bar dataKey="accuracy" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-500">No topic breakdown available.</p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-semibold text-slate-900">Slowest Questions</h3>
          </div>
          {Array.isArray(result.slowestQuestions) && result.slowestQuestions.length > 0 ? (
            <div className="space-y-2.5">
              {result.slowestQuestions.map((sq, idx) => (
                <div
                  key={String(sq.questionId)}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                      <span className="text-xs font-medium text-slate-600">{sq.topic}</span>
                      {sq.isCorrect ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-600" />
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-slate-800 mt-1 line-clamp-2">
                      {sq.prompt}
                    </p>
                  </div>
                  <span className="shrink-0 px-2 py-1 rounded-md text-xs font-mono font-semibold bg-white border border-slate-200 text-slate-700">
                    {formatDuration(sq.timeSpentSeconds)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No timing details captured.</p>
          )}
        </div>
      </div>

      {/* Wrong Answers & Explanations Review */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            {showAll
              ? `All Questions (${result.results?.length || 0})`
              : `Wrong Answers Review (${wrongAnswers.length})`}
          </h3>
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
          >
            {showAll ? 'Show wrong answers only' : 'Show all questions'}
          </button>
        </div>

        {displayItems.length === 0 ? (
          <div className="p-6 text-center rounded-xl bg-emerald-50 border border-emerald-200">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-emerald-900">
              Clean sweep — zero wrong answers in this mock!
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayItems.map((item) => {
              const qIdStr = String(item.questionId);
              const queued = Boolean(addedToRevision[qIdStr]);

              return (
                <div
                  key={qIdStr}
                  className={`p-4 rounded-xl border space-y-2.5 ${
                    item.isCorrect
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-rose-50/50 border-rose-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-600">{item.topic}</span>
                      <span className="text-xs text-slate-400">
                        · {formatDuration(item.timeSpentSeconds)}
                      </span>
                      {item.isCorrect ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                          <AlertTriangle className="w-3.5 h-3.5" /> Missed
                        </span>
                      )}
                    </div>

                    {!item.isCorrect && (
                      <button
                        type="button"
                        disabled={updatingId === qIdStr || queued}
                        onClick={() => handleAddToRevision(item.questionId)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                          queued
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        {queued ? 'In revision queue' : 'Add to revision'}
                      </button>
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
                    <p className="text-xs text-slate-600 bg-white/80 p-2.5 rounded-lg border border-slate-200">
                      {item.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MockResultsView;

