import { useEffect, useMemo, useState } from "react";
import { PatternSvg } from "../components/PatternSvg";
import { remixPatches } from "../engine/remix";
import { encodePatch } from "../engine/genome";
import { parseSeed, randomUint64 } from "../engine/rng";
import type { PlayerApi } from "../hooks/usePlayer";
import { validateTitle } from "../lib/format";
import type { NetworkPreset } from "../lib/gno";
import {
  PALETTES,
  SCALES,
  WAVES,
  type PatternRecord,
} from "../types/pattern";
import type { View } from "../types/ui";

interface RemixViewProps {
  records: PatternRecord[];
  player: PlayerApi;
  wallet: string;
  busy: boolean;
  network: NetworkPreset;
  onRemix: (idA: number, idB: number, title: string, salt: string) => Promise<PatternRecord[] | null>;
  onNavigate: (view: View) => void;
  onNotice: (message: string) => void;
  onConnect: () => void;
}

export function RemixView({
  records,
  player,
  wallet,
  busy,
  network,
  onRemix,
  onNavigate,
  onNotice,
  onConnect,
}: RemixViewProps) {
  const [parentA, setParentA] = useState(0);
  const [parentB, setParentB] = useState(0);
  const [saltInput, setSaltInput] = useState("4701");
  const [title, setTitle] = useState("First Remix");
  const [formError, setFormError] = useState("");

  const { update, toggle, isPlaying, activeStep, pulse } = player;
  const playing = isPlaying("remix-child");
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
    return remixPatches(a.patch, b.patch, saltValue);
  }, [a, b, saltValue]);

  useEffect(() => {
    if (child) update(child);
  }, [child, update]);

  const childGeneration = a && b ? Math.max(a.generation, b.generation) + 1 : 1;
  const palette = child ? (PALETTES[child.palette] ?? PALETTES[0]!) : null;
  const scale = child ? (SCALES[child.scale] ?? SCALES[0]!) : null;
  const voice = child ? (WAVES[child.wave] ?? WAVES[0]) : null;

  const canRemix =
    !readOnly &&
    wallet !== "" &&
    !busy &&
    a !== null &&
    b !== null &&
    a.id !== b.id &&
    child !== null &&
    saltValue !== null &&
    titleError === null;

  async function handleRemix() {
    if (!canRemix || !a || !b || saltValue === null) return;
    setFormError("");
    const result = await onRemix(a.id, b.id, title.trim(), saltValue.toString());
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
    !readOnly && wallet === "" ? "Connect Adena to sign the remix." : null,
    titleError,
    saltValue === null ? "Remix salt must be a decimal uint64." : null,
    records.length < 2 ? "At least two Patterns are needed to remix." : null,
  ].filter((value): value is string => Boolean(value));

  const childKey = "remix-child";

  return (
    <section className="section">
      <div className="section-heading">
        <div>
          <h2>Remix</h2>
        </div>
        <div className="section-heading__actions">
          <button type="button" className="btn btn--outline" onClick={handleShuffle}>
            Reshuffle salt ↻
          </button>
        </div>
      </div>

      <div className="remix-layout">
        <ParentCard
          label="PARENT A / FIRST PATTERN"
          records={records}
          selectedId={effectiveA}
          disabledId={effectiveB}
          onChange={setParentA}
          record={a}
        />

        <div className="remix-sign" aria-hidden="true">
          ×<span>REMIX</span>
        </div>

        <ParentCard
          label="PARENT B / SECOND PATTERN"
          records={records}
          selectedId={effectiveB}
          disabledId={effectiveA}
          onChange={setParentB}
          record={b}
        />

        <div className="remix-child panel">
          <span className="section-heading__index">CHILD</span>

          {child && palette && scale && voice ? (
            <>
              <div className="remix-child__art">
                <PatternSvg
                  patch={child}
                  generation={childGeneration}
                  activeStep={playing ? activeStep : -1}
                  pulse={playing && pulse === 1}
                  size={320}
                  title="Remixed preview"
                />
              </div>

              <div className="remix-child__fields">
                <div>
                  <span>FORM</span>
                  <b>
                    {child.symmetry}-fold · {child.layers} layers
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
                <span className="chip">{child.twist}° twist</span>
                <span className="chip">{palette.name}</span>
              </div>

              <button
                type="button"
                className="btn btn--outline btn--full"
                onClick={() => toggle(childKey, child)}
              >
                {playing ? "Stop the remix preview ■" : "Hear the remix ▶"}
              </button>
            </>
          ) : (
            <div className="remix-child__empty">
              <span aria-hidden="true">◆ × ◆</span>
              <p>Select two different Patterns to preview the next generation.</p>
            </div>
          )}
        </div>
      </div>

      <div className="panel remix-form">
        <label className="field">
          <span className="field__label">
            CHILD TITLE <small>48 BYTES MAX</small>
          </span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={64}
            placeholder="Name the remixed pattern"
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

        <div className="remix-actions">
          {!readOnly && wallet === "" ? (
            <button type="button" className="btn btn--outline" onClick={onConnect}>
              Connect Adena
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn--primary"
            disabled={!canRemix}
            onClick={() => void handleRemix()}
          >
            {busy ? "Waiting for wallet…" : "Remix ↗"}
          </button>
        </div>

      </div>
    </section>
  );
}

interface ParentCardProps {
  label: string;
  records: PatternRecord[];
  selectedId: number;
  disabledId: number;
  onChange: (id: number) => void;
  record: PatternRecord | null;
}

function ParentCard({ label, records, selectedId, disabledId, onChange, record }: ParentCardProps) {
  return (
    <div className="remix-parent panel">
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
          <div className="remix-parent__art">
            <PatternSvg
              patch={record.patch}
              generation={record.generation}
              size={260}
              title={record.title}
            />
          </div>
          <div className="remix-parent__meta">
            <strong>#{record.id} {record.title}</strong>
            <small>
              GEN {record.generation} · {PALETTES[record.patch.palette]?.name ?? "Unknown"} /{" "}
              {SCALES[record.patch.scale]?.name ?? "Unknown"} · {record.patch.bpm} BPM
            </small>
          </div>
        </>
      ) : (
        <p className="remix-parent__empty">Choose a Pattern.</p>
      )}
    </div>
  );
}
