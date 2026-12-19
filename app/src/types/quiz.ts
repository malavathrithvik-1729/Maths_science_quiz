export type HouseName =
  | 'Bheesma'
  | 'Gurudrona'
  | 'Hanuman'
  | 'Karan'
  | 'Vasista'
  | 'Viswamitra';

export type AnsweringTarget = HouseName | 'Audience';

export const HOUSE_SEQUENCE: HouseName[] = [
  'Bheesma',
  'Gurudrona',
  'Hanuman',
  'Karan',
  'Vasista',
  'Viswamitra',
];

export const HOUSE_COLORS: Record<HouseName, string> = {
  Bheesma: '#eab308',    // Yellow
  Gurudrona: '#2563eb',  // Blue
  Hanuman: '#f97316',    // Orange
  Karan: '#dc2626',      // Red
  Vasista: '#38bdf8',    // Light Blue
  Viswamitra: '#9333ea', // Purple
};

export const HOUSE_CARD_STYLES: Record<
  HouseName,
  { bg: string; text: string; mutedText: string; badgeBg: string }
> = {
  Bheesma: {
    bg: '#eab308',
    text: '#0f172a',
    mutedText: '#422006',
    badgeBg: 'rgba(15, 23, 42, 0.14)',
  },
  Gurudrona: {
    bg: '#2563eb',
    text: '#ffffff',
    mutedText: '#dbeafe',
    badgeBg: 'rgba(255, 255, 255, 0.18)',
  },
  Hanuman: {
    bg: '#f97316',
    text: '#ffffff',
    mutedText: '#ffedd5',
    badgeBg: 'rgba(255, 255, 255, 0.18)',
  },
  Karan: {
    bg: '#dc2626',
    text: '#ffffff',
    mutedText: '#fee2e2',
    badgeBg: 'rgba(255, 255, 255, 0.18)',
  },
  Vasista: {
    bg: '#38bdf8',
    text: '#0f172a',
    mutedText: '#0c4a6e',
    badgeBg: 'rgba(15, 23, 42, 0.14)',
  },
  Viswamitra: {
    bg: '#9333ea',
    text: '#ffffff',
    mutedText: '#f3e8ff',
    badgeBg: 'rgba(255, 255, 255, 0.18)',
  },
};

export type QuizStatus =
  | 'not_started'
  | 'intro'
  | 'instructions'
  | 'active'
  | 'rapid_fire'
  | 'completed';

export type QuestionSubject = 'Maths' | 'Science';
export type QuestionType = 'Direct' | 'Passed';
export type QuestionStatus = 'available' | 'selected' | 'completed';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface House {
  id: number;
  name: HouseName;
  display_order: number;
  score: number;
  color_hex: string;
  rapid_fire_completed: boolean;
  updated_at: string;
}

export interface RoundConfig {
  round_number: 1 | 2 | 3 | 4;
  name: string;
  direct_marks: number;
  passed_marks: number;
  hint_marks: number;
  direct_time_seconds: number;
  passed_time_seconds: number;
  rapid_fire_questions_per_house: number;
  rapid_fire_time_seconds: number;
  rapid_fire_marks_per_correct: number;
  updated_at: string;
}

export interface Question {
  id: string;
  round_number: 1 | 2 | 3;
  question_number: number;
  subject: QuestionSubject;
  is_backup: boolean;
  question_image_url: string;
  hint_image_url: string | null;
  answer_image_url?: string;
  reviewed: boolean;
  status: QuestionStatus;
  created_at?: string;
  updated_at?: string;
}

export interface QuizState {
  id: number;
  status: QuizStatus;
  current_round: 1 | 2 | 3 | 4;
  instruction_step: 1 | 2 | 3;
  intro_page?: 1 | 2 | 3 | 4;
  intro_images?: string[];
  rules_images?: string[];
  school_logo_url?: string | null;
  feedback_type?: 'correct' | 'wrong' | null;
  feedback_nonce?: number;
  active_question_id: string | null;
  answering_house: AnsweringTarget | null;
  original_house: HouseName | null;
  question_type: QuestionType;
  question_revealed: boolean;
  answer_revealed: boolean;
  hint_used: boolean;
  passed_houses: HouseName[];
  timer_duration: number;
  timer_status: TimerStatus;
  timer_started_at: string | null;
  timer_remaining_when_paused: number | null;
  rapid_fire_house: HouseName | null;
  rapid_fire_marks_entered: boolean;
  updated_at: string;
}

export interface ScoreEvent {
  id: string;
  round_number: number;
  question_id: string | null;
  house_name: HouseName;
  points: number;
  event_type: 'direct' | 'passed' | 'hint' | 'rapid_fire' | 'manual_adjustment';
  note: string | null;
  created_at: string;
}
