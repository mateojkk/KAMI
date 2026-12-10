import { useState } from "react";
import { encodePatch } from "../engine/genome";
import { formatGnot, formatInteger, gnotToUgnot, pattern, shortenAddress } from "../lib/format";
import { gnowebPatternUrl } from "../lib/gno";
import { PALETTES, SCALES, WAVES, type PatternRecord } from "../types/pattern";
import { LineageTree } from "./LineageTree";
import { PatternSvg } from "./PatternSvg";
import { SequencerGrid } from "./SequencerGrid";
import type { PlayerApi } from "../hooks/usePlayer";

interface DetailPanelProps {
  record: PatternRecord;
  records: PatternRecord[];
  player: PlayerApi;
  wallet: string;
  busy: boolean;
  readOnly: boolean;
  gnowebUrl: string;
  onSelect: (id: number) => void;
  onTip: (id: number, ugnot: number) => Promise<boolean>;
}

export function DetailPanel({
  record,
  records,
  player,
  wallet,
  busy,
  readOnly,
  gnowebUrl,
  onSelect,
  onTip,
}: DetailPanelProps) {
  const [tipAmount, setTipAmount] = useState("0.1");
  const playing = player.isPlaying(`pattern-${record.id}`);
  const tipUgnot = gnotToUgnot(tipAmount);
  const canTip = !readOnly && wallet !== "" && tipUgnot !== null && !busy;

  const palette = PALETTES[record.patch.palette]?.name ?? "Unknown";
  const scale = SCALES[record.patch.scale]?.name ?? "Unknown";
  const voice = WAVES[record.patch.wave] ?? "Unknown";
  const remixed = record.parentA > 0 && record.parentB > 0;

  async function handleTip() {
    if (tipUgnot === null) return;
    await onTip(record.id, tipUgnot);
  }

  return (
    <aside className="detail panel" aria-label={`Pattern #${record.id} details`}>
      <div className="detail__head">
        <div>
          <span className="detail__index">SELECTED PATTERN / #{record.id}</span>
          <h3 className="detail__title">{record.title}</h3>
          <p className="detail__artist" title={record.creator}>
            {shortenAddress(record.creator)} · GEN {record.generation}
          </p>
        </div>
        <span className={`detail__badge ${remixed ? "is-remixed" : ""}`}>
          {remixed ? "FOLDED" : "ORIGINAL"}
        </span>
      </div>

      <div className="detail__art">
        <PatternSvg
          patch={record.patch}
          generation={record.generation}
          activeStep={playing ? player.activeStep : -1}
          pulse={playing && player.pulse === 1}
          size={320}
          title={record.title}
        />
      </div>

      <div className="detail__play">
        <button
          type="button"
          className="play-button"
          onClick={() => player.toggle(`pattern-${record.id}`, record.patch)}
          aria-label={playing ? "Stop this Pattern" : "Play this Pattern"}
        >
          {playing ? "■" : "▶"}
        </button>
        <div>
          <strong>{playing ? "NOW PLAYING" : "LISTEN TO THIS PATTERN"}</strong>
          <small>
            {record.patch.bpm} BPM · {scale} · {voice}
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

      <dl className="detail__fields">
        <div>
          <dt>FORM</dt>
          <dd>
            {record.patch.symmetry}-fold · {record.patch.layers} layers
          </dd>
        </div>
        <div>
          <dt>PALETTE</dt>
          <dd>{palette}</dd>
        </div>
        <div>
          <dt>SCALE</dt>
          <dd>{scale}</dd>
        </div>
        <div>
          <dt>VOICE</dt>
          <dd>{voice}</dd>
        </div>
        <div>
          <dt>TWIST</dt>
          <dd>{record.patch.twist}°</dd>
        </div>
        <div>
          <dt>LINEAGE</dt>
          <dd>{remixed ? `#${record.parentA} × #${record.parentB}` : "Genesis"}</dd>
        </div>
        <div>
          <dt>REMIXES</dt>
          <dd>{formatInteger(record.remixCount)}</dd>
        </div>
        <div>
          <dt>TIPS EARNED</dt>
          <dd>{formatGnot(record.tipsUgnot)}</dd>
        </div>
      </dl>

      <div className="detail__patterns">
        <div>
          <span>LEAD</span>
          <code>{pattern(record.patch.leadMask)}</code>
        </div>
        <div>
          <span>BASS</span>
          <code>{pattern(record.patch.bassMask)}</code>
        </div>
      </div>

      <SequencerGrid
        leadMask={record.patch.leadMask}
        bassMask={record.patch.bassMask}
        activeStep={playing ? player.activeStep : -1}
        readonly
      />

      <div className="detail__lineage">
        <span className="detail__label">REMIX LINEAGE</span>
        <LineageTree record={record} records={records} onSelect={onSelect} />
      </div>

      <div className="detail__tip">
        <label>
          <span>TIP THIS PATTERN</span>
          <div className="detail__tip-row">
            <input
              value={tipAmount}
              onChange={(event) => setTipAmount(event.target.value)}
              inputMode="decimal"
              aria-label="Tip amount in GNOT"
            />
            <span className="detail__unit">GNOT</span>
            <button
              type="button"
              className="btn btn--dark btn--small"
              disabled={!canTip}
              onClick={() => void handleTip()}
            >
              {busy ? "Sending…" : "Tip ↗"}
            </button>
          </div>
        </label>
        <p className="detail__note">
          {readOnly
            ? "Preview mode is read-only."
            : wallet === ""
              ? "Connect Adena to tip."
              : remixed
                ? "70% creator · 15% each parent."
                : "100% to creator."}
        </p>
      </div>

      <details className="detail__encoded">
        <summary>Encoded genome</summary>
        <code>{encodePatch(record.patch)}</code>
      </details>

      {gnowebUrl ? (
        <a className="detail__link" href={gnowebPatternUrl(gnowebUrl, record.id)} target="_blank" rel="noreferrer">
          Open this Pattern on gnoweb ↗
        </a>
      ) : null}
    </aside>
  );
}
