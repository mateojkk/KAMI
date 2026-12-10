# Seedbeat — A seed becomes a song

## Short description

Seedbeat is an on-chain generative music studio. Each pattern is a single integer seed
that deterministically renders an emblem in Gno and drives a polyphonic WebAudio synth
in the browser. Mint a pattern, play it, then remix two patterns into a child whose
geometry, rhythm, and voice inherit traits from both parents — with full lineage and
tips routed back to the creators.

## Links

- Live realm (gnoweb): https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/seedbeat
- Hosted studio (Vercel): _add URL after deploy_
- Repository: https://github.com/mateojkk/KAMI
- Demo video: _add link after recording_
- Package: `gno.land/p/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/seedbeat`
- Realm: `gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/seedbeat`

## What it does

- **Deterministic genome.** Symmetry (4/6/8), palette, scale, waveform, BPM,
  crease depth, twist, two 16-bit step masks, and a 64-bit seed.
- **On-chain SVG.** The pure Gno package renders layered emblem facets with
  integer-only geometry and a base64 data URI for gnoweb. No external assets.
- **Playable audio.** The studio mirrors the Gno math 1:1 and synthesizes plucked
  koto, sine, triangle, bell, and bass voices from the genome.
- **Remixing.** `RemixPatterns(idA, idB, title, salt)` crosses the genomes; the salt
  alone fixes the child, so the live preview exactly matches the committed patch.
- **Lineage and tips.** Remixing records both parents and generation. `TipPattern`
  pays originals 100% to the creator; remixed patterns pay 70% to the creator / 15% to each
  parent creator. Remixes can carry a 50/50 parent tribute.
- **Native fallback.** The realm's `Render` serves the gallery, detail pages with
  inline SVG and lineage, and a leaderboard, so the project works without the web
  app.

## Built with

- Gno v1.8.1: pure package (`p/`) + stateful realm (`r/`), AVL storage, JSON query
  helpers, native Markdown/SVG rendering.
- React 19 + TypeScript + Vite, WebAudio, Adena wallet, Gno ABCI queries.
- Tests: `gno test` for genome encode/decode, validation, remix determinism, emblem SVG,
  royalties, and render routes; `npm run build` for the studio.

## Why it is different

Most hackathon entries are forms, dashboards, or escrow flows. Pattern is an
audiovisual object: judges can hear and see it immediately, then mint or remix it.
The same genome produces both outputs, and the browser preview is an exact mirror
of the on-chain remix math.
