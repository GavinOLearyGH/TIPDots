# TIPDots V0.1F — Arnie is standard; depth without expanding the deck

## Release decision

Gavin approved Arnie (+2 net, Rough + Recovery + Green). V0.1F promotes it to new Quick Hole and Play 9 games. The seven existing recipes, weights, 72 cards, draw/swap/reveal rules, ending conditions, match-play format, and standard opponent algorithm are unchanged. The base policy now naturally evaluates the approved eight-recipe catalogue. Old matches keep original Classic scoring for every hole. Current games include all eight recipes in their guide, visible and final scores, hints and AI. The lab retains the original seven vs current eight catalogue comparison. Equal-scoring Arnie alternatives are disclosed only on completed hands and never counted twice.

V0.1E.2 simulated 27,000 holes: conditional Rough takes increased from 9.89% to 20.51%, selected Arnie in 10.46% of trial final hands, and mean score moved from 3.450 to 3.536. These were simulations. Arnie promotion is based on the design review plus direct user approval, not a claim that a human preference survey was completed.

## Strategic depth in the existing mechanics

1. **Defensive discards.** The Active Pile is shared; a card you do not need may be precisely what the opponent needs. If the opponent has Bunker and Short Game visible, giving them One Putt may complete Sandy (+4 net) and erase Bunker's -1 penalty; the potential visible score gain is five Dots. Holding a seemingly unhelpful One Putt or choosing a different swap target may deny that chance. No new action is needed.
2. **Timing the finish.** The first full reveal gives the opponent one last turn. A lead or strong combination can justify closing quickly; a trailing player may wish to improve existing revealed slots before exposing the sixth card. Retain the eight-turn cap and test when experienced players delay vs finish. This is already a genuine decision, not a request to add a Finish button.
3. **Recipe competition and flexible hands.** Green belongs to Birdie, Greenie, Barkie and Arnie. Recovery belongs to Barkie, Fishie and Arnie. A Short Game/One Putt pair can be Up & Down or develop into Sandy or Scramble. Direct card allocation is optimized by the engine; no card may count twice. A visible completed recipe can be sacrificed to form two better combos. Consider a post-hole breakdown of alternative routes, not live recommendations on every move.
4. **Match situation.** Play 9 wins holes, not cumulative Dots. When a hole is comfortably ahead, a risky swap may cost a full match point without benefit. When behind, accepting trouble for a higher-value recovery may be worthwhile. A future optional match-aware opponent can adapt its risk/finishing threshold to match standing, without changing points or asking the player for more menus.

## Controlled discard-awareness experiment (research only)

Reproduce: `node studies/discard-strategy-study.mjs .`. Raw output: [discard-strategy-results.json](studies/discard-strategy-results.json).

The source is a research script, not imported by the game or lab. Compare the existing Patient Strategist policy with two hypothetical discard-aware adaptations (weight 0.35 and 0.70). There is no change to the engine, recipes, gameplay, score or installed AI. Both candidates account for the card that a swap/rejection would place on the Active Pile if the opponent has a reply. The risk is the maximum *immediate visible-score gain* the opponent could get by replacing one slot with that card. It does not assume they will take it. If the outgoing slot is hidden, estimate the risk with the fixed 72-card type prior; never inspect its actual hidden value. The candidate balances the same patient policy's own-hand value against weighted potential opponent gains. When there is no opposing turn left, there is no discard penalty.

750 paired seeds (14,000,000–14,000,749), alternate starter, against each of three existing styles (Standard, Combination Builder, Patient Strategist); same seeds reused across all policies and styles. 2,250 holes per candidate, 6,750 in total. All actions verified legal, decks conserved 72 distinct cards. Weight-zero action exactly matched actual Patient policy at every decision; sampled hidden-card substitutions/reversed stock confirmed policy choices are unchanged. The reused seeds are correlated; these are exploratory simulation results, not independent human outcomes or proof of statistical significance.

| Metric | Existing Patient | Light defense (0.35) | Strong defense (0.70) |
|---|---:|---:|---:|
| Candidate hole win rate | 47.38% | 48.31% | 49.33% |
| Halved holes | 15.29% | 14.89% | 15.78% |
| Candidate mean Dots | 4.109 | 4.074 | 4.045 |
| Opponent mean Dots | 3.938 | 3.802 | 3.665 |
| Mean net advantage | +0.171 | +0.272 | +0.380 |
| Combined turns per hole | 9.853 | 9.876 | 9.956 |
| Known discards offering 2+ visible Dots | 12.95% (697/5,384) | 7.49% (408/5,445) | 4.47% (256/5,733) |
| All discards offering 2+ visible Dots | 17.12% | 14.01% | 11.57% |
| Paired hole action path changed | — | 33.91% | 55.87% |
| Paired hole result changed (including halves) | — | 16.18% | 25.69% |

Known discards are swaps of revealed cards or rejection of the face-up stock draw, with the opponent scheduled to act again. Hidden swaps are included in the all-discards measure using their outgoing identity **only after it becomes public**. A gift is a potential visible-score improvement, not the opponent's realized score or an actual accepted move. The risk measure ignores unknown hidden cards, so it is not a perfect forecast; the candidate uses the same fixed prior as the lab and does not know hidden identities.

The strong candidate wins modestly more often, while scoring slightly fewer Dots itself. It reduces the proportion of known discards that offer 2+ visible Dots by about 65.5% relative to baseline. Mean combined turns rise by only 0.10. The meaningful result is the defensive trade-off rather than a dramatic win-rate advantage. It supports the proposition that shared Active Pile decisions can deepen TIPDots using the current deck.

### Proposed V0.1F.1 (not built)

Test an optional **Tactician** computer profile in the isolated Playtest Lab. Compare light and strong defense with the existing Patient Strategist and Standard opponent; the current standard stays available. Human players should learn the value of reading the opposing hand by experience, rather than an automatic warning on every card. A lightweight post-hole insight could reveal a specific pivotal discard or finishing decision, provided it describes only public information available at that time, and distinguishes a possible gain from a realized outcome.

If players enjoy this, evaluate offering Normal / Tactical opponents in main-game setup. Later test match-standing-aware risk and timing. Do not add a blocking button, lock cards, mandatory hints, deck quantities, new Dots, bonus objectives or other scoring mechanics until these existing strategic decisions have been tested with humans.

**Trouble is opportunity.**
