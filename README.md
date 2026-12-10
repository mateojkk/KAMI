# Kami — Folded Sound & Art

Kami joins deterministic origami SVG and a 16-step WebAudio synthesizer in one integer genome. The Gno package is reusable by other realms; the realm mints, folds, tips, renders a native gnoweb gallery and tracks parent lineage; the React studio edits, previews and plays each genome.

## Layout

- `gno/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami`: pure genome, fold, integer SVG renderer, and tests.
- `gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami`: stateful realm, JSON query helpers, native `Render` gallery, and tests.
- `web`: React + TypeScript studio — a full landing page at `/` and the app itself under `/app` (Gallery, Studio, Fold, Hall), with WebAudio, Adena transaction calls, light/dark themes, and offline preview.

Kami deploys under an address namespace, which needs no username registration: the package lives at `gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami` and the realm at `gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami`. Only that address can publish there. If you deploy from a different account, update both `gnomod.toml` files, the realm import and render links, the test package address, and `DEFAULT_REALM_PATH` in `web/src/lib/gno.ts`. The three starter Kamis are seeded by the realm at initialization.

## Live on Onyx

Kami is deployed on the Gno.land Onyx testnet:

- Gallery (gnoweb): https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami
- Realm: `gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami`
- Package: `gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami`

The gallery renders the latest Kamis, generation seals, lineage, and the leaderboard directly on-chain. The studio connects to the same realm by default and falls back to Offline Preview when selected.

The browser is an exact mirror of the chain, checked against live `onyx-1` state:

- `foldPatches(#1, #2, 4701)` reproduces Kami #5 (`First Onyx Fold`) field for field, including the 64-bit child seed.
- `buildOrigamiGeometry` reproduces the on-chain SVG of Kami #1: all 48 facets, all 16 sequencer dots, palette fills, and the core.
- The three Offline Preview records match on-chain genesis records #1–#3.

To redeploy from a different account, run `./scripts/deploy-onyx.sh <key-name>` after updating the address in the script and in the files listed above.

## Host the studio

The repo ships `vercel.json` both at the repo root and in `web/`, so the import
works with either project layout:

- **Root Directory = `web`** (simplest): install `npm ci`, build `npm run build`,
  output `dist`.
- **Root Directory = repo root**: the root config installs and builds `web/`,
  then publishes `dist`.

No environment variables are required. After import, every push to `main`
redeploys automatically.

## Run the studio

```sh
cd web
npm ci
npm run dev
```

Open the Vite URL. The studio loads the live Onyx realm by default. Select Offline Preview for the three bundled sample Kamis without a node or wallet, or Local gnodev after starting a local realm. Adena is needed for mint, fold, and tip transactions. Audio starts after pressing Play, as browsers require a user gesture.

## Run Gno tests

Use a Gno v1.8.1 source checkout as `GNOROOT`. The Gno CLI resolves standard packages from that checkout's examples workspace. With the checkout at `/path/to/gno`:

```sh
mkdir -p /path/to/gno/examples/gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami /path/to/gno/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami
cp gno/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami/* /path/to/gno/examples/gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami/
cp gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami/* /path/to/gno/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami/
cd /path/to/gno/examples
GNOROOT=/path/to/gno gno test ./gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami ./gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/kami
```

For local development, run `GNOROOT=/path/to/gno gnodev local -root /path/to/gno` from this repository's `gno` directory. Local RPC defaults to `127.0.0.1:26657` and gnoweb to `127.0.0.1:8888`.

## Contract calls

- `MintPatch(title, symmetry, palette, scale, wave, bpm, creaseDepth, foldTwist, leadMask, bassMask, seed)` mints an original.
- `MintRandom(title, salt)` derives an original from a salt and current chain state.
- `FoldKamis(idA, idB, title, salt)` creates a child. The `salt` alone drives deterministic blending, so the studio preview matches the resulting genome. Optional attached `ugnot` is divided between the two parent creators.
- `TipKami(id)` sends attached `ugnot` to the creator. A folded Kami splits tips 70% to its creator and 15% to each parent creator.
- `GetKamiJSON`, `ListKamisJSON`, and `GetStatsJSON` support the web studio. Native gnoweb routes are the realm root, `k/<id>`, and `leaderboard`.

The web app queries up to all current records in 50-item pages. Mint and fold titles are limited to 48 UTF-8 bytes.
