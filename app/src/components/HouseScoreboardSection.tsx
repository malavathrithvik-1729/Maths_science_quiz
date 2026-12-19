import { Pencil, Sparkles, Users } from 'lucide-react';
import {
  HOUSE_CARD_STYLES,
  HOUSE_SEQUENCE,
  type AnsweringTarget,
  type House,
  type HouseName,
} from '../types/quiz';

interface HouseScoreboardSectionProps {
  houses: House[];
  selectedHouse: HouseName | null;
  answeringHouse: AnsweringTarget | null;
  hasActiveQuestion: boolean;
  compact?: boolean;
  /** Admin-only: adjust score button handler */
  onAdjustScore?: (houseName: HouseName) => void;
  /** Admin-only: click house card to set Selecting House */
  onSelectHouseCard?: (houseName: HouseName) => void;
  /** Admin-only: click Audience block to toggle Audience */
  onToggleAudience?: () => void;
}

export function HouseScoreboardSection({
  houses,
  selectedHouse,
  answeringHouse,
  hasActiveQuestion,
  compact = false,
  onAdjustScore,
  onSelectHouseCard,
  onToggleAudience,
}: HouseScoreboardSectionProps) {
  // Always enforce fixed competition order:
  // Row 1: Bheesma, Gurudrona, Hanuman
  // Row 2: Karan, Vasista, Viswamitra
  const orderedHouses = HOUSE_SEQUENCE.map(
    (name) => houses.find((h) => h.name === name)
  ).filter((h): h is House => Boolean(h));

  const isAudienceMode = answeringHouse === 'Audience';

  return (
    <section className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
      {/* 6 Houses in 2 rows x 3 columns */}
      <div className="grid flex-1 grid-cols-3 gap-2">
        {orderedHouses.map((h) => {
          const style = HOUSE_CARD_STYLES[h.name];
          const isSelectingHouse = hasActiveQuestion && selectedHouse === h.name;
          const isAnsweringHouse = answeringHouse === h.name;

          return (
            <div
              key={h.name}
              onClick={() => onSelectHouseCard?.(h.name)}
              role={onSelectHouseCard ? 'button' : undefined}
              tabIndex={onSelectHouseCard ? 0 : undefined}
              onKeyDown={(e) => {
                if (onSelectHouseCard && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectHouseCard(h.name);
                }
              }}
              style={{
                backgroundColor: style.bg,
                color: style.text,
                boxShadow: isSelectingHouse
                  ? '0 0 0 3px #ffffff, 0 0 24px rgba(255, 255, 255, 0.85)'
                  : undefined,
              }}
              className={`relative flex items-center justify-between rounded-xl transition-all duration-300 ${
                compact ? 'px-3 py-1.5' : 'px-4 py-2.5'
              } ${onSelectHouseCard ? 'cursor-pointer hover:brightness-105' : ''} ${
                isSelectingHouse ? 'scale-[1.02] ring-2 ring-white' : 'shadow-md'
              }`}
              title={
                onSelectHouseCard
                  ? `Click to mark ${h.name} as Selecting House`
                  : undefined
              }
            >
              {isSelectingHouse && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 animate-pulse rounded-xl ring-2 ring-white/80"
                />
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`truncate font-black uppercase tracking-wide ${
                      compact ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    {h.name}
                  </span>
                  {isSelectingHouse && (
                    <span
                      style={{ backgroundColor: style.badgeBg, color: style.text }}
                      className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider"
                    >
                      <Sparkles className="h-2.5 w-2.5" /> Selected
                    </span>
                  )}
                  {isAnsweringHouse && (
                    <span
                      style={{ backgroundColor: style.badgeBg, color: style.text }}
                      className="rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider"
                    >
                      Answering
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`font-black leading-none ${
                    compact ? 'text-2xl' : 'text-3xl'
                  }`}
                >
                  {h.score}
                </span>

                {onAdjustScore && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAdjustScore(h.name);
                    }}
                    style={{ backgroundColor: style.badgeBg, color: style.text }}
                    className="rounded-lg p-1 opacity-80 transition hover:opacity-100"
                    title={`Adjust ${h.name} score`}
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Independent Separate Audience Block */}
      <div
        onClick={() => onToggleAudience?.()}
        role={onToggleAudience ? 'button' : undefined}
        tabIndex={onToggleAudience ? 0 : undefined}
        onKeyDown={(e) => {
          if (onToggleAudience && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onToggleAudience();
          }
        }}
        className={`flex shrink-0 flex-col justify-between rounded-xl border transition-all duration-500 lg:w-40 ${
          compact ? 'px-3 py-1.5' : 'px-4 py-2.5'
        } ${onToggleAudience ? 'cursor-pointer' : ''} ${
          isAudienceMode
            ? 'border-cyan-300 bg-gradient-to-br from-cyan-500 to-teal-600 text-white shadow-[0_0_22px_rgba(34,211,238,0.65)] ring-2 ring-cyan-200 [transform:rotateY(360deg)]'
            : 'border-cyan-500/40 bg-slate-900/90 text-cyan-200 hover:border-cyan-400'
        }`}
        title={onToggleAudience ? 'Click to switch Answering House to Audience' : undefined}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-wider">Audience</span>
          <Users className="h-4 w-4 shrink-0" />
        </div>
        <div className="mt-1">
          <div className="text-sm font-black uppercase tracking-wide">
            {isAudienceMode ? 'AUDIENCE TURN' : 'Open Floor'}
          </div>
          <div
            className={`text-[10px] font-semibold ${
              isAudienceMode ? 'text-cyan-50' : 'text-slate-400'
            }`}
          >
            No Marks Awarded
          </div>
        </div>
      </div>
    </section>
  );
}
