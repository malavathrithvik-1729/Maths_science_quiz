import { useEffect, useState } from 'react';
import { computeRemainingSeconds } from '../lib/quizLogic';
import type { QuizState } from '../types/quiz';

/**
 * Computes the authoritative remaining seconds from quiz_state timestamps.
 * Re-renders smoothly while running without drifting from server state.
 */
export function useSynchronizedTimer(
  quizState: QuizState | null,
  clockOffsetMs = 0
): {
  remainingSeconds: number;
  isExpired: boolean;
} {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    quizState ? computeRemainingSeconds(quizState, Date.now() + clockOffsetMs) : 0
  );

  useEffect(() => {
    if (!quizState) {
      setRemainingSeconds(0);
      return;
    }

    const update = () => {
      setRemainingSeconds(computeRemainingSeconds(quizState, Date.now() + clockOffsetMs));
    };

    update();

    if (quizState.timer_status !== 'running') {
      return;
    }

    const interval = window.setInterval(update, 100);
    return () => window.clearInterval(interval);
  }, [
    quizState?.timer_status,
    quizState?.timer_started_at,
    quizState?.timer_remaining_when_paused,
    quizState?.timer_duration,
    clockOffsetMs,
  ]);

  const isExpired =
    Boolean(quizState) &&
    (quizState?.timer_status === 'completed' ||
      (quizState?.timer_status === 'running' && remainingSeconds <= 0));

  return { remainingSeconds, isExpired };
}
