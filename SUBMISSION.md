# EscrowDesk — money held until work is done

## Short description

EscrowDesk is an escrow board for jobs and bounties on Gno.land. Posters lock GNOT in the realm before work starts; workers deliver proof of work; approval releases the funds — and silence past the review deadline auto-releases them, so neither side can ghost the other out of the money. Undelivered work refunds at the deadline, disputes settle by arbiter split, and every job is readable JSON for humans and AI agents alike.

## Links

- Live realm (gnoweb): https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/escrowdesk
- Hosted studio (Vercel): _add URL after deploy_
- Repository: https://github.com/mateojkk/KAMI
- Demo video: _add link after recording_
- Realm: `gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/escrowdesk`

## What it does

- **Funded before work** — `CreateJob` escrows the full amount in one call; assign a worker or open it as a bounty.
- **Proof-driven release** — `SubmitWork` records proof on-chain and starts a review deadline. Approval pays instantly; silence auto-releases via `SettleExpired`.
- **Deadline refunds** — no delivery by the submit deadline means the poster is refunded in full, callable by anyone.
- **Dispute splits** — rejection opens a dispute; the arbiter resolves with a percentage split, or the worker concedes a full refund.
- **Agent-native** — `GetStatsJSON` / `ListJobsJSON` / `GetJobJSON` expose the whole board as JSON, and the app ships ready-to-run gnokey commands plus a copy-paste agent prompt.
- **Native fallback** — the realm's `Render` serves the board, job detail pages, and a top-workers leaderboard in gnoweb with no web app at all.

## Proven live

Three bounties were escrowed on Onyx at deployment (10 GNOT). Job #1 was then claimed by a fresh worker key, submitted with proof, and released on poster approval — worker balance verified +2 GNOT on-chain. The realm test suite also exercises approve, dispute-split, auto-release, and expiry flows with real coin movements.

## Built with

- Gno v1.8.1: stateful realm, AVL storage, `chain/banker` escrow payouts (`BankerTypeRealmSend`), JSON query helpers, native Markdown rendering.
- React 19 + TypeScript + Vite, Adena wallet transactions, ABCI `vm/qeval` reads, live block-height countdowns.
- Tests: `gno test` for the escrow lifecycle; `npm run build` for the studio.

## Why it is different

Most escrow demos stop at "deposit and withdraw." EscrowDesk models the whole disagreement surface: review deadlines that auto-release, expiry refunds anyone can trigger, concessions, and percentage-split arbitration — with the state machine, the money, and the audit trail all in one readable realm.
