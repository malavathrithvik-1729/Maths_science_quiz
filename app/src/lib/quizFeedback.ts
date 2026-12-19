import { isSupabaseConfigured, supabase } from './supabase';

export type AnswerFeedbackType = 'correct' | 'wrong';

export interface AnswerFeedbackEvent {
  type: AnswerFeedbackType;
  questionId: string;
  key: number;
}

const FEEDBACK_CHANNEL_NAME = 'quiz-answer-feedback';

export function getFeedbackChannelName(): string {
  return FEEDBACK_CHANNEL_NAME;
}

/**
 * Broadcasts an explicit answer feedback event ('correct' or 'wrong') directly
 * from the Admin Dashboard to all connected User Dashboards via Supabase Realtime.
 * This avoids any race condition between `questions` and `houses` table updates.
 */
export async function broadcastAnswerFeedback(
  type: AnswerFeedbackType,
  questionId: string
): Promise<void> {
  if (!isSupabaseConfigured) return;

  const channel = supabase.channel(FEEDBACK_CHANNEL_NAME);
  try {
    await new Promise<void>((resolve) => {
      const timeout = window.setTimeout(resolve, 500);
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          window.clearTimeout(timeout);
          resolve();
        }
      });
    });

    await channel.send({
      type: 'broadcast',
      event: 'answer_feedback',
      payload: {
        type,
        questionId,
        at: Date.now(),
      },
    });
  } finally {
    await supabase.removeChannel(channel);
  }
}
