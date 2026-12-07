import { useEffect, useState } from "react";
import { SequencerGrid } from "../components/SequencerGrid";
import { OrigamiSvg } from "../components/OrigamiSvg";
import {
  MAX_BPM,
  MAX_CREASE_DEPTH,
  MAX_TWIST,
  MIN_BPM,
  MIN_CREASE_DEPTH,
  MIN_TWIST,
  encodePatch,
  patchFromSeed,
  validatePatch,
} from "../engine/genome";
import { randomUint64, parseSeed } from "../engine/rng";
import type { PlayerApi } from "../hooks/usePlayer";
import { validateTitle } from "../lib/format";
import {
  DEFAULT_REALM_PATH,
  buildGnokeyCallCmd,
  buildMintArgs,
  type NetworkPreset,
} from "../lib/gno";
import {
  PALETTES,
  SCALES,
  SYMMETRIES,
  WAVES,
  type KamiRecord,
  type Patch,
  type Symmetry,
} from "../types/kami";
import type { View } from "../types/ui";

interface StudioViewProps {
  player: PlayerApi;
  wallet: string;
  busy: boolean;
  network: NetworkPreset;
  onMint: (title: string, patch: Patch) => Promise<KamiRecord[] | null>;
  onNavigate: (view: View) => void;
  onNotice: (message: string) => void;
  onConnect: () => void;
}

export function StudioView({
  player,
  wallet,
  busy,
  network,
  onMint,
  onNavigate,
  onNotice,
  onConnect,
}: StudioViewProps) {
  const [draft, setDraft] = useState<Patch>(() => patchFromSeed(7919n));
  const [seedInput, setSeedInput] = useState("7919");
  const [title, setTitle] = useState("Untitled Kami");
  const [formError, setFormError] = useState("");

  const { update, toggle, isPlaying, audition, activeStep, pulse } = player;
  const playing = isPlaying("studio");
  const readOnly = network.id === "preview";

  useEffect(() => {
    update(draft);
  }, [draft, update]);

  function setField<K extends keyof Patch>(key: K, value: Patch[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
  }

  function handleSeedInput(rawValue: string) {
    const raw = rawValue.replace(/\D/g, "").slice(0, 20);
    setSeedInput(raw);
    const parsed = parseSeed(raw);
    if (parsed !== null) {
      setDraft((previous) => ({ ...previous, seed: parsed.toString() }));
    }
  }

  function handleDerive() {
    const parsed = parseSeed(seedInput);
    if (parsed === null) {
      setFormError("Seed must be a decimal uint64 (0 to 18446744073709551615).");
      return;
    }
    setFormError("");
    setDraft(patchFromSeed(parsed));
  }

  function handleRandomize() {
    const seed = randomUint64();
    setSeedInput(seed.toString());
    setDraft(patchFromSeed(seed));
    setFormError("");
  }

  function toggleLead(step: number) {
    const next = { ...draft, leadMask: (draft.leadMask ^ (1 << step)) & 0xffff };
    setDraft(next);
    if ((next.leadMask & (1 << step)) !== 0) audition(next, step);
  }

  function toggleBass(step: number) {
    const next = { ...draft, bassMask: (draft.bassMask ^ (1 << step)) & 0xffff };
    setDraft(next);
    if ((next.bassMask & (1 << step)) !== 0) audition(next, step);
  }

  async function handleMint() {
    if (!canMint) return;
    setFormError("");
    const records = await onMint(title.trim(), draft);
    if (records) onNavigate("gallery");
  }

  async function copy(value: string, label: string) {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      onNotice(`${label} copied to clipboard.`);
    } catch {
      onNotice("Clipboard is not available in this browser.");
    }
  }

  const palette = PALETTES[draft.palette] ?? PALETTES[0]!;
  const scale = SCALES[draft.scale] ?? SCALES[0]!;
  const voice = WAVES[draft.wave] ?? WAVES[0];
  const titleError = validateTitle(title);
  const patchError = validatePatch(draft);
  const seedValue = parseSeed(seedInput);
  const canMint =
    !readOnly && wallet !== "" && !busy && titleError === null && patchError === null && seedValue !== null;

  const mintArgs = buildMintArgs(title.trim() || "Untitled Kami", draft);
  const encoded = encodePatch(draft);
  const gnokeyCommand = buildGnokeyCallCmd({
    realmPath: DEFAULT_REALM_PATH,
    func: "MintPatch",
    args: mintArgs,
    chainId: network.chainId,
    remote: network.rpcUrl,
  });

  const blockers = [
    readOnly ? "Offline Preview is read-only." : null,
    !readOnly && wallet === "" ? "Connect Adena to sign the mint." : null,
    titleError,
    patchError,
    seedValue === null ? "Seed must be a decimal uint64." : null,
  ].filter((value): value is string => Boolean(value));

  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <span className="section-heading__index">02 / CREATE</span>
          <h2>The studio</h2>
          <p>Set the paper, tempo, and voice. Every adjustment changes one on-chain genome.</p>
        </div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={handleRandomize}>
            Randomize ↻
          </button>
        </div>
      </div>

      <div className="studio-layout">
        <div className="panel studio-art">
          <div className="studio-art__frame">
            <OrigamiSvg
              patch={draft}
              activeStep={playing ? activeStep : -1}
              pulse={playing && pulse === 1}
              size={420}
              title={title || "Studio Kami"}
            />
          </div>

          <div className="player-row">
            <button
              type="button"
              className="play-button"
              onClick={() => toggle("studio", draft)}
              aria-label={playing ? "Stop the studio preview" : "Play the studio preview"}
            >
              {playing ? "■" : "▶"}
            </button>
            <div className="player-row__text">
              <strong>{playing ? "PLAYING LIVE" : "READY TO PLAY"}</strong>
              <small>
                {draft.bpm} BPM · {scale.name} · {voice}
              </small>
            </div>
            <span className={`equalizer ${playing ? "is-live" : ""}`} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          </div>

          <div className="chip-row">
            <span className="chip">{draft.symmetry}-fold</span>
            <span className="chip">{palette.name}</span>
            <span className="chip">{scale.name}</span>
            <span className="chip">{draft.creaseDepth} layers</span>
            <span className="chip">{draft.foldTwist}° twist</span>
          </div>

          <p className="studio-art__note">
            This preview is generated from the same integer geometry as the on-chain SVG. The
            seed, masks, and every control below are the mint arguments.
          </p>
        </div>

        <div className="panel studio-controls">
          <label className="field">
            <span className="field__label">
              TITLE <small>48 BYTES MAX</small>
            </span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={64}
              placeholder="Name this Kami"
            />
            {titleError ? <span className="field__error">{titleError}</span> : null}
          </label>

          <div className="seed-row">
            <label className="field">
              <span className="field__label">INTEGER SEED</span>
              <input
                value={seedInput}
                onChange={(event) => handleSeedInput(event.target.value)}
                inputMode="numeric"
                placeholder="0"
              />
            </label>
            <button type="button" className="btn btn--outline" onClick={handleDerive}>
              Derive
            </button>
            <button type="button" className="btn btn--dark" onClick={handleRandomize}>
              Random ↻
            </button>
          </div>

          <div className="control-grid">
            <label className="field">
              <span className="field__label">SYMMETRY</span>
              <select
                value={draft.symmetry}
                onChange={(event) => setField("symmetry", Number(event.target.value) as Symmetry)}
              >
                {SYMMETRIES.map((symmetry) => (
                  <option key={symmetry} value={symmetry}>
                    {symmetry}-fold
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field__label">PALETTE</span>
              <select
                value={draft.palette}
                onChange={(event) => setField("palette", Number(event.target.value))}
              >
                {PALETTES.map((item, index) => (
                  <option key={item.name} value={index}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field__label">SCALE</span>
              <select
                value={draft.scale}
                onChange={(event) => setField("scale", Number(event.target.value))}
              >
                {SCALES.map((item, index) => (
                  <option key={item.name} value={index}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field__label">VOICE</span>
              <select
                value={draft.wave}
                onChange={(event) => setField("wave", Number(event.target.value))}
              >
                {WAVES.map((item, index) => (
                  <option key={item} value={index}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="range-field">
            <div className="range-field__head">
              <span>TEMPO</span>
              <b>{draft.bpm} BPM</b>
            </div>
            <input
              type="range"
              min={MIN_BPM}
              max={MAX_BPM}
              value={draft.bpm}
              onChange={(event) => setField("bpm", Number(event.target.value))}
            />
          </div>

          <div className="control-grid">
            <label className="field">
              <span className="field__label">
                LAYERS <small>{MIN_CREASE_DEPTH}–{MAX_CREASE_DEPTH}</small>
              </span>
              <input
                type="range"
                min={MIN_CREASE_DEPTH}
                max={MAX_CREASE_DEPTH}
                value={draft.creaseDepth}
                onChange={(event) => setField("creaseDepth", Number(event.target.value))}
              />
            </label>

            <label className="field">
              <span className="field__label">
                FOLD TWIST <small>{MIN_TWIST}°–{MAX_TWIST}°</small>
              </span>
              <input
                type="range"
                min={MIN_TWIST}
                max={MAX_TWIST}
                value={draft.foldTwist}
                onChange={(event) => setField("foldTwist", Number(event.target.value))}
              />
            </label>
          </div>

          <div className="sequencer-wrap">
            <div className="sequencer-wrap__head">
              <span>16-STEP PATTERN</span>
              <small>click to edit · 4/4 groups</small>
            </div>
            <SequencerGrid
              leadMask={draft.leadMask}
              bassMask={draft.bassMask}
              activeStep={playing ? activeStep : -1}
              onToggleLead={toggleLead}
              onToggleBass={toggleBass}
            />
          </div>

          <div className="code-row">
            <span>ENCODED GENOME</span>
            <code>{encoded}</code>
            <button type="button" className="btn btn--ghost btn--tiny" onClick={() => void copy(encoded, "Genome")}>
              Copy
            </button>
          </div>

          <details className="code-details">
            <summary>gnokey command</summary>
            <pre>{gnokeyCommand}</pre>
            <button
              type="button"
              className="btn btn--ghost btn--tiny"
              onClick={() => void copy(gnokeyCommand, "Command")}
            >
              Copy command
            </button>
          </details>

          {formError ? (
            <p className="form-error" role="alert">
              {formError}
            </p>
          ) : null}

          {blockers.length > 0 ? (
            <ul className="blockers">
              {blockers.map((blocker) => (
                <li key={blocker}>{blocker}</li>
              ))}
            </ul>
          ) : null}

          {!readOnly && wallet === "" ? (
            <button type="button" className="btn btn--outline btn--full" onClick={onConnect}>
              Connect Adena to mint
            </button>
          ) : null}

          <button
            type="button"
            className="btn btn--primary btn--full"
            disabled={!canMint}
            onClick={() => void handleMint()}
          >
            {busy ? "Waiting for wallet…" : "Mint this Kami on-chain ↗"}
          </button>

          <p className="tiny">
            Minting is free apart from chain gas. The studio sends `MintPatch` with every field
            above; the chain validates the same bounds the preview does.
          </p>
        </div>
      </div>
    </section>
  );
}
