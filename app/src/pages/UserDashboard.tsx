import { useEffect, useState } from 'react';
import { Award, Clock, Lock, Trophy, Users, Volume2, Wifi, WifiOff } from 'lucide-react';
import { RoundRulesCard } from '../components/RoundRulesContent';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import { useQuizSync } from '../hooks/useQuizSync';
import { useSynchronizedTimer } from '../hooks/useSynchronizedTimer';
import { useTimerBgm } from '../hooks/useTimerBgm';
import { formatTimer, getAvailableMarks } from '../lib/quizLogic';
import { HOUSE_COLORS } from '../types/quiz';

export function UserDashboard() {
  const {
    quizState,
    houses,
    roundConfigs,
    questions,
    activeQuestion,
    activeRoundConfig,
    loading,
    connectionStatus,
    clockOffsetMs,
  } = useQuizSync({ isAdmin: false });

  const { remainingSeconds, isExpired } = useSynchronizedTimer(quizState, clockOffsetMs);
  const { audioBlocked, unlockAudio } = useTimerBgm({
    timerStatus: quizState?.timer_status,
    remainingSeconds,
    activeQuestionId: quizState?.active_question_id,
    enabled: true,
  });
  const [imageError, setImageError] = useState(false);

  const activeImageUrl =
    quizState?.hint_used && activeQuestion?.hint_image_url
      ? activeQuestion.hint_image_url
      : activeQuestion?.question_image_url;

  useEffect(() => {
    setImageError(false);
  }, [activeImageUrl]);

  if (connectionStatus === 'unconfigured') {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-950 p-8 text-center text-slate-200">
        <h1 className="text-3xl font-bold text-white">
          Inter-House Maths &amp; Science Quiz
        </h1>
        <p className="mt-3 max-w-lg text-slate-400">
          Supabase connection is not configured yet. Add{' '}
          <code className="rounded bg-slate-800 px-2 py-0.5 text-blue-300">
            VITE_SUPABASE_URL
          </code>{' '}
          and{' '}
          <code className="rounded bg-slate-800 px-2 py-0.5 text-blue-300">
            VITE_SUPABASE_ANON_KEY
          </code>{' '}
          to <code className="rounded bg-slate-800 px-2 py-0.5">app/.env</code> to connect
          the live display.
        </p>
      </div>
    );
  }

  if (loading || !quizState) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-950 text-xl font-medium text-slate-300">
        Connecting to Live Quiz Display...
      </div>
    );
  }

  // =========================================================================
  // ROUND 4: RAPID FIRE — STRICTLY ONLY HOUSE NAME & TIMER
  // =========================================================================
  if (quizState.status === 'rapid_fire') {
    const activeHouse = houses.find((h) => h.name === quizState.rapid_fire_house);
    const isCompleted =
      quizState.timer_status === 'completed' ||
      (quizState.timer_status === 'running' && remainingSeconds <= 0);

    return (
      <div className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-slate-950 px-8 text-white">
        <div className="absolute right-6 top-6 flex items-center gap-3">
          <ThemeSwitcher compact />
          <SchoolLogoBadge url={quizState.school_logo_url} />
        </div>
        <div
          className="mb-6 rounded-full border px-8 py-3 text-2xl font-bold uppercase tracking-widest"
          style={{
            borderColor:
              (quizState.rapid_fire_house && HOUSE_COLORS[quizState.rapid_fire_house]) ??
              activeHouse?.color_hex ??
              '#3b82f6',
            backgroundColor: `${
              (quizState.rapid_fire_house && HOUSE_COLORS[quizState.rapid_fire_house]) ??
              activeHouse?.color_hex ??
              '#3b82f6'
            }22`,
          }}
        >
          {quizState.rapid_fire_house ?? 'Waiting...'}
        </div>

        <div
          className={`font-mono text-[14rem] font-black leading-none tracking-tight ${
            isCompleted
              ? 'text-red-500'
              : remainingSeconds <= 10 && quizState.timer_status === 'running'
                ? 'text-amber-400'
                : 'text-white'
          }`}
        >
          {formatTimer(remainingSeconds)}
        </div>

        {isCompleted && (
          <div className="mt-6 rounded-2xl bg-red-500/20 px-8 py-3 text-3xl font-extrabold uppercase tracking-widest text-red-300">
            Time Completed
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // NOT STARTED
  // =========================================================================
  if (quizState.status === 'not_started') {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950/40 to-slate-950 p-10 text-white">
        <div className="flex w-full items-center justify-between">
          <span className="text-sm font-bold uppercase tracking-widest text-blue-400">
            Inter-House Academic Competition
          </span>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <ConnectionBadge status={connectionStatus} />
            <SchoolLogoBadge url={quizState.school_logo_url} />
          </div>
        </div>

        <div className="max-w-4xl text-center">
          <h1 className="text-6xl font-black tracking-tight text-white">
            Maths &amp; Science Quiz
          </h1>
          <p className="mt-4 text-xl text-slate-300">
            Waiting for the Quiz Administrator to start the competition...
          </p>

          <div className="mt-10 grid grid-cols-3 gap-4 sm:grid-cols-6">
            {houses.map((h) => (
              <div
                key={h.name}
                className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 text-center"
              >
                <div
                  className="mx-auto mb-2 h-3 w-10 rounded-full"
                  style={{ backgroundColor: HOUSE_COLORS[h.name] ?? h.color_hex }}
                />
                <div className="text-base font-bold text-white">{h.name}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-sm text-slate-500">Live Synchronized Display</div>
      </div>
    );
  }

  // =========================================================================
  // 4 RESERVED INTRODUCTORY PAGES BEFORE QUIZ
  // =========================================================================
  if (quizState.status === 'intro') {
    const page = (quizState.intro_page ?? 1) as 1 | 2 | 3 | 4;
    const images = Array.isArray(quizState.intro_images) ? quizState.intro_images : [];
    const currentImage = images[page - 1] || '';

    return (
      <div className="flex h-screen w-screen flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950/40 to-slate-950 p-8 text-white">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-indigo-500/20 px-4 py-1.5 text-sm font-bold uppercase tracking-widest text-indigo-300">
            Welcome • Page {page} of 4
          </span>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <ConnectionBadge status={connectionStatus} />
            <SchoolLogoBadge url={quizState.school_logo_url} />
          </div>
        </div>

        <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 items-center justify-center py-6">
          {currentImage ? (
            <img
              src={currentImage}
              alt={`Intro Page ${page}`}
              className="h-full max-h-full w-full max-w-full rounded-3xl object-contain shadow-2xl"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-3xl border-2 border-dashed border-slate-700 bg-slate-900/60 p-12 text-center">
              <div>
                <div className="text-4xl font-black text-slate-300">
                  Introductory Screen {page}
                </div>
                <p className="mt-3 text-lg text-slate-500">
                  Inter-House Maths &amp; Science Quiz
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="text-center text-sm text-slate-400">
          Page {page} of 4 • Controlled by Quiz Administrator
        </div>
      </div>
    );
  }

  // =========================================================================
  // INSTRUCTIONS SCREEN (PER ROUND BEFORE EACH ROUND STARTS)
  // =========================================================================
  if (quizState.status === 'instructions') {
    const stepCfg = roundConfigs.find((c) => c.round_number === quizState.current_round);
    return (
      <div className="flex h-screen w-screen flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950/35 to-slate-950 p-10 text-white">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold uppercase tracking-widest text-blue-400">
            Round {quizState.current_round} Rules &amp; Instructions
          </span>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <ConnectionBadge status={connectionStatus} />
            <SchoolLogoBadge url={quizState.school_logo_url} />
          </div>
        </div>

        <div className="mx-auto w-full max-w-6xl rounded-3xl border border-slate-800 bg-slate-900/90 p-10 shadow-2xl">
          <RoundRulesCard roundNumber={quizState.current_round} config={stepCfg} />
        </div>

        <div className="text-center text-sm text-slate-500">
          Round {quizState.current_round} of 4 • Controlled by Quiz Administrator
        </div>
      </div>
    );
  }

  // =========================================================================
  // QUIZ COMPLETED
  // =========================================================================
  if (quizState.status === 'completed') {
    const sorted = [...houses].sort((a, b) => b.score - a.score);
    return (
      <div className="flex h-screen w-screen flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-10 text-white">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold uppercase tracking-widest text-amber-400">
            Final Results
          </span>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <ConnectionBadge status={connectionStatus} />
            <SchoolLogoBadge url={quizState.school_logo_url} />
          </div>
        </div>

        <div className="mx-auto w-full max-w-4xl">
          <div className="mb-8 text-center">
            <Trophy className="mx-auto h-16 w-16 text-amber-400" />
            <h1 className="mt-3 text-5xl font-black text-white">Final Standings</h1>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {sorted.map((h, idx) => (
              <div
                key={h.name}
                className={`flex items-center justify-between rounded-2xl border px-6 py-4 ${
                  idx === 0
                    ? 'border-amber-400/60 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/80'
                }`}
              >
                <div className="flex items-center gap-4">
                  <span className="w-8 text-2xl font-black text-slate-400">
                    #{idx + 1}
                  </span>
                  <span
                    className="h-4 w-4 rounded-full"
                    style={{ backgroundColor: HOUSE_COLORS[h.name] ?? h.color_hex }}
                  />
                  <span className="text-2xl font-bold text-white">{h.name}</span>
                </div>
                <span className="text-3xl font-black text-emerald-400">
                  {h.score} <span className="text-base font-medium text-slate-400">pts</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center text-sm text-slate-500">
          Inter-House Maths &amp; Science Quiz
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE ROUNDS 1, 2, 3 — 16:9 GOOGLE MEET OPTIMIZED DISPLAY
  // =========================================================================
  const isAudienceMode = quizState.answering_house === 'Audience';
  const availableMarks = isAudienceMode
    ? 0
    : getAvailableMarks(quizState, activeRoundConfig);
  const answeringHouseObj = houses.find((h) => h.name === quizState.answering_house);
  const displayImageUrl =
    quizState.hint_used && activeQuestion?.hint_image_url
      ? activeQuestion.hint_image_url
      : activeQuestion?.question_image_url;

  const roundQuestions = questions.filter(
    (q) => q.round_number === quizState.current_round
  );
  const mathsRegular = roundQuestions.filter(
    (q) => !q.is_backup && q.subject === 'Maths'
  );
  const scienceRegular = roundQuestions.filter(
    (q) => !q.is_backup && q.subject === 'Science'
  );
  const backupQuestions = roundQuestions.filter((q) => q.is_backup);
  const mathsRemaining = mathsRegular.filter((q) => q.status !== 'completed').length;
  const isScienceLocked = mathsRemaining > 0;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950/35 to-slate-950 p-5 text-white">
      {/* 1. TOP POINTS TABLE (All 6 Houses + Dedicated Audience Block + School Logo) */}
      <header className="mb-4 flex items-stretch gap-3">
        <div className="grid flex-1 grid-cols-7 gap-3">
          {houses.map((h) => {
            const isAnswering = quizState.answering_house === h.name;
            return (
              <div
                key={h.name}
                className={`rounded-2xl border px-4 py-2.5 transition-all ${
                  isAnswering
                    ? 'border-white/80 bg-gradient-to-br from-blue-600/30 to-indigo-700/20 shadow-lg ring-2 ring-blue-400'
                    : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="truncate text-sm font-bold uppercase tracking-wide text-slate-200">
                    {h.name}
                  </span>
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: HOUSE_COLORS[h.name] ?? h.color_hex }}
                  />
                </div>
                <div className="mt-0.5 text-3xl font-black text-white">{h.score}</div>
              </div>
            );
          })}

          {/* Dedicated Audience Block */}
          <div
            className={`rounded-2xl border px-4 py-2.5 transition-all duration-500 ${
              isAudienceMode
                ? 'border-cyan-300 bg-gradient-to-br from-cyan-500/35 to-teal-600/25 shadow-xl ring-2 ring-cyan-300 [transform:rotateY(360deg)]'
                : 'border-slate-800 bg-slate-900/80'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="truncate text-sm font-bold uppercase tracking-wide text-cyan-300">
                Audience
              </span>
              <Users className="h-4 w-4 shrink-0 text-cyan-400" />
            </div>
            <div className="mt-1.5 text-sm font-black uppercase tracking-wider text-white">
              {isAudienceMode ? 'AUDIENCE TURN' : 'No Marks'}
            </div>
          </div>
        </div>

        <SchoolLogoBadge url={quizState.school_logo_url} size="lg" />
      </header>

      {/* 2. METADATA & TIMER BAR */}
      <div className="mb-4 flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 px-6 py-3">
        <div className="flex flex-wrap items-center gap-4">
          {/* Round Name */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Current Round
            </div>
            <div className="text-xl font-extrabold text-blue-400">
              Round {quizState.current_round}: {activeRoundConfig?.name}
            </div>
          </div>

          <div className="h-8 w-px bg-slate-800" />

          {/* Answering House / Audience */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {isAudienceMode ? 'Question For' : 'Answering House'}
            </div>
            <div className="flex items-center gap-2 text-xl font-extrabold text-white">
              {isAudienceMode ? (
                <>
                  <Users className="h-5 w-5 text-cyan-400" />
                  <span className="text-cyan-300">Audience</span>
                </>
              ) : (
                <>
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{
                      backgroundColor:
                        (quizState.answering_house &&
                          quizState.answering_house !== 'Audience' &&
                          HOUSE_COLORS[quizState.answering_house]) ||
                        answeringHouseObj?.color_hex ||
                        '#3b82f6',
                    }}
                  />
                  {quizState.answering_house ?? '—'}
                </>
              )}
            </div>
          </div>

          <div className="h-8 w-px bg-slate-800" />

          {/* Question Type (Direct / Passed / Audience) */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Question Type
            </div>
            <span
              className={`inline-block rounded-lg px-3 py-0.5 text-sm font-bold ${
                isAudienceMode
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : quizState.question_type === 'Passed'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {isAudienceMode ? 'Audience' : quizState.question_type}
            </span>
          </div>

          {/* Question Number, Subject & Marks */}
          {activeQuestion && (
            <>
              <div className="h-8 w-px bg-slate-800" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Question
                </div>
                <div className="text-xl font-extrabold text-white">
                  #{activeQuestion.question_number}
                </div>
              </div>

              <div className="h-8 w-px bg-slate-800" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Subject
                </div>
                <span
                  className={`inline-block rounded-lg px-3 py-0.5 text-base font-extrabold ${
                    activeQuestion.subject === 'Maths'
                      ? 'bg-blue-500/25 text-blue-300'
                      : 'bg-emerald-500/25 text-emerald-300'
                  }`}
                >
                  {activeQuestion.subject === 'Maths' ? 'M – Maths' : 'S – Science'}
                </span>
              </div>

              <div className="h-8 w-px bg-slate-800" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Marks
                </div>
                <div className="flex items-center gap-1 text-xl font-extrabold text-emerald-400">
                  <Award className="h-5 w-5" /> +{availableMarks}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Synchronized Timer */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-950 px-5 py-2">
            <Clock className="h-6 w-6 text-slate-400" />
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
                ? 'IMMEDIATE'
                : formatTimer(remainingSeconds)}
            </div>
          </div>
          <ThemeSwitcher compact />
          <ConnectionBadge status={connectionStatus} />
          {audioBlocked && (
            <button
              type="button"
              onClick={unlockAudio}
              className="flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 shadow hover:bg-amber-400"
            >
              <Volume2 className="h-3.5 w-3.5" /> Enable Audio
            </button>
          )}
        </div>
      </div>

      {/* 3. PROMINENT QUESTION PALETTE OR QUESTION IMAGE STAGE */}
      <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/70 p-4">
        {!activeQuestion ? (
          <div className="flex h-full min-h-0 w-full flex-col gap-3 overflow-hidden p-1">
            <div className="shrink-0 text-center">
              <div className="text-2xl font-black text-white">
                {quizState.answering_house ?? 'Next House'} to select a question number
              </div>
              <p className="text-sm text-slate-400">
                Round {quizState.current_round} — {activeRoundConfig?.name} • Select from available numbers below
              </p>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden md:grid-cols-2">
              {/* M – Maths Palette */}
              <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-blue-500/35 bg-blue-950/20 p-4">
                <div className="mb-3 flex shrink-0 items-center justify-between border-b border-blue-500/20 pb-2">
                  <span className="text-lg font-black uppercase tracking-wider text-blue-300">
                    M – Maths
                  </span>
                  <span className="rounded-full bg-blue-500/20 px-3 py-0.5 text-xs font-bold text-blue-200">
                    {mathsRemaining} available
                  </span>
                </div>
                <div className="grid min-h-0 flex-1 content-start grid-cols-4 gap-2.5 overflow-y-auto pr-1">
                  {mathsRegular.map((q) => {
                    const isDone = q.status === 'completed';
                    return (
                      <div
                        key={q.id}
                        className={`flex items-center justify-center rounded-xl border py-2.5 text-xl font-black ${
                          isDone
                            ? 'border-emerald-700/40 bg-emerald-950/60 text-emerald-400/60 line-through'
                            : 'border-slate-600 bg-slate-800/90 text-white shadow'
                        }`}
                      >
                        {q.question_number}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* S – Science Palette */}
              <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-teal-500/35 bg-slate-950/40 p-4">
                <div className="mb-3 flex shrink-0 items-center justify-between border-b border-teal-500/20 pb-2">
                  <span className="flex items-center gap-2 text-lg font-black uppercase tracking-wider text-teal-300">
                    S – Science
                    {isScienceLocked && <Lock className="h-4 w-4 text-amber-400" />}
                  </span>
                  <span className="rounded-full bg-teal-500/15 px-3 py-0.5 text-xs font-bold text-teal-200">
                    {isScienceLocked
                      ? `Locked (${mathsRemaining} Maths left)`
                      : `${scienceRegular.filter((q) => q.status !== 'completed').length} available`}
                  </span>
                </div>
                <div className="grid min-h-0 flex-1 content-start grid-cols-4 gap-2.5 overflow-y-auto pr-1">
                  {scienceRegular.map((q) => {
                    const isDone = q.status === 'completed';
                    return (
                      <div
                        key={q.id}
                        className={`flex items-center justify-center rounded-xl border py-2.5 text-xl font-black ${
                          isDone
                            ? 'border-emerald-700/40 bg-emerald-950/60 text-emerald-400/60 line-through'
                            : isScienceLocked
                              ? 'border-slate-800 bg-slate-900/60 text-slate-600'
                              : 'border-slate-600 bg-slate-800/90 text-white shadow'
                        }`}
                      >
                        {q.question_number}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {backupQuestions.length > 0 && (
              <div className="flex shrink-0 items-center justify-center gap-3 border-t border-slate-800 pt-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-purple-300">
                  Audience / Backup:
                </span>
                <div className="flex flex-wrap gap-2">
                  {backupQuestions.map((q) => {
                    const isDone = q.status === 'completed';
                    return (
                      <div
                        key={q.id}
                        className={`rounded-xl border px-3.5 py-1 text-sm font-bold ${
                          isDone
                            ? 'border-emerald-700/40 bg-emerald-950/60 text-emerald-400/60 line-through'
                            : 'border-purple-500/40 bg-purple-950/30 text-purple-200'
                        }`}
                      >
                        #{q.question_number}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : !quizState.question_revealed ? (
          <div className="text-center">
            <div className="inline-block rounded-2xl bg-blue-600/20 px-8 py-4 text-4xl font-black text-blue-300">
              Question #{activeQuestion.question_number} Selected
            </div>
            <p className="mt-4 text-xl text-slate-400">
              Waiting for the Quiz Administrator to reveal the question...
            </p>
          </div>
        ) : displayImageUrl && !imageError ? (
          quizState.answer_revealed && activeQuestion.answer_image_url ? (
            <div className="grid h-full w-full grid-cols-2 gap-4">
              <div className="flex min-h-0 flex-col rounded-2xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="mb-2 text-center text-xs font-bold uppercase tracking-widest text-slate-400">
                  Question #{activeQuestion.question_number}
                </div>
                <img
                  src={displayImageUrl}
                  alt={`Round ${quizState.current_round} Question ${activeQuestion.question_number}`}
                  onError={() => setImageError(true)}
                  className="min-h-0 flex-1 rounded-xl object-contain"
                />
              </div>
              <div className="flex min-h-0 flex-col rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-3">
                <div className="mb-2 text-center text-xs font-bold uppercase tracking-widest text-emerald-400">
                  Correct Answer
                </div>
                <img
                  src={activeQuestion.answer_image_url}
                  alt={`Round ${quizState.current_round} Answer ${activeQuestion.question_number}`}
                  className="min-h-0 flex-1 rounded-xl object-contain"
                />
              </div>
            </div>
          ) : (
            <img
              src={displayImageUrl}
              alt={`Round ${quizState.current_round} Question ${activeQuestion.question_number}`}
              onError={() => setImageError(true)}
              className="h-full max-h-full w-full max-w-full rounded-xl object-contain"
            />
          )
        ) : (
          <div className="text-center text-lg text-amber-300">
            Question image could not be loaded. Please check network connection.
          </div>
        )}
      </main>
    </div>
  );
}

function SchoolLogoBadge({
  url,
  size = 'md',
}: {
  url?: string | null;
  size?: 'md' | 'lg';
}) {
  const src = url || '/school-logo.jpg';
  return (
    <div
      className={`flex items-center justify-center rounded-2xl border border-slate-700/80 bg-white px-2 py-1.5 shadow-md ${
        size === 'lg' ? 'h-20 max-w-[140px]' : 'h-14 max-w-[120px]'
      }`}
    >
      <img
        src={src}
        alt="SPR School of Excellence, Kamareddy"
        className="max-h-full max-w-full object-contain"
      />
    </div>
  );
}

function ConnectionBadge({ status }: { status: string }) {
  const isOk = status === 'connected';
  return (
    <div
      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
        isOk
          ? 'bg-emerald-500/15 text-emerald-300'
          : 'bg-amber-500/15 text-amber-300'
      }`}
    >
      {isOk ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
      <span className="capitalize">{status}</span>
    </div>
  );
}
