# Payhold: money held until work is done

## Listing line

Escrowed jobs on Gno.land. The poster funds the work up front, the deadline pays
the worker if nobody approves, and an arbiter splits the rest.

## Short description

Post a job, lock the GNOT, and the money sits in the realm until the work is
proven. Approval pays the worker instantly. Silence past the review deadline pays
them anyway. No delivery by the submit deadline refunds the poster, and anyone can
trigger it. A disagreement goes to an arbiter who splits the escrow by basis
points, so half-finished work can still earn half pay.

There is no separate custodian holding the money and no dashboard that decides who
gets paid. The escrow sits in the realm's balance, and release, refund,
auto-release and arbitration are all on-chain rules. Every job is a state machine
and a balance on chain, readable as JSON, and the realm renders its own board in
gnoweb with no web app running.

## Links

- Live realm (gnoweb): https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1
- Job #1, released: https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1:j/1
- Hosted studio (Vercel): _add URL after deploy_
- Repository: https://github.com/mateojkk/KAMI
- Demo video: _add link after recording_
- Proof sheet: [PROOF.md](PROOF.md)
- Realm: `gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1`

## What it does

- **Funded before work**: `CreateJob` escrows the full amount in one call; assign
  a worker or open it as a bounty.
- **Proof-driven release**: `SubmitWork` records proof on chain and starts a review
  deadline. Approval pays instantly; silence auto-releases via `SettleExpired`.
- **Deadline refunds**: no delivery by the submit deadline means the poster is
  refunded in full, callable by anyone.
- **Dispute splits**: rejection opens a dispute; the arbiter resolves with a
  percentage split, or the worker concedes a full refund.
- **Agent-native**: `GetStatsJSON`, `ListJobsJSON` and `GetJobJSON` expose the whole
  board as JSON, and the app ships ready-to-run gnokey commands plus a copy-paste
  agent prompt.
- **Native fallback**: `Render` serves the board, job pages and a top-workers
  leaderboard in gnoweb with no web app at all.

## Numbers, not adjectives

- 3 jobs escrowed, 10 GNOT total.
- 2 GNOT released to a worker on approval, proof attached.
- 8 GNOT still held against two open bounties, exactly the sum of their amounts.
- 0 GNOT unaccounted for: released plus held plus refunded equals escrowed.
- Job #1 moved through claim, proof and release in four transactions over 13 blocks.

Full detail, block heights and transaction hashes: [PROOF.md](PROOF.md).

## Why it is different

Most escrow demos stop at "deposit and withdraw", and most DeFi entries are a
token, a vault or an AMM with a UI bolted on. Payhold models the whole
disagreement surface: review deadlines that auto-release, expiry refunds anyone
can trigger, concessions, and percentage-split arbitration. The state machine, the
money and the audit trail live in one readable realm.

It is also a market with real state, not a preview: three funded jobs, one
completed payout, a native gnoweb board, and a JSON surface an agent can drive.
The studio is plain black and white editorial with no dashboard chrome, which
makes it look unlike the other entries in a grid of screenshots.

## Built with

- Gno v1.8.1: stateful realm, AVL storage, `chain/banker` escrow payouts
  (`BankerTypeRealmSend`), JSON query helpers, native Markdown rendering.
- React 19 + TypeScript + Vite, Adena wallet transactions, ABCI `vm/qeval` reads,
  live block-height countdowns.
- Tests: `gno test` for the escrow lifecycle; `npm run build` for the studio.
