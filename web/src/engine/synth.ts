import { Patch, SCALES } from "../types/kami";
import { splitMix64 } from "./origami";

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Polyphonic WebAudio synthesizer driven 1:1 by a Kami Patch genome.
 * Uses lookahead scheduling on AudioContext.currentTime for rock-solid rhythm.
 */
export class KamiSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private timerId: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private running = false;
  private patch: Patch | null = null;
  private stepListeners = new Set<(step: number, leadHit: boolean, bassHit: boolean) => void>();

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;

      const master = ctx.createGain();
      master.gain.value = 0.52;

      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.28;
      const fb = ctx.createGain();
      fb.gain.value = 0.28;
      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = "lowpass";
      wetFilter.frequency.value = 2600;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.26;

      master.connect(comp);
      master.connect(delay);
      delay.connect(wetFilter);
      wetFilter.connect(fb);
      fb.connect(delay);
      wetFilter.connect(wetGain);
      wetGain.connect(comp);
      comp.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.delayNode = delay;
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setPatch(patch: Patch): void {
    this.patch = patch;
    if (this.delayNode && this.ctx) {
      // Tempo-sync delay to dotted eighth note.
      const sixteenth = 60 / patch.bpm / 4;
      this.delayNode.delayTime.setTargetAtTime(Math.min(0.6, sixteenth * 3), this.ctx.currentTime, 0.05);
    }
  }

  public onStep(cb: (step: number, leadHit: boolean, bassHit: boolean) => void): () => void {
    this.stepListeners.add(cb);
    return () => this.stepListeners.delete(cb);
  }

  public isPlaying(): boolean {
    return this.running;
  }

  public start(patch: Patch): void {
    this.setPatch(patch);
    const ctx = this.ensureContext();
    if (this.running) return;
    this.running = true;
    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.04;
    this.timerId = window.setInterval(() => this.scheduler(), 25);
  }

  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const cb of this.stepListeners) {
      cb(-1, false, false);
    }
  }

  public triggerPreviewNote(patch: Patch, step: number): void {
    this.setPatch(patch);
    const ctx = this.ensureContext();
    this.scheduleStep(step, ctx.currentTime + 0.01, patch);
  }

  private scheduler(): void {
    if (!this.running || !this.ctx || !this.patch) return;
    const lookaheadSec = 0.12;
    while (this.nextNoteTime < this.ctx.currentTime + lookaheadSec) {
      this.scheduleStep(this.currentStep, this.nextNoteTime, this.patch);
      const stepDur = 60 / this.patch.bpm / 4; // 16th note
      this.nextNoteTime += stepDur;
      this.currentStep = (this.currentStep + 1) % 16;
    }
  }

  private scheduleStep(step: number, time: number, patch: Patch): void {
    if (!this.ctx || !this.masterGain) return;
    const leadHit = (patch.leadMask & (1 << step)) !== 0;
    const bassHit = (patch.bassMask & (1 << step)) !== 0;

    const scale = SCALES[patch.scale % SCALES.length];
    const seed = BigInt(patch.seed || "1");
    const stepHash = splitMix64(seed ^ BigInt(step * 7919 + 17));
    const baseMidi = 62; // D4

    if (leadHit) {
      const degree = Number(stepHash % BigInt(scale.intervals.length));
      const freq = midiToFreq(baseMidi + scale.intervals[degree]);
      this.playLeadVoice(time, freq, patch.wave, patch.creaseDepth);
    }

    if (bassHit) {
      const bassDeg = Number((stepHash >> 8n) % 3n);
      const interval = scale.intervals[bassDeg] ?? 0;
      const freq = midiToFreq(baseMidi - 24 + interval);
      this.playBassVoice(time, freq);
    }

    const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
    window.setTimeout(() => {
      if (!this.running) return;
      for (const cb of this.stepListeners) {
        cb(step, leadHit, bassHit);
      }
    }, delayMs);
  }

  private playLeadVoice(time: number, freq: number, wave: number, depth: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const out = this.masterGain;

    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";

    if (wave === 0) {
      // 0: Koto Pluck
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, time);
      const overtone = ctx.createOscillator();
      overtone.type = "sawtooth";
      overtone.frequency.setValueAtTime(freq * 2, time);

      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.18, time);
      overGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

      filter.frequency.setValueAtTime(3400 + depth * 350, time);
      filter.frequency.exponentialRampToValueAtTime(520, time + 0.35);

      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.24, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.55);

      osc.connect(filter);
      overtone.connect(overGain);
      overGain.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      osc.start(time);
      overtone.start(time);
      osc.stop(time + 0.6);
      overtone.stop(time + 0.2);
      return;
    }

    if (wave === 1) {
      // 1: Warm Sine
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = "sine";
      oscB.type = "sine";
      oscA.frequency.setValueAtTime(freq, time);
      oscB.frequency.setValueAtTime(freq * 1.004, time);

      filter.frequency.setValueAtTime(2200, time);
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.18, time + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.72);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      oscA.start(time);
      oscB.start(time);
      oscA.stop(time + 0.76);
      oscB.stop(time + 0.76);
      return;
    }

    if (wave === 2) {
      // 2: Paper Tri
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, time);
      filter.frequency.setValueAtTime(2400, time);
      filter.Q.value = 3.2;

      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.2, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.42);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(time);
      osc.stop(time + 0.46);
      return;
    }

    // 3: Shrine Bell (FM partial)
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    carrier.type = "sine";
    mod.type = "sine";
    carrier.frequency.setValueAtTime(freq, time);
    mod.frequency.setValueAtTime(freq * 2.41, time);
    modGain.gain.setValueAtTime(freq * 0.85, time);
    modGain.gain.exponentialRampToValueAtTime(1, time + 0.45);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.2, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.95);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(gain);
    gain.connect(out);

    carrier.start(time);
    mod.start(time);
    carrier.stop(time + 1.0);
    mod.stop(time + 0.55);
  }

  private playBassVoice(time: number, freq: number): void {
    if (!this.ctx || !this.masterGain) return;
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
    gain.gain.linearRampToValueAtTime(0.32, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.34);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.38);
  }
}

export const sharedSynth = new KamiSynth();
