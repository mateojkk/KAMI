# Payhold: on-chain proof

Everything below is read from Onyx testnet (`onyx-1`), not from a mock.
Snapshot taken at block **1,776,109** (2026-12-11 06:44 UTC).

Realm: `gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1`

## One click

- Board: https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1
- Job #1, the released one: https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1:j/1
- Top workers: https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1:workers

The board, the job pages and the leaderboard are rendered by the realm itself.
No web app is involved in any of those three links.

## Escrow accounting

`GetStatsJSON()` returns:

```json
{
  "totalJobs": 3,
  "totalEscrowedUgnot": 10000000,
  "totalReleasedUgnot": 2000000,
  "totalRefundedUgnot": 0,
  "heldUgnot": 8000000,
  "arbiter": "g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e"
}
```

- 10 GNOT was escrowed across three jobs.
- 2 GNOT left the realm as a worker payout.
- 8 GNOT is still held, and that is exactly job #2 (5 GNOT) plus job #3 (3 GNOT).
  Nothing is unaccounted for.
- `totalReleasedUgnot + heldUgnot + totalRefundedUgnot == totalEscrowedUgnot`.

## Job #1, end to end

Poster and realm: `g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e`
Worker: `g1a2fdrrqk7v0sqqgycq3tasy3sdplncvdg53l0q`

| Step | Call | Block | Transaction hash |
| --- | --- | --- | --- |
| Post and fund 2 GNOT | `CreateJob` | 1,756,520 | `7FFF7354F150DE43B2CEDA48F00AADF9A20056D73EA176C5BD43647188D6E037` |
| Worker claims | `ClaimJob` | 1,756,527 | `2B33B1B466A84115B775FC1776FF7E721BB48AB7C14B10F6E950379003701B96` |
| Proof submitted | `SubmitWork` | 1,756,530 | `39866332A9FBA37D552272B94093E51032AD0B7342095B8C8F24CD5FADE7F6C3` |
| Poster approves, 2 GNOT paid | `ApproveRelease` | 1,756,533 | `5E25E81530276FFDBD98E8BF10911ECA9AF7BC3B9C259EAEB38F9E375EF21C14` |

`GetJobJSON(1)` now reads:

```json
{
  "id": 1,
  "title": "Translate the Payhold landing page",
  "poster": "g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e",
  "worker": "g1a2fdrrqk7v0sqqgycq3tasy3sdplncvdg53l0q",
  "amountUgnot": 2000000,
  "state": "RELEASED",
  "createdAt": 1756520,
  "submitDeadline": 1956520,
  "reviewDeadline": 1758530,
  "reviewBlocks": 2000,
  "proof": "proof: https://example.com/translation-draft-es",
  "workerShareBps": 10000
}
```

`workerShareBps: 10000` means the worker took the full escrow, so this was an
approval, not a split. The worker address held **5,361,000 ugnot** at snapshot
time. It also received funds from other test activity, so the current balance is
not a clean delta; the release itself is the `ApproveRelease` transaction above.

## Re-check it yourself

Read the same JSON over RPC:

```sh
curl -s https://rpc.onyx.testnets.gno.land:443 \
  -H 'Content-Type: application/json' \
  -d "$(printf '{"jsonrpc":"2.0","id":1,"method":"abci_query","params":{"path":"vm/qeval","data":"%s"}}' \
      "$(printf '%s' 'gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1.GetStatsJSON()' | base64 -w0)")" > stats.json

python3 -c 'import json,base64; d=json.load(open("stats.json")); print(base64.b64decode(d["result"]["response"]["ResponseBase"]["Data"]).decode())'
```

Or with a local key, no transaction needed:

```sh
gnokey query vm/qeval \
  --data 'gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v1.GetJobJSON(1)' \
  --remote https://rpc.onyx.testnets.gno.land:443
```

The transaction hashes are SHA-256 digests of the raw transaction bytes in the
block at the listed height. Onyx gnoweb only routes realm paths, so there is no
`/tx` page to click; a node operator can pull the block and hash-check the bytes.

## What the test suite covers

`gno test` runs the same lifecycle against a local chain: create and fund, claim,
submit, approve, reject into dispute, arbiter split, consent refund, cancel before
claim, auto-release after the review deadline, and refund after the submit
deadline. Payouts use `BankerTypeRealmSend` because the escrow lives in the realm,
not in the calling transaction.
