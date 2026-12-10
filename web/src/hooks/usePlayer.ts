import { useCallback, useEffect, useRef, useState } from "react";
import { SeedSynth } from "../engine/synth";
import type { Patch } from "../types/pattern";

export interface PlayerApi {
  playing: boolean;
  targetKey: string | null;
  activeStep: number;
  pulse: number;
  play: (key: string, patch: Patch) => void;
  stop: () => void;
  toggle: (key: string, patch: Patch) => void;
  update: (patch: Patch) => void;
  audition: (patch: Patch, step: number) => void;
  isPlaying: (key: string) => boolean;
}

export function usePlayer(): PlayerApi {
  const synthRef = useRef<SeedSynth | null>(null);
  if (!synthRef.current) {
    synthRef.current = new SeedSynth();
  }

  const [targetKey, setTargetKey] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState(-1);
  const [pulse, setPulse] = useState(0);
  const targetRef = useRef<string | null>(null);
  targetRef.current = targetKey;

  useEffect(() => {
    const synth = synthRef.current;
    if (!synth) return;
    const unsubscribe = synth.onStep((step, leadHit, bassHit) => {
      setActiveStep(step);
      if (leadHit || bassHit) {
        setPulse((value) => (value === 0 ? 1 : 0));
      }
    });
    return () => {
      unsubscribe();
      synth.stop();
    };
  }, []);

  const stop = useCallback(() => {
    synthRef.current?.stop();
    setTargetKey(null);
    setActiveStep(-1);
  }, []);

  const play = useCallback((key: string, patch: Patch) => {
    synthRef.current?.start(patch);
    setTargetKey(key);
  }, []);

  const toggle = useCallback(
    (key: string, patch: Patch) => {
      if (targetRef.current === key && synthRef.current?.isPlaying()) {
        stop();
      } else {
        play(key, patch);
      }
    },
    [play, stop],
  );

  const update = useCallback((patch: Patch) => {
    if (targetRef.current !== null) {
      synthRef.current?.setPatch(patch);
    }
  }, []);

  const audition = useCallback((patch: Patch, step: number) => {
    synthRef.current?.audition(patch, step);
  }, []);

  const isPlaying = useCallback(
    (key: string) => targetKey === key && (synthRef.current?.isPlaying() ?? false),
    [targetKey],
  );

  return {
    playing: targetKey !== null,
    targetKey,
    activeStep,
    pulse,
    play,
    stop,
    toggle,
    update,
    audition,
    isPlaying,
  };
}
