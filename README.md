# TIPDots — The Card Table

**Trouble is opportunity.** A standalone golf strategy card game by The Irish Par, playable preview V0.1.0 (phases A and B).

[GitHub Pages preview](https://gavinolearygh.github.io/TIPDots/)

Open `index.html` through a static HTTP server. No build, server, sign-in, database, or other product integration is required. A refresh starts a fresh hole; no scores are posted.

## Play

- Six cards each, two revealed, human vs basic computer. The human starts the first hole; subsequent holes alternate the starter.
- Choose the stock or face-up discard. Swap the drawn card with any slot (incoming card is revealed, replaced card is discarded). A stock draw can instead be rejected by revealing a hidden card; discard-pile draws must be swapped.
- First hand with six revealed cards locks. Other player gets exactly one final turn unless at the eight-turn limit. If both reach eight, reveal and score. Higher net Dots wins; ties halve the hole.
- The scoring engine finds the best non-overlapping recipes. A matched trouble card's penalty is replaced with the recipe's listed net value. Unused trouble is negative; other unused cards are zero. Dots are not golf strokes.
- The score shown during play is for **visible cards only**, not the final score.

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
node --test tests/rules.test.mjs
python3 -m http.server 8765
# Optional browser QA: install Playwright in a local development environment, then:
node tests/browser.cjs
```

Browser test accepts `TIPDOTS_URL` and `CHROMIUM_PATH` environment overrides. See [QA and balance notes](QA.md).
