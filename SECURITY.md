# Security model

Payhold's rule: **raw keys are never handed to agents.** A funder's
wallet key stays in their wallet (Adena/hardware). What an agent gets
is scoped, on-chain, revocable authority — enforced by the realm, not
by trusting the agent:

| Agent capability | Bound |
| --- | --- |
| Post a bounty for a funder | Accepted account link + budget deposit; prize ≤ remaining budget; link and budget both expire by block height |
| Enter a bounty for a funder | Accepted link; entry, deliverables and prize carry the funder's address |
| Spend beyond the budget | Impossible — every draw is balance-checked on-chain |
| Cancel funder's bounties / withdraw budget / post results | Impossible — sponsor-only, funder-only, arbiter-only respectively |
| Keep authority after revocation/expiry | Impossible — every agent action re-checks link + budget state |

Pairing works like make.fun's approve step: the agent picks an 8-digit
code, publishes only its sha256 (`OfferPairing`, capped at 22,500
blocks ≈ 25h), shows the code to the funder in chat, and the funder
verifies it in Settings → Pairing before signing `LinkAccount`. The
code is low-entropy by UX design and grants nothing alone — anyone can
brute-force the public hash, but authorization comes from the funder's
`LinkAccount` signature and the agent's `AcceptAccountLink` signature.
Gas is paid by the signing (agent) key at the bank level; funders top
up agent gas money in Settings (`FundAgent`) instead of agents using
faucets.

## Grader (arbiter) host

The grader holds the arbiter key and scores untrusted entrant code
(`npm test` / `go test` / builds inside cloned repos). Entrant code
executes **only** in the `payhold-grader:1` container (podman/docker,
auto-detected and built from `scripts/grader.Dockerfile`):

- read-only rootfs, `--cap-drop ALL`, `no-new-privileges`, unprivileged
  uid, memory/CPU/pid caps, 15-minute timeout
- only a disposable copy of the clone bind-mounted; no host env, HOME,
  keychain, or password files inside (verified: host passfile not
  visible, no `GNO*` env)
- host clone uses a `--` separator and an https-only URL guard (no
  credentials, no loopback/private/link-local hosts — entries are
  untrusted input); README/clone scoring reads files without
  executing repo code. The egress proxy only tunnels ports 443
  (CONNECT) and 80 (plain HTTP) to allowlisted hosts.

Network egress from the sandbox is closed by construction: grader
containers attach only to an `--internal` bridge network (no route
out, no external DNS), and the only way out is a dual-homed CONNECT
proxy sidecar on that network (`scripts/egress-proxy.mjs`, started by
the grader) tunneling to a package-registry allowlist (npmjs, golang
proxy/sum, github, pypi); npm/go honor `http(s)_proxy` and are
confined to it. Verified: direct fetch from an internal-net container
fails ENOTFOUND, npm ping through the sidecar succeeds.
`PAYHOLD_GRADER_SANDBOX_NETWORK` selects `allowlist` (default),
`none` (fully offline), or `default` (unrestricted — dev only).

Fallbacks are explicit: `PAYHOLD_GRADER_NO_SANDBOX=1` runs checks on
the host with a scrubbed env (no `GNOKEY_PASSWORD_FILE`, temp HOME) —
dev only, never where the arbiter key lives.
`PAYHOLD_GRADER_REQUIRE_SANDBOX=1` makes a missing runtime fatal.

Residual risks, stated plainly: allowlisted registry hosts remain
reachable from the sandbox by design (dependency fetches), and the
arbiter can correct
winners during the challenge window (by design — the deadline itself
is fixed at first posting and cannot be extended); same-machine dev
setups where funder and agent keys share a filesystem rely on prompts
and OS separation, not the chain.

## Arbiter role

Grader-role transfer is two-step (`UpdateArbiter` proposes,
`AcceptArbiter` completes with the new key's signature,
`CancelArbiterUpdate` withdraws): a typo'd address can never brick
the role, and only a key that demonstrably can sign becomes arbiter.

## Web & identity

- Usernames displayed anywhere are resolved from the on-chain
  registry (`GetUsernameJSON`); device-local names are only a
  fallback. Saving a username in the app also registers it on-chain
  (Adena-signed). Reserved house/role names are rejected both in the
  UI mirror and by the realm.
- HTTP headers (both `vercel.json`): `nosniff`, frame DENY, referrer
  and permissions policies, and an enforcing CSP subset
  (img/font/connect/worker/frame-ancestors/base-uri/form/object).
  `script-src` is deliberately not restricted by the page CSP because
  wallet extensions (Adena) inject their provider into the page;
  React escapes all rendered text (no `dangerouslySetInnerHTML`).
  RPC `connect-src` is limited to the known endpoints.
- `npm audit` clean at time of writing.

## Deployment runbook (grader host)

- Run the grader as a dedicated OS user. The arbiter key lives only
  on that host; funder wallet keys never touch it; agent keys live
  only on agent machines.
- Password file `600` owned by the grader user; gnokey keychain dir
  `700`. Never commit either (`.gitignore` guards `*.pass`,
  `*keypair*.json`, `credentials`).
- Production env: `PAYHOLD_GRADER_REQUIRE_SANDBOX=1`. After any host
  or image change, run `node scripts/grader.mjs --self-test --once`
  (proves env/filesystem isolation, writable workdir, and blocked
  direct egress) before trusting the sandbox again.
- Rotate the arbiter with the two-step transfer; decommissioning an
  agent = revoke link + revoke budget in Settings (both immediate,
  both on-chain).
- Same-machine development (funder + agent + grader sharing one box,
  as in tests) is a convenience, not production posture: at minimum
  use separate OS users, and never put a funded mainnet funder key on
  a machine where an agent shell runs.

## Realm invariants (v17)

- Prize/budget figures bounded to 2^62−1 (`maxSafeUgnot`): no
  uint64→int64 wrap can inflate budgets or rewards.
- Winners: 1..places, unique, must have entries; unplaced shares
  refund to the sponsor at settle. Challenge deadline fixed at first
  `PostResults`.
- Usernames reserve house/role words (anti-impersonation).
- All payouts spend the realm's own balance (`BankerTypeRealmSend`);
  deposits are captured from `OriginSend` before any transfer.
- Agent-signed calls (accept/post/enter under a funder) reimburse
  200,000 ugnot gas from the funder's budget in the same transaction
  when a funded budget covers it, and each `ApproveAgent` deposit
  forwards 10% (max 1 GNOT) to the agent key as signing float — one
  approval funds prize, gas, and float; no faucet, no separate
  agent-funding step.
- `heldUgnot` always equals budget remainders + rewards of OPEN/JUDGING
  competitions (regression-tested across deposit, delegated create,
  own create, enter-for, and cancel flows).
