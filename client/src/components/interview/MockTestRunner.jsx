import React, { useState, useEffect, useRef, useCallback } from 'react';
import API from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import StatusBadge from '../common/StatusBadge';
import {
  Clock,
  Flag,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Send,
  ShieldAlert,
  Loader2,
} from 'lucide-react';

const CONFIDENCE_LEVELS = [
  { value: 1, label: '1 · Lost' },
  { value: 2, label: '2 · Shaky' },
  { value: 3, label: '3 · Okay' },
  { value: 4, label: '4 · Solid' },
  { value: 5, label: '5 · Nailed' },
];

function formatCountdown(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(remSec).padStart(2, '0')}`;
}

const MockTestRunner = ({ initialMock, onSubmitted, onAbandon }) => {
  const { error, info } = useToast();
  const mockState = initialMock;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersMap, setAnswersMap] = useState(() => {
    const map = {};
    for (const ans of initialMock.answers || []) {
      map[String(ans.questionId)] = { ...ans };
    }
    return map;
  });

  const [remainingSeconds, setRemainingSeconds] = useState(() => {
    if (!initialMock.deadline) return initialMock.remainingSeconds || 0;
    return Math.max(
      0,
      Math.floor((new Date(initialMock.deadline).getTime() - Date.now()) / 1000)
    );
  });

  const [savingId, setSavingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);

  const questionStartTimeRef = useRef(0);
  const warned5MinRef = useRef(false);
  const warned1MinRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  const textDebounceRef = useRef(null);

  useEffect(() => {
    questionStartTimeRef.current = Date.now();
  }, []);

  const questions = mockState.questions || [];
  const currentQuestion = questions[currentIndex] || null;

  // Prevent accidental browser tab close / reload while test is active
  useEffect(() => {
    if (mockState.status !== 'in_progress') return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [mockState.status]);

  // Compute accumulated time spent for the active question
  const flushActiveTime = useCallback(
    (questionId) => {
      if (!questionId) return 0;
      const now = Date.now();
      const deltaSec = Math.max(0, Math.round((now - questionStartTimeRef.current) / 1000));
      questionStartTimeRef.current = now;
      const key = String(questionId);
      const prevSec = answersMap[key]?.timeSpentSeconds || 0;
      const nextSec = prevSec + deltaSec;
      setAnswersMap((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] || { questionId }),
          timeSpentSeconds: nextSec,
        },
      }));
      return nextSec;
    },
    [answersMap]
  );

  const saveAnswerPatch = useCallback(
    async (questionId, patch) => {
      if (!questionId || mockState.status !== 'in_progress') return;
      setSavingId(String(questionId));
      try {
        await API.patch(`/mocks/${mockState.attemptId}/answer`, {
          questionId,
          ...patch,
        });
      } catch (err) {
        if (err.response?.data?.expired) {
          setRemainingSeconds(0);
        } else {
          error(err.response?.data?.message || 'Autosave failed.');
        }
      } finally {
        setSavingId(null);
      }
    },
    [mockState.attemptId, mockState.status, error]
  );

  const handleFinalSubmit = useCallback(
    async (isAuto = false) => {
      if (submitting || autoSubmittedRef.current) return;
      autoSubmittedRef.current = true;
      setSubmitting(true);

      try {
        if (textDebounceRef.current) {
          clearTimeout(textDebounceRef.current);
        }

        const qId = currentQuestion?._id ? String(currentQuestion._id) : null;
        const payloadAnswers = Object.values(answersMap);
        if (qId) {
          const delta = Math.max(
            0,
            Math.round((Date.now() - questionStartTimeRef.current) / 1000)
          );
          const idx = payloadAnswers.findIndex((a) => String(a.questionId) === qId);
          if (idx >= 0) {
            payloadAnswers[idx] = {
              ...payloadAnswers[idx],
              timeSpentSeconds: (payloadAnswers[idx].timeSpentSeconds || 0) + delta,
            };
          }
        }

        const res = await API.post(`/mocks/${mockState.attemptId}/submit`, {
          answers: isAuto ? undefined : payloadAnswers,
        });
        if (res.data?.data) {
          onSubmitted(res.data.data);
        }
      } catch (err) {
        autoSubmittedRef.current = false;
        error(err.response?.data?.message || 'Failed to submit mock test.');
      } finally {
        setSubmitting(false);
        setShowSubmitConfirm(false);
      }
    },
    [answersMap, currentQuestion, error, mockState.attemptId, onSubmitted, submitting]
  );

  // Server-deadline synchronized countdown timer
  useEffect(() => {
    if (!mockState.deadline || mockState.status !== 'in_progress') return undefined;

    const tick = () => {
      const rem = Math.max(
        0,
        Math.floor((new Date(mockState.deadline).getTime() - Date.now()) / 1000)
      );
      setRemainingSeconds(rem);

      if (rem <= 300 && rem > 60 && !warned5MinRef.current) {
        warned5MinRef.current = true;
        info('5 minutes remaining in your mock test.');
      }
      if (rem <= 60 && rem > 0 && !warned1MinRef.current) {
        warned1MinRef.current = true;
        info('1 minute remaining! Review your flagged questions.');
      }
      if (rem === 0 && !autoSubmittedRef.current) {
        handleFinalSubmit(true);
      }
    };

    tick();
    const timerId = setInterval(tick, 1000);
    return () => clearInterval(timerId);
  }, [mockState.deadline, mockState.status, handleFinalSubmit, info]);

  const navigateToQuestion = (nextIdx) => {
    if (nextIdx < 0 || nextIdx >= questions.length || nextIdx === currentIndex) return;
    if (currentQuestion) {
      const updatedSec = flushActiveTime(currentQuestion._id);
      saveAnswerPatch(currentQuestion._id, { timeSpentSeconds: updatedSec });
    }
    questionStartTimeRef.current = Date.now();
    setCurrentIndex(nextIdx);
  };

  const handleSelectMcq = (questionId, idx) => {
    const key = String(questionId);
    const updatedSec = flushActiveTime(questionId);
    setAnswersMap((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || { questionId }),
        selectedIndex: idx,
        timeSpentSeconds: updatedSec,
        answeredAt: new Date().toISOString(),
      },
    }));
    saveAnswerPatch(questionId, { selectedIndex: idx, timeSpentSeconds: updatedSec });
  };

  const handleExplainTextChange = (questionId, textValue) => {
    const key = String(questionId);
    setAnswersMap((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || { questionId }),
        textAnswer: textValue,
      },
    }));

    if (textDebounceRef.current) clearTimeout(textDebounceRef.current);
    textDebounceRef.current = setTimeout(() => {
      const updatedSec = flushActiveTime(questionId);
      saveAnswerPatch(questionId, { textAnswer: textValue, timeSpentSeconds: updatedSec });
    }, 550);
  };

  const handleExplainConfidence = (questionId, value) => {
    const key = String(questionId);
    const updatedSec = flushActiveTime(questionId);
    setAnswersMap((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || { questionId }),
        selfRatedConfidence: value,
        timeSpentSeconds: updatedSec,
        answeredAt: new Date().toISOString(),
      },
    }));
    saveAnswerPatch(questionId, {
      selfRatedConfidence: value,
      timeSpentSeconds: updatedSec,
    });
  };

  const handleToggleFlag = (questionId) => {
    const key = String(questionId);
    const nextFlag = !answersMap[key]?.flagged;
    const updatedSec = flushActiveTime(questionId);
    setAnswersMap((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || { questionId }),
        flagged: nextFlag,
        timeSpentSeconds: updatedSec,
      },
    }));
    saveAnswerPatch(questionId, { flagged: nextFlag, timeSpentSeconds: updatedSec });
  };

  const isAnswered = (q) => {
    const entry = answersMap[String(q._id)];
    if (!entry) return false;
    if (q.type === 'mcq') {
      return entry.selectedIndex !== null && entry.selectedIndex !== undefined;
    }
    return Boolean(
      (entry.textAnswer && entry.textAnswer.trim().length > 0) ||
        (entry.selfRatedConfidence !== null && entry.selfRatedConfidence !== undefined)
    );
  };

  const answeredCount = questions.filter((q) => isAnswered(q)).length;
  const unansweredCount = questions.length - answeredCount;
  const flaggedCount = questions.filter((q) => Boolean(answersMap[String(q._id)]?.flagged)).length;

  const isWarning5 = remainingSeconds <= 300 && remainingSeconds > 60;
  const isWarning1 = remainingSeconds <= 60;

  if (!currentQuestion) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-center">
        <p className="text-sm text-slate-600">Unable to load mock test questions.</p>
      </div>
    );
  }

  const currentAnswer = answersMap[String(currentQuestion._id)] || {};

  return (
    <div className="space-y-4">
      {/* Top Sticky Control Bar (usable down to 320px) */}
      <div className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900 truncate">
              {mockState.config?.sourceLabel ||
                (mockState.type === 'daily_five' ? 'Daily 5 Practice' : 'Timed Mock Test')}
            </span>
            {mockState.config?.negativeMarking && (
              <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                -{mockState.config.negativePenalty || 0.25} wrong
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {answeredCount}/{questions.length} answered · {flaggedCount} flagged
            {savingId ? ' · Saving...' : ' · Autosaved'}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5">
          {/* Server-deadline Countdown */}
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-mono font-bold ${
              isWarning1
                ? 'bg-rose-50 border-rose-300 text-rose-700 motion-safe:animate-pulse'
                : isWarning5
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span>{formatCountdown(remainingSeconds)}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowSubmitConfirm(true)}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Submit
          </button>
        </div>
      </div>

      {/* Deadline Warning Banner */}
      {(isWarning5 || isWarning1) && (
        <div
          className={`rounded-xl px-4 py-2.5 border flex items-center gap-2.5 text-xs sm:text-sm font-medium ${
            isWarning1
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {isWarning1
              ? 'Less than 1 minute remaining! Your saved answers will auto-submit at 00:00.'
              : 'Less than 5 minutes remaining. Keep an eye on flagged and unanswered questions.'}
          </span>
        </div>
      )}

      {/* Main Responsive Grid: Question Card + Navigator */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Question Card */}
        <div className="lg:col-span-3 bg-white/95 dark:bg-[#131B2E] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#0284C7] uppercase tracking-wide">
                Q{currentIndex + 1} / {questions.length}
              </span>
              <span className="px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                {currentQuestion.topic}
              </span>
              <StatusBadge status={currentQuestion.difficulty} />
            </div>

            <button
              type="button"
              onClick={() => handleToggleFlag(currentQuestion._id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                currentAnswer.flagged
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Flag className={`w-3.5 h-3.5 ${currentAnswer.flagged ? 'fill-amber-500' : ''}`} />
              {currentAnswer.flagged ? 'Marked for review' : 'Mark for review'}
            </button>
          </div>

          <h2 className="text-base sm:text-lg font-semibold text-slate-900 leading-snug">
            {currentQuestion.prompt}
          </h2>

          {currentQuestion.type === 'mcq' ? (
            <div className="space-y-2.5">
              {(currentQuestion.options || []).map((opt, idx) => {
                const selected = currentAnswer.selectedIndex === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectMcq(currentQuestion._id, idx)}
                    className={`w-full text-left px-3.5 sm:px-4 py-3 rounded-xl border text-sm font-medium transition-colors flex items-start gap-2.5 cursor-pointer ${
                      selected
                        ? 'bg-sky-50 border-[#0EA5E9] text-sky-950'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-sky-300'
                    }`}
                  >
                    <span className="font-bold shrink-0">{String.fromCharCode(65 + idx)}.</span>
                    <span className="break-words">{opt}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={4}
                value={currentAnswer.textAnswer || ''}
                onChange={(e) => handleExplainTextChange(currentQuestion._id, e.target.value)}
                placeholder="Write your concise explanation..."
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]"
              />
              <div>
                <p className="text-xs font-medium text-slate-500 mb-1.5">
                  Self-confidence check:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CONFIDENCE_LEVELS.map((c) => {
                    const selected = currentAnswer.selfRatedConfidence === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => handleExplainConfidence(currentQuestion._id, c.value)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer ${
                          selected
                            ? 'bg-sky-50 border-[#0EA5E9] text-sky-800'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Prev/Next bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => navigateToQuestion(currentIndex - 1)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onAbandon}
                className="px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Leave test
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => navigateToQuestion(currentIndex + 1)}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full text-sm font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Finish & Submit
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Question Navigator Panel */}
        <div className="bg-white/95 border border-slate-200/80 rounded-2xl p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-3 h-fit">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Question Navigator
          </h3>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const answered = isAnswered(q);
              const flagged = Boolean(answersMap[String(q._id)]?.flagged);
              const isCurrent = idx === currentIndex;

              let tileClass = 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100';
              if (answered && !flagged) {
                tileClass = 'bg-emerald-50 border-emerald-300 text-emerald-800';
              } else if (flagged) {
                tileClass = 'bg-amber-50 border-amber-300 text-amber-800';
              }

              return (
                <button
                  key={q._id}
                  type="button"
                  onClick={() => navigateToQuestion(idx)}
                  className={`relative h-9 rounded-lg border text-xs font-bold transition-all cursor-pointer ${tileClass} ${
                    isCurrent ? 'ring-2 ring-[#0EA5E9] border-[#0EA5E9]' : ''
                  }`}
                >
                  {idx + 1}
                  {flagged && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-500" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-1.5 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-200 border border-emerald-400" />
              Answered ({answeredCount})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-200 border border-amber-400" />
              Flagged ({flaggedCount})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-100 border border-slate-300" />
              Unanswered ({unansweredCount})
            </span>
          </div>
        </div>
      </div>

      {/* Submit Confirmation Modal */}
      {showSubmitConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Submit mock test?</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Once submitted, answers cannot be edited.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <p className="text-lg font-bold text-emerald-700">{answeredCount}</p>
                <p className="text-[11px] text-emerald-700 font-medium">Answered</p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <p className="text-lg font-bold text-slate-800">{unansweredCount}</p>
                <p className="text-[11px] text-slate-600 font-medium">Unanswered</p>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                <p className="text-lg font-bold text-amber-800">{flaggedCount}</p>
                <p className="text-[11px] text-amber-800 font-medium">Flagged</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleFinalSubmit(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? 'Grading...' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MockTestRunner;
