# TIPDots — The Card Table

**Trouble is opportunity.** A standalone golf strategy card game by The Irish Par, playable preview V0.1H.5 (paced turns and card motion; TIPCore 0.1.3 navigation) (original V0.1A/B hole engine, Play 1, Play 3, Play 6, par-36 Play 9 and playtest lab).

[GitHub Pages preview](https://gavinolearygh.github.io/TIPDots/)

Open `index.html` through a static HTTP server. No build, server, sign-in, database, or other product integration is required. Play 1 is unsaved. One Play 3, Play 6 or Play 9 match is saved locally and can be resumed from the menu. No scores are posted.

## Play

- Six cards each, two revealed in Play 1/3/6, human vs basic computer. Play 1 starts with the human; matches randomly select their first player. Subsequent holes alternate the starter.
- Choose the stock or face-up discard. Swap the drawn card with any slot (incoming card is revealed, replaced card is discarded). A stock draw can instead be rejected by revealing a hidden card; discard-pile draws must be swapped.
- First hand with six revealed cards locks. Other player gets exactly one final turn unless at the eight-turn limit. If both reach eight, reveal and score. Higher net Dots wins; ties halve the hole.
- The scoring engine finds the best non-overlapping recipes. A matched trouble card's penalty is replaced with the recipe's listed net value. Unused trouble is negative; other unused cards are zero. Dots are not golf strokes.
- The score shown during play is for **visible cards only**, not the final score.

## V0.1H.5 — Follow TIP’s turn

- TIP thinks for 900 ms, shows the card it draws for a 650 ms decision beat, then finishes the move with a 400 ms handover. No new player decision or hint is introduced.
- Physical card motion (about 340 ms): draw travels to the Active Pile and flips, swapping moves both cards between the hand and pile, revealing flips in place, and rejected cards settle on the Active Pile. End-of-hole hidden cards are turned over.
- Movement is decorative and respects reduced motion. The card count, controls and actual table geometry remain fixed; player controls are unavailable until TIP's move has settled.
- Computer choices still use the same two legal decision functions and same engine; the match save supports resuming between a draw and its resolution.

## V0.1H.4 — Balanced pile strip

- Remaining stock count sits to the left of the two centered piles, balancing the optional Hold on the right. Active Pile uses the single caption line for selection feedback, keeping both piles the same height in every state.
- Next hole displays compact progress (for example, Next hole · 2/9) on one line; the full wording remains available to screen readers.
- Presentation-only change: all game, course, scoring, opponent and persistence modules remain untouched.

## V0.1H.3 — Portrait card table

- Both players use identical centered portrait cards, with vertically arranged symbols and names, preserved hidden-card backs, trouble penalties and combination markers.
- The opponent is named **TIP** in the table, recent moves, scorecard, rules-facing labels and results. Internal opponent identifiers and algorithms are unchanged.
- Draw and Active Piles remain adjacent and stationary. Hold is only rendered when the existing legality predicate permits it, on the right of the Active Pile.
- Card width follows fitted height, with a minimum 48 × 60 px hand target (52 px wide on shorter portrait screens); the universal header and opt-in hints remain. On short portrait screens, score breakdowns occupy the space beside each hand. Very short or magnified windows use natural scroll rather than clipping the cards. Guide and scorecard can scroll independently.
- All 72 cards, eight scoring recipes, course rules, game modes, saved matches, legal actions and pinned TIPCore 0.1.3 files are preserved.

## V0.1H.1 — Single-screen symmetrical table

- Both hands use the same compact 2 × 3 card geometry. The Irish Par header, matching status, guide, score breakdown and recent moves remain. The guide and opt-in recipe hints are accessible from the utility row; hints now open a dialog during normal play to avoid growing the table. The lab retains its inline comparison workflow.
- Hold occupies a reserved middle position between the piles, only when it is legal; selecting the Active Pile still cancels Hold. No change to the engine, deck, scoring, pile interactions, saves, or game endings.
- The layout fits against the dynamic viewport and reduces card height no lower than 48 px. It allows natural scrolling in extremely short or magnified windows rather than clipping information.
- [Viewport QA](https://gavinolearygh.github.io/TIPDots/tests/viewport.html) provides a manual mobile-sized preview and live measurements. Play 1 is unsaved; the embedded table uses the same device match save.

## V0.1H — Par 36 and final-card Hold

New Play 9 matches use the fixed course: **4, 4, 3, 5, 4, 4, 3, 5, 4** (36). Par 3/4/5 start with 3/2/1 visible cards per player, respectively. Fresh shuffled deck per hole, alternating starter, same eight-turn limit and match-play finish. The scorecard displays par; par never changes Dots.

**Hold is a late-hole option only:** with exactly five cards revealed, after a stock draw, you may leave the card on the Active Pile and keep all six slots unchanged. One use per player per hole; it consumes a normal turn. Hold is never legal from the Active Pile, on turn eight or the opponent-triggered final reply. Select the Active Pile to swap, or leave it unselected to reveal or Hold. The button is never presented earlier in the hand. The computer may Hold instead of rejecting a stock draw when visibly behind. The lab uses the same Hold gate.

New course matches use v4 saves; pre-existing v1/v2/v3 matches retain their original course, deck, catalogue and gameplay. New Play 1/3/6 remain unchanged. No change to the 72 cards or eight scoring recipes. See [QA](QA.md) for automated results.

## V0.1G — Historical lab experiment: Hold Once and par visibility

- [Open the current Playtest Lab](https://gavinolearygh.github.io/TIPDots/lab.html). At V0.1G, the standard table remained V0.1F.1; the deployed lab now uses the V0.1H final-card restriction.
- Choose Par 3 (three initially revealed cards per player), Par 4 (two), or Par 5 (one). Each retains the six-card hand, eight-turn limit and first-to-reveal-six ending rule. With the same seed, all physical starting cards and deck order remain identical; face-up positions form nested masks. Par is never used to calculate Dots.
- Choose Hold Off or Hold Once. Once per player per hole, after drawing from the Draw Pile, tap Hold to discard without changing or revealing a hand card. It consumes a turn, hands the face-up card to the Active Pile, and is unavailable after use, on the final reply, or on the last nominal turn. A direct Active Pile draw still must be swapped. The original engine is unmodified; the lab-only wrapper supplies the non-terminal Hold action and initial visibility.
- Lab defaults to current eight-Dot scoring, Par 4 and Hold Once. To reproduce the original experience choose Hold Off and Par 4; Classic seven-Dot scoring remains available. Hold-aware opponents add only a legal Hold option, and the original strategies remain unchanged with Hold off. Quick Finisher never holds. Standard considers Hold only when it would otherwise reject a stock draw, reveal its final card, and is visibly behind.
- Settings apply only on Deal. Completed same-seed results are separated by opponent, starter, scoring catalogue, par and Hold setting. The Lab retains the scoring-comparison workflow and adds a completed-hole trial table and copied feedback; nothing is saved or posted. No new strategic hints.
- [Visibility and Hold trial data](studies/VISIBILITY-TRIAL-REVIEW.md) document 18,000 additional simulated holes. This historical study used an earlier unrestricted-in-hand Hold trial; V0.1H supersedes that rule.

## V0.1F.1 — Four game lengths

- **Play 1:** the original Quick Hole, with an immediate result and Play again. A replay is a new single hole and alternates the starter. It does not replace the saved match.
- **Play 3, Play 6, Play 9:** match play over up to the selected number of holes. The chosen length determines the exact progress strip, scorecard, next-hole action, resume label, remaining holes and early-clinch threshold. All square at the end is halved; total Dots never break a tie.
- The existing single local save slot is retained. New short matches use version 3 with explicit length and catalogue; previous v1/v2 nine-hole saves restore and serialize in their original formats without changing their scoring. Starting another match requires confirmation if the existing one is unfinished.
- Play 18 deferred. All eight scoring recipes, 72-card deck, standard computer policy, draw/swap/reveal interactions, hole ending rules, and isolated lab settings are unchanged. No Tactician profile introduced.

## V0.1F — Eight standard Dots (historical)

- New Quick Hole and Play 9 games now include **Arnie (Rough + Recovery + Green, +2 net Dots)** alongside the original seven. No deck/recipe values, gameplay rules, base opponent algorithm or match-play format changed. Guides, visible points, hints and final results follow the active scoring catalogue.
- Existing v1 Play 9 saves are original Classic scoring for all remaining holes. New v2 saves explicitly identify Arnie catalogue, using the same device storage key so old saves are discoverable. The original seven-Dot match is identified by “Original rules”; no historical result is rescored. The lab still compares Classic and Arnie. Programmatic `scoreHand` and `newHole` without a catalogue retain their legacy defaults for deterministic historical research; standard play explicitly selects `STANDARD_RULESET`.
- Equal-scoring alternatives are now available on completed Arnie hands in both standard and lab play. They never change the official score or AI evaluation.
- [Strategic depth review](STRATEGY.md): 6,750 simulated holes explored discard awareness without changing any deployed strategy. Optional Tactician profile is a recommended future experiment, not yet implemented.

## V0.1E.3 — Human playtest lab (historical)

- Example seeds 16, 37 and 1141 select a verified opening deal and You start; choose the catalogue and opponent, then Deal seeded hole. Custom seed and starter remain supported.
- After completing a test hole, **Try same deal · Arnie/Classic** switches only the catalogue, retaining the exact seed, opponent and starter; **Replay same catalogue** keeps the active settings. Card choices can diverge after the same starting deal.
- Under the completed table, the same-deal comparison records the latest finished hole for each catalogue, keyed by seed, opponent and starter. It shows final scores, outcome, turns, your selected recipes and whether hints were used. The optional preference and notes can be copied as text to share privately. No telemetry, accounts, storage or network submissions; results are held in this tab only and a replay replaces the previous result for that catalogue. Copy feedback before reload/close.
- If Arnie is feasible but not selected and would achieve the same official net score, a small collapsed equal-scoring explanation appears in the finished lab hand. It is **not** additional Dots; the official recipes, penalties, score, winner and AI tie ordering are unchanged.
- Standard Quick Hole and Play 9 remain Classic. Engine, match, lab opponent, and pile logic files unchanged. V0.1E.2 simulation evidence supported an isolated trial, not adoption. Human preference remains the next gate.

## V0.1E.1 — Traditional Dots and Arnie trial (historical)

- Classic scoring now calls Fairway & Green **Greenie**, Sand Save **Sandy**, Great Escape **Barkie**, and Water Recovery **Fishie**. All recipe IDs, requirements, points, penalties, optimal matching and tie-breaking order remain unchanged. These are TIPDots interpretations of traditional golf terms.
- The Playtest Lab offers Classic (7 recipes) and Arnie trial (8 recipes). **Arnie: Rough + Recovery + Green = +2 net Dots** (the matched Rough penalty is replaced). Select the catalogue and deal a seeded hole. Same seed and starter preserve the card deal. A choice in the form does not change the active hole until a new deal is accepted.
- The active catalogue drives visible/final scores, hints, guide and every computer profile; Classic is the default. Quick Hole and Play 9 cannot opt into the trial. The existing match save/replay format and 72-card deck are unchanged.
- Arnie is experimental: no new cards or standalone One Putt bonus; consider Chippie, Poley and other golf achievements only after testing distinct mechanics. See QA for the design and test gates.

## V0.1D.5 — Distinguish reveal from swap

- Before drawing, available piles have neutral sage outlines; no hand cards are actionable. A newly drawn stock card is face up but unselected, without a selection ring, with a short “Tap to select” cue.
- Revealable cards have a pale mint dashed outline and the label “Reveal.” Revealed cards remain unavailable. Tapping a reveal target rejects the pending draw and reveals the existing card.
- Selecting the Active Pile restores the gold selection ring, “Selected” indicator and solid gold outlines on all six swap targets. Deselecting a stock draw restores the reveal appearance. A directly taken Active Pile card is selected immediately as before; it must be swapped.
- Accessibility labels communicate reveal or swap, and the fixed-height pile subtitle avoids layout movement. No action menus, card-table geometry, rules, scoring, or persistence changes.

## V0.1D.4 — Restore the Irish Par header and table spacing

- Restore the standard 64px Irish Par masthead and product navigation throughout Quick Hole and Play 9, and the usual heading, footer, card sizes, gutters and section spacing.
- Keep the visually removed pile instruction, direct interactions, stable pile positions and automatic top-of-page reset for the next hole. Allow natural scrolling rather than crowding the cards to fit one viewport.
- Preserve score breakdowns, both latest move descriptions, Dot guide, match scorecard, final-turn wording and saved matches. Deck, rules, scoring and opponent remain unchanged.

## V0.1D.3 — Focused mobile table

- The visible pile instruction strip is removed; direct card highlights, selection and a screen-reader-only contextual instruction remain.
- On phones (up to 560 CSS px wide), Quick Hole and Play 9 automatically use a focused table. The home masthead, preview label and footer are hidden during play, returning when the player opens Menu. Dot guide, scorecard, hints, rules and menu stay accessible.
- Tighter distances, viewport-responsive card heights, concise latest-move text, and a compact result panel minimize vertical scrolling. New holes start at the top. Final-turn wording is part of the turn indicator, and match standing remains in the match bar rather than being repeated in the results panel on phones.
- Natural scrolling remains available for short viewports, accessibility zoom, long scoring breakdowns and optional recipe hints. This is not browser-native fullscreen; mobile browser chrome is controlled by the device. Desktop and isolated lab retain their normal headers and controls.
- All gameplay, scoring, match persistence, deck and computer logic remain unchanged.

## V0.1D.2 — Direct card-table interaction

- The Draw Pile and face-up Active Pile stay in the same positions during every turn. A stock draw appears face up on top of the Active Pile, unselected. Tap it to select/deselect it without changing engine state.
- If selected, tap any card in your hand to swap; the replaced card turns face up on the Active Pile. If unselected after a stock draw, tap a hidden card to reject the draw and reveal that card. The drawn card stays on the Active Pile.
- Taking the existing Active Pile card at the start of a turn selects it immediately and commits to a swap. Revealing without first drawing, drawing twice, and abandoning a taken discard remain illegal.
- Cards themselves are the controls; only one concise prompt and an explicit selection marker remain. The stock-deal flip and stacked card styling respect reduced-motion preferences.
- Play 9 saves the actual pending card and legal action history. On resume, stock draws return to unselected (reveal) and existing Active Pile draws remain selected (swap). No score or turn is affected by a selection toggle.

## V0.1D.1 — Quick Hole and Play 9

- Quick Hole preserves the original one-hole experience and alternating replay starter.
- Play 9 uses match play (one hole won or lost, ties halve), a new shuffled deck every hole and an alternating starter; the match ends when the lead exceeds holes remaining or nine holes have been completed. All square after nine halves the match. Cumulative Dots are reference only, not a tiebreaker.
- A compact match status strip and numbered scorecard show hole outcomes, both net Dot totals, and the match standing. Early-ended matches leave unplayed holes blank.
- Play 9 saves on this device after each legal engine transition, including a pending draw. The versioned save replays seeds and legal action history through the original hole engine. Resuming or refreshing cannot duplicate a scored hole. Quick Hole and the lab do not overwrite the saved match; starting a new Play 9 replaces the prior save with confirmation if incomplete. The pending card itself is preserved; the UI selection returns to the current source-specific default on resume.
- The original D.1 explicit action menu has been superseded by the V0.1D.2 direct pile controls; the actual action and legal moves are unchanged.
- Active game header and mobile card layout are compact; touch targets remain at least 48 CSS px. Both actual hands remain visible on completion.

## V0.1C.1 table and playtest lab

Matched cards share a letter with their named scoring recipe. A recovered hazard is marked Saved, and unresolved penalties are itemized. Recipe hints are off by default; they list one-card gaps from revealed cards, not recommendations or predictions. The final-turn banner persists during draw and resolution. Results appear between the hands with both full hands and score breakdowns.

[Open Playtest Lab](https://gavinolearygh.github.io/TIPDots/lab.html). Choose Standard, Quick finisher, Conservative, Combination builder or Patient strategist; set the seed and starter. Repeat the same inputs to reproduce the starting deal, and repeat the same moves to reproduce the outcome. The standard table always uses the original basic opponent; the original V0.1C.1 lab does not change card quantities, rules, scoring, or turn limits; V0.1E.1 adds the isolated optional Arnie scoring trial described above. Experimental opponents use public information and fixed deck-type priors only.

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
| Sandy | Bunker + Short Game + One Putt | 4 |
| Barkie | Trees + Recovery + Green | 4 |
| Fishie | Water + Recovery + One Putt | 1 |
| Up & Down | Short Game + One Putt | 2 |
| Greenie | Fairway + Green | 1 |
| Arnie | Rough + Recovery + Green | 2 |

Repeated recipes are allowed with distinct physical cards. No positional scoring. On equal optimal scores, the explanation prefers using more matched cards, then fixed recipe/slot order; this changes no points.

## Tests

```sh
node --test tests/*.test.mjs
python3 -m http.server 8765
# Optional browser QA: install Playwright in a local development environment, then:
node tests/browser.cjs
```

For extended strategy simulations: `node tests/strategy-review.mjs`. Browser test accepts `TIPDOTS_URL` and `CHROMIUM_PATH` environment overrides. See [QA and balance notes](QA.md).



## V0.1H.2 — TIPCore Phase 3 pilot
The entry navigation uses the pinned local TIPCore 0.1.0 bundle, registry 1.0.0 and V1.1 header. Gameplay and active 64px masthead/card table retained; discovery is entry-only. See [scope and release gate](docs/tipcore-phase3.md) and [pin](vendor/tipcore-0.1.0/PIN.json).


## V0.1I.1 — Strategic TIP (Playtest Lab only)

Select **Strategic TIP** in the Lab opponent selector and deal a seeded hole. It combines recipe potential, patient finishing, legal Hold Once and a penalty for offering useful cards to the opposing visible hand. The policy considers only public cards, counts and turn state; unknown card estimates use the unchanged 72-card deck distribution, not its actual order. Standard opponent remains the default everywhere. All existing profiles, rulesets, hole types, deck, scoring, match modes and normal gameplay are unchanged. The lab allows a same-seed comparison; a single result does not establish balance. The previous [V0.1I study](https://github.com/GavinOLearyGH/TIPDots/tree/v01i-strategy-study/studies) evaluated the Arnie catalogue; Classic support is for compatibility, not an established strength benchmark. Match-standing awareness has not been introduced.

## V0.1J — The Card Table Experience

New holes deal twelve cards face down from the Draw Pile, alternating the starting player and TIP, then flip only the opening revealed cards and the first Active Pile card. The sequence takes roughly two seconds and locks move inputs until it is complete. Reduced motion skips the travel and reveal sequence; saved matches resume without replaying the deal. TIP pauses for 1.5–1.85 seconds before drawing, then about one second before committing its decision; its card travel takes 520 ms. These timings are presentation-only. The existing Standard and Lab policies, deck, score catalogues, legal actions, Hold, course and match persistence remain unchanged.

At the end of Play 3, 6 or 9, the primary action becomes **Play again**, creating a new match of that length using current standard rules. The final Scorecard and Menu remain available until replay; Play 1 retains its existing fresh-hole replay. A new match replaces the single local match save only when Play again is selected.

### Activity Awareness pilot

TIPCore Activity Status v1.0.0 is published on valid unfinished saved matches. `?resume=1` restores an existing unfinished match directly, or falls back to the ordinary menu. The game storage key, format, scoring, saved-match handling and engine are unchanged. Completed matches and unsaved Play 1/lab do not advertise activity. Existing saves receive activity metadata on their next successful restoration.
