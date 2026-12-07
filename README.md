# Kami — Folded Sound & Art

Kami joins deterministic origami SVG and a 16-step WebAudio synthesizer in one integer genome. The Gno package is reusable by other realms; the realm mints, folds, tips, renders a native gnoweb gallery and tracks parent lineage; the React studio edits, previews and plays each genome.

## Layout

- `gno/p/lowki/kami`: pure genome, fold, integer SVG renderer, and tests.
- `gno/r/lowki/kami`: stateful realm, JSON query helpers, native `Render` gallery, and tests.
- `web`: React + TypeScript studio with WebAudio, Adena transaction calls, and offline preview.

`lowki` is a provisional namespace. Deployment requires an account that can publish to `gno.land/p/lowki/kami` and `gno.land/r/lowki/kami`. If your Gno username differs, update both `gnomod.toml` files, the realm import and links, and `DEFAULT_REALM_PATH` in `web/src/lib/gno.ts` before deployment. The three starter Kamis are seeded by the realm at initialization.

## Run the studio

```sh
cd web
npm ci
npm run dev
```

Open the Vite URL. Offline Preview works without a node or wallet. Select Local gnodev after starting a local realm, or Onyx after deploying there. Adena is needed for mint, fold, and tip transactions. Audio starts after pressing Play, as browsers require a user gesture.

## Run Gno tests

Use a Gno v1.8.1 source checkout as `GNOROOT`. The Gno CLI resolves standard packages from that checkout's examples workspace. With the checkout at `/path/to/gno`:

```sh
mkdir -p /path/to/gno/examples/gno.land/p/lowki/kami /path/to/gno/examples/gno.land/r/lowki/kami
cp gno/p/lowki/kami/* /path/to/gno/examples/gno.land/p/lowki/kami/
cp gno/r/lowki/kami/* /path/to/gno/examples/gno.land/r/lowki/kami/
cd /path/to/gno/examples
GNOROOT=/path/to/gno gno test ./gno.land/p/lowki/kami ./gno.land/r/lowki/kami
```

For local development, run `GNOROOT=/path/to/gno gnodev local -root /path/to/gno` from this repository's `gno` directory. Local RPC defaults to `127.0.0.1:26657` and gnoweb to `127.0.0.1:8888`.

## Contract calls

- `MintPatch(title, symmetry, palette, scale, wave, bpm, creaseDepth, foldTwist, leadMask, bassMask, seed)` mints an original.
- `MintRandom(title, salt)` derives an original from a salt and current chain state.
- `FoldKamis(idA, idB, title, salt)` creates a child. The `salt` alone drives deterministic blending, so the studio preview matches the resulting genome. Optional attached `ugnot` is divided between the two parent creators.
- `TipKami(id)` sends attached `ugnot` to the creator. A folded Kami splits tips 70% to its creator and 15% to each parent creator.
- `GetKamiJSON`, `ListKamisJSON`, and `GetStatsJSON` support the web studio. Native gnoweb routes are the realm root, `k/<id>`, and `leaderboard`.

The web app queries up to all current records in 50-item pages. Mint and fold titles are limited to 48 UTF-8 bytes.
