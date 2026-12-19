import { HOUSE_SEQUENCE, type AnsweringTarget, type HouseName, type QuizState, type RoundConfig } from '../types/quiz.ts';

/**
 * Returns the next eligible house in the fixed 6-house sequence,
 * skipping the original house and any house that has already received a turn.
 */
export function getNextEligibleHouse(
  currentHouse: AnsweringTarget | null,
  originalHouse: HouseName | null,
  passedHouses: HouseName[]
): HouseName | null {
  if (!currentHouse || currentHouse === 'Audience') return null;
  const startIndex = HOUSE_SEQUENCE.indexOf(currentHouse);
  if (startIndex === -1) return null;

  const excluded = new Set<HouseName>(passedHouses);
  if (originalHouse) {
    excluded.add(originalHouse);
  }
  excluded.add(currentHouse);

  for (let offset = 1; offset < HOUSE_SEQUENCE.length; offset++) {
    const candidate = HOUSE_SEQUENCE[(startIndex + offset) % HOUSE_SEQUENCE.length];
    if (!excluded.has(candidate)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Calculates the marks available for the current question based on round,
 * question type (Direct/Passed), and Round 2 hint status.
 */
export function getAvailableMarks(
  quizState: Pick<QuizState, 'current_round' | 'question_type' | 'hint_used'>,
  roundConfig: RoundConfig | undefined
): number {
  if (!roundConfig) return 0;

  if (quizState.current_round === 2) {
    return quizState.hint_used ? roundConfig.hint_marks : roundConfig.direct_marks;
  }

  if (quizState.current_round === 1 || quizState.current_round === 3) {
    return quizState.question_type === 'Passed'
      ? roundConfig.passed_marks
      : roundConfig.direct_marks;
  }

  return roundConfig.rapid_fire_marks_per_correct;
}

/**
 * Calculates the remaining seconds from the authoritative server timestamp state.
 * Works identically on both Admin and User dashboards.
 */
export function computeRemainingSeconds(
  quizState: Pick<
    QuizState,
    'timer_duration' | 'timer_status' | 'timer_started_at' | 'timer_remaining_when_paused'
  >,
  nowMs: number = Date.now()
): number {
  if (quizState.timer_status === 'idle') {
    return Math.max(0, quizState.timer_duration);
  }

  if (quizState.timer_status === 'completed') {
    return 0;
  }

  if (quizState.timer_status === 'paused') {
    return Math.max(0, Math.ceil(quizState.timer_remaining_when_paused ?? quizState.timer_duration));
  }

  if (!quizState.timer_started_at) {
    return Math.max(0, quizState.timer_duration);
  }

  const startedAtMs = Date.parse(quizState.timer_started_at);
  if (Number.isNaN(startedAtMs)) {
    return Math.max(0, quizState.timer_duration);
  }

  const baseRemaining = quizState.timer_remaining_when_paused ?? quizState.timer_duration;
  const elapsedSeconds = Math.max(0, (nowMs - startedAtMs) / 1000);
  return Math.max(0, Math.ceil(baseRemaining - elapsedSeconds));
}

/**
 * Exact fractional remaining seconds (used when pausing so resume doesn't lose sub-second precision).
 */
export function computeExactRemainingSeconds(
  quizState: Pick<
    QuizState,
    'timer_duration' | 'timer_status' | 'timer_started_at' | 'timer_remaining_when_paused'
  >,
  nowMs: number = Date.now()
): number {
  if (quizState.timer_status === 'idle') {
    return Math.max(0, quizState.timer_duration);
  }
  if (quizState.timer_status === 'completed') {
    return 0;
  }
  if (quizState.timer_status === 'paused') {
    return Math.max(0, quizState.timer_remaining_when_paused ?? quizState.timer_duration);
  }
  if (!quizState.timer_started_at) {
    return Math.max(0, quizState.timer_duration);
  }
  const startedAtMs = Date.parse(quizState.timer_started_at);
  if (Number.isNaN(startedAtMs)) {
    return Math.max(0, quizState.timer_duration);
  }
  const baseRemaining = quizState.timer_remaining_when_paused ?? quizState.timer_duration;
  const elapsedSeconds = Math.max(0, (nowMs - startedAtMs) / 1000);
  return Math.max(0, baseRemaining - elapsedSeconds);
}

/**
 * Formats seconds as MM:SS.
 */
export function formatTimer(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
