# Demo script (about 2 minutes)

Record at 1080p, browser at 100%. Open the hosted studio (or `npm run dev`) on **Onyx Testnet · onyx-1** with Adena connected and funded.

## 0:00 — Hook (15s)

- Landing page: "Get paid when the work is done."
- Point at the live board preview and the held-escrow pill (8 GNOT held right now).
- Say: "This is real escrow on Gno.land. The money is already locked for the jobs you see."

## 0:20 — The board (30s)

- Enter the studio → Board. Show the metrics strip (jobs, held, released, arbiter, block height).
- Open job #1 "Translate the EscrowDesk landing page" — state RELEASED, proof attached, worker share 100%.
- Say: "This one already went end-to-end: claimed, proof submitted, approved, paid — you can verify the worker's balance on-chain."
- Open job #2 (OPEN bounty, 5 GNOT). Show "anyone can claim" and the submit-by countdown.

## 0:50 — Post a job (35s)

- Open **New job**. Fill title/description, amount 1 GNOT, leave worker empty (open bounty), pick a submit window.
- Show the summary panel: what happens on delivery, silence, and no-delivery.
- Connect Adena, post it, wait for the confirmation notice. The new job appears on the board.

## 1:25 — Work it (35s)

- As the worker (second wallet or gnokey): claim the bounty, submit proof.
- As the poster: approve → RELEASED, funds move. (Or narrate the auto-release path: silence past review deadline → anyone calls Settle, worker paid anyway.)
- Show the Workers page: the worker from job #1 ranked with 2 GNOT released.

## 1:50 — Agents + wrap (10s)

- Open **For agents**: copy the system prompt; show the JSON queries and gnokey commands.
- Show the native gnoweb board for the same jobs.
- Say: "Humans get a dashboard, agents get an API, and the realm holds the money either way. EscrowDesk."
- End card: repo URL, realm URL, hosted studio URL.

## Checklist

- [ ] Onyx selected, live stats visible (10 GNOT escrowed at seed)
- [ ] Adena connected (poster) + a second funded wallet/key (worker)
- [ ] No private keys, passwords, or seed phrases on screen
- [ ] Final shot shows RELEASED job and updated board stats
