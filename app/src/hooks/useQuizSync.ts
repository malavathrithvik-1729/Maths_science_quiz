import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getFeedbackChannelName,
  type AnswerFeedbackEvent,
  type AnswerFeedbackType,
} from '../lib/quizFeedback';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { House, Question, QuizState, RoundConfig } from '../types/quiz';

export type ConnectionStatus =
  | 'unconfigured'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

interface UseQuizSyncOptions {
  /** When true, also fetches answer_image_url and score_events for the Admin Dashboard. */
  isAdmin?: boolean;
}

export function useQuizSync(options: UseQuizSyncOptions = {}) {
  const { isAdmin = false } = options;

  const [quizState, setQuizState] = useState<QuizState | null>(null);
  const [houses, setHouses] = useState<House[]>([]);
  const [roundConfigs, setRoundConfigs] = useState<RoundConfig[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(
    isSupabaseConfigured ? 'connecting' : 'unconfigured'
  );
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);
  const [lastFeedback, setLastFeedback] = useState<AnswerFeedbackEvent | null>(null);

  const isMountedRef = useRef(true);
  const hasServerRpcRef = useRef(false);
  const feedbackSeqRef = useRef(0);

  const syncServerClock = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const t0 = Date.now();
      const { data, error: rpcErr } = await supabase.rpc('get_server_time');
      const t1 = Date.now();
      if (!rpcErr && typeof data === 'string' && isMountedRef.current) {
        const serverMs = Date.parse(data);
        if (!Number.isNaN(serverMs)) {
          hasServerRpcRef.current = true;
          const midpoint = (t0 + t1) / 2;
          setClockOffsetMs(serverMs - midpoint);
        }
      }
    } catch {
      // Fallback to Realtime updated_at offset estimation if RPC is not installed
    }
  }, []);

  const fetchAllState = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setConnectionStatus('unconfigured');
      setLoading(false);
      return;
    }

    try {
      const questionColumns = isAdmin
        ? 'id, round_number, question_number, subject, is_backup, question_image_url, hint_image_url, answer_image_url, reviewed, status, created_at, updated_at'
        : 'id, round_number, question_number, subject, is_backup, question_image_url, hint_image_url, answer_image_url, reviewed, status';

      const [stateRes, housesRes, configsRes, questionsRes] = await Promise.all([
        supabase.from('quiz_state').select('*').eq('id', 1).single(),
        supabase.from('houses').select('*').order('display_order', { ascending: true }),
        supabase.from('round_configs').select('*').order('round_number', { ascending: true }),
        supabase
          .from('questions')
          .select(questionColumns)
          .order('round_number', { ascending: true })
          .order('question_number', { ascending: true }),
      ]);

      if (!isMountedRef.current) return;

      if (stateRes.error) throw stateRes.error;
      if (housesRes.error) throw housesRes.error;
      if (configsRes.error) throw configsRes.error;
      if (questionsRes.error) throw questionsRes.error;

      setQuizState(stateRes.data as QuizState);
      setHouses((housesRes.data ?? []) as House[]);
      setRoundConfigs((configsRes.data ?? []) as RoundConfig[]);
      setQuestions((questionsRes.data ?? []) as unknown as Question[]);
      setError(null);
    } catch (err) {
      if (!isMountedRef.current) return;
      const message = err instanceof Error ? err.message : 'Failed to load quiz state';
      setError(message);
      setConnectionStatus('error');
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, [isAdmin]);

  useEffect(() => {
    isMountedRef.current = true;

    if (!isSupabaseConfigured) {
      setLoading(false);
      setConnectionStatus('unconfigured');
      return;
    }

    void fetchAllState();
    void syncServerClock();

    const channel = supabase
      .channel(`quiz-live-updates-${isAdmin ? 'admin' : 'public'}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_state' },
        (payload) => {
          if (payload.new && typeof payload.new === 'object' && 'id' in payload.new) {
            const nextState = payload.new as QuizState;
            if (!hasServerRpcRef.current && nextState.updated_at) {
              const updatedAtMs = Date.parse(nextState.updated_at);
              if (!Number.isNaN(updatedAtMs)) {
                setClockOffsetMs(updatedAtMs - Date.now());
              }
            }
            setQuizState(nextState);
          } else {
            void fetchAllState();
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'houses' },
        () => {
          void supabase
            .from('houses')
            .select('*')
            .order('display_order', { ascending: true })
            .then(({ data }) => {
              if (data && isMountedRef.current) {
                setHouses(data as House[]);
              }
            });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'round_configs' },
        () => {
          void supabase
            .from('round_configs')
            .select('*')
            .order('round_number', { ascending: true })
            .then(({ data }) => {
              if (data && isMountedRef.current) {
                setRoundConfigs(data as RoundConfig[]);
              }
            });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'questions' },
        () => {
          const cols = isAdmin
            ? 'id, round_number, question_number, subject, is_backup, question_image_url, hint_image_url, answer_image_url, reviewed, status, created_at, updated_at'
            : 'id, round_number, question_number, subject, is_backup, question_image_url, hint_image_url, answer_image_url, reviewed, status';
          void supabase
            .from('questions')
            .select(cols)
            .order('round_number', { ascending: true })
            .order('question_number', { ascending: true })
            .then(({ data }) => {
              if (data && isMountedRef.current) {
                setQuestions(data as unknown as Question[]);
              }
            });
        }
      )
      .subscribe((status) => {
        if (!isMountedRef.current) return;
        if (status === 'SUBSCRIBED') {
          setConnectionStatus('connected');
          // Re-fetch on subscribe/reconnect to recover any missed updates
          void fetchAllState();
          void syncServerClock();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionStatus('reconnecting');
        } else if (status === 'CLOSED') {
          setConnectionStatus('reconnecting');
        }
      });

    const feedbackChannel = supabase
      .channel(getFeedbackChannelName())
      .on('broadcast', { event: 'answer_feedback' }, ({ payload }) => {
        if (!isMountedRef.current || !payload || typeof payload !== 'object') return;
        const type = (payload as { type?: unknown }).type;
        const questionId = (payload as { questionId?: unknown }).questionId;
        if (type === 'correct' || type === 'wrong') {
          feedbackSeqRef.current += 1;
          setLastFeedback({
            type: type as AnswerFeedbackType,
            questionId: typeof questionId === 'string' ? questionId : '',
            key: feedbackSeqRef.current,
          });
        }
      })
      .subscribe();

    const handleOnline = () => {
      setConnectionStatus('reconnecting');
      void fetchAllState();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void fetchAllState();
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMountedRef.current = false;
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void supabase.removeChannel(channel);
      void supabase.removeChannel(feedbackChannel);
    };
  }, [fetchAllState, isAdmin]);

  const activeQuestion =
    quizState?.active_question_id
      ? questions.find((q) => q.id === quizState.active_question_id) ?? null
      : null;

  const activeRoundConfig =
    roundConfigs.find((rc) => rc.round_number === (quizState?.current_round ?? 1)) ?? undefined;

    return {
    quizState,
    houses,
    roundConfigs,
    questions,
    activeQuestion,
    activeRoundConfig,
    loading,
    error,
    connectionStatus,
    clockOffsetMs,
    lastFeedback,
    refetch: fetchAllState,
  };
}
