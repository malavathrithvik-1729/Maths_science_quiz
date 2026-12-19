import { useEffect, useState } from 'react';

export type QuizThemeId =
  | 'midnight'
  | 'daylight'
  | 'contrast'
  | 'emerald'
  | 'cream';

export interface QuizThemeOption {
  id: QuizThemeId;
  name: string;
  description: string;
  bgSwatch: string;
  accentSwatch: string;
  isLight: boolean;
}

export const QUIZ_THEMES: QuizThemeOption[] = [
  {
    id: 'midnight',
    name: 'Midnight Indigo',
    description: 'Default dark theme for dim rooms',
    bgSwatch: '#020617',
    accentSwatch: '#3b82f6',
    isLight: false,
  },
  {
    id: 'daylight',
    name: 'Daylight Bright',
    description: 'Crisp white theme for bright outdoor/hall light',
    bgSwatch: '#f8fafc',
    accentSwatch: '#2563eb',
    isLight: true,
  },
  {
    id: 'contrast',
    name: 'High-Contrast Black',
    description: 'Pure black & sharp contrast for projectors',
    bgSwatch: '#000000',
    accentSwatch: '#f59e0b',
    isLight: false,
  },
  {
    id: 'emerald',
    name: 'Royal Emerald',
    description: 'Deep teal-emerald competition theme',
    bgSwatch: '#022c22',
    accentSwatch: '#10b981',
    isLight: false,
  },
  {
    id: 'cream',
    name: 'Warm Ivory',
    description: 'Low-glare warm light theme for daylight',
    bgSwatch: '#fefce8',
    accentSwatch: '#d97706',
    isLight: true,
  },
];

const STORAGE_KEY = 'spr_quiz_color_theme';

export function useQuizTheme() {
  const [theme, setTheme] = useState<QuizThemeId>(() => {
    if (typeof window === 'undefined') return 'midnight';
    const saved = window.localStorage.getItem(STORAGE_KEY) as QuizThemeId | null;
    return QUIZ_THEMES.some((t) => t.id === saved) ? saved! : 'midnight';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-quiz-theme', theme);
    window.localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  return { theme, setTheme, themes: QUIZ_THEMES };
}
