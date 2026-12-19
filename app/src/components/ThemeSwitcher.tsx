import { useState } from 'react';
import { Palette } from 'lucide-react';
import { QUIZ_THEMES, type QuizThemeId, useQuizTheme } from '../lib/themes';

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useQuizTheme();
  const [open, setOpen] = useState(false);

  const current = QUIZ_THEMES.find((t) => t.id === theme) ?? QUIZ_THEMES[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-semibold text-slate-200 shadow-sm transition hover:bg-slate-700"
        title="Change Color Theme"
      >
        <Palette className="h-3.5 w-3.5" />
        <span
          className="h-3 w-3 rounded-full border border-white/40"
          style={{ backgroundColor: current.bgSwatch }}
        />
        {!compact && <span>{current.name}</span>}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-slate-700 bg-slate-900 p-2 shadow-2xl">
            <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Select Color Theme (5 Sets)
            </div>
            <div className="mt-1 space-y-1">
              {QUIZ_THEMES.map((opt) => {
                const active = opt.id === theme;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTheme(opt.id as QuizThemeId);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/30"
                      style={{ backgroundColor: opt.bgSwatch }}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: opt.accentSwatch }}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold">{opt.name}</div>
                      <div
                        className={`truncate text-[10px] ${
                          active ? 'text-blue-100' : 'text-slate-400'
                        }`}
                      >
                        {opt.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
