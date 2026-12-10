# AGENTS.md

EscrowDesk is an escrow realm for jobs/bounties on Gno.land plus a React studio.
Funds are locked in the realm at `CreateJob`, released on poster approval or
review-deadline auto-release, refunded on submit-deadline expiry, and split by an
arbiter on dispute. Deadlines are block heights. It ships as two parts:

- `gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/escrowdesk` — stateful realm: escrow lifecycle, JSON queries, native gnoweb board, tests.
- `web` — React + TypeScript app: landing at `/`, app under `/app` (Board, New job, For agents, Top workers), Adena transactions, light/dark themes, offline preview.

Deployer namespace is the address above (Onyx rejects `lowki`). Changing it touches
the `gnomod.toml`, render links, test package address, `scripts/deploy-escrowdesk.sh`,
and `DEFAULT_REALM_PATH` in `web/src/lib/gno.ts`.

## Commands

Web (from `web/`): `npm ci`, `npm run dev` (5173), `npm run build` (must pass).

Gno tests need a v1.8.1 source checkout as GNOROOT (the installed binary's baked-in
root may not exist; clone gnolang/gno shallow and use it):

```sh
mkdir -p "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/escrowdesk"
cp gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/escrowdesk/* "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/escrowdesk/"
cd "$GNOROOT/examples" && GNOROOT="$GNOROOT" gno test ./gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/escrowdesk
```

Deploy: `./scripts/deploy-escrowdesk.sh <key-name>` with `GNOKEY_PASSWORD_FILE` set
for non-interactive signing. Onyx rejects re-adding an existing package path
("package already exists") — immutable paths; a code fix means a fresh path.

## Invariants (easy to break)

- **Payouts spend the realm's own balance** → `banker.NewBanker(banker.BankerTypeRealmSend, cur)`.
  `BankerTypeOriginSend` only spends coins attached to the current call and fails
  on escrow release. The Gno test harness masks this (OriginSend pool), so also
  verify payouts on-chain with two keys.
- `CreateJob` reads the escrow from `unsafe.OriginSend().AmountOf("ugnot")`; capture
  the caller address before consuming OriginSend.
- In realm tests, switch users inline (`testing.SetRealm` + `SetOriginCaller` in the
  test body). Doing it inside helper functions loses the frame. One funded
  `CreateJob` per test — the harness OriginSend pool is cumulative per test.
- Fake test addresses don't survive `address.String()` round-trips; pass the literal
  string for worker params.
- Job JSON is hand-written (`recordToJSON`); `ListJobsJSON` pages of 50, newest first;
  `GetStatsJSON` must stay in sync with `PayholdStats`/`EscrowDeskStats` in
  `web/src/types/escrowdesk.ts`. State names are strings: OPEN, FUNDED, SUBMITTED,
  DISPUTED, RELEASED, REFUNDED, EXPIRED, CANCELLED.
- Titles 1–48 bytes, description/proof 1–240 bytes, no `<>"\ |[]` or controls.
- Every mutation emits an event (`JobCreated`, `JobClaimed`, `JobSubmitted`,
  `JobReleased`, `JobDisputed`, `JobRefunded`, `JobResolved`, `JobExpired`,
  `JobAutoReleased`, `JobCancelled`).

## Web notes

- Routes: `/` landing, `/app` board, `/app/create`, `/app/agent`, `/app/workers`
  (SPA rewrite in both `vercel.json` files).
- `queryEval` reads `result.response.ResponseBase.Data` (legacy `Value` fallback kept).
- Chain height comes from ABCI `status` (`fetchChainHeight`), polled for countdowns.
- Transactions go through Adena `/vm.m_call`; `buildGnokeyCallCmd` mirrors them for CLI/agents.
- Offline preview (`PREVIEW_JOBS`) mirrors real seeded on-chain jobs — keep in sync manually.
- Style: Gno 1-tab indent, `panic("escrowdesk: …")` for user errors.
  TS strict mode, no unused locals.
