# TIPDots — The Card Table

**Trouble is opportunity.** A standalone golf strategy card game by The Irish Par, playable preview V0.1D.1 (original V0.1A/B hole engine, Quick Hole, Play 9 and isolated lab).

[GitHub Pages preview](https://gavinolearygh.github.io/TIPDots/)

Open `index.html` through a static HTTP server. No build, server, sign-in, database, or other product integration is required. Quick Hole is unsaved. Play 9 is saved locally and can be resumed from the menu. No scores are posted.

## Play

- Six cards each, two revealed, human vs basic computer. Quick Hole starts with the human; Play 9 randomly selects its first player. Subsequent holes alternate the starter.
- Choose the stock or face-up discard. Swap the drawn card with any slot (incoming card is revealed, replaced card is discarded). A stock draw can instead be rejected by revealing a hidden card; discard-pile draws must be swapped.
- First hand with six revealed cards locks. Other player gets exactly one final turn unless at the eight-turn limit. If both reach eight, reveal and score. Higher net Dots wins; ties halve the hole.
- The scoring engine finds the best non-overlapping recipes. A matched trouble card's penalty is replaced with the recipe's listed net value. Unused trouble is negative; other unused cards are zero. Dots are not golf strokes.
- The score shown during play is for **visible cards only**, not the final score.

## V0.1D.1 — Quick Hole and Play 9

- Quick Hole preserves the original one-hole experience and alternating replay starter.
- Play 9 uses match play (one hole won or lost, ties halve), a new shuffled deck every hole and an alternating starter; the match ends when the lead exceeds holes remaining or nine holes have been completed. All square after nine halves the match. Cumulative Dots are reference only, not a tiebreaker.
- A compact match status strip and numbered scorecard show hole outcomes, both net Dot totals, and the match standing. Early-ended matches leave unplayed holes blank.
- Play 9 saves on this device after each legal engine transition, including a pending draw. The versioned save replays seeds and legal action history through the original hole engine. Resuming or refreshing cannot duplicate a scored hole. Quick Hole and the lab do not overwrite the saved match; starting a new Play 9 replaces the prior save with confirmation if incomplete. The displayed play/reveal choice returns to its default on resume; the drawn card itself is preserved.
- The draw/resolve area now has explicit Play & Swap and Discard & Reveal choices, with the legal default play selected, only applicable controls shown, and a contextual instruction next to the hand. The actual action and legal moves are unchanged.
- Active game header and mobile card layout are compact; touch targets remain at least 48 CSS px. Both actual hands remain visible on completion.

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
node --test tests/rules.test.mjs tests/lab.test.mjs tests/match.test.mjs
python3 -m http.server 8765
# Optional browser QA: install Playwright in a local development environment, then:
node tests/browser.cjs
```

For extended strategy simulations: `node tests/strategy-review.mjs`. Browser test accepts `TIPDOTS_URL` and `CHROMIUM_PATH` environment overrides. See [QA and balance notes](QA.md).

