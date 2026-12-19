// Subtle, browser-native Web Audio API sound effects for the quiz timer.
// No external audio files required.

let audioCtx: AudioContext | null = null;
const activeNodes = new Set<OscillatorNode>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function stopAllTimerSounds(): void {
  for (const osc of activeNodes) {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // ignore already stopped
    }
  }
  activeNodes.clear();
}

export function playTickSound(urgent: boolean): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = urgent ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(urgent ? 1046.5 : 784, now);

  const volume = urgent ? 0.08 : 0.035;
  const duration = urgent ? 0.08 : 0.045;

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  activeNodes.add(osc);
  osc.onended = () => {
    activeNodes.delete(osc);
    osc.disconnect();
    gain.disconnect();
  };

  osc.start(now);
  osc.stop(now + duration + 0.01);
}

export function playTimeUpSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [659.25, 523.25, 392.0]; // E5 -> C5 -> G4 chime

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.11, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);

    activeNodes.add(osc);
    osc.onended = () => {
      activeNodes.delete(osc);
      osc.disconnect();
      gain.disconnect();
    };

    osc.start(start);
    osc.stop(start + 0.24);
  });
}
