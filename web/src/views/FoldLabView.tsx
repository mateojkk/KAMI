import { useEffect, useMemo, useState } from "react";
import { OrigamiSvg } from "../components/OrigamiSvg";
import { foldPatches } from "../engine/fold";
import { encodePatch } from "../engine/genome";
import { parseSeed, randomUint64 } from "../engine/rng";
import type { PlayerApi } from "../hooks/usePlayer";
import { validateTitle } from "../lib/format";
import type { NetworkPreset } from "../lib/gno";
import {
  PALETTES,
  SCALES,
  WAVES,
  type KamiRecord,
} from "../types/kami";
import type { View } from "../types/ui";

interface FoldLabViewProps {
  records: KamiRecord[];
  player: PlayerApi;
  wallet: string;
  busy: boolean;
  network: NetworkPreset;
  onFold: (idA: number, idB: number, title: string, salt: string) => Promise<KamiRecord[] | null>;
  onNavigate: (view: View) => void;
  onNotice: (message: string) => void;
  onConnect: () => void;
}

export function FoldLabView({
  records,
  player,
  wallet,
  busy,
  network,
  onFold,
  onNavigate,
  onNotice,
  onConnect,
}: FoldLabViewProps) {
  const [parentA, setParentA] = useState(0);
  const [parentB, setParentB] = useState(0);
  const [saltInput, setSaltInput] = useState("4701");
  const [title, setTitle] = useState("First Fold");
  const [formError, setFormError] = useState("");

  const { update, toggle, isPlaying, activeStep, pulse } = player;
  const playing = isPlaying("fold-child");
  const readOnly = network.id === "preview";

  const effectiveA = records.some((record) => record.id === parentA)
    ? parentA
    : (records[0]?.id ?? 0);
  const effectiveB =
    records.some((record) => record.id === parentB) && parentB !== effectiveA
      ? parentB
      : (records.find((record) => record.id !== effectiveA)?.id ?? 0);

  const a = records.find((record) => record.id === effectiveA) ?? null;
  const b = records.find((record) => record.id === effectiveB) ?? null;
  const saltValue = parseSeed(saltInput);
  const titleError = validateTitle(title);

  const child = useMemo(() => {
    if (!a || !b || a.id === b.id || saltValue === null) return null;
    return foldPatches(a.patch, b.patch, saltValue);
  }, [a, b, saltValue]);

  useEffect(() => {
    if (child) update(child);
  }, [child, update]);

  const childGeneration = a && b ? Math.max(a.generation, b.generation) + 1 : 1;
  const palette = child ? (PALETTES[child.palette] ?? PALETTES[0]!) : null;
  const scale = child ? (SCALES[child.scale] ?? SCALES[0]!) : null;
  const voice = child ? (WAVES[child.wave] ?? WAVES[0]) : null;

  const canFold =
    !readOnly &&
    wallet !== "" &&
    !busy &&
    a !== null &&
    b !== null &&
    a.id !== b.id &&
    child !== null &&
    saltValue !== null &&
    titleError === null;

  async function handleFold() {
    if (!canFold || !a || !b || saltValue === null) return;
    setFormError("");
    const result = await onFold(a.id, b.id, title.trim(), saltValue.toString());
    if (!result) return;
    onNavigate("gallery");
  }

  function handleShuffle() {
    setSaltInput(randomUint64().toString());
    setFormError("");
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

  const blockers = [
    readOnly ? "Offline Preview is read-only." : null,
    !readOnly && wallet === "" ? "Connect Adena to sign the fold." : null,
    titleError,
    saltValue === null ? "Fold salt must be a decimal uint64." : null,
    records.length < 2 ? "At least two Kamis are needed to fold." : null,
  ].filter((value): value is string => Boolean(value));

  const childKey = "fold-child";

  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <span className="section-heading__index">03 / COMBINE</span>
          <h2>Fold lab</h2>
          <p>
            Choose two Kamis. Their geometry, rhythm, and voice become a new, repeatable form.
          </p>
        </div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={handleShuffle}>
            Reshuffle salt ↻
          </button>
        </div>
      </div>

      <div className="fold-layout">
        <ParentCard
          label="PARENT A / FIRST FOLD"
          records={records}
          selectedId={effectiveA}
          disabledId={effectiveB}
          onChange={setParentA}
          record={a}
        />

        <div className="fold-sign" aria-hidden="true">
          ×<span>FOLD</span>
        </div>

        <ParentCard
          label="PARENT B / SECOND FOLD"
          records={records}
          selectedId={effectiveB}
          disabledId={effectiveA}
          onChange={setParentB}
          record={b}
        />

        <div className="fold-child panel">
          <span className="section-heading__index">THE NEXT GENERATION</span>

          {child && palette && scale && voice ? (
            <>
              <div className="fold-child__art">
                <OrigamiSvg
                  patch={child}
                  generation={childGeneration}
                  activeStep={playing ? activeStep : -1}
                  pulse={playing && pulse === 1}
                  size={320}
                  title="Folded child preview"
                />
              </div>

              <div className="fold-child__fields">
                <div>
                  <span>FORM</span>
                  <b>
                    {child.symmetry}-fold · {child.creaseDepth} layers
                  </b>
                </div>
                <div>
                  <span>PALETTE / SCALE</span>
                  <b>
                    {palette.name} / {scale.name}
                  </b>
                </div>
                <div>
                  <span>VOICE / TEMPO</span>
                  <b>
                    {voice} / {child.bpm} BPM
                  </b>
                </div>
                <div>
                  <span>GENERATION</span>
                  <b>GEN {childGeneration}</b>
                </div>
              </div>

              <div className="chip-row">
                <span className="chip">{child.foldTwist}° twist</span>
                <span className="chip">{palette.name}</span>
              </div>

              <button
                type="button"
                className="btn btn--outline btn--full"
                onClick={() => toggle(childKey, child)}
              >
                {playing ? "Stop the fold preview ■" : "Hear the fold ▶"}
              </button>
            </>
          ) : (
            <div className="fold-child__empty">
              <span aria-hidden="true">紙 × 紙</span>
              <p>Select two different Kamis to preview the next generation.</p>
            </div>
          )}
        </div>
      </div>

      <div className="panel fold-form">
        <label className="field">
          <span className="field__label">
            CHILD TITLE <small>48 BYTES MAX</small>
          </span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={64}
            placeholder="Name the folded Kami"
          />
          {titleError ? <span className="field__error">{titleError}</span> : null}
        </label>

        <div className="seed-row">
          <label className="field">
            <span className="field__label">FOLD SALT</span>
            <input
              value={saltInput}
              onChange={(event) => setSaltInput(event.target.value.replace(/\D/g, "").slice(0, 20))}
              inputMode="numeric"
              placeholder="4701"
            />
          </label>
          <button type="button" className="btn btn--outline" onClick={handleShuffle}>
            Reshuffle ↻
          </button>
        </div>

        {child ? (
          <div className="code-row">
            <span>CHILD GENOME</span>
            <code>{encodePatch(child)}</code>
            <button
              type="button"
              className="btn btn--ghost btn--tiny"
              onClick={() => void copy(encodePatch(child), "Child genome")}
            >
              Copy
            </button>
          </div>
        ) : null}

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

        <div className="fold-actions">
          {!readOnly && wallet === "" ? (
            <button type="button" className="btn btn--outline" onClick={onConnect}>
              Connect Adena
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn--primary"
            disabled={!canFold}
            onClick={() => void handleFold()}
          >
            {busy ? "Waiting for wallet…" : "Fold on-chain ↗"}
          </button>
        </div>

        <p className="tiny">
          The salt is the entire fold input, so this preview is exactly what the chain stores.
          Optional parent tribute is supported by the realm; this studio submits a zero-tribute
          fold. Folding records both parents and increments the generation.
        </p>
      </div>
    </section>
  );
}

interface ParentCardProps {
  label: string;
  records: KamiRecord[];
  selectedId: number;
  disabledId: number;
  onChange: (id: number) => void;
  record: KamiRecord | null;
}

function ParentCard({ label, records, selectedId, disabledId, onChange, record }: ParentCardProps) {
  return (
    <div className="fold-parent panel">
      <span className="section-heading__index">{label}</span>
      <select
        value={selectedId}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
      >
        {records.map((item) => (
          <option key={item.id} value={item.id} disabled={item.id === disabledId}>
            #{item.id} {item.title}
          </option>
        ))}
      </select>

      {record ? (
        <>
          <div className="fold-parent__art">
            <OrigamiSvg
              patch={record.patch}
              generation={record.generation}
              size={260}
              title={record.title}
            />
          </div>
          <div className="fold-parent__meta">
            <strong>#{record.id} {record.title}</strong>
            <small>
              GEN {record.generation} · {PALETTES[record.patch.palette]?.name ?? "Unknown"} /{" "}
              {SCALES[record.patch.scale]?.name ?? "Unknown"} · {record.patch.bpm} BPM
            </small>
          </div>
        </>
      ) : (
        <p className="fold-parent__empty">Choose a Kami.</p>
      )}
    </div>
  );
}
