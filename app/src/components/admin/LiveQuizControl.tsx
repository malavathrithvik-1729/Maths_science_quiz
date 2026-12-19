import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Eye,
  Flag,
  HelpCircle,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  computeExactRemainingSeconds,
  formatTimer,
  getAvailableMarks,
  getNextEligibleHouse,
} from '../../lib/quizLogic';
import { supabase } from '../../lib/supabase';
import { useSynchronizedTimer } from '../../hooks/useSynchronizedTimer';
import { useTimerBgm } from '../../hooks/useTimerBgm';
import {
  HOUSE_COLORS,
  HOUSE_SEQUENCE,
  type AnsweringTarget,
  type House,
  type HouseName,
  type Question,
  type QuizState,
  type RoundConfig,
} from '../../types/quiz';
import { RoundRulesCard } from '../RoundRulesContent';
import { HouseScoreboardSection } from '../HouseScoreboardSection';
import { ResultSweepOverlay } from '../ResultSweepOverlay';

interface LiveQuizControlProps {
  quizState: QuizState;
  houses: House[];
  roundConfigs: RoundConfig[];
  questions: Question[];
  activeQuestion: Question | null;
  activeRoundConfig?: RoundConfig;
  clockOffsetMs: number;
  onRefresh: () => Promise<void>;
}

export function LiveQuizControl({
  quizState,
  houses,
  roundConfigs,
  questions,
  activeQuestion,
  activeRoundConfig,
  clockOffsetMs,
  onRefresh,
}: LiveQuizControlProps) {
  const { remainingSeconds, isExpired } = useSynchronizedTimer(quizState, clockOffsetMs);
  const serverNowIso = () => new Date(Date.now() + clockOffsetMs).toISOString();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [, setWrongState] = useState(false);
  const [rapidFireMarksInput, setRapidFireMarksInput] = useState<string>('0');
  const [adjustHouse, setAdjustHouse] = useState<HouseName | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<string>('0');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [uploadingIntro, setUploadingIntro] = useState<boolean>(false);
  const [uploadingRules, setUploadingRules] = useState<boolean>(false);

  useTimerBgm({
    timerStatus: quizState.timer_status,
    remainingSeconds,
    activeQuestionId: quizState.active_question_id,
    enabled: soundEnabled,
  });

  const unreviewedCount = questions.filter((q) => !q.reviewed).length;
  const roundQuestions = questions.filter(
    (q) => q.round_number === quizState.current_round
  );
  const regularQuestions = roundQuestions.filter((q) => !q.is_backup);
  const mathsRegularQuestions = regularQuestions.filter((q) => q.subject === 'Maths');
  const scienceRegularQuestions = regularQuestions.filter((q) => q.subject === 'Science');
  const mathsRegularRemaining = mathsRegularQuestions.filter(
    (q) => q.status !== 'completed'
  ).length;
  const isScienceLocked = mathsRegularRemaining > 0;
  const backupQuestions = roundQuestions.filter((q) => q.is_backup);
  const remainingRegularCount = regularQuestions.filter(
    (q) => q.status !== 'completed'
  ).length;
  const isCurrentRoundCompleted =
    regularQuestions.length > 0 && remainingRegularCount === 0;
  const isAudienceMode = quizState.answering_house === 'Audience';
  const isResultRecorded = Boolean(activeQuestion && activeQuestion.status === 'completed');
  const hasActiveQuestion = Boolean(quizState.active_question_id);

  const availableMarks = isAudienceMode
    ? 0
    : getAvailableMarks(quizState, activeRoundConfig);
  const nextEligibleHouse = getNextEligibleHouse(
    quizState.answering_house,
    quizState.original_house,
    quizState.passed_houses ?? []
  );

  const updateQuizState = async (patch: Partial<QuizState>) => {
    setBusy(true);
    setActionError(null);
    try {
      const { error } = await supabase.from('quiz_state').update(patch).eq('id', 1);
      if (error) throw error;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  // --- Pre-Quiz, 4 Intro Pages & Instructions ---
  const handleStartQuiz = async () => {
    if (questions.length === 0) {
      setActionError('Please upload questions before starting the quiz.');
      return;
    }
    if (unreviewedCount > 0) {
      setActionError(
        `${unreviewedCount} question(s) are still pending review. Review all questions first.`
      );
      return;
    }
    await updateQuizState({
      status: 'intro',
      intro_page: 1,
      current_round: 1,
      instruction_step: 1,
    });
  };

  const handleIntroImageUpload = async (
    pageIndex: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIntro(true);
    setActionError(null);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const path = `intro/page-${pageIndex + 1}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('quiz-images')
        .upload(path, file, { upsert: false });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from('quiz-images').getPublicUrl(path);

      const currentImages = Array.isArray(quizState.intro_images)
        ? [...quizState.intro_images]
        : ['', '', '', ''];
      while (currentImages.length < 4) currentImages.push('');
      currentImages[pageIndex] = data.publicUrl;

      await updateQuizState({ intro_images: currentImages });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to upload intro image');
    } finally {
      setUploadingIntro(false);
      e.target.value = '';
    }
  };

  const handleBeginQuizFromIntro = async () => {
    await updateQuizState({
      status: 'instructions',
      current_round: 1,
      instruction_step: 1,
    });
  };

  const handleRulesUploadInline = async (
    roundNum: 1 | 2 | 3 | 4,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingRules(true);
    setActionError(null);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const path = `rules/round-${roundNum}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('quiz-images')
        .upload(path, file, { upsert: false });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from('quiz-images').getPublicUrl(path);

      const nextImages = Array.isArray(quizState.rules_images)
        ? [...quizState.rules_images]
        : ['', '', '', ''];
      while (nextImages.length < 4) nextImages.push('');
      nextImages[roundNum - 1] = data.publicUrl;

      await updateQuizState({ rules_images: nextImages });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to upload rules image');
    } finally {
      setUploadingRules(false);
      e.target.value = '';
    }
  };

  const handleNextInstruction = async () => {
    const targetRound = quizState.current_round;
    const cfg = roundConfigs.find((c) => c.round_number === targetRound);

    if (targetRound === 4) {
      await updateQuizState({
        status: 'rapid_fire',
        current_round: 4,
        active_question_id: null,
        question_revealed: false,
        answer_revealed: false,
        hint_used: false,
        passed_houses: [],
        rapid_fire_house: 'Bheesma',
        rapid_fire_marks_entered: false,
        timer_duration: cfg?.rapid_fire_time_seconds ?? 60,
        timer_status: 'idle',
        timer_started_at: null,
        timer_remaining_when_paused: cfg?.rapid_fire_time_seconds ?? 60,
      });
    } else {
      await updateQuizState({
        status: 'active',
        current_round: targetRound,
        answering_house: null,
        original_house: null,
        active_question_id: null,
        question_revealed: false,
        answer_revealed: false,
        hint_used: false,
        passed_houses: [],
        question_type: 'Direct',
        timer_duration: cfg?.direct_time_seconds ?? 90,
        timer_status: 'idle',
        timer_started_at: null,
        timer_remaining_when_paused: null,
      });
    }
  };

  // --- Question Selection & Reveal ---
  const handleSelectQuestion = async (q: Question) => {
    if (q.status === 'completed') return;
    if (hasActiveQuestion && quizState.active_question_id !== q.id) {
      setActionError('Click "Next Question" below the timer before selecting another question.');
      return;
    }
    if (!q.is_backup && q.subject === 'Science' && isScienceLocked) {
      setActionError(
        `Complete all Maths questions in Round ${quizState.current_round} first (${mathsRegularRemaining} remaining).`
      );
      return;
    }
    setWrongState(false);

    // Mark previously selected (uncompleted) question back to available
    if (
      quizState.active_question_id &&
      quizState.active_question_id !== q.id &&
      activeQuestion?.status === 'selected'
    ) {
      await supabase
        .from('questions')
        .update({ status: 'available' })
        .eq('id', quizState.active_question_id);
    }

    await supabase.from('questions').update({ status: 'selected' }).eq('id', q.id);

    const duration = activeRoundConfig?.direct_time_seconds ?? 90;
    const isAudienceBlockQuestion = q.is_backup;

    await updateQuizState({
      active_question_id: q.id,
      // Audience block auto-assigns Audience; normal question resets dropdown to unselected (null)
      answering_house: isAudienceBlockQuestion ? 'Audience' : null,
      original_house: null,
      question_type: 'Direct',
      question_revealed: false,
      answer_revealed: false,
      hint_used: false,
      passed_houses: [],
      timer_duration: duration,
      timer_status: 'idle',
      timer_started_at: null,
      timer_remaining_when_paused: null,
    });
    await onRefresh();
  };

  const handleRevealQuestion = async () => {
    if (!activeQuestion) return;
    if (!activeQuestion.is_backup && !quizState.answering_house) {
      setActionError('Select the Answering House to reveal the question.');
      return;
    }
    const duration = activeRoundConfig?.direct_time_seconds ?? 90;
    await updateQuizState({
      question_revealed: true,
      timer_duration: duration,
      timer_status: 'running',
      timer_started_at: serverNowIso(),
      timer_remaining_when_paused: duration,
    });
  };

  const handleCancelUnansweredQuestion = async () => {
    if (!activeQuestion || activeQuestion.status === 'completed') return;
    await supabase
      .from('questions')
      .update({ status: 'available' })
      .eq('id', activeQuestion.id);
    const duration = activeRoundConfig?.direct_time_seconds ?? 90;
    await updateQuizState({
      active_question_id: null,
      answering_house: null,
      original_house: null,
      question_type: 'Direct',
      question_revealed: false,
      answer_revealed: false,
      hint_used: false,
      passed_houses: [],
      timer_duration: duration,
      timer_status: 'idle',
      timer_started_at: null,
      timer_remaining_when_paused: null,
    });
    await onRefresh();
  };

  // --- Timer Controls ---
  const handlePauseTimer = async () => {
    const exactRemaining = computeExactRemainingSeconds(
      quizState,
      Date.now() + clockOffsetMs
    );
    await updateQuizState({
      timer_status: 'paused',
      timer_remaining_when_paused: exactRemaining,
      timer_started_at: null,
    });
  };

  const handleResumeTimer = async () => {
    const rem = quizState.timer_remaining_when_paused ?? quizState.timer_duration;
    await updateQuizState({
      timer_status: 'running',
      timer_started_at: serverNowIso(),
      timer_remaining_when_paused: rem,
    });
  };

  const handleResetTimer = async () => {
    await updateQuizState({
      timer_status: 'idle',
      timer_started_at: null,
      timer_remaining_when_paused: quizState.timer_duration,
    });
  };

  // --- Hint (Round 2) ---
  const handleActivateHint = async () => {
    if (quizState.current_round !== 2 || !quizState.question_revealed || quizState.hint_used) {
      return;
    }
    await updateQuizState({ hint_used: true });
  };

  // --- Answer Judgement ---
  const nextFeedbackNonce = () => (quizState.feedback_nonce ?? 0) + 1;

  const handleCorrect = async () => {
    if (!activeQuestion || !quizState.answering_house) return;
    setBusy(true);
    setActionError(null);
    const nonce = nextFeedbackNonce();
    try {
      // Audience responses never award marks to any house
      if (quizState.answering_house === 'Audience') {
        await supabase
          .from('questions')
          .update({ status: 'completed' })
          .eq('id', activeQuestion.id);
        await supabase
          .from('quiz_state')
          .update({
            timer_status: 'completed',
            timer_remaining_when_paused: 0,
            answer_revealed: true,
            feedback_type: 'correct',
            feedback_nonce: nonce,
          })
          .eq('id', 1);
        setWrongState(false);
        await onRefresh();
        return;
      }

      const eventType =
        quizState.current_round === 2 && quizState.hint_used
          ? 'hint'
          : quizState.question_type === 'Passed'
            ? 'passed'
            : 'direct';

      const { error } = await supabase.rpc('award_question_marks', {
        p_question_id: activeQuestion.id,
        p_house_name: quizState.answering_house,
        p_points: availableMarks,
        p_event_type: eventType,
      });
      if (error) throw error;
      await supabase
        .from('quiz_state')
        .update({
          answer_revealed: true,
          feedback_type: 'correct',
          feedback_nonce: nonce,
        })
        .eq('id', 1);
      setWrongState(false);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to award marks');
    } finally {
      setBusy(false);
    }
  };

  const handleWrong = async () => {
    if (!activeQuestion) return;
    const nonce = nextFeedbackNonce();

    // Audience or Round 2: ends the question immediately with 0 marks and reveals the answer
    if (quizState.answering_house === 'Audience' || quizState.current_round === 2) {
      await supabase
        .from('questions')
        .update({ status: 'completed' })
        .eq('id', activeQuestion.id);
      await updateQuizState({
        timer_status: 'completed',
        timer_remaining_when_paused: 0,
        answer_revealed: true,
        feedback_type: 'wrong',
        feedback_nonce: nonce,
      });
      await onRefresh();
      return;
    }

    // Rounds 1 & 3: unified Wrong action automatically advances to next eligible house (or closes & reveals answer)
    await handlePassQuestion(nonce);
  };

  const handlePassQuestion = async (feedbackNonceOverride?: number) => {
    if (
      !activeQuestion ||
      (quizState.current_round !== 1 && quizState.current_round !== 3) ||
      !quizState.answering_house
    ) {
      return;
    }

    const nonce = feedbackNonceOverride ?? nextFeedbackNonce();

    const nextHouse = getNextEligibleHouse(
      quizState.answering_house,
      quizState.original_house,
      quizState.passed_houses ?? []
    );

    if (!nextHouse || quizState.answering_house === 'Audience') {
      await handleCloseQuestion(nonce);
      return;
    }

    const updatedPassedHouses: HouseName[] = Array.from(
      new Set([...(quizState.passed_houses ?? []), quizState.answering_house])
    );

    // First house receiving a passed question gets passed_time_seconds (5s).
    // Subsequent houses have no fixed timer (immediate answer).
    const isFirstPass = updatedPassedHouses.length === 1;
    const passedSeconds = activeRoundConfig?.passed_time_seconds ?? 5;

    setWrongState(false);

    if (isFirstPass) {
      await updateQuizState({
        answering_house: nextHouse,
        question_type: 'Passed',
        passed_houses: updatedPassedHouses,
        timer_duration: passedSeconds,
        timer_status: 'running',
        timer_started_at: serverNowIso(),
        timer_remaining_when_paused: passedSeconds,
        feedback_type: 'wrong',
        feedback_nonce: nonce,
      });
    } else {
      await updateQuizState({
        answering_house: nextHouse,
        question_type: 'Passed',
        passed_houses: updatedPassedHouses,
        timer_duration: 0,
        timer_status: 'idle',
        timer_started_at: null,
        timer_remaining_when_paused: 0,
        feedback_type: 'wrong',
        feedback_nonce: nonce,
      });
    }
  };

  const handleCloseQuestion = async (feedbackNonceOverride?: number) => {
    if (!activeQuestion) return;
    setWrongState(false);
    const nonce = feedbackNonceOverride ?? nextFeedbackNonce();
    await supabase
      .from('questions')
      .update({ status: 'completed' })
      .eq('id', activeQuestion.id);
    await updateQuizState({
      timer_status: 'completed',
      timer_remaining_when_paused: 0,
      answer_revealed: true,
      feedback_type: 'wrong',
      feedback_nonce: nonce,
    });
    await onRefresh();
  };

  const handleClearStage = async () => {
    setWrongState(false);
    const nextRoundCfg = roundConfigs.find(
      (c) => c.round_number === quizState.current_round
    );

    await updateQuizState({
      active_question_id: null,
      answering_house: null,
      original_house: null,
      question_type: 'Direct',
      question_revealed: false,
      answer_revealed: false,
      hint_used: false,
      passed_houses: [],
      timer_duration: nextRoundCfg?.direct_time_seconds ?? 90,
      timer_status: 'idle',
      timer_started_at: null,
      timer_remaining_when_paused: null,
    });
  };

  const handleProceedToNextRound = async () => {
    if (quizState.current_round >= 4) return;
    if (!isCurrentRoundCompleted) {
      setActionError(
        `Complete all ${regularQuestions.length} regular questions in Round ${quizState.current_round} before moving to Round ${quizState.current_round + 1}. (${remainingRegularCount} remaining)`
      );
      return;
    }

    setWrongState(false);
    const nextRound = (quizState.current_round + 1) as 2 | 3 | 4;
    await updateQuizState({
      status: 'instructions',
      current_round: nextRound,
      instruction_step: (nextRound <= 3 ? nextRound : 3) as 1 | 2 | 3,
      active_question_id: null,
      question_revealed: false,
      answer_revealed: false,
      hint_used: false,
      passed_houses: [],
      timer_status: 'idle',
      timer_started_at: null,
      timer_remaining_when_paused: null,
    });
  };

  // --- Rapid Fire Handlers ---
  const handleStartRapidFireTimer = async () => {
    const duration = activeRoundConfig?.rapid_fire_time_seconds ?? 60;
    await updateQuizState({
      timer_duration: duration,
      timer_status: 'running',
      timer_started_at: serverNowIso(),
      timer_remaining_when_paused: duration,
      rapid_fire_marks_entered: false,
    });
  };

  const handleFinishRapidFireTimer = async () => {
    await updateQuizState({
      timer_status: 'completed',
      timer_started_at: null,
      timer_remaining_when_paused: 0,
    });
  };

  const handleSubmitRapidFireMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizState.rapid_fire_house) return;
    const pts = Math.max(0, Number(rapidFireMarksInput) || 0);
    setBusy(true);
    setActionError(null);
    try {
      const { error } = await supabase.rpc('award_rapid_fire_marks', {
        p_house_name: quizState.rapid_fire_house,
        p_points: pts,
      });
      if (error) throw error;
      setRapidFireMarksInput('0');
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save Rapid Fire marks');
    } finally {
      setBusy(false);
    }
  };

  const handleNextRapidFireHouse = async () => {
    const currentIdx = quizState.rapid_fire_house
      ? HOUSE_SEQUENCE.indexOf(quizState.rapid_fire_house)
      : -1;
    const nextIdx = currentIdx + 1;
    if (nextIdx >= HOUSE_SEQUENCE.length) {
      await updateQuizState({ status: 'completed', timer_status: 'idle' });
      return;
    }
    const duration = activeRoundConfig?.rapid_fire_time_seconds ?? 60;
    await updateQuizState({
      rapid_fire_house: HOUSE_SEQUENCE[nextIdx],
      rapid_fire_marks_entered: false,
      timer_duration: duration,
      timer_status: 'idle',
      timer_started_at: null,
      timer_remaining_when_paused: duration,
    });
  };

  const handleEndQuiz = async () => {
    if (!window.confirm('End the quiz and display final standings?')) return;
    await updateQuizState({
      status: 'completed',
      timer_status: 'idle',
      timer_started_at: null,
    });
  };

  const handleResetCompetition = async () => {
    if (
      !window.confirm(
        'Reset ALL house scores to 0 and mark all questions as available to start the quiz again?'
      )
    ) {
      return;
    }
    setBusy(true);
    setActionError(null);
    const { error } = await supabase.rpc('reset_quiz_competition');
    if (error) setActionError(error.message);
    await onRefresh();
    setBusy(false);
  };

  const handleManualAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustHouse) return;
    setBusy(true);
    const { error } = await supabase.rpc('adjust_house_score', {
      p_house_name: adjustHouse,
      p_delta: Number(adjustDelta) || 0,
      p_note: 'Admin manual scoreboard adjustment',
    });
    if (error) setActionError(error.message);
    setAdjustHouse(null);
    setAdjustDelta('0');
    await onRefresh();
    setBusy(false);
  };

  // =========================================================================
  // RENDER: ROUND 4 RAPID FIRE (Strict timer-only screen while timer runs!)
  // =========================================================================
  if (quizState.status === 'rapid_fire') {
    const isTimerActive = quizState.timer_status === 'running';
    const rapidCfg = roundConfigs.find((c) => c.round_number === 4);

    if (isTimerActive) {
      return (
        <div className="flex min-h-[75vh] flex-col items-center justify-center rounded-3xl border border-slate-800 bg-slate-900 p-12 text-center">
          <div
            className={`font-mono text-[10rem] font-black leading-none tracking-tight ${
              remainingSeconds <= 10 ? 'text-red-400' : 'text-white'
            }`}
          >
            {formatTimer(remainingSeconds)}
          </div>
          <div className="mt-10 flex items-center gap-4">
            <button
              onClick={handlePauseTimer}
              disabled={busy}
              className="flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              <Pause className="h-4 w-4" /> Pause Timer
            </button>
            <button
              onClick={handleFinishRapidFireTimer}
              disabled={busy}
              className="flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white hover:bg-red-500"
            >
              <Flag className="h-4 w-4" /> Finish Timer
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-2xl space-y-6 rounded-3xl border border-slate-800 bg-slate-900 p-8">
        {actionError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
            {actionError}
          </div>
        )}

        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <span className="rounded-full bg-rose-500/20 px-3 py-1 text-xs font-semibold uppercase text-rose-300">
              Round 4 — Rapid Fire
            </span>
            <h2 className="mt-2 text-2xl font-bold text-white">
              Current House: {quizState.rapid_fire_house ?? 'Bheesma'}
            </h2>
            <p className="text-xs text-slate-400">
              {rapidCfg?.rapid_fire_questions_per_house ?? 10} questions •{' '}
              {rapidCfg?.rapid_fire_time_seconds ?? 60}s •{' '}
              {rapidCfg?.rapid_fire_marks_per_correct ?? 10} marks per correct answer
            </p>
          </div>
          <div className="font-mono text-4xl font-black text-white">
            {formatTimer(remainingSeconds)}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {quizState.timer_status === 'paused' ? (
            <button
              onClick={handleResumeTimer}
              disabled={busy}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500"
            >
              <Play className="h-4 w-4" /> Resume Timer
            </button>
          ) : (
            <button
              onClick={handleStartRapidFireTimer}
              disabled={busy}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-500"
            >
              <Play className="h-4 w-4" /> Start Rapid Fire Timer
            </button>
          )}
        </div>

        {/* Manual Marks Entry after timer finishes or pauses */}
        <form
          onSubmit={handleSubmitRapidFireMarks}
          className="rounded-2xl border border-slate-800 bg-slate-950/60 p-5"
        >
          <h3 className="text-sm font-semibold text-slate-200">
            Enter Rapid Fire Marks for {quizState.rapid_fire_house}
          </h3>
          <div className="mt-3 flex items-center gap-3">
            <input
              type="number"
              min={0}
              value={rapidFireMarksInput}
              onChange={(e) => setRapidFireMarksInput(e.target.value)}
              className="w-36 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-lg font-bold text-white"
            />
            <button
              type="submit"
              disabled={busy || quizState.rapid_fire_marks_entered}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {quizState.rapid_fire_marks_entered ? 'Marks Saved' : 'Award Marks'}
            </button>
          </div>
        </form>

        <div className="flex items-center justify-between pt-2">
          <button
            onClick={handleNextRapidFireHouse}
            disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-slate-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-600"
          >
            Next House <ChevronRight className="h-4 w-4" />
          </button>

          <button
            onClick={handleEndQuiz}
            disabled={busy}
            className="rounded-xl bg-rose-600/20 px-4 py-2.5 text-sm font-semibold text-rose-300 hover:bg-rose-600/30"
          >
            End Quiz
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: NOT STARTED
  // =========================================================================
  if (quizState.status === 'not_started') {
    return (
      <div className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center">
        {actionError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
            {actionError}
          </div>
        )}
        <Sparkles className="mx-auto h-12 w-12 text-blue-400" />
        <h2 className="text-3xl font-bold text-white">Ready to Start the Competition</h2>
        <p className="text-sm text-slate-400">
          {questions.length} total questions uploaded •{' '}
          {questions.filter((q) => q.reviewed).length} reviewed • {unreviewedCount} pending review
        </p>
        <div className="flex justify-center gap-4 pt-2">
          <button
            onClick={handleStartQuiz}
            disabled={busy || unreviewedCount > 0 || questions.length === 0}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-8 py-3.5 text-base font-bold text-white shadow-lg transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-5 w-5" /> Start Quiz (Show Rules)
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: 4 RESERVED INTRODUCTORY PAGES BEFORE QUIZ
  // =========================================================================
  if (quizState.status === 'intro') {
    const page = (quizState.intro_page ?? 1) as 1 | 2 | 3 | 4;
    const images = Array.isArray(quizState.intro_images) ? quizState.intro_images : [];
    const currentImage = images[page - 1] || '';

    return (
      <div className="mx-auto max-w-5xl space-y-6 rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-slate-900 via-indigo-950/30 to-slate-900 p-8 shadow-2xl">
        {actionError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
            {actionError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <span className="rounded-full bg-indigo-500/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-indigo-300">
              Introductory Page {page} of 4
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-white">
              Reserved Intro Screen #{page}
            </h2>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500">
            <Upload className="h-4 w-4" />
            {uploadingIntro ? 'Uploading...' : currentImage ? 'Replace Image' : 'Upload Image'}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleIntroImageUpload(page - 1, e)}
              disabled={uploadingIntro}
              className="hidden"
            />
          </label>
        </div>

        <div className="flex min-h-[380px] items-center justify-center rounded-2xl border-2 border-dashed border-slate-700 bg-slate-950/70 p-4">
          {currentImage ? (
            <img
              src={currentImage}
              alt={`Intro Page ${page}`}
              className="max-h-[420px] w-full rounded-xl object-contain"
            />
          ) : (
            <div className="text-center">
              <div className="text-lg font-bold text-slate-300">
                Introductory Screen {page} Placeholder
              </div>
              <p className="mt-1 text-sm text-slate-500">
                No image uploaded yet. Use &ldquo;Upload Image&rdquo; above when ready.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 pt-4">
          <button
            onClick={() =>
              updateQuizState({ intro_page: Math.max(1, page - 1) as 1 | 2 | 3 | 4 })
            }
            disabled={busy || page === 1}
            className="flex items-center gap-2 rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" /> Previous
          </button>

          <div className="flex items-center gap-2">
            {([1, 2, 3, 4] as const).map((p) => (
              <button
                key={p}
                onClick={() => updateQuizState({ intro_page: p })}
                className={`h-2.5 w-8 rounded-full transition ${
                  page === p ? 'bg-indigo-500' : 'bg-slate-700 hover:bg-slate-600'
                }`}
                title={`Intro Page ${p}`}
              />
            ))}
          </div>

          {page < 4 ? (
            <button
              onClick={() =>
                updateQuizState({ intro_page: (page + 1) as 1 | 2 | 3 | 4 })
              }
              disabled={busy}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-indigo-500"
            >
              Next <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={handleBeginQuizFromIntro}
              disabled={busy}
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg hover:bg-emerald-500"
            >
              Begin Quiz <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: INSTRUCTIONS SCREEN (Per Round Before Each Round Starts — Rules Image)
  // =========================================================================
  if (quizState.status === 'instructions') {
    const stepCfg = roundConfigs.find((c) => c.round_number === quizState.current_round);
    const rulesImg = quizState.rules_images?.[quizState.current_round - 1] || null;
    return (
      <div className="mx-auto max-w-5xl space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex justify-end">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500">
            <Upload className="h-4 w-4" />
            {uploadingRules
              ? 'Uploading...'
              : rulesImg
                ? `Replace Round ${quizState.current_round} Rules Image`
                : `Upload Round ${quizState.current_round} Rules Image`}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleRulesUploadInline(quizState.current_round, e)}
              disabled={uploadingRules}
              className="hidden"
            />
          </label>
        </div>
        <RoundRulesCard
          roundNumber={quizState.current_round}
          config={stepCfg}
          rulesImageUrl={rulesImg}
        />
        <div className="flex justify-between border-t border-slate-800 pt-4">
          <button
            onClick={handleResetCompetition}
            disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" /> Reset Quiz
          </button>
          <button
            onClick={handleNextInstruction}
            disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white hover:bg-blue-500"
          >
            {quizState.current_round === 4
              ? 'Start Round 4 (Rapid Fire)'
              : `Start Round ${quizState.current_round}`}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: COMPLETED
  // =========================================================================
  if (quizState.status === 'completed') {
    const sorted = [...houses].sort((a, b) => b.score - a.score);
    return (
      <div className="mx-auto max-w-3xl space-y-6 rounded-3xl border border-slate-800 bg-slate-900 p-8">
        {actionError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
            {actionError}
          </div>
        )}
        <div className="text-center">
          <Trophy className="mx-auto h-12 w-12 text-amber-400" />
          <h2 className="mt-3 text-3xl font-bold text-white">Competition Completed</h2>
          <p className="mt-1 text-sm text-slate-400">
            Reset all scores to 0 and restore all questions to start a new quiz.
          </p>
        </div>
        <div className="space-y-2">
          {sorted.map((h, idx) => (
            <div
              key={h.name}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-5 py-3"
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-slate-400">#{idx + 1}</span>
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: HOUSE_COLORS[h.name] ?? h.color_hex }}
                />
                <span className="font-bold text-white">{h.name}</span>
              </div>
              <span className="text-xl font-black text-emerald-400">{h.score} pts</span>
            </div>
          ))}
        </div>
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={handleResetCompetition}
            disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-blue-500 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" /> Reset Scores &amp; Start Quiz Again
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER: ACTIVE ROUNDS 1, 2, 3
  // =========================================================================
  return (
    <div className="space-y-5">
      {actionError && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">
          {actionError}
        </div>
      )}

      {/* Two-Row Six-House Scorecards (Full House Colors) + Independent Audience Block */}
      <HouseScoreboardSection
        houses={houses}
        selectedHouse={quizState.original_house}
        answeringHouse={quizState.answering_house}
        hasActiveQuestion={hasActiveQuestion}
        compact
        onAdjustScore={(name) => {
          setAdjustHouse(name);
          setAdjustDelta('0');
        }}
        onSelectHouseCard={(name) => {
          if (!quizState.question_revealed && !activeQuestion?.is_backup) {
            void updateQuizState({ original_house: name });
          }
        }}
        onToggleAudience={() => {
          if (!quizState.question_revealed && !activeQuestion?.is_backup) {
            void updateQuizState({
              answering_house: isAudienceMode ? null : 'Audience',
            });
          }
        }}
      />

      {/* Round Navigation Bar (Sequential Round-Wise Progression) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {([1, 2, 3, 4] as const).map((r) => {
            const isCurrent = quizState.current_round === r;
            const isPast = r < quizState.current_round;
            return (
              <span
                key={r}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  isCurrent
                    ? 'bg-blue-600 text-white'
                    : isPast
                      ? 'bg-emerald-600/20 text-emerald-300'
                      : 'bg-slate-800/70 text-slate-500'
                }`}
              >
                {r === 4 ? 'Round 4 (Rapid Fire)' : `Round ${r}`}
              </span>
            );
          })}

          {quizState.current_round < 4 && (
            <button
              onClick={handleProceedToNextRound}
              disabled={busy || !isCurrentRoundCompleted}
              title={
                isCurrentRoundCompleted
                  ? `Show Round ${quizState.current_round + 1} Rules`
                  : `Complete all regular questions in Round ${quizState.current_round} first (${remainingRegularCount} remaining)`
              }
              className={`ml-2 flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                isCurrentRoundCompleted
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'cursor-not-allowed bg-slate-800 text-slate-400 opacity-60'
              }`}
            >
              Proceed to Round {quizState.current_round + 1} Rules
              {!isCurrentRoundCompleted && ` (${remainingRegularCount} left)`}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetCompetition}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-amber-600/20 hover:text-amber-300"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Quiz
          </button>
          <button
            onClick={handleEndQuiz}
            disabled={busy}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-red-600/20 hover:text-red-300"
          >
            End Quiz
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace: Control Stage (Left) + Question Palette (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left/Center Control Stage */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 lg:col-span-8">
          {/* Status Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                Round {quizState.current_round}: {activeRoundConfig?.name}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                {/* Selecting House (tracked independently from Answering House) */}
                {!activeQuestion?.is_backup && (
                  <label className="text-xs text-slate-400">
                    Selected By:
                    <select
                      value={quizState.original_house ?? ''}
                      disabled={busy || quizState.question_revealed}
                      onChange={(e) => {
                        const val = (e.target.value || null) as HouseName | null;
                        void updateQuizState({ original_house: val });
                      }}
                      className="ml-2 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="">-- Select House --</option>
                      {HOUSE_SEQUENCE.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="text-xs text-slate-400">
                  Answering House:
                  <select
                    value={quizState.answering_house ?? ''}
                    disabled={
                      busy ||
                      quizState.question_revealed ||
                      Boolean(activeQuestion?.is_backup)
                    }
                    onChange={(e) => {
                      const val = (e.target.value || null) as AnsweringTarget | null;
                      void updateQuizState({
                        answering_house: val,
                        original_house:
                          !quizState.original_house &&
                          val &&
                          val !== 'Audience' &&
                          quizState.question_type === 'Direct'
                            ? val
                            : quizState.original_house,
                      });
                    }}
                    className="ml-2 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">-- Select Answering House --</option>
                    {HOUSE_SEQUENCE.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                    <option value="Audience">Audience (No Marks)</option>
                  </select>
                </label>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    isAudienceMode
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : quizState.question_type === 'Passed'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {isAudienceMode ? 'Audience' : quizState.question_type}
                </span>

                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                  +{availableMarks} Marks
                </span>
              </div>
            </div>

            {/* Timer Box + Sound Toggle + Next Question Directly Below Timer */}
            <div className="flex flex-col items-stretch gap-2">
              <div className="flex items-center gap-3 rounded-2xl border border-indigo-500/30 bg-slate-950 px-4 py-2.5 shadow-inner">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {quizState.timer_duration === 0 && quizState.question_type === 'Passed'
                      ? 'Immediate'
                      : quizState.timer_status}
                  </div>
                  <div
                    className={`font-mono text-4xl font-black ${
                      isExpired
                        ? 'text-red-400'
                        : remainingSeconds <= 5 && quizState.timer_status === 'running'
                          ? 'text-amber-300'
                          : 'text-white'
                    }`}
                  >
                    {quizState.timer_duration === 0 && quizState.question_type === 'Passed'
                      ? '--:--'
                      : formatTimer(remainingSeconds)}
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  {quizState.timer_status === 'running' ? (
                    <button
                      onClick={handlePauseTimer}
                      disabled={busy}
                      className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
                    >
                      <Pause className="inline h-3.5 w-3.5" /> Pause
                    </button>
                  ) : (
                    <button
                      onClick={handleResumeTimer}
                      disabled={busy || !quizState.question_revealed}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-40"
                    >
                      <Play className="inline h-3.5 w-3.5" /> Resume
                    </button>
                  )}
                  <button
                    onClick={handleResetTimer}
                    disabled={busy || !quizState.question_revealed}
                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700 disabled:opacity-40"
                  >
                    Reset
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  className={`rounded-xl p-2 transition ${
                    soundEnabled
                      ? 'bg-indigo-600/25 text-indigo-300 hover:bg-indigo-600/40'
                      : 'bg-slate-800 text-slate-500 hover:text-slate-300'
                  }`}
                  title={soundEnabled ? 'Timer Sound: ON' : 'Timer Sound: OFF'}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Next Question button directly below the timer (disabled until result recorded) */}
              <button
                onClick={handleClearStage}
                disabled={busy || !isResultRecorded}
                title={
                  isResultRecorded
                    ? 'Move to the next question'
                    : 'Record Correct or Wrong before moving to the next question'
                }
                className={`flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  isResultRecorded
                    ? 'bg-blue-600 text-white shadow-md hover:bg-blue-500'
                    : 'cursor-not-allowed bg-slate-800/80 text-slate-500'
                }`}
              >
                Next Question <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Active Question Stage */}
          {!activeQuestion ? (
            <div className="rounded-xl border border-dashed border-slate-800 py-16 text-center text-sm text-slate-400">
              Select a question number from the Question Palette on the right.
            </div>
          ) : (
            <div className="relative space-y-4 overflow-hidden rounded-2xl">
              <ResultSweepOverlay
                feedbackType={quizState.feedback_type}
                feedbackNonce={quizState.feedback_nonce}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-slate-800 px-3 py-1 text-sm font-bold text-white">
                    Question #{activeQuestion.question_number}
                  </span>
                  {activeQuestion.is_backup && (
                    <span className="rounded-lg bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-300">
                      Audience Block Question
                    </span>
                  )}
                  {quizState.question_revealed && (
                    <span className="rounded-lg bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-300">
                      {activeQuestion.subject}
                    </span>
                  )}
                  {quizState.hint_used && (
                    <span className="rounded-lg bg-purple-500/20 px-3 py-1 text-xs font-semibold text-purple-300">
                      Hint Active
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {activeQuestion.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={handleCancelUnansweredQuestion}
                      disabled={busy}
                      className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-700"
                    >
                      Reset Selection
                    </button>
                  )}

                  {!quizState.question_revealed && (
                    <button
                      onClick={handleRevealQuestion}
                      disabled={
                        busy || (!activeQuestion.is_backup && !quizState.answering_house)
                      }
                      className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Eye className="h-4 w-4" /> Reveal Question &amp; Start Timer
                    </button>
                  )}
                </div>
              </div>

              {quizState.question_revealed ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <div className="mb-1.5 text-xs font-semibold uppercase text-slate-400">
                      {quizState.hint_used ? 'Hint Image (2 Options)' : 'Question Image'}
                    </div>
                    <img
                      src={
                        quizState.hint_used && activeQuestion.hint_image_url
                          ? activeQuestion.hint_image_url
                          : activeQuestion.question_image_url
                      }
                      alt="Question"
                      className="max-h-72 w-full rounded object-contain"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase text-emerald-400">
                        Answer Image (Admin View)
                      </span>
                      <button
                        onClick={() =>
                          updateQuizState({ answer_revealed: !quizState.answer_revealed })
                        }
                        disabled={busy}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          quizState.answer_revealed
                            ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                            : 'bg-blue-600 text-white hover:bg-blue-500'
                        }`}
                      >
                        {quizState.answer_revealed
                          ? 'Revealed to User (Hide)'
                          : 'Reveal Answer to User'}
                      </button>
                    </div>
                    {activeQuestion.answer_image_url ? (
                      <img
                        src={activeQuestion.answer_image_url}
                        alt="Answer"
                        className="max-h-72 w-full rounded object-contain"
                      />
                    ) : (
                      <div className="flex h-48 items-center justify-center text-xs text-slate-500">
                        No answer image uploaded for this question
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 py-12 text-center text-sm text-slate-300">
                  {activeQuestion.is_backup ? (
                    <>
                      Audience question #{activeQuestion.question_number} ready (Audience Turn).
                      Click <strong className="text-white">Reveal Question</strong> to start.
                    </>
                  ) : !quizState.answering_house ? (
                    <span className="text-base font-bold text-amber-300">
                      Select the Answering House to reveal the question.
                    </span>
                  ) : (
                    <>
                      Question #{activeQuestion.question_number} ready for{' '}
                      <strong className="text-white">{quizState.answering_house}</strong>. Click{' '}
                      <strong className="text-white">Reveal Question</strong> when ready.
                    </>
                  )}
                </div>
              )}

              {/* Unified Judgement Action Bar (No separate Pass button) */}
              {quizState.question_revealed && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={handleCorrect}
                      disabled={busy || activeQuestion.status === 'completed'}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-emerald-500 disabled:opacity-40"
                    >
                      <Check className="h-4 w-4" />{' '}
                      {isAudienceMode
                        ? 'Audience Correct (0 Marks)'
                        : `Correct (+${availableMarks})`}
                    </button>

                    <button
                      onClick={handleWrong}
                      disabled={busy || activeQuestion.status === 'completed'}
                      className="flex items-center gap-1.5 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-red-500 disabled:opacity-40"
                    >
                      <X className="h-4 w-4" />{' '}
                      {isAudienceMode || quizState.current_round === 2
                        ? 'Wrong (0 Marks)'
                        : nextEligibleHouse
                          ? `Wrong (Pass to ${nextEligibleHouse})`
                          : 'Wrong (Close & Reveal Answer)'}
                    </button>

                    {quizState.current_round === 2 && !quizState.hint_used && (
                      <button
                        onClick={handleActivateHint}
                        disabled={busy || activeQuestion.status === 'completed'}
                        className="flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-40"
                      >
                        <HelpCircle className="h-4 w-4" /> Use Hint (50:50)
                      </button>
                    )}
                  </div>

                  {isResultRecorded ? (
                    <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                      Result Recorded — Click &ldquo;Next Question&rdquo; below timer
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
                      Record Correct or Wrong to unlock Next Question
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Side: Separated M – Maths and S – Science Question Palette */}
        <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Question Palette (Round {quizState.current_round})
            </h3>
            {hasActiveQuestion && (
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                {isResultRecorded ? 'Click Next Question to unlock' : 'Answer current Q first'}
              </span>
            )}
          </div>

          {/* M – Maths Block */}
          <div className="rounded-2xl border border-blue-500/30 bg-blue-950/25 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-300">
                M – Maths
              </span>
              <span className="text-[11px] font-semibold text-blue-400">
                {mathsRegularRemaining} remaining
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {mathsRegularQuestions.map((q) => {
                const isActive = quizState.active_question_id === q.id;
                const isDone = q.status === 'completed';
                const disabled = busy || isDone || hasActiveQuestion;
                return (
                  <button
                    key={q.id}
                    onClick={() => handleSelectQuestion(q)}
                    disabled={disabled}
                    className={`rounded-xl py-2.5 text-sm font-bold transition ${
                      isActive
                        ? 'bg-blue-600 text-white ring-2 ring-blue-300'
                        : isDone
                          ? 'cursor-not-allowed border border-emerald-700/40 bg-emerald-950/60 text-emerald-400/70 line-through'
                          : hasActiveQuestion
                            ? 'cursor-not-allowed border border-slate-800 bg-slate-900/60 text-slate-500'
                            : 'border border-slate-700 bg-slate-800 text-slate-100 hover:border-blue-400 hover:bg-slate-700'
                    }`}
                  >
                    {q.question_number}
                  </button>
                );
              })}
            </div>
          </div>

          {/* S – Science Block (Locked until Maths is complete) */}
          <div className="rounded-2xl border border-teal-500/30 bg-slate-950/40 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-teal-300">
                S – Science
                {isScienceLocked && <Lock className="h-3.5 w-3.5 text-amber-400" />}
              </span>
              <span className="text-[11px] font-semibold text-teal-400">
                {isScienceLocked
                  ? `Locked (${mathsRegularRemaining} Maths left)`
                  : 'Unlocked'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {scienceRegularQuestions.map((q) => {
                const isActive = quizState.active_question_id === q.id;
                const isDone = q.status === 'completed';
                const disabled =
                  busy ||
                  isDone ||
                  isScienceLocked ||
                  hasActiveQuestion;
                return (
                  <button
                    key={q.id}
                    onClick={() => handleSelectQuestion(q)}
                    disabled={disabled}
                    className={`rounded-xl py-2.5 text-sm font-bold transition ${
                      isActive
                        ? 'bg-blue-600 text-white ring-2 ring-blue-300'
                        : isDone
                          ? 'cursor-not-allowed border border-emerald-700/40 bg-emerald-950/60 text-emerald-400/70 line-through'
                          : isScienceLocked || hasActiveQuestion
                            ? 'cursor-not-allowed border border-slate-800 bg-slate-900/60 text-slate-600'
                            : 'border border-slate-700 bg-slate-800 text-slate-100 hover:border-teal-400 hover:bg-slate-700'
                    }`}
                  >
                    {q.question_number}
                  </button>
                );
              })}
            </div>
          </div>

          {backupQuestions.length > 0 && (
            <div className="border-t border-slate-800 pt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-purple-300">
                Audience / Backup
              </div>
              <div className="grid grid-cols-4 gap-2">
                {backupQuestions.map((q) => {
                  const isActive = quizState.active_question_id === q.id;
                  const isDone = q.status === 'completed';
                  const disabled = busy || isDone || hasActiveQuestion;
                  return (
                    <button
                      key={q.id}
                      onClick={() => handleSelectQuestion(q)}
                      disabled={disabled}
                      className={`rounded-xl py-2.5 text-sm font-bold transition ${
                        isActive
                          ? 'bg-purple-600 text-white ring-2 ring-purple-300'
                          : isDone
                            ? 'cursor-not-allowed bg-emerald-900/30 text-emerald-500/60 line-through'
                            : hasActiveQuestion
                              ? 'cursor-not-allowed bg-slate-800/50 text-slate-500'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {q.question_number}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Manual Score Adjustment Modal */}
      {adjustHouse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleManualAdjust}
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6"
          >
            <h3 className="text-lg font-bold text-white">
              Adjust Score: {adjustHouse}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Enter positive or negative delta (e.g. +10 or -10).
            </p>
            <input
              type="number"
              value={adjustDelta}
              onChange={(e) => setAdjustDelta(e.target.value)}
              className="mt-4 w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-lg font-bold text-white"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustHouse(null)}
                className="rounded-xl bg-slate-800 px-4 py-2 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white"
              >
                Apply
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
