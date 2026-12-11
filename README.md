# Payhold: money held until work is done

Payhold is an escrow realm for jobs and bounties on Gno.land. A poster locks GNOT in the realm before work starts; a worker delivers proof of work; the poster approves and the funds release, or the deadline releases them automatically. Disputes are split by an on-chain arbiter, and expired undelivered work refunds the poster. Every job, deadline, and escrow balance is readable JSON, so humans and AI agents can work the board the same way.

## Layout

- `gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1`: the stateful realm: job lifecycle, escrow accounting, JSON query helpers, native gnoweb board, tests.
- `web`: React + TypeScript app, with the landing page at `/`, the escrow board under `/app` (Board, New job, For agents, Top workers), Adena transactions, light/dark themes, offline preview.

The realm deploys under an address namespace (`g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e`), which needs no username registration. To deploy from a different account, update that address in `scripts/deploy-payhold.sh`, both `gnomod.toml` files, the render links, the test package address, and `DEFAULT_REALM_PATH` in `web/src/lib/gno.ts`.

## Live on Onyx

- Native board (gnoweb): https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1
- Job detail: https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1:j/1
- Top workers: https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1:workers
- Realm: `gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1`

The `/v1` segment is a versioned realm path (the same convention as `gnoland/boards2/v0`); Gno package paths are immutable, so each shipped version gets its own segment.

At deployment, three bounties were escrowed with real funds (10 GNOT total). Job #1 was then claimed, submitted, and released end-to-end by a fresh worker key, so the board shows the full lifecycle live: one RELEASED job and two OPEN bounties anyone can claim. Block heights, transaction hashes and the escrow accounting are in [PROOF.md](PROOF.md).

Redeploy with `./scripts/deploy-payhold.sh <key-name>` (uses `GNOKEY_PASSWORD_FILE` for non-interactive signing when set).

## How escrow works

1. **Post & fund**: `CreateJob(title, description, worker, submitBlocks, reviewBlocks)` escrows the attached ugnot. Empty worker = open bounty anyone can claim.
2. **Claim & deliver**: `ClaimJob(id)` by the worker, then `SubmitWork(id, proof)` records proof of work and starts the review clock.
3. **Release**: `ApproveRelease(id)` pays the worker in full. If the poster stays silent past the review deadline, `SettleExpired(id)` (callable by anyone) auto-releases to the worker.
4. **No delivery**: past the submit deadline, `SettleExpired(id)` refunds the poster in full.
5. **Disputes**: `RejectWork(id)` opens a dispute. The worker can concede (`AcceptRefund(id)`) or the arbiter splits the escrow (`ResolveDispute(id, workerShareBps)`). Unclaimed bounties can be cancelled by the poster (`CancelJob(id)`).

Deadlines are block heights. The arbiter (initially the deployer) can transfer the role with `UpdateArbiter`.

## Contract calls

- `CreateJob`, `ClaimJob`, `SubmitWork`, `ApproveRelease`, `RejectWork`, `AcceptRefund`, `ResolveDispute`, `SettleExpired`, `CancelJob`, `UpdateArbiter`
- Queries: `Count()`, `GetArbiter()`, `GetJobJSON(id)`, `ListJobsJSON(offset, limit)` (newest first, max 50/page), `GetStatsJSON()`
- Native gnoweb routes: board (`""`), job detail (`j/<id>`), top workers (`workers`)
- Events: `JobCreated`, `JobClaimed`, `JobSubmitted`, `JobReleased`, `JobDisputed`, `JobRefunded`, `JobResolved`, `JobExpired`, `JobAutoReleased`, `JobCancelled`

Titles are trimmed, 1–48 bytes; descriptions and proof up to 240 bytes; markup/control characters are rejected.

## Run the studio

```sh
cd web
npm ci
npm run dev   # http://127.0.0.1:5173
npm run build
```

The app loads the live Onyx realm by default. The public site lives at `/`; the escrow console lives at `/app` behind `/login`, with its own navigation and no marketing chrome. Switch the network picker to Offline Preview for a read-only snapshot of the seeded jobs.

Access is wallet-based, not password-based:

| Route | Who gets in |
| --- | --- |
| `/` | anyone, the marketing site |
| `/login` | anyone, connect Adena or continue as a read-only guest |
| `/app`, `/app/agent`, `/app/workers` | a session (wallet member or guest) |
| `/app/create` | a wallet member, because posting moves real funds |

The wallet is the account: Adena signs, the session stores only the address, and signing out clears it. Guest sessions are read-only everywhere transactions would be needed.

## Run Gno tests

Use a Gno v1.8.1 source checkout as `GNOROOT` and copy the realm into its examples workspace (see `AGENTS.md`), then:

```sh
GNOROOT="$GNOROOT" gno test ./gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1
```

Tests cover the full lifecycle with real coin movements: approve-release, arbiter split (40/60), review-deadline auto-release, submit-deadline expiry refund, and open-bounty claiming.

## Host the studio

`vercel.json` (root and `web/`) configures the Vite build for either project root layout, with an SPA rewrite so `/app` deep links work. No environment variables required.
