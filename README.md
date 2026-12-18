# TIPDots — The Card Table

**Trouble is opportunity.** A standalone golf strategy card game by The Irish Par, playable preview V0.1C.1 (original V0.1A/B engine, revised table and isolated lab).

[GitHub Pages preview](https://gavinolearygh.github.io/TIPDots/)

Open `index.html` through a static HTTP server. No build, server, sign-in, database, or other product integration is required. A refresh starts a fresh hole; no scores are posted.

## Play

- Six cards each, two revealed, human vs basic computer. The human starts the first hole; subsequent holes alternate the starter.
- Choose the stock or face-up discard. Swap the drawn card with any slot (incoming card is revealed, replaced card is discarded). A stock draw can instead be rejected by revealing a hidden card; discard-pile draws must be swapped.
- First hand with six revealed cards locks. Other player gets exactly one final turn unless at the eight-turn limit. If both reach eight, reveal and score. Higher net Dots wins; ties halve the hole.
- The scoring engine finds the best non-overlapping recipes. A matched trouble card's penalty is replaced with the recipe's listed net value. Unused trouble is negative; other unused cards are zero. Dots are not golf strokes.
- The score shown during play is for **visible cards only**, not the final score.

## V0.1C.1 table and playtest lab

Matched cards share a letter with their named scoring recipe. A recovered hazard is marked Saved, and unresolved penalties are itemized. Recipe hints are off by default; they list one-card gaps from revealed cards, not recommendations or predictions. The final-turn banner persists during draw and resolution. Results appear between the hands with both full hands and score breakdowns.

[Open Playtest Lab](https://gavinolearygh.github.io/TIPDots/lab.html). Choose Standard, Quick finisher, Conservative, Combination builder or Patient strategist; set the seed and starter. Repeat the same inputs to reproduce the starting deal, and repeat the same moves to reproduce the outcome. The standard table always uses the original basic opponent; the lab does not change card quantities, rules, scoring, or turn limits. Experimental opponents use public information and fixed deck-type priors only.

## V0.1A fixed baseline

| Card | Qty | Unused points |
|---|---:|---:|
| Fairway | 10 | 0 |
| Green | 10 | 0 |
| One Putt | 12 | 0 |
| Short Game | 8 | 0 |
| Recovery | 8 | 0 |
| Rough | 8 | -1 |
| Bunker | 6 | -1 |
| Trees | 6 | -2 |
| Water | 4 | -3 |
| **Total** | **72** | |

| Dot | Required cards | Net Dots |
|---|---|---:|
| Birdie | Fairway + Green + One Putt | 3 |
| Scramble | Rough + Short Game + One Putt | 3 |
| Sand Save | Bunker + Short Game + One Putt | 4 |
| Great Escape | Trees + Recovery + Green | 4 |
| Water Recovery | Water + Recovery + One Putt | 1 |
| Up & Down | Short Game + One Putt | 2 |
| Fairway & Green | Fairway + Green | 1 |

Repeated recipes are allowed with distinct physical cards. No positional scoring. On equal optimal scores, the explanation prefers using more matched cards, then fixed recipe/slot order; this changes no points.

## Tests

```sh
node --test tests/rules.test.mjs tests/lab.test.mjs
python3 -m http.server 8765
# Optional browser QA: install Playwright in a local development environment, then:
node tests/browser.cjs
```

For extended strategy simulations: `node tests/strategy-review.mjs`. Browser test accepts `TIPDOTS_URL` and `CHROMIUM_PATH` environment overrides. See [QA and balance notes](QA.md).
