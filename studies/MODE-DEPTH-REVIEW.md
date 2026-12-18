# TIPDots V0.1F.1 — Game length and strategic depth review

**Research only, December 18, 2026.** No gameplay, deck, scoring, UI, saved-match format, standard opponent or existing lab changes. No Tactician or new hints. This is a test of the published baseline.

## Method

Use the published 72-card engine and current eight-recipe Arnie catalogue, existing lab profiles and the existing Standard opponent. The random legal policy is a research control only. All strategies except random are exactly the current strategies; none receives hidden cards or new advice. Standard mirror is a comparison baseline, not an assumption that this sample yields precisely equal wins/losses.

1,000 reproducible schedules, six policies against Standard, same nine deal seeds per schedule for every policy. The match opening player alternates by schedule and then by hole, matching the published alternation with balanced opening seats. Play 1 always has the human seat start, exactly as in the main game; the same seed is replayed with that starter where necessary. Play 3/6/9 stop at the actual clinch or specified number of holes. Counterfactual later holes are simulated so shorter and longer matches can be compared on the same schedule, but are not counted in an already concluded match. The actual match wrapper confirms each completed match's standing, remaining holes, totals, and number of scorecard rows.

57,000 physically simulated complete holes; 24,000 mode outcomes (six strategies × four lengths × 1,000 schedules), not independent samples across lengths or strategies. Every action is checked against the engine's legal set, every final hand against the scoring engine, every deck against all 72 physical card IDs, and every turn count against the turn cap. All 57 regression tests passed. These are scripted strategy comparisons, not human playtests, player difficulty calibration, elapsed playing-time measurements or proof of statistical significance.

Reproduce from the repository root: `node studies/mode-depth-study.mjs > studies/mode-depth-results.json`. [Raw results](mode-depth-results.json) retain wins, halves, losses, counts, action mix and pair comparisons.

## 1. Win percentage vs the current Standard computer

Ties are retained in the denominator (not counted as wins).

| Policy | Play 1 | Play 3 | Play 6 | Play 9 |
|---|---:|---:|---:|---:|
| Random legal moves | 7.5% | 1.1% | 0.1% | 0.0% |
| Quick finisher | 35.3% | 27.1% | 20.4% | 17.6% |
| Conservative | 46.4% | 40.8% | 41.9% | 43.6% |
| Standard (mirror baseline) | 45.1% | 37.8% | 37.7% | 42.1% |
| Combination builder | 52.8% | 47.6% | 50.3% | 55.3% |
| Patient strategist | 56.2% | 53.7% | 57.9% | 64.4% |

The longer match amplifies the difference between strategies: random play won no Play 9 matches in this sample, while Patient won 644. Random is intentionally a weak control and is not a realistic human beginner. The aggressive rush profile finishes faster but performs consistently worse than the basic and combination-aware policies. Conservative is modestly better than Standard in this sample, not proof that avoiding all trouble is best.

Patient and Builder use the same heuristic except for a penalty on exposing the final hidden card when the projected visible result is below a public opponent-based threshold. This makes their paired comparison specifically informative about finish timing. The same deal can produce different downstream shared-pile choices because of that one evaluation change.

## 2. Paired timing comparison: Patient vs Builder

A better/worse outcome means moving between loss, halve and win.

| Mode | Changed result | Patient better | Patient worse | Opposite decisive outcome |
|---|---:|---:|---:|---:|
| Play 1 | 14.4% | 95 | 49 | 57 |
| Play 3 | 17.8% | 132 | 46 | 57 |
| Play 6 | 21.9% | 166 | 53 | 51 |
| Play 9 | 22.0% | 172 | 48 | 72 |

Patient won 64.4% of Play 9 versus Builder's 55.3%, a 9.1 percentage-point improvement. In the paired Play 9 outcomes, Patient improved 172 schedules and worsened 48, including 72 opposite decisive outcomes. Patient sometimes makes a worse choice; the results do not establish that delaying is always right.

The full nine-hole simulation sequence (including counterfactual later holes), counted once per profile/schedule, provides the following public-action rates. The timing rates select non-final turns before the eight-turn cap with exactly one hidden card, where a reveal could finish the hand.

| Policy | Revealed sixth card when visibly ahead | Revealed sixth card when visibly behind |
|---|---:|---:|
| Quick finisher | 100.0% (2,400/2,400) | 100.0% (3,626/3,626) |
| Standard (mirror baseline) | 94.2% (2,264/2,403) | 82.7% (1,422/1,720) |
| Combination builder | 94.5% (2,541/2,688) | 75.8% (1,311/1,729) |
| Patient strategist | 76.2% (2,196/2,882) | 13.4% (284/2,122) |

Consequently, keeping the option to swap an already-revealed card instead of exposing the last hidden one is already a meaningful choice. Do not add a Finish control, encourage players to wait with warnings, or automatically recommend timing.

## 3. Match length experience (Standard vs Standard)

Combined turns count both seats, not user taps or elapsed minutes. The fixed Play 1 starter differs from the balanced opening seat in the longer formats. Early finish means clinched before the selected maximum length.

| Mode | Mean holes played | Mean combined turns | Reached final hole | Halved match | Recovered after losing opener (won or halved) |
|---|---:|---:|---:|---:|---:|
| Play 1 | 1.00 | 9.2 | 100.0% | 16.8% | — |
| Play 3 | 2.65 | 24.3 | 64.9% | 17.7% | 26.2% |
| Play 6 | 5.37 | 49.3 | 53.1% | 18.4% | 37.7% |
| Play 9 | 7.95 | 72.8 | 42.8% | 12.7% | 37.5% |

- Play 1: immediate exploration and learning, a single hole with meaningful uncertainty.
- Play 3: short match pressure; opener matters strongly and 64.9% reach the final hole.
- Play 6: viable middle ground. In this sample 37.7% of opener losses recovered to a win or half versus 26.2% in Play 3, with roughly two-thirds of Play 9's turns.
- Play 9: most room for repeatable skill to accumulate. Roughly 42.8% reach hole nine because early clinching remains active; fewer dead holes and a clear match result. No Play 18 experiment is needed yet.
- Match scoring matters: in 222/1,000 Play 9 schedules, a winner/halved result using total Dots instead of holes won would differ, including 77 opposite outright winners. This supports match play as a distinct format. Do not add a total-Dots tiebreak.

## 4. Trouble, observation, risk and uncertainty

- Standard (mirror baseline) accepted 4,306 face-up trouble cards from 23,772 offers (18.1%); 3,011 acceptance events (69.9%) involved a physical card present in a scored recovery recipe at the end. These are acceptance events, not unique physical cards over the whole study or a causal measure of the value of accepting trouble.
- Combination builder accepted 3,080 face-up trouble cards from 23,215 offers (13.3%); 2,665 acceptance events (86.5%) involved a physical card present in a scored recovery recipe at the end. These are acceptance events, not unique physical cards over the whole study or a causal measure of the value of accepting trouble.
- Patient strategist accepted 3,437 face-up trouble cards from 24,531 offers (14.0%); 2,855 acceptance events (83.1%) involved a physical card present in a scored recovery recipe at the end. These are acceptance events, not unique physical cards over the whole study or a causal measure of the value of accepting trouble.

The standard mirror selected the Active Pile in 6,927 of 6,942 turns where the visible top card could immediately improve its visible net score by two or more Dots (99.8%). The gain is a hypothetical best visible swap, not a guarantee of final net Dots. This is a predictable behavior experienced players can discover through the existing move summary; not a reason to add player warnings or a new opponent today.

In Standard Play 1, 460/1,000 holes still had some hidden cards immediately after the last action and before the automatic final reveal. In 116/1,000 holes, the win/loss/halve based on visible Dots at that moment changed when those hidden cards counted. The actual visible state was reconstructed after the selected action, never used to select it. This is useful uncertainty and not evidence of an error.

There are genuine recovery, timing and observation trade-offs already. Memory of the public discard stream and human adaptation to opponent behavior were **not independently measured**; the existing profiles do not model an experienced human's memory. The study has no human timing, enjoyment or learning data.

## 5. Design recommendation

1. **Keep the present four modes unchanged.** Play 3 is an attractive first full match, with Play 6 and Play 9 offering longer tactical arcs. Allow players to choose rather than promoting a new default until human feedback supports it.
2. Keep the recent move summary (public completed actions), visible Dots, completed recipe tags and on-demand Dot guide. Hints remain off by default. No recommended swap, opponent-recipe warning, finishing prompt or post-hole coaching.
3. Do not introduce Tactician, alter the Standard opponent, introduce new Dots or change card quantities unless repeated human play shows a material issue. The standard mirror's slight directional imbalance in this finite schedule sample merits monitoring, not a deck change. Play 1 always starts in the human seat and therefore cannot by itself identify a general first-mover effect.
4. Next human test: invite players to choose all four formats with hints off; record their preferred length, whether they recognize the value of holding trouble, whether they begin to watch the opponent's public hand and recent move history, and whether they discover that first to six revealed cards is not always the best goal. Ask neutral questions after the game, not leading prompts during play.
5. Revisit computer difficulty only if players repeatedly win without planning, report predictability as a problem, or identify an exploitable behavior that reduces enjoyment. No automatic teaching.

**The game teaches the rules; playing the game teaches the strategy. Trouble is opportunity.**
