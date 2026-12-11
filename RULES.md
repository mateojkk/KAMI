# Rules

Hard constraints for Payhold. If a change breaks one of these, the change is wrong.

## 1. Look

- **Monochrome only.** White, black and neutral greys. No hue anywhere: no sage, cream, blue, amber. Status colour is expressed with tone (light grey / mid grey / black), not colour.
- **One typeface: Helvetica.** `"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif`. No serif, no display face, no second family. The handwritten annotation face (Reenie Beanie) is the only exception and only for one small marginal note per page.
- **Nothing huge.** Hero 36–60px, section headings 24–38px, card titles 17–21px, body 13–15px, labels 9–10px at 0.2em tracking. Nothing on the site is larger than 60px.
- **Medium is the floor.** Nothing renders at 300 or 400: body, leads, captions and controls all sit at 500, and emphasis goes up to 600 or 700. Weight carries emphasis, not slant. No italics for emphasis; use weight, grey, or a black block.
- **Borderless.** No strokes around components. No `border`, no hairlines, no dividers, no focus rings. Separation comes from tonal surfaces (`--surface`), spacing, and type. A pale fill is the only container treatment.
- **Ringless focus.** `outline: none` everywhere. Focus is shown by a fill change, never by an outline or a box-shadow ring.
- **Images are greyscale.** Plates are grey linework multiplied onto the page, no tints, no colour reveal on hover. Hover changes contrast and scale only.
- **Radii:** 24px cards, 40–64px image plates, 999px pills. Never 4px or 8px.
- **Air:** at least 120px between sections (`--gap`), generous internal padding, few elements per row.
- **Light and dark are equal citizens.** Every rule must be checked in both. Dark is true black (`#0a0a0a`), not tinted.

## 2. Structure

- The marketing site (`/`) and the escrow console (`/app/*`) are different products and never share chrome.
  - `SiteHeader`: brand, section anchors, sign in / open app.
  - `AppBar`: tabs, network picker, theme toggle, account menu.
  - `/login` has neither.
- Access (`web/src/lib/routes.ts`): `/` and `/login` public; `/app`, `/app/agent`, `/app/workers` need a session (wallet **or** guest); `/app/create` needs a wallet.
- The wallet is the account. The session stores an address, never a key or a password.
- Guest mode is read-only and says so.

## 3. Money

- Payouts use `banker.NewBanker(banker.BankerTypeRealmSend, cur)`. `BankerTypeOriginSend` silently fails on escrow release.
- `CreateJob` reads `unsafe.OriginSend()` for the escrow and captures the caller address before consuming it.
- Gno package paths are immutable. A realm code change means a new version segment (`.../payhold/v2`), never an overwrite.
- Never reuse a broken path. `.../payhold` (v0) is dead; the live realm is `.../payhold/v1`.
- Job JSON, `PayholdStats` and the web types must stay in sync. State names are `OPEN, FUNDED, SUBMITTED, DISPUTED, RELEASED, REFUNDED, EXPIRED, CANCELLED`.
- Every mutation emits an event.

## 4. Working

- **No renames, no restarts, no rewrites** of the product name or realm path without explicit approval.
- Every UI change is verified by screenshot in light, dark and mobile before it is called done.
- `npm run build` must pass (TS strict, no unused locals).
- Gno tests must pass before any realm deploy, and payouts are confirmed on-chain with two keys.
- Rebranding does not count as progress; the product must keep working on chain.

## 5. Voice

- Plain, factual, specific. Say what the realm does, not how disruptive it is.
- No hype adjectives, no "revolutionary", no emoji in product UI.
- Numbers are real: live escrow, live block heights, no mock figures on the site.
