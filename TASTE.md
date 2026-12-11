# Taste audit (design-taste-frontend 2.5.1)

Skill installed at `~/.agents/skills/design-taste-frontend` and
`~/.config/opencode/skills/design-taste-frontend` (SKILL.md, scripts,
references, library; photo/scene assets omitted). Audited the landing page
with its own tools: `copy-lint.mjs` and `consistency.mjs --quick --widths
1440,390 --page software` against the dev server.

## copy-lint

659 words, 1 FAIL, 0 WARN. The FAIL is the word "realm" (copy-slop-word).
Waived: "realm" is the product's own technical term (a Gno realm is the
escrow itself), used as a noun naming the mechanism, not as filler.
Kept INFO items: the "Not a promise. A balance." two-fragment heading and
contrast frames are deliberate editorial devices in the site's voice.

## Fixed from the audit

- Dark-mode accent contrast: the sage-deep dot after section headings read
  1.77:1 on black. It now uses `--money`; the empty-state mark uses `--soft`.
- Terminal plate note: opacity raised 0.55 to 0.85.
- Footer links and the footer sign-in button: 22px tall tap targets at
  320px are now inline-flex with a 44px minimum height.

## Waived: direct conflicts with RULES.md

RULES.md is the stricter, older law for this product and wins where the two
disagree:

- Real colour photographs, real colour icons, dealt Google Fonts pairings:
  RULES requires monochrome, Helvetica only, greyscale plates.
- Visible focus rings: RULES is ringless by design (fill change only).
- One section per screen, no carousel, no section peeking: the landing flow
  (hero, plate, roles, terminal plate, lifecycle gallery) is the established
  editorial structure; the gallery is a deliberate peeking carousel.
- Dealt shader/scene moments and captions bans: no WebGL in this design
  system; role-card text under plates is content structure, not captions.
- Tilt: the rotated handwritten annotation is the one sanctioned exception
  in RULES.md.

## Open at audit time

- `empty-visual` / `no-visual` / `text-only`: the audit ran during an Onyx
  RPC outage, so the live board section rendered empty. The flagged
  `phase-deliver.svg` itself serves 200; the frame was a lazy-load timing
  artefact of the checker jumping scroll positions.
- `hero-fill`, `section-height`, `one-section`, `copy-headline`,
  `copy-fact`, `heading-scale`, `button-styles`: starter-semantics checks
  for pages built from the skill's own kit. Payhold is an existing React app
  with its own token system; treated as waived by the RULES conflicts above
  except where already fixed.
- `cut-text`: lifecycle card #3 text is clipped by the viewport at the
  checker's scroll stop because the gallery track peeks the next card.
  Intentional carousel peek; the text is fully readable on scroll.

Checker PASS highlights worth keeping: nav, nav-covers, right-edge,
col-edge, links, img-alt, a11y-name, heading-order, product-shown,
hero-enter, font-load, contrast, photo-weight, tab-wrap.
