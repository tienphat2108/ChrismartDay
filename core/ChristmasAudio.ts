/**
 * Pure Web Audio API polyphonic Christmas Music Jukebox (zero external audio dependencies).
 * Supports 5 classic Christmas songs with two switchable timbres:
 * - 'vinyl': warm lo-fi Rhodes / music-box tone with subtle stereo warmth
 * - 'piano': expressive acoustic piano hammer envelope + rich bass accompaniment
 */

export interface ChristmasTrack {
  id: string;
  titleVi: string;
  bpm: number;
  /** Array of [melodyMidi, bassMidi | 0, durationBeats] */
  notes: Array<[number, number, number]>;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export const CHRISTMAS_TRACKS: ChristmasTrack[] = [
  {
    id: 'jingle-bells',
    titleVi: 'Tiếng Chuông Ngân (Jingle Bells)',
    bpm: 132,
    notes: [
      [76, 60, 1], [76, 0, 1], [76, 64, 2],
      [76, 60, 1], [76, 0, 1], [76, 64, 2],
      [76, 60, 1], [79, 0, 1], [72, 64, 1.5], [74, 0, 0.5],
      [76, 60, 3], [0, 0, 1],
      [77, 65, 1], [77, 0, 1], [77, 65, 1.5], [77, 0, 0.5],
      [77, 60, 1], [76, 0, 1], [76, 64, 1], [76, 0, 0.5], [76, 0, 0.5],
      [76, 62, 1], [74, 0, 1], [74, 67, 1], [76, 0, 1],
      [74, 67, 2], [79, 67, 2],
    ],
  },
  {
    id: 'silent-night',
    titleVi: 'Đêm Thánh Vô Cùng (Silent Night)',
    bpm: 84,
    notes: [
      [79, 60, 1.5], [81, 0, 0.5], [79, 64, 1],
      [76, 60, 3],
      [79, 60, 1.5], [81, 0, 0.5], [79, 64, 1],
      [76, 60, 3],
      [86, 67, 2], [86, 62, 1],
      [83, 67, 3],
      [84, 60, 2], [84, 64, 1],
      [79, 60, 3],
      [81, 65, 2], [81, 65, 1],
      [84, 65, 1.5], [83, 0, 0.5], [81, 65, 1],
      [79, 60, 1.5], [81, 0, 0.5], [79, 64, 1],
      [76, 60, 3],
    ],
  },
  {
    id: 'we-wish',
    titleVi: 'Chúc Mừng Giáng Sinh (We Wish You a Merry Christmas)',
    bpm: 136,
    notes: [
      [74, 67, 1],
      [79, 67, 1], [79, 0, 0.5], [81, 0, 0.5], [79, 67, 0.5], [78, 0, 0.5],
      [76, 60, 1], [76, 0, 1], [76, 60, 1],
      [81, 69, 1], [81, 0, 0.5], [83, 0, 0.5], [81, 69, 0.5], [79, 0, 0.5],
      [78, 62, 1], [74, 0, 1], [74, 62, 1],
      [83, 71, 1], [83, 0, 0.5], [84, 0, 0.5], [83, 71, 0.5], [81, 0, 0.5],
      [79, 64, 1], [76, 0, 1], [74, 60, 0.5], [74, 0, 0.5],
      [76, 60, 1], [81, 62, 1], [78, 62, 1],
      [79, 67, 2], [0, 0, 1],
    ],
  },
  {
    id: 'deck-the-halls',
    titleVi: 'Trang Hoàng Mùa Lễ Hội (Deck the Halls)',
    bpm: 124,
    notes: [
      [79, 60, 1.5], [77, 0, 0.5], [76, 64, 1], [74, 0, 1],
      [72, 60, 1], [74, 0, 1], [76, 64, 1], [72, 0, 1],
      [74, 62, 0.5], [76, 0, 0.5], [77, 65, 0.5], [74, 0, 0.5], [76, 67, 1.5], [74, 0, 0.5],
      [72, 60, 1], [71, 67, 1], [72, 60, 2],
      [74, 67, 1.5], [76, 0, 0.5], [77, 67, 1], [74, 0, 1],
      [76, 60, 1.5], [77, 0, 0.5], [79, 64, 1], [74, 0, 1],
      [76, 65, 0.5], [78, 0, 0.5], [79, 67, 1], [81, 65, 0.5], [83, 0, 0.5], [84, 60, 1],
      [83, 67, 1], [81, 65, 1], [79, 67, 2],
    ],
  },
  {
    id: 'o-christmas-tree',
    titleVi: 'Cây Thông Giáng Sinh (O Christmas Tree)',
    bpm: 102,
    notes: [
      [72, 65, 1],
      [77, 65, 0.75], [77, 0, 0.25], [77, 69, 1], [79, 0, 1],
      [81, 65, 0.75], [81, 0, 0.25], [81, 69, 1.5], [81, 0, 0.5],
      [79, 60, 0.5], [81, 0, 0.5], [82, 67, 1], [76, 60, 1],
      [79, 60, 1], [77, 65, 2],
      [84, 65, 0.5], [84, 0, 0.5], [81, 65, 0.5], [86, 0, 0.5], [84, 65, 1],
      [84, 60, 0.5], [82, 0, 0.5], [82, 67, 2],
      [82, 67, 0.5], [82, 0, 0.5], [79, 60, 0.5], [84, 0, 0.5], [82, 60, 1],
      [82, 65, 0.5], [81, 0, 0.5], [81, 65, 2],
    ],
  },
];

export type InstrumentVoice = 'vinyl' | 'piano';

export class ChristmasAudioEngine {
  private ctx: AudioContext | null = null;
  private playing = false;
  private muted = false;
  private trackIndex = 0;
  private stepIndex = 0;
  private voice: InstrumentVoice = 'vinyl';
  private nextTimer: number | null = null;
  private onNoteTrigger?: (midi: number, voice: InstrumentVoice) => void;

  constructor(muted = false, onNoteTrigger?: (midi: number, voice: InstrumentVoice) => void) {
    this.muted = muted;
    this.onNoteTrigger = onNoteTrigger;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      if (!this.ctx) this.ctx = new Ctor();
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  getCurrentTrack(): ChristmasTrack {
    return CHRISTMAS_TRACKS[this.trackIndex];
  }

  isPlaying(): boolean {
    return this.playing;
  }

  isMuted(): boolean {
    return this.muted;
  }

  getVoice(): InstrumentVoice {
    return this.voice;
  }

  setVoice(voice: InstrumentVoice): void {
    this.voice = voice;
  }

  start(voice?: InstrumentVoice): ChristmasTrack {
    if (voice) this.voice = voice;
    this.muted = false;
    this.playing = true;
    this.clearTimer();
    this.scheduleNextNote();
    return this.getCurrentTrack();
  }

  pause(): void {
    this.playing = false;
    this.clearTimer();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.clearTimer();
    } else if (this.playing) {
      this.scheduleNextNote();
    }
  }

  nextTrack(voice?: InstrumentVoice): ChristmasTrack {
    this.trackIndex = (this.trackIndex + 1) % CHRISTMAS_TRACKS.length;
    this.stepIndex = 0;
    if (voice) this.voice = voice;
    this.muted = false;
    this.playing = true;
    this.clearTimer();
    this.scheduleNextNote();
    return this.getCurrentTrack();
  }

  playBellChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [freq, gainVal] of [
      [1318.5, 0.055],
      [2637.0, 0.025],
      [3951.0, 0.012],
    ]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.4);
    }
  }

  private scheduleNextNote(): void {
    if (!this.playing) return;
    const track = this.getCurrentTrack();
    const [melodyMidi, bassMidi, beats] = track.notes[this.stepIndex % track.notes.length];
    this.stepIndex = (this.stepIndex + 1) % track.notes.length;

    const beatMs = (60 / track.bpm) * 1000;
    const durSec = Math.max(0.25, (beats * beatMs) / 1000);

    if (melodyMidi > 0) {
      this.onNoteTrigger?.(melodyMidi, this.voice);
      this.triggerVoiceNote(melodyMidi, durSec * 1.25, false);
    }
    if (bassMidi > 0) {
      this.triggerVoiceNote(bassMidi, durSec * 1.55, true);
    }

    this.nextTimer = window.setTimeout(() => {
      this.scheduleNextNote();
    }, beats * beatMs);
  }

  private triggerVoiceNote(midi: number, duration: number, isBass: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    if (this.voice === 'piano') {
      // Expressive warm upright piano voice (fundamental + 2nd/3rd harmonics + soft lowpass decay)
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isBass ? 950 : 2800, now);
      filter.frequency.exponentialRampToValueAtTime(isBass ? 320 : 680, now + duration);

      const master = ctx.createGain();
      const peak = isBass ? 0.042 : 0.056;
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(peak, now + 0.012);
      master.gain.exponentialRampToValueAtTime(peak * 0.45, now + 0.16);
      master.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.35);

      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);
      const g2 = ctx.createGain();
      g2.gain.value = 0.28;

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(master);
      master.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration + 0.4);
      osc2.stop(now + duration + 0.4);
    } else {
      // Warm vinyl Rhodes / holiday music-box tone
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      const hGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 3, now);
      hGain.gain.value = isBass ? 0.05 : 0.12;

      const peak = isBass ? 0.03 : 0.044;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.45);

      osc.connect(gain);
      harmonic.connect(hGain);
      hGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      harmonic.start(now);
      osc.stop(now + duration + 0.5);
      harmonic.stop(now + duration + 0.5);
    }
  }

  private clearTimer(): void {
    if (this.nextTimer !== null) {
      window.clearTimeout(this.nextTimer);
      this.nextTimer = null;
    }
  }

  dispose(): void {
    this.pause();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
