import { Image as ImageIcon } from 'lucide-react';
import type { RoundConfig } from '../types/quiz';

interface RoundRuleProps {
  roundNumber: 1 | 2 | 3 | 4;
  config?: RoundConfig;
  rulesImageUrl?: string | null;
}

export function RoundRulesCard({ roundNumber, config, rulesImageUrl }: RoundRuleProps) {
  const roundName =
    config?.name ??
    (roundNumber === 1
      ? 'General Round'
      : roundNumber === 2
        ? 'Visual Round'
        : roundNumber === 3
          ? 'Puzzle Round'
          : 'Rapid Fire');

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/80 pb-3">
        <div className="flex items-center gap-3">
          <span className="inline-block rounded-full bg-blue-500/20 px-4 py-1 text-sm font-bold uppercase tracking-wider text-blue-300">
            Round {roundNumber} of 4
          </span>
          <h2 className="text-3xl font-black tracking-tight text-white">
            {roundName} — Rules
          </h2>
        </div>
      </div>

      <div className="flex min-h-[340px] flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-950/60 p-3">
        {rulesImageUrl ? (
          <img
            src={rulesImageUrl}
            alt={`Round ${roundNumber} Rules`}
            className="h-full max-h-[68vh] w-full max-w-full rounded-xl object-contain"
          />
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <ImageIcon className="h-12 w-12 text-slate-500" />
            <div className="mt-3 text-xl font-bold text-slate-300">
              Round {roundNumber} Rules Image Not Uploaded Yet
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Upload the rules image for Round {roundNumber} from Questions &amp; Settings or above.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
