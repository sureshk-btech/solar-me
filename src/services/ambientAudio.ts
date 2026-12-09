interface PlanetSoundProfile {
  frequencies: [number, number, number, number];
  filterCutoff: number;
  chimeFreq: number;
}

const SOUND_PROFILES: Record<string, PlanetSoundProfile> = {
  overview: {
    frequencies: [73.42, 110.0, 146.83, 185.0], // Warm D open fifth
    filterCutoff: 340,
    chimeFreq: 293.66,
  },
  sun: {
    frequencies: [65.41, 98.0, 146.83, 196.0], // Radiant C major-9th
    filterCutoff: 450,
    chimeFreq: 392.0,
  },
  mercury: {
    frequencies: [82.41, 123.47, 185.0, 220.0], // Crisp E sus4
    filterCutoff: 420,
    chimeFreq: 440.0,
  },
  venus: {
    frequencies: [87.31, 130.81, 196.0, 220.0], // Lush F Lydian velvet
    filterCutoff: 370,
    chimeFreq: 349.23,
  },
  earth: {
    frequencies: [73.42, 110.0, 138.59, 185.0], // Nostalgic D major-7th
    filterCutoff: 400,
    chimeFreq: 329.63,
  },
  mars: {
    frequencies: [55.0, 82.41, 123.47, 130.81], // Curious A minor-9th
    filterCutoff: 310,
    chimeFreq: 261.63,
  },
  jupiter: {
    frequencies: [49.0, 73.42, 110.0, 146.83], // Expansive G deep fifths
    filterCutoff: 280,
    chimeFreq: 246.94,
  },
  saturn: {
    frequencies: [77.78, 116.54, 174.61, 233.08], // Dreamlike Eb cinematic shimmer
    filterCutoff: 430,
    chimeFreq: 369.99,
  },
  neptune: {
    frequencies: [65.41, 98.0, 116.54, 146.83], // Deep aquatic C Dorian
    filterCutoff: 260,
    chimeFreq: 233.08,
  },
  pluto: {
    frequencies: [46.25, 69.3, 103.83, 110.0], // Sub-cosmic F# solitary drone
    filterCutoff: 215,
    chimeFreq: 207.65,
  },
};

/**
 * Original generative Web Audio API adaptive space soundscape.
 * Never autoplays; activates strictly on explicit user gesture and morphs
 * smoothly into each planet's unique harmonic chord.
 */
class AmbientSpaceAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private lfo: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private isPlaying = false;
  private currentDestination = 'overview';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0.0001;

      const profile = SOUND_PROFILES[this.currentDestination] ?? SOUND_PROFILES.overview;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = profile.filterCutoff;
      lowpass.Q.value = 1.25;

      // Subtle slow filter breathing LFO
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.055;
      lfoGain.gain.value = 75;
      lfo.connect(lfoGain);
      lfoGain.connect(lowpass.frequency);
      lfo.start();

      const types: OscillatorType[] = ['sine', 'triangle', 'sine', 'sine'];
      const gains = [0.28, 0.14, 0.11, 0.055];

      profile.frequencies.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const oscGain = ctx.createGain();
        osc.type = types[idx];
        osc.frequency.value = freq;
        osc.detune.value = (idx - 1.5) * 4.5;
        oscGain.gain.value = gains[idx];
        osc.connect(oscGain);
        oscGain.connect(lowpass);
        osc.start();
        this.oscillators.push(osc);
      });

      lowpass.connect(master);
      master.connect(ctx.destination);

      // Pre-generate 2s soft pink-ish noise buffer for subtle cosmic flight whooshes
      const sampleRate = ctx.sampleRate;
      const buf = ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.015) * 0.45;
      }

      this.ctx = ctx;
      this.masterGain = master;
      this.lowpass = lowpass;
      this.lfo = lfo;
      this.noiseBuffer = buf;
    }

    return this.ctx;
  }

  public async setEnabled(enabled: boolean): Promise<boolean> {
    if (enabled) {
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return false;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.09, now + 1.2);
      this.isPlaying = true;
      this.setPlanetProfile(this.currentDestination, false);
      return true;
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    }
    this.isPlaying = false;
    return false;
  }

  public setPlanetProfile(planetId: string | null, withFlightCue = true) {
    const key = planetId && SOUND_PROFILES[planetId] ? planetId : 'overview';
    const changed = key !== this.currentDestination;
    this.currentDestination = key;

    if (!this.isPlaying || !this.ctx || !this.lowpass || this.ctx.state !== 'running') {
      return;
    }

    const profile = SOUND_PROFILES[key];
    const now = this.ctx.currentTime;

    this.oscillators.forEach((osc, idx) => {
      const targetFreq = profile.frequencies[idx] ?? profile.frequencies[0];
      osc.frequency.cancelScheduledValues(now);
      osc.frequency.setValueAtTime(Math.max(20, osc.frequency.value), now);
      osc.frequency.exponentialRampToValueAtTime(targetFreq, now + 2.1);
    });

    this.lowpass.frequency.cancelScheduledValues(now);
    this.lowpass.frequency.setValueAtTime(Math.max(60, this.lowpass.frequency.value), now);
    this.lowpass.frequency.exponentialRampToValueAtTime(profile.filterCutoff, now + 1.9);

    if (withFlightCue && changed) {
      this.playFlightWhoosh(profile.chimeFreq);
    }
  }

  public playFlightWhoosh(chimeFreq = 329.63) {
    if (!this.isPlaying || !this.ctx || this.ctx.state !== 'running') {
      return;
    }

    const now = this.ctx.currentTime;

    // Gentle low-pass filtered cosmic flight whoosh
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.4;
      filter.frequency.setValueAtTime(140, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.65);
      filter.frequency.exponentialRampToValueAtTime(120, now + 1.55);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.032, now + 0.45);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

      noise.connect(filter);
      filter.connect(env);
      env.connect(this.ctx.destination);
      noise.start(now);
      noise.stop(now + 1.65);
    }

    // Soft crystalline arrival tone tuned to the destination planet's key
    const osc = this.ctx.createOscillator();
    const toneEnv = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(chimeFreq * 0.75, now);
    osc.frequency.exponentialRampToValueAtTime(chimeFreq, now + 0.9);

    toneEnv.gain.setValueAtTime(0.0001, now);
    toneEnv.gain.linearRampToValueAtTime(0.028, now + 0.18);
    toneEnv.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);

    osc.connect(toneEnv);
    toneEnv.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 1.3);
  }

  public dispose() {
    this.oscillators.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // Ignore already stopped oscillators
      }
    });
    this.oscillators = [];
    if (this.lfo) {
      try {
        this.lfo.stop();
      } catch {
        // Ignore
      }
      this.lfo = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.lowpass = null;
    this.noiseBuffer = null;
    this.isPlaying = false;
  }
}

export const ambientSpaceAudio = new AmbientSpaceAudio();
