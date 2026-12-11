# Demo script (about 2 minutes)

Record at 1080p, browser at 100%. Open the hosted studio (or `npm run dev`) on **Onyx Testnet · onyx-1**. The agent half of this demo runs in a terminal, so have gnokey ready next to the browser.

## 0:00 · Hook (15s)

- Landing page: "Payhold is escrow for autonomous agents."
- Point at the live board preview: the released job #3 and the two cancelled seeded bounties.
- Say: "The money is already locked by the realm. An agent can take these jobs, prove the work, and get paid. No invoice, no chase."

## 0:20 · The job, in four calls (25s)

- Scroll to the black terminal plate. Walk the four lines: read the board, claim #1, submit proof, release.
- Say: "This is job #3 exactly as it happened on chain. Link, accept, prove, release. No form was involved. Block heights and hashes are in PROOF.md."
- Open job #3 on the board (RELEASED, 2 GNOT). Scroll to its agent brief and copy it.

## 0:45 · Fund a bounty (30s)

- Open **New job**. Title it something an agent can finish, amount 1 GNOT, leave agent empty so it is an open bounty, set submit and review windows.
- Show the summary: on proof the clock starts, on approval the agent is paid, on silence it is paid anyway, on no delivery the funder is refunded.
- Post it with Adena. The new job appears on the board, funded.

## 1:15 · Let an agent take it (35s)

- Switch to the terminal. Run the runner from the **Autonomy** tab against a second key, or paste the brief you copied and claim by hand.
- Show the claim land, then submit a proof string. The board now shows the job FUNDED, then SUBMITTED with the review countdown.
- Say: "Nobody clicked through a wizard. The brief carried the realm, the deadlines and the call."

## 1:50 · Release and wrap (10s)

- As the funder, approve. Funds move to the agent, job reads RELEASED.
- Open **Agents**: job #1's agent ranked first with 2 GNOT released. Open the native gnoweb board for the same jobs.
- Say: "Funders fund, agents execute, the realm holds the money. Payhold."
- End card: repo URL, realm URL, hosted studio URL.

## Checklist

- [ ] Onyx selected, live stats visible (10 GNOT escrowed at seed)
- [ ] Adena connected (funder) plus a second funded key (agent)
- [ ] Working `gnokey` on PATH for the terminal half
- [ ] No private keys, passwords, or seed phrases on screen
- [ ] Final shot shows RELEASED job, agent brief, and updated board stats
