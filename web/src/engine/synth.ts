import { SCALES, type Patch } from "../types/pattern";
import { splitMix64 } from "./rng";

type StepListener = (step: number, leadHit: boolean, bassHit: boolean) => void;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Polyphonic WebAudio synth driven entirely by a Pattern Patch.
 *
 * No audio files are loaded: the seed, scale, wave, and 16-bit masks are the
 * score. Scheduling uses a 25 ms timer with a 120 ms lookahead so the rhythm is
 * stable even when React is busy rendering.
 */
export class SeedSynth {
  private ctx: AudioContext | null = null;
  private voiceBus: GainNode | null = null;
  private delay: DelayNode | null = null;
  private timer: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private running = false;
  private patch: Patch | null = null;
  private listeners = new Set<StepListener>();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctor();

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.22;

      const master = ctx.createGain();
      master.gain.value = 0.55;

      const voiceBus = ctx.createGain();
      voiceBus.gain.value = 0.9;

      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.28;

      const feedback = ctx.createGain();
      feedback.gain.value = 0.26;

      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = "lowpass";
      wetFilter.frequency.value = 2400;

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.24;

      voiceBus.connect(master);
      voiceBus.connect(delay);
      delay.connect(wetFilter);
      wetFilter.connect(feedback);
      feedback.connect(delay);
      wetFilter.connect(wetGain);
      wetGain.connect(master);
      master.connect(compressor);
      compressor.connect(ctx.destination);

      this.ctx = ctx;
      this.voiceBus = voiceBus;
      this.delay = delay;
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public onStep(listener: StepListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public isPlaying(): boolean {
    return this.running;
  }

  public setPatch(patch: Patch): void {
    this.patch = patch;
    if (this.delay && this.ctx) {
      const sixteenth = 60 / Math.max(40, patch.bpm) / 4;
      this.delay.delayTime.setTargetAtTime(
        Math.min(0.6, sixteenth * 3),
        this.ctx.currentTime,
        0.05,
      );
    }
  }

  public start(patch: Patch): void {
    const ctx = this.ensureContext();
    this.setPatch(patch);
    if (this.running) return;

    if (this.voiceBus) {
      this.voiceBus.gain.cancelScheduledValues(ctx.currentTime);
      this.voiceBus.gain.setValueAtTime(0.9, ctx.currentTime);
    }

    this.running = true;
    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.06;
    this.timer = window.setInterval(() => this.tick(), 25);
  }

  public stop(): void {
    this.running = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.voiceBus) {
      this.voiceBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.voiceBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
    }
    this.emit(-1, false, false);
  }

  /** Audition one step without starting the loop (used by the sequencer). */
  public audition(patch: Patch, step: number): void {
    const ctx = this.ensureContext();
    this.setPatch(patch);
    this.scheduleStep(step, ctx.currentTime + 0.01, patch, false);
  }

  private tick(): void {
    if (!this.running || !this.ctx || !this.patch) return;
    const lookahead = 0.12;
    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.currentStep, this.nextNoteTime, this.patch, true);
      this.nextNoteTime += 60 / Math.max(40, this.patch.bpm) / 4;
      this.currentStep = (this.currentStep + 1) % 16;
    }
  }

  private scheduleStep(step: number, time: number, patch: Patch, notify: boolean): void {
    if (!this.ctx) return;

    const leadHit = (patch.leadMask & (1 << step)) !== 0;
    const bassHit = (patch.bassMask & (1 << step)) !== 0;
    const scale = SCALES[patch.scale] ?? SCALES[0]!;

    let seed: bigint;
    try {
      seed = BigInt(patch.seed || "0");
    } catch {
      seed = 0n;
    }

    const stepHash = splitMix64(seed ^ BigInt(step * 7919 + 17));
    const baseMidi = 62; // D4

    if (leadHit) {
      const degree = Number(stepHash % BigInt(scale.intervals.length));
      const interval = scale.intervals[degree] ?? 0;
      this.playLead(time, midiToFreq(baseMidi + interval), patch.wave, patch.layers);
    }

    if (bassHit) {
      const bassDegree = Number((stepHash >> 8n) % 3n);
      const interval = scale.intervals[bassDegree] ?? 0;
      this.playBass(time, midiToFreq(baseMidi - 24 + interval));
    }

    if (!notify) return;
    const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
    window.setTimeout(() => {
      if (!this.running) return;
      this.emit(step, leadHit, bassHit);
    }, delayMs);
  }

  private emit(step: number, leadHit: boolean, bassHit: boolean): void {
    for (const listener of this.listeners) {
      listener(step, leadHit, bassHit);
    }
  }

  private playLead(time: number, freq: number, wave: number, depth: number): void {
    if (!this.ctx || !this.voiceBus) return;
    const ctx = this.ctx;
    const bus = this.voiceBus;

    if (wave === 0) {
      // Koto pluck: triangle fundamental + fast-decaying saw overtone.
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const overGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, time);
      overtone.type = "sawtooth";
      overtone.frequency.setValueAtTime(freq * 2, time);
      overGain.gain.setValueAtTime(0.16, time);
      overGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(3300 + depth * 360, time);
      filter.frequency.exponentialRampToValueAtTime(520, time + 0.34);

      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.24, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.55);

      osc.connect(filter);
      overtone.connect(overGain);
      overGain.connect(filter);
      filter.connect(gain);
      gain.connect(bus);

      osc.start(time);
      overtone.start(time);
      osc.stop(time + 0.58);
      overtone.stop(time + 0.18);
      return;
    }

    if (wave === 1) {
      // Warm sine: two slightly detuned sines for a soft chorus.
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscA.type = "sine";
      oscB.type = "sine";
      oscA.frequency.setValueAtTime(freq, time);
      oscB.frequency.setValueAtTime(freq * 1.004, time);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2200, time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.18, time + 0.024);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.72);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(bus);

      oscA.start(time);
      oscB.start(time);
      oscA.stop(time + 0.74);
      oscB.stop(time + 0.74);
      return;
    }

    if (wave === 2) {
      // Paper triangle: short, dry, slightly resonant.
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, time);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2400, time);
      filter.Q.value = 3.2;

      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.2, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.42);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(time);
      osc.stop(time + 0.44);
      return;
    }

    // Shrine bell: two-operator FM with a long inharmonic tail.
    const carrier = ctx.createOscillator();
    const modulator = ctx.createOscillator();
    const modGain = ctx.createGain();
    const gain = ctx.createGain();

    carrier.type = "sine";
    modulator.type = "sine";
    carrier.frequency.setValueAtTime(freq, time);
    modulator.frequency.setValueAtTime(freq * 2.41, time);
    modGain.gain.setValueAtTime(freq * 0.85, time);
    modGain.gain.exponentialRampToValueAtTime(1, time + 0.45);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.2, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.95);

    modulator.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(gain);
    gain.connect(bus);

    carrier.start(time);
    modulator.start(time);
    carrier.stop(time + 0.98);
    modulator.stop(time + 0.5);
  }

  private playBass(time: number, freq: number): void {
    if (!this.ctx || !this.voiceBus) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(340, time);
    filter.frequency.exponentialRampToValueAtTime(110, time + 0.25);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.34, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.34);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.voiceBus);
    osc.start(time);
    osc.stop(time + 0.36);
  }
}
