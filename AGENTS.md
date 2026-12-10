# AGENTS.md

Loopwave is a generative music studio: one integer seed (`Patch`) drives both an
emblem SVG and a 16-step WebAudio synth. It ships as three parts:

- `gno/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave` — pure Gno package: genome, remix math, integer emblem renderer, tests.
- `gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave` — stateful Gno realm: mint/remix/tip, JSON queries, native gnoweb
  gallery, tests.
- `web` — React + TypeScript studio (Vite), WebAudio playback, Adena transactions,
  offline preview.

Loopwave deploys under the address namespace `g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e`;
Onyx does not allow registering `lowki` (named namespaces must match
`nym-[a-z]{5,13}\d{3}`). Changing the deployer touches both `gnomod.toml` files,
the realm's import of `gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave`,
all `/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave` links in `render.gno`, the
`chain.PackageAddress` in the realm tests, and `DEFAULT_REALM_PATH` in
`web/src/lib/gno.ts`.

## Commands

Web (run from `web/`):

```sh
npm ci
npm run dev      # Vite dev server, port 5173
npm run build    # tsc -b && vite build (must pass cleanly)
npm run preview
```

Gno tests require a Gno source checkout as `GNOROOT`; the CLI resolves standard
packages from that checkout's `examples` workspace. There is no `gno` binary in this
environment, so verify Gno changes this way:

```sh
mkdir -p "$GNOROOT/examples/gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave" "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave"
cp gno/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave/* "$GNOROOT/examples/gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave/"
cp gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave/* "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave/"
cd "$GNOROOT/examples"
GNOROOT="$GNOROOT" gno test ./gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave ./gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave
```

Local chain: from `gno/`, run
`GNOROOT=/path/to/gno gnodev local -root /path/to/gno`.
RPC is `127.0.0.1:26657`, gnoweb is `127.0.0.1:8888`.

Onyx deployment is scripted in `scripts/deploy-onyx.sh`. It deploys the package,
polls `vm/qpkgmeta_json` until the approval oracle marks it `live`, then deploys
the dependent realm. Gas is priced at 1ugnot per 1000 gas, so `-gas-fee` must be
at least `gas-wanted / 1000`; the package needs ~24M gas and the realm ~30M, so
the script uses 30M/60M. A fresh key can be passed with `GNOKEY_HOME` and
`GNOKEY_PASSWORD_FILE` for non-interactive signing.

## Cross-language invariants (most important)

The TypeScript engine is an exact mirror of the Gno implementation. A live preview
must equal the committed on-chain artifact, so **change both sides together**:

| Gno (`gno/`) | TypeScript (`web/src/`) |
| --- | --- |
| `FromSeed` (`genome.gno`) | `patchFromSeed` (`engine/genome.ts`) |
| `Remix` (`remix.gno`) | `remixPatches` (`engine/remix.ts`) |
| `RenderCanvas` geometry (`emblem.gno`) | `buildEmblemGeometry` (`engine/emblem.ts`) |
| `palettes` (`emblem.gno`) | `PALETTES` (`types/pattern.ts`) |
| `ScaleName` / `WaveName` (`genome.gno`) | `SCALES[].name` / `WAVES` (`types/pattern.ts`) |
| `seedGenesis` (`r/.../loopwave.gno`) | `GENESIS_PREVIEW_RECORDS` (`types/pattern.ts`) |
| JSON field names (`recordToJSON`) | `PatternRecord` / `StudioStats` (`types/pattern.ts`) |

Details that are easy to break:

- TypeScript uses `BigInt` with explicit 64-bit masking (`MASK_64`); Gno uses native
  `uint64` wrapping. Keep the same operation order.
- Integer division differs: Gno truncates toward zero; TS uses `Math.trunc` /
  `Math.floor`. `Remix` averages use `Math.trunc`, while `360 / sym` and
  `step / 2` use `Math.floor`.
- The SVG is pure integer geometry (lookup-table sine). Do not introduce floats in
  `emblem.gno`; mirror any change in `buildEmblemGeometry`.
- A remix child's `Generation` is `max(parent generations) + 1`; `RemixPatterns` takes at
  most two parent records, and the caller-provided `salt` is the *entire* remix input
  (no chain height), so previews match.
- `Seed` crosses boundaries as a **decimal string** in JSON and `Patch.seed`; masks
  cross as decimal numbers.
- Update the mirror tests when changing genome behavior:
  `gno/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave/loopwave_test.gno` covers encode/decode, validation, remix determinism,
  and SVG; the web app has no test runner, so `npm run build` is the check.

## Genome bounds

`Patch.Validate` is authoritative:

- `Symmetry`: 4, 6, or 8 radial folds
- `Palette`: 0..5 · `Scale`: 0..5 · `Wave`: 0..3
- `BPM`: 64..152 · `Layers`: 2..5 · `Twist`: -45..45
- At least one of `LeadMask` / `BassMask` (each 16-bit) must be non-zero

`Patch.Encode` is a 10-field colon string (masks and seed in hex); `Decode` rejects
oversized fields before narrowing and re-runs `Validate`.

## Realm behavior

- Storage: `*avl.Tree` keyed by **zero-padded 10-digit** IDs; `nextID` is the count.
  `ListPatternsJSON(offset, limit)` reverse-iterates, so results are newest-first, and
  caps `limit` at `MaxPageSize = 50`.
- Every state mutation must emit an event (`PatternMinted`, `PatternRemixed`, `PatternTipped`).
- Genesis seeds exactly 3 records at init, attributed to the previous realm/creator
  address.
- `RemixPatterns` splits any attached `ugnot` 50/50 between the two parent creators
  (`sent - sent/2` to A, `sent/2` to B) and counts the amount in `totalTips`.
- `TipPattern` requires a direct user call with positive attached `ugnot`. Originals pay
  100% to the creator; remixed patterns pay 70% creator / 15% parent A / 15% parent B.
- Titles are trimmed, 1..48 **bytes**, and reject control chars plus
  `< > " \ | [ ]`.
- `recordToJSON` hand-writes JSON with `ufmt.Sprintf`; keep it valid and stable, since
  the web parser depends on it. `ListPatternsJSON` pages are concatenated by the web app;
  `fetchRealmGallery` issues one query per 50-record page.
- Native `Render` routes: root (`""`), `leaderboard`, and `k/<id>`; unknown paths
  return a Markdown fallback. Links use `/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/loopwave:k/<id>`. Keep output
  gas-light: home shows 3 featured SVGs + 30 table rows, board 25 rows, lineage depth 8.
- Native rendering imports `gno.land/p/nt/svg/v0`; rendering is integer-only and
  emitted as a base64 data URI through `RenderMarkdown`.

## Web notes

- `App.tsx` is intentionally dense single-line JSX; `style.css` is compact. Match the
  existing style instead of reformatting whole files.
- Network modes live in `NETWORK_PRESETS` (`local`, `onyx`, `preview`). Preview uses
  `GENESIS_PREVIEW_RECORDS`; transactions are blocked there.
- Transactions go through Adena (`/vm.m_call`) with gas fee 1,000,000 and gas wanted
  10,000,000. `buildGnokeyCallCmd` produces the CLI equivalent.
- `queryEval` must read `result.response.ResponseBase.Data`; current onyx RPCs leave
  the legacy `Value` field null. Keep the `Value` fallback for older nodes.
- Audio needs a user gesture (Play button); `SeedSynth` schedules with lookahead and
  derives notes from the patch seed, scale, and step hash.
- `web/node_modules`, `web/dist`, local Gno state, keys, and env files are ignored.

## Style

- Gno: 1-tab indentation, camelCase helpers, `panic("<domain>: <message>")` for user
  errors, `address`/`realm` special types, no external formatting dependencies beyond
  `nt/avl` and `nt/ufmt`.
- TypeScript: strict mode with `noUnusedLocals` / `noUnusedParameters`; prefer explicit
  types at module boundaries and `bigint` for anything touching seeds or `Remix`.
- Keep README examples and contract signatures synchronized with code changes.
