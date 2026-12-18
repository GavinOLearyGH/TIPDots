# TIPDots — Par identity and Hold Once research

December 18, 2026 · V0.1F.1 baseline · research only

## Questions

- Could Par 3, Par 4 and Par 5 define different maximum turn budgets while retaining six-card hands, two initially revealed cards, the 72-card deck and all eight Dots?
- Does one optional Hold per player deepen the timing decision without prolonging the hole unnecessarily?
- The opponent's first completed six-card hand still locks; the other player has one existing final reply when eligible. Neither Hold nor a par label can add another turn.

## Tested rules and reproducibility

Baseline maximum of eight turns **per player**; alternative caps 4, 5, 6, 10; identical deck/recipe catalogue, shuffle, dealing, alternating start, and final-turn/automatic-reveal logic. Candidate par allocations initially 6/8/10, plus both 4 and 5 sensitivity cases for Par 3. No actual course, par scoring, extra cards, or production UI implemented.

Hold Once is allowed on an unresolved stock draw, at most once **per player per hole**, while the opponent has not finished and the player's last nominal turn is not yet reached. The drawn card remains face up on the Active Pile; the player's six slots and reveal count stay unchanged; the turn counts normally. No hold before drawing, from the Active Pile, after use, on the opponent's final-reply turn, or on the last nominal turn. The eight-turn cap still applies in the baseline. Restricting the last nominal turn was a research design choice to avoid a redundant hold before automatic scoring. Availability resets next hole.

Research script loads an in-memory copy of the published engine with an added Hold legal action which calls the **original** turn-completion function. No changes to production files. Existing Builder and Patient lab policies gain one candidate, keeping the same visible-hand evaluation and no reveal progress bonus; ties favor original moves. Standard and Quick Finisher remain unchanged. In Patient vs Standard, only Patient chooses Hold; the Standard policy does not yet reason about that action, so this is an asymmetric adoption experiment, not a fair final AI comparison.

1,000 matched deal seeds with balanced starts × five turn caps × six policy pairings without Hold = 30,000 baseline holes. Four of those pairings also receive the Hold candidate × five caps × 1,000 = 20,000 variant holes. Total 50,000 actual engine simulations; reused seeds and repeated pairings are correlated, not independent human trials. Each action legal, each final score recalculated, each deck conserves all 72 physical cards, and no player exceeds the selected cap. 535,088 baseline decisions matched the unmodified lab/standard policy exactly; 3,554 hidden-information checks (reversed stock and rearranged hidden identities without public-state changes) retained identical choices. Direct checks verify one Hold for each seat, discard visibility, no changed slots, no second Hold, no Active-Pile Hold, no Hold on the final reply and no Hold on the last nominal turn. All 57 existing regression tests pass.

Run from repository root: `node studies/par-hold-study.mjs > studies/par-hold-results.json`. [Raw counts](par-hold-results.json).

## 1. Turn budgets alone

Equal-weight aggregate of six pairings, 6,000 simulated holes per cap, without Hold. A cap ending includes a hand completing six revealed cards only when the opponent has already used their last available turn; the no-finisher column separates cases where neither fully revealed their hand. Combined turns count both players, not elapsed time. Changes are paired to eight turns using the same deal and player policies.

| Max turns per player | Mean combined turns | Cap endings | Cap with no finisher | Hidden cards at score-out | Result changed vs 8 | Turn count changed vs 8 |
|---|---:|---:|---:|---:|---:|---:|
| 4 | 8.00 | 49.6% | 25.5% | 75.5% | 20.5% | 57.0% |
| 5 | 8.90 | 10.0% | 3.7% | 46.4% | 6.9% | 16.4% |
| 6 | 9.16 | 1.1% | 0.2% | 38.9% | 1.9% | 4.4% |
| 8 | 9.25 | 0.0% | 0.0% | 37.8% | 0.0% | 0.0% |
| 10 | 9.27 | 0.0% | 0.0% | 37.8% | 0.3% | 0.8% |

- Six/eight/ten look different on paper but most holes end before the turn cap. Relative to eight, only 4.4% of six-turn holes and 0.8% of ten-turn holes had a different number of turns. Even these differences include the Patient policy's different timing threshold near its cap.
- At four turns both seats take exactly four turns (8 combined) in this sample. From two revealed cards a player must advance on every turn to reveal all six. A four-turn limit makes the cap settle roughly half of holes and almost doubles holes with hidden cards at score-out. This would substantially curtail the existing timing strategy and increase the role of unseen cards.
- A five-turn limit provides a modest tighter Par 3; it changes 6.9% of paired outcomes and 16.4% of turn counts, with only ~10% of holes ending at the cap. Eight remains the well-tested Par 4. Increasing to ten is at best a small Par 5 difference, not sufficient reason to imply three distinct experiences.
- Against Standard specifically, Patient wins 48.2% at cap 5, 50.5% at cap 8, and 50.5% at cap 10; Quick Finisher wins 35.0% at each cap 5/6/8/10. Four-turn Par 3 reduces Patient's room for timing and is not our recommendation.

## 2. Hold Once effect

Four pairings where at least one existing lab policy considers Hold; results aggregate equally (4,000 holes/cap). Standard in the asymmetric pairing never holds. This is a deliberately conservative policy model, not a prediction of real usage. Outcomes compare the same seed, starter, policies and cap with and without Hold.

| Turn cap | Holes with a Hold | Both players held | Mean combined turns, before -> after | Cap endings, before -> after | Result changed |
|---|---:|---:|---:|---:|---:|
| 4 | 2.0% | 0.0% | 8.00 -> 8.00 | 53.1% -> 53.4% | 0.5% |
| 5 | 6.5% | 0.1% | 9.06 -> 9.10 | 11.8% -> 12.4% | 3.0% |
| 6 | 10.1% | 0.6% | 9.39 -> 9.49 | 1.3% -> 1.6% | 4.7% |
| 8 | 11.9% | 1.6% | 9.53 -> 9.68 | 0.0% -> 0.1% | 6.1% |
| 10 | 12.1% | 1.9% | 9.56 -> 9.73 | 0.0% -> 0.0% | 6.2% |

The eight-turn Patient mirror is the best stress case for prolonged play. 282/1,000 holes used Hold; 59/1,000 had both players use it. Of 341 Hold actions, 315 (92.4%) occurred with five cards already revealed. Combined turns rose from 10.40 to 10.86 and 167/1,000 outcomes changed between win, loss and half; just two holes hit the cap with Hold. The bounded action does not create unlimited stalling.

Against unchanged Standard at eight turns, Patient used Hold in 87/1,000 holes (65 of these holds occurred at five revealed). Win rate changed from 50.5% to 51.7%, with 31 paired results changing (24 better, seven worse). This is modest, not proof of a guaranteed advantage, and the opposing Standard policy never chose Hold. Hold becomes rare at a four-turn cap (2.0%) because the short cap leaves little space to defer.

## 3. Recommendation for playable experimentation

1. Keep the production game as-is. **Hold Once** at the existing eight-turn cap is the strongest next isolated playtest candidate. Make a single Hold control appear only after a Draw-Pile draw and only while available, with no confirmation, recommendation, warning or extra interaction menu. Display a factual recent-move line (e.g., “You: held · discarded Rough.”). It must be explicitly selected; never interpret a user's inactivity as a Hold. No Hold in the opponent's final reply.
2. Don't introduce a decorative golf-course/par label without a real play difference. If the user wants a first par test, 5/8/10 is a better tentative set than 6/8/10, with the admitted caveat that Par 5 remains similar to Par 4. A sample par-36 nine-hole course could be 4-4-3-5-4-4-3-5-4; the first-to-finish rule remains identical, and par is **not** a target to subtract from Dots. This is a proposed layout, not a tested course or a shipped mode.
3. To make Par 5 meaningfully distinct, a later separately authorized experiment could vary the number of initially revealed cards (e.g., 3/2/1 for Par 3/4/5) while keeping six cards and the 72-card deck. This changes starting information and is deliberately **untested**, not adopted. Do not combine it with a Hold trial until its effect can be isolated.
4. Human evaluation: do players discover when to Hold, feel that one use is sufficient, notice that holding may give the opponent a useful card, and enjoy the pace? What would make a par type feel genuinely different? Simulations establish legal behavior and policy outcomes, not human enjoyment, bluffing, actual play time or real opponent difficulty.

No Tactician, unlimited Hold, extra final turns, changes to scoring, save formats, gameplay, existing lab, or other Irish Par products. Research files only.

**Trouble is opportunity.**
