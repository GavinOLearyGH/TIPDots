# TIPDots V0.1G — Starting information and Hold Once

Research against the playable lab implementation. 1,000 matched deal seeds, balanced starters, three policy pairs, three pars, Hold off/on = 18,000 completed holes. Seeds reused across configurations so results are paired/correlated simulations, not human preference evidence. No Tactician, production game changes, turn cap variation, additional scoring or course scheduling.

Each physical card, seed, starter, catalogue and deck order remains fixed across the three par variants; the face-up slot mask is the only setup change. Each hole uses eight turns maximum per player and the original first-to-six/final reply rule. Hold is an independent, explicitly selected one-use option. Both seats can choose it. Standard considers it only when its original move would reject a stock draw, reveal its sixth card and it is visibly behind. Existing Builder, Patient and Conservative heuristics evaluate Hold as an extra candidate; Quick Finisher never chooses it. All policies see only public cards.

## Results

| Par | Face up initially | Standard vs Standard turns (off / once) | Patient vs Patient turns (off / once) |
|---|---:|---:|---:|
| 3 | 3 | 7.32 / 7.40 | 8.65 / 9.08 |
| 4 | 2 | 9.16 / 9.22 | 10.57 / 11.02 |
| 5 | 1 | 10.84 / 10.93 | 12.16 / 12.55 |

Turns count both players, not minutes or human taps. Clear separation in normal hole length with one common cap is preferable to merely using different nominal limits. In the standard mirror without Hold, compared with Par 4, paired win/halve/loss changed in 49.7% of Par 3 and 51.9% of Par 5 holes; this reflects different information and downstream moves, not overpowered scores or a different deck. The shorter Par 3 also yields lower average Dots (3.24 per seat, vs 3.53 Par 4 and 3.64 Par 5), consistent with fewer chances to improve; monitor enjoyment, no par compensation in match scoring.

In the Patient mirror, Hold was used in 31.0%, 30.3% and 29.8% of Par 3/4/5 holes, respectively, changing 16.2%, 16.3% and 16.2% of paired outcomes relative to Hold off. Combined turns were prolonged by 0.43, 0.45 and 0.39 respectively. Patient vs Standard win percentages without/with Hold: Par 3 52.3%/52.1%, Par 4 50.2%/51.4%, Par 5 48.0%/48.5%. Neither Hold nor longer pars guarantee advantage.

Every simulated action checked against the legal set, each card ID conserved, scores independently recomputed by the original scoring engine and eight-turn cap enforced. 64 automated regression tests pass including 1,500 additional seeded lab trials. Human first-time usability, preferred par/length and decision quality are not established yet. Lab feedback keeps configurations separate.

Reproduce: `node studies/visibility-trial-study.mjs > studies/visibility-trial-results.json`. [Raw metrics](visibility-trial-results.json).

Recommendation: human playtest Par 3/4/5 with the current catalogue, independently toggle Hold, compare both using the same seed. Do not advance to a par-36 match or main-game rule change before evaluating the table experience.
