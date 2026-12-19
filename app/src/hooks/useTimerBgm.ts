import { useCallback, useEffect, useRef, useState } from 'react';
import { playTimeUpSound, stopAllTimerSounds } from '../lib/soundEffects';
import type { TimerStatus } from '../types/quiz';

interface UseTimerBgmOptions {
  timerStatus?: TimerStatus;
  remainingSeconds: number;
  activeQuestionId?: string | null;
  enabled?: boolean;
}

/**
 * Plays the looping /timer-bgm.mpeg track while the timer is running,
 * stops immediately when paused/completed/idle/reset, and handles browser autoplay blocks.
 */
export function useTimerBgm({
  timerStatus,
  remainingSeconds,
  activeQuestionId,
  enabled = true,
}: UseTimerBgmOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playedTimeUpRef = useRef(false);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const stopBgm = useCallback((resetPosition: boolean) => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      if (resetPosition) {
        audio.currentTime = 0;
      }
    }
  }, []);

  useEffect(() => {
    const audio = new Audio('/timer-bgm.mpeg');
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.7;
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
      audioRef.current = null;
      stopAllTimerSounds();
    };
  }, []);

  // Reset BGM position when moving to a new question
  useEffect(() => {
    stopBgm(true);
    playedTimeUpRef.current = false;
  }, [activeQuestionId, stopBgm]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const shouldPlay =
      enabled && timerStatus === 'running' && remainingSeconds > 0;

    if (shouldPlay) {
      playedTimeUpRef.current = false;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setAudioBlocked(false);
          })
          .catch(() => {
            setAudioBlocked(true);
          });
      }
      return;
    }

    // Stop immediately when paused, idle, completed, or disabled
    stopBgm(timerStatus !== 'paused');

    if (
      enabled &&
      (timerStatus === 'completed' ||
        (timerStatus === 'running' && remainingSeconds <= 0)) &&
      !playedTimeUpRef.current
    ) {
      playedTimeUpRef.current = true;
      playTimeUpSound();
    }
  }, [enabled, timerStatus, remainingSeconds, stopBgm]);

  const unlockAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio
      .play()
      .then(() => {
        setAudioBlocked(false);
        if (!(enabled && timerStatus === 'running' && remainingSeconds > 0)) {
          audio.pause();
          audio.currentTime = 0;
        }
      })
      .catch(() => {
        setAudioBlocked(true);
      });
  }, [enabled, timerStatus, remainingSeconds]);

  return { audioBlocked, unlockAudio };
}
