import { useEffect, useMemo, useRef, useState } from "react";
import { OrigamiSvg } from "./components/OrigamiSvg";
import { SequencerGrid } from "./components/SequencerGrid";
import { KamiSynth } from "./engine/synth";
import { foldPatches, patchFromSeed } from "./engine/origami";
import { buildMintArgs, callRealmTx, connectAdena, DEFAULT_REALM_PATH, fetchRealmGallery, NETWORK_PRESETS } from "./lib/gno";
import { GENESIS_PREVIEW_RECORDS, KamiRecord, PALETTES, Patch, SCALES, WAVES } from "./types/kami";
import "./style.css";

type View = "gallery" | "studio" | "fold" | "hall";
const initialStats = { totalKamis: 3, totalFolds: 0, totalTipsUgnot: 0 };
const newSalt = () => BigInt(crypto.getRandomValues(new Uint32Array(2))[0] || 1).toString();
const shorten = (s: string) => `${s.slice(0, 8)}…${s.slice(-5)}`;

function Lineage({ record, records, onSelect, depth = 0 }: { record: KamiRecord; records: KamiRecord[]; onSelect: (id: number) => void; depth?: number }) {
  const parents = [record.parentA, record.parentB].filter(Boolean).map((id) => records.find((r) => r.id === id));
  return <div className="lineage-node" style={{ marginLeft: depth * 12 }}>
    <button onClick={() => onSelect(record.id)}>#{record.id} {record.title}</button>
    {depth < 8 && parents.map((parent) => parent ? <Lineage key={parent.id} record={parent} records={records} onSelect={onSelect} depth={depth + 1} /> : null)}
  </div>;
}

function App() {
  const [view, setView] = useState<View>("gallery");
  const [networkId, setNetworkId] = useState("preview");
  const network = NETWORK_PRESETS.find((n) => n.id === networkId) || NETWORK_PRESETS[2];
  const [records, setRecords] = useState<KamiRecord[]>(GENESIS_PREVIEW_RECORDS);
  const [stats, setStats] = useState(initialStats);
  const [selectedId, setSelectedId] = useState(1);
  const [wallet, setWallet] = useState("");
  const [notice, setNotice] = useState("Explore the seeded collection or make a new fold.");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [pulse, setPulse] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [title, setTitle] = useState("Untitled Fold");
  const [seed, setSeed] = useState("7919");
  const [draft, setDraft] = useState<Patch>(() => patchFromSeed(7919n));
  const [parentA, setParentA] = useState(1);
  const [parentB, setParentB] = useState(2);
  const [foldTitle, setFoldTitle] = useState("A New Beginning");
  const [foldSalt, setFoldSalt] = useState("4701");
  const [tipAmount, setTipAmount] = useState(1000000);
  const synthRef = useRef<KamiSynth | null>(null);
  if (!synthRef.current) synthRef.current = new KamiSynth();
  const synth = synthRef.current;

  useEffect(() => synth.onStep((step, lead, bass) => {
    setActiveStep(step);
    setPulse(lead || bass);
  }), [synth]);
  useEffect(() => () => synth.stop(), [synth]);

  const selected = records.find((r) => r.id === selectedId) || records[0];
  const a = records.find((r) => r.id === parentA);
  const b = records.find((r) => r.id === parentB);
  const child = useMemo(() => a && b && a.id !== b.id ? foldPatches(a.patch, b.patch, BigInt(foldSalt || "0")) : null, [a, b, foldSalt]);
  const childGen = Math.max(a?.generation || 1, b?.generation || 1) + 1;
  const currentPatch = view === "studio" ? draft : view === "fold" && child ? child : selected?.patch;

  useEffect(() => { if (playing && currentPatch) synth.setPatch(currentPatch); }, [currentPatch, playing, synth]);

  async function refresh(id = networkId) {
    const preset = NETWORK_PRESETS.find((n) => n.id === id) || NETWORK_PRESETS[2];
    if (preset.id === "preview") {
      setRecords(GENESIS_PREVIEW_RECORDS);
      setStats(initialStats);
      setNotice("Offline preview · 3 sample Kamis. Select Local or Onyx for on-chain data.");
      return;
    }
    setLoading(true);
    try {
      const data = await fetchRealmGallery(preset.rpcUrl, DEFAULT_REALM_PATH);
      setRecords(data.records);
      setStats(data.stats);
      setNotice(`Connected to ${preset.label}.`);
    } catch (err) {
      setNotice(`Could not load ${preset.label}: ${String(err)}. Check the RPC and realm deployment.`);
      setRecords([]);
      setStats({ totalKamis: 0, totalFolds: 0, totalTipsUgnot: 0 });
    } finally { setLoading(false); }
  }
  useEffect(() => { void refresh(networkId); }, [networkId]);

  function togglePlay() {
    if (playing) { synth.stop(); setPlaying(false); return; }
    if (!currentPatch) return;
    synth.start(currentPatch);
    setPlaying(true);
  }
  async function connect() {
    try { setWallet(await connectAdena()); setNotice("Wallet connected."); }
    catch (err) { setNotice(String(err)); }
  }
  async function transact(func: string, args: string[], sendUgnot = 0) {
    if (network.id === "preview") { setNotice("Choose Local or Onyx to send a transaction."); return; }
    if (!wallet) { setNotice("Connect Adena Wallet first."); return; }
    setBusy(true);
    try {
      const hash = await callRealmTx({ caller: wallet, realmPath: DEFAULT_REALM_PATH, func, args, sendUgnot });
      setNotice(`${func} submitted · ${hash}. Refresh after the transaction is confirmed.`);
      window.setTimeout(() => { void refresh(); }, 3500);
    } catch (err) { setNotice(`${func} failed: ${String(err)}`); }
    finally { setBusy(false); }
  }
  const updateDraft = (key: keyof Patch, value: number) => setDraft((p) => ({ ...p, [key]: value }));
  const updateSeed = (raw: string) => {
    const value = raw.replace(/\D/g, "");
    setSeed(value);
    setDraft((p) => ({ ...p, seed: value || "0" }));
  };
  const validTitle = (s: string) => s.trim().length > 0 && new TextEncoder().encode(s.trim()).length <= 48 && !/[<>"\\|\[\]\x00-\x1f]/.test(s);
  const ranked = [...records].sort((x, y) => y.tipsUgnot - x.tipsUgnot || y.foldCount - x.foldCount || x.id - y.id);

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => setView("gallery")} aria-label="Kami home"><span className="brand-mark">紙</span><span><strong>KAMI</strong><small>FOLDED SOUND & ART</small></span></button>
      <nav aria-label="Main navigation">{(["gallery", "studio", "fold", "hall"] as View[]).map((v) => <button key={v} className={view === v ? "active" : ""} onClick={() => setView(v)}>{v === "hall" ? "Hall of Folds" : v === "fold" ? "Fold Lab" : v === "studio" ? "Studio" : "Gallery"}</button>)}</nav>
      <div className="header-actions"><select aria-label="Network" value={networkId} onChange={(e) => setNetworkId(e.target.value)}>{NETWORK_PRESETS.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select><button className="wallet-btn" onClick={connect}>{wallet ? shorten(wallet) : "Connect Adena"}</button></div>
    </header>

    <main>
      <div className="eyebrow">紙 / KAMI STUDIO <span className="eyebrow-line" /> GENERATIVE ART ON GNO.LAND</div>
      <section className="hero"><div><p className="hero-kicker">An instrument you can fold.</p><h1>Paper has a <em>pulse.</em></h1><p className="hero-copy">Each Kami is an origami crest and a living synth pattern, written into one integer genome. Shape the sound. Blend two forms. Let the next fold surprise you.</p><div className="hero-actions"><button className="primary" onClick={() => setView("studio")}>Create a Kami <span>↗</span></button><button className="text-button" onClick={() => setView("fold")}>Explore Fold Lab <span>→</span></button></div></div><div className="hero-graphic"><OrigamiSvg patch={GENESIS_PREVIEW_RECORDS[2].patch} size={360} /><span className="hero-stamp">一折一音<br/>ONE FOLD · ONE SOUND</span></div></section>
      <section className="stat-strip"><div><b>{stats.totalKamis.toString().padStart(2, "0")}</b><span>KAMIS CREATED</span></div><div><b>{stats.totalFolds.toString().padStart(2, "0")}</b><span>FOLDS MADE</span></div><div><b>{stats.totalTipsUgnot.toLocaleString()}</b><span>UGNOT TIPPED</span></div><div className="strip-note">A seed becomes a shape.<br/>A shape becomes a song.</div></section>
      <div className="notice" role="status"><span className="status-dot" /> {loading ? "Loading chain data…" : notice} <button onClick={() => void refresh()} title="Refresh collection">↻</button></div>

      {view === "gallery" && <section className="content-section"><div className="section-heading"><div><span className="section-index">01 / COLLECTION</span><h2>The gallery</h2><p>Every piece is playable. Select a crest to hear its pattern and trace its lineage.</p></div><button className="outline" onClick={() => void refresh()}>Refresh gallery ↻</button></div><div className="gallery-layout"><div className="card-grid">{records.length ? records.map((rec) => <button className={`kami-card ${selected?.id === rec.id ? "selected" : ""}`} key={rec.id} onClick={() => setSelectedId(rec.id)}><OrigamiSvg patch={rec.patch} generation={rec.generation} size={240} /><div className="card-info"><span>№ {String(rec.id).padStart(3, "0")} · GEN {rec.generation}</span><strong>{rec.title}</strong><small>{PALETTES[rec.patch.palette]?.name} / {SCALES[rec.patch.scale]?.name} / {rec.patch.bpm} BPM</small></div></button>) : <p>No Kamis found at this realm. Deploy the contracts or choose Offline Preview.</p>}</div>{selected && <aside className="detail-panel"><span className="section-index">SELECTED KAMI / #{selected.id}</span><h3>{selected.title}</h3><div className="detail-art"><OrigamiSvg patch={selected.patch} generation={selected.generation} activeStep={activeStep} pulse={pulse && playing && view === "gallery"} size={300} /></div><div className="detail-list"><div><span>FORM</span><strong>{selected.patch.symmetry}-fold · {selected.patch.creaseDepth} layers</strong></div><div><span>PALETTE</span><strong>{PALETTES[selected.patch.palette]?.name}</strong></div><div><span>SCALE</span><strong>{SCALES[selected.patch.scale]?.name}</strong></div><div><span>VOICE</span><strong>{WAVES[selected.patch.wave]}</strong></div><div><span>LINEAGE</span><strong>{selected.parentA ? `#${selected.parentA} × #${selected.parentB}` : "Original"}</strong></div><div><span>CREATOR</span><strong title={selected.creator}>{shorten(selected.creator)}</strong></div></div><div className="lineage-tree"><span className="section-index">FOLD LINEAGE</span><Lineage record={selected} records={records} onSelect={setSelectedId}/></div><button className="primary full" onClick={togglePlay}>{playing ? "Stop listening ■" : "Listen to this Kami ▶"}</button><div className="tip-line"><input type="number" min="1" value={tipAmount} onChange={(e) => setTipAmount(Number(e.target.value))} aria-label="Tip amount in ugnot" /><button disabled={busy || tipAmount < 1} onClick={() => void transact("TipKami", [String(selected.id)], tipAmount)}>Tip ugnot ↗</button></div><p className="tiny">Tips on folded Kamis split 70% to the creator and 15% to each parent creator.</p></aside>}</div></section>}

      {view === "studio" && <section className="content-section"><div className="section-heading"><div><span className="section-index">02 / CREATE</span><h2>The studio</h2><p>Set the paper, tempo, and voice. Every adjustment changes one on-chain genome.</p></div></div><div className="workbench"><div className="workbench-art"><OrigamiSvg patch={draft} activeStep={activeStep} pulse={pulse && playing} size={400} /><div className="player-row"><button className="play-button" onClick={togglePlay}>{playing ? "■" : "▶"}</button><div><strong>{playing ? "PLAYING" : "READY TO PLAY"}</strong><small>{draft.bpm} BPM · {SCALES[draft.scale].name} · {WAVES[draft.wave]}</small></div><span className="visual-bars"><i/><i/><i/><i/><i/><i/></span></div></div><div className="controls"><label className="field"><span>TITLE <small>MAX 48 BYTES</small></span><input maxLength={48} value={title} onChange={(e) => setTitle(e.target.value)} /></label><div className="control-pair"><label className="field"><span>SYMMETRY</span><select value={draft.symmetry} onChange={(e) => updateDraft("symmetry", Number(e.target.value))}>{[4, 6, 8].map((x) => <option key={x} value={x}>{x}-fold</option>)}</select></label><label className="field"><span>PALETTE</span><select value={draft.palette} onChange={(e) => updateDraft("palette", Number(e.target.value))}>{PALETTES.map((x, i) => <option key={x.name} value={i}>{x.name}</option>)}</select></label></div><div className="control-pair"><label className="field"><span>SCALE</span><select value={draft.scale} onChange={(e) => updateDraft("scale", Number(e.target.value))}>{SCALES.map((x, i) => <option key={x.name} value={i}>{x.name}</option>)}</select></label><label className="field"><span>VOICE</span><select value={draft.wave} onChange={(e) => updateDraft("wave", Number(e.target.value))}>{WAVES.map((x, i) => <option key={x} value={i}>{x}</option>)}</select></label></div><div className="slider-field"><div><span>TEMPO</span><b>{draft.bpm} BPM</b></div><input type="range" min="64" max="152" value={draft.bpm} onChange={(e) => updateDraft("bpm", Number(e.target.value))}/></div><div className="control-pair"><label className="field"><span>LAYERS</span><input type="number" min="2" max="5" value={draft.creaseDepth} onChange={(e) => updateDraft("creaseDepth", Math.max(2, Math.min(5, Number(e.target.value))))}/></label><label className="field"><span>FOLD TWIST</span><input type="number" min="-45" max="45" value={draft.foldTwist} onChange={(e) => updateDraft("foldTwist", Math.max(-45, Math.min(45, Number(e.target.value))))}/></label></div><div className="seed-row"><label className="field"><span>INTEGER SEED</span><input value={seed} onChange={(e) => updateSeed(e.target.value)} /></label><button className="outline" onClick={() => { const s = newSalt(); setSeed(s); setDraft(patchFromSeed(BigInt(s))); }}>Randomize ↻</button></div><div className="seq-wrap"><span>16 STEP PATTERN / CLICK TO EDIT</span><SequencerGrid leadMask={draft.leadMask} bassMask={draft.bassMask} activeStep={activeStep} onToggleLead={(i) => setDraft((p) => ({...p, leadMask: p.leadMask ^ (1 << i)}))} onToggleBass={(i) => setDraft((p) => ({...p, bassMask: p.bassMask ^ (1 << i)}))}/></div><button className="primary full" disabled={busy || !validTitle(title) || (!draft.leadMask && !draft.bassMask) || !seed || BigInt(seed || "0") > 18446744073709551615n} onClick={() => void transact("MintPatch", buildMintArgs(title.trim(), {...draft, seed}))}>Mint this Kami on-chain ↗</button><p className="tiny">Free mint apart from chain gas. Connect Adena and choose a deployed network.</p></div></div></section>}

      {view === "fold" && <section className="content-section"><div className="section-heading"><div><span className="section-index">03 / COMBINE</span><h2>Fold lab</h2><p>Choose two Kamis. Their geometry, rhythm, and voice become a new, repeatable form.</p></div></div><div className="fold-layout"><div className="parent-picker"><span className="section-index">PARENT A / FIRST FOLD</span><select value={parentA} onChange={(e) => setParentA(Number(e.target.value))}>{records.map((r) => <option key={r.id} value={r.id}>#{r.id} {r.title}</option>)}</select>{a && <OrigamiSvg patch={a.patch} generation={a.generation} size={260}/>}<small>{a ? `${PALETTES[a.patch.palette].name} · ${SCALES[a.patch.scale].name}` : "Choose a parent"}</small></div><div className="fold-sign">×<span>FOLD</span></div><div className="parent-picker"><span className="section-index">PARENT B / SECOND FOLD</span><select value={parentB} onChange={(e) => setParentB(Number(e.target.value))}>{records.map((r) => <option key={r.id} value={r.id}>#{r.id} {r.title}</option>)}</select>{b && <OrigamiSvg patch={b.patch} generation={b.generation} size={260}/>}<small>{b ? `${PALETTES[b.patch.palette].name} · ${SCALES[b.patch.scale].name}` : "Choose a parent"}</small></div><div className="child-preview"><span className="section-index">THE NEXT GENERATION</span>{child ? <><OrigamiSvg patch={child} generation={childGen} activeStep={activeStep} pulse={pulse && playing} size={300}/><strong>{PALETTES[child.palette].name} / {SCALES[child.scale].name}</strong><small>{child.symmetry}-fold · {child.bpm} BPM · Gen {childGen}</small><button className="outline" onClick={togglePlay}>{playing ? "Stop preview ■" : "Hear the fold ▶"}</button></> : <p>Select two different parents to make a fold.</p>}</div></div><div className="fold-actions"><label className="field"><span>CHILD TITLE</span><input maxLength={48} value={foldTitle} onChange={(e) => setFoldTitle(e.target.value)}/></label><label className="field"><span>FOLD SALT</span><input value={foldSalt} onChange={(e) => setFoldSalt(e.target.value.replace(/\D/g, ""))}/></label><button className="outline" onClick={() => setFoldSalt(newSalt())}>Reshuffle ↻</button><button className="primary" disabled={busy || !child || !validTitle(foldTitle) || !foldSalt || BigInt(foldSalt || "0") > 18446744073709551615n} onClick={() => void transact("FoldKamis", [String(parentA), String(parentB), foldTitle.trim(), foldSalt])}>Fold on-chain ↗</button></div><p className="tiny">The salt fixes the preview exactly. Optional parent tribute is supported by the realm; this studio submits a zero-tribute fold.</p></section>}

      {view === "hall" && <section className="content-section"><div className="section-heading"><div><span className="section-index">04 / COMMUNITY</span><h2>Hall of Folds</h2><p>Art gathers meaning when someone listens, folds, and passes it on.</p></div></div><div className="hall-table"><div className="hall-head"><span>RANK</span><span>KAMI</span><span>CREATOR</span><span>FOLDS</span><span>TIPS / UGNOT</span></div>{ranked.map((r, i) => <button key={r.id} className="hall-row" onClick={() => {setSelectedId(r.id);setView("gallery");}}><span>#{String(i+1).padStart(2,"0")}</span><span className="hall-name"><OrigamiSvg patch={r.patch} generation={r.generation} size={56}/><strong>{r.title}<small>GEN {r.generation} · #{r.id}</small></strong></span><span>{shorten(r.creator)}</span><span>{r.foldCount}</span><span>{r.tipsUgnot.toLocaleString()}</span></button>)}</div></section>}
    </main>
    <footer><span className="brand-mark">紙</span><div><strong>KAMI</strong><small>Folded sound & art · An on-chain instrument for curious hands.</small></div><span>Built with Gno + SVG + WebAudio</span></footer>
  </div>;
}
export default App;
