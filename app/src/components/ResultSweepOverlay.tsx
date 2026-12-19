import { useEffect, useRef, useState } from 'react';

interface ResultSweepOverlayProps {
  feedbackType?: 'correct' | 'wrong' | null;
  feedbackNonce?: number;
}

/**
 * Plays a short, non-blocking left-to-right green (correct) or red (wrong)
 * light sweep across its container once per new feedbackNonce.
 */
export function ResultSweepOverlay({
  feedbackType,
  feedbackNonce = 0,
}: ResultSweepOverlayProps) {
  // Initialize with current nonce so page refresh does not replay old animations
  const lastPlayedNonceRef = useRef<number>(feedbackNonce);
  const [activeType, setActiveType] = useState<'correct' | 'wrong' | null>(null);
  const [animKey, setAnimKey] = useState<number>(0);

  useEffect(() => {
    if (!feedbackNonce || feedbackNonce <= lastPlayedNonceRef.current || !feedbackType) {
      return;
    }

    lastPlayedNonceRef.current = feedbackNonce;
    setActiveType(feedbackType);
    setAnimKey(feedbackNonce);

    const timer = window.setTimeout(() => {
      setActiveType(null);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [feedbackNonce, feedbackType]);

  if (!activeType) return null;

  const isCorrect = activeType === 'correct';

  return (
    <div
      key={animKey}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-2xl border-2 ${
        isCorrect
          ? 'border-emerald-400/80 shadow-[inset_0_0_40px_rgba(16,185,129,0.35)]'
          : 'border-red-500/80 shadow-[inset_0_0_40px_rgba(239,68,68,0.35)]'
      }`}
    >
      <div
        className={`animate-quiz-sweep absolute inset-y-0 -left-1/3 w-2/3 bg-gradient-to-r ${
          isCorrect
            ? 'from-transparent via-emerald-400/55 to-transparent'
            : 'from-transparent via-red-500/55 to-transparent'
        }`}
      />
    </div>
  );
}
