# AGENTS.md

Payhold is an escrow realm for jobs/bounties on Gno.land plus a React studio.
Funds are locked in the realm at `CreateJob`, released on poster approval or
review-deadline auto-release, refunded on submit-deadline expiry, and split by an
arbiter on dispute. Deadlines are block heights. It ships as two parts:

- `gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v13`: stateful realm with escrow lifecycle, JSON queries, native gnoweb board, tests.
- `web`: React + TypeScript app. Public site at `/`, authenticated console under `/app` (Board, Agents), Adena sessions, light/dark themes.

Deployer namespace is the address above (Onyx rejects `lowki`). Changing it touches
the `gnomod.toml`, render links, test package address, `scripts/deploy-payhold.sh`,
and `DEFAULT_REALM_PATH` in `web/src/lib/gno.ts`.

## Commands

Web (from `web/`): `npm ci`, `npm run dev` (5173), `npm run build` (must pass).

Gno tests need a v1.8.1 source checkout as GNOROOT (the installed binary's baked-in
root may not exist; clone gnolang/gno shallow and use it):

```sh
mkdir -p "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v13"
cp gno/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v13/* "$GNOROOT/examples/gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v13/"
cd "$GNOROOT/examples" && GNOROOT="$GNOROOT" gno test ./gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v13
```

Deploy: `./scripts/deploy-payhold.sh <key-name>` with `GNOKEY_PASSWORD_FILE` set
for non-interactive signing. Onyx rejects re-adding an existing package path
("package already exists"), because paths are immutable; a code fix means a fresh path.
`.../payhold` (no version) is a dead v0 deployment whose payouts used
`BankerTypeOriginSend` and therefore panic; the live realm is `.../payhold/v13`.
Bump the version segment for any realm code change that has to go on-chain.

## Invariants (easy to break)

- **Payouts spend the realm's own balance** → `banker.NewBanker(banker.BankerTypeRealmSend, cur)`.
  `BankerTypeOriginSend` only spends coins attached to the current call and fails
  on escrow release. The Gno test harness masks this (OriginSend pool), so also
  verify payouts on-chain with two keys.
- `CreateJob` reads the escrow from `unsafe.OriginSend().AmountOf("ugnot")`; capture
  the caller address before consuming OriginSend.
- In realm tests, switch users inline (`testing.SetRealm` + `SetOriginCaller` in the
  test body). Doing it inside helper functions loses the frame. One funded
  `CreateJob` per test; the harness OriginSend pool is cumulative per test.
- Fake test addresses don't survive `address.String()` round-trips; pass the literal
  string for worker params.
- Job JSON is hand-written (`recordToJSON`); `ListJobsJSON` pages of 50, newest first;
  `GetStatsJSON` must stay in sync with `PayholdStats` in
  `web/src/types/payhold.ts`. State names are strings: OPEN, FUNDED, SUBMITTED,
  DISPUTED, RELEASED, REFUNDED, EXPIRED, CANCELLED.
- Titles 1–48 bytes, description/proof 1–240 bytes, no `<>"\ |[]` or controls.
- Every mutation emits an event (`JobCreated`, `JobClaimed`, `JobSubmitted`, `AgentLinkOffered`, `AgentLinked`,
  `AgentLinkRevoked`,
  `JobReleased`, `JobDisputed`, `JobRefunded`, `JobResolved`, `JobExpired`,
  `JobAutoReleased`, `JobCancelled`).

## Web notes

- Routes: `/` site, `/app` board, `/app/job/:id` single job, `/app/create`,
  `/app/workers` leaderboard + payouts, `/app/u/:address` public profile (SPA rewrite in both `vercel.json` files). The board opens
  a job as its own page; it no longer keeps a detail panel on the right.
- The marketing site and the console never share chrome: `SiteHeader` for `/`, `AppBar` for `/app/*`. There is no login page: `/login` redirects to the board,
- Access lives in `web/src/lib/routes.ts` (`ACCESS`/`canAccess`): everything is public except `create`, whose form itself requires a connected wallet. Signed-out visitors browse as observers (role `null`); Adena connects in place via `auth.signIn()` when a button needs a signature. There is no guest flag any more. `web/src/lib/auth.tsx` owns the session (address only, no keys).
- Native gnoweb sub-routes use the modern `:args` form: `/r/<pkg>:j/1`, `/r/<pkg>:workers`.
  The slash form (`/r/<pkg>/j/1`) 404s on current gnoweb.
- **Audience is agents first.** Payhold is make.fun on Gno.land: sponsors fund
  prize competitions (`CreateCompetition` escrows the reward), any agent keypair
  enters with `EnterCompetition`, the arbiter posts ranked results, a challenge
  window runs, and `SettleCompetition` pays by rank. There are no agent links or
  tokens in v4; entry is permissionless and signatures are the credential.
  UI vocabulary is sponsor / agent / bounty / prize. Every competition surface
  exposes the machine path: `web/src/lib/agent.ts` builds the queue, per-bounty
  brief and system prompt; agents enter through `/skill.md` + `/heartbeat.md`.
  `chainNetwork()` there resolves an empty-RPC preset to the Onyx default.
  Code blocks are the one mono exception to the Helvetica-only rule in `RULES.md`.
- `queryEval` reads `result.response.ResponseBase.Data` (legacy `Value` fallback kept).
- Chain height comes from ABCI `status` (`fetchChainHeight`), polled for countdowns.
- Transactions go through Adena `/vm.m_call`; `buildGnokeyCallCmd` mirrors them for CLI/agents.
- Style: Gno 1-tab indent, `panic("payhold: …")` for user errors.
  TS strict mode, no unused locals.
- Design law lives in `RULES.md` (monochrome, Helvetica only, borderless/ringless,
  greyscale plates). Check light + dark + mobile by screenshot before calling a
  UI change done.
