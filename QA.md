## V0.1H.3 · Portrait table verification (2026-12-18)

- 97/97 Node tests pass, including 71 rules/gameplay/scoring tests and immutable engine/architecture checks. All nine rules, match, course, interaction and lab modules retain their original blob hashes.
- Live Chromium viewport QA verified Play 1 at 360×640, 375×667, 390×700, 390×844 and 430×932; initial Play 9 at the same five dimensions after moving score chips beside both hands for short portrait viewports. Zero measured vertical overflow in Play 9, identical two-row portrait hands, 48 px minimum visible action.
- At 360×640, played a Play 9 hole through stock draw, Active Pile selection/deselection, three reveals, final-card Hold, selection cancellation, a legal Hold, TIP reply, no second Hold, end-of-hole result, scorecard with TIP heading and the next hole. Zero measured overflow in the observed states.
- Very short 320×568 and landscape screens retain scrolling to avoid clipping or undersized cards. Browser testing is a measured simulated viewport, not a physical iPhone/Safari test.
- Existing TIPCore navigation tests compare header dimensions rather than vertical scroll offset or the deliberately changed card geometry. Dedicated H3 browser regression is included in the existing pipeline.

# TIPDots V0.1 — initial QA and balance review

## Rules evidence
16 automated tests passed using Node v24.24.0. All 2,994 possible legal six-card type multisets agree with an independent count-vector scoring oracle. Test fixtures cover the seven exact recipes, repeated/overlapping recipes, unused penalties, the documented +2 and +7 examples, deck conservation, illegal moves, stock rejection, discard swap, six-card completion, one final turn, eight-turn cap, reveal-all and legal opponent behavior. The computer uses revealed types, pending draw and public discard only; hidden values do not inform decisions.

Seeded self-play: 2,000 identical basic-policy holes, alternating starter; 843 player-0 wins, 850 player-1 wins, 307 halves (15.35%); 9.145 combined turns/hole, 3.35375 mean net Dots/player, no cap endings. No ninth turns or missing/duplicate physical cards. This is a sanity check, not human balance validation or proof of first-player fairness.

## Design system 1.1.0
- Heritage theme tokens #073E28, #08763D, #F5F2E9, white, ink, sage; gold used on table, not text on white. Product identity TIPDots. Original exact outline path from technical reference.
- In-flow 64px normal header including divider, 36px mark, 20px/800 name and 12px descriptor, 16px gutters, 560px shell, 48px controls, 24px action entry gap, safe-area padding. Shared original crest favicon and Apple assets, copied byte-for-byte from TIPCoach pinned commit 587f2550afe3dc3eea30d06462a52290d7c76aee. Social card uses unchanged crest and product copy.
- Mobile game card-table density is a product-specific activity layout; opponents' non-interactive mini cards use smaller text to preserve six visible slots. Main player slots are interactive only after drawing. Status, revealed counts, signed scores and penalties do not rely on color alone.
- Native modal guides and discovery menu, Escape and close handling, no runtime dependencies, no other repository changes. No PWA or account/data/server/leaderboard integration. Preview is noindex and not linked on production.
- Browser/device/assistive technology and actual contrast audit require further verification. Local Chromium executable was unavailable in the supplied environment; browser automation script is provided, but automated viewport testing is not claimed as passed unless separately recorded. Physical-device QA outstanding.

## V0.1 decisions and balance questions
- Human opens first hole; starter alternates on replay. Two randomly revealed cards. Max eight turns per player; capped opponent does not receive a ninth turn. Revealing all six automatically locks hand; no voluntary knock.
- Draw from discard commits to a swap; reject-stock must reveal one hidden slot. No standalone free reveal. Incoming card and discarded replacement become public. Score uses whole final hand; live score is revealed-only, and never peeks.
- Basic opponent is intentionally simple, not optimal. Identical-policy simulations suggest games are short; test actual enjoyment, frequency of meaningful trouble choices, Water penalty, Sand Save/Great Escape reward, tie frequency, value of position vs skill, early closing pressure, human/AI win rate.
- No card counts, penalties or scoring recipes were changed from V0.1A draft. Do not tune until playtesting feedback.
- V0.1C: adjustable isolated test panel, seeded hands, recipe frequency/strategy testing; multi-hole rounds, multiplayer, richer artwork and effects deferred. No production deployment.

## V0.1C.1 — card-table experience and playtest lab

- Rules, scoring, card counts, turn limit and original standard AI unchanged (engine file unchanged). Card groups correspond to the engine's actual disjoint score explanation; resolved hazards no longer appear as unresolved penalties; live summaries continue to use revealed cards only.
- Optional one-card recipe hints, default off, are deliberately non-prescriptive. They may overlap with completed recipes and do not predict a score or expose hidden information.
- Persistent final-turn banner, centralized end-of-hole result, both actual final hands, itemized net score by recipe/penalty, single replay action. Animations limited to the deal, pending draw and changed cards; reduced-motion preference respected.
- Isolated lab page: five selectable policies, deterministic unsigned 32-bit seed and starter, same-deal replay and per-hole metrics. Experimental profiles are the same planner as the extended V0.1C simulation harness. No production integrations.
- 20 automated tests passed, including all original 16 tests plus 500 complete deterministic lab holes, identity of basic policy, hidden-card/stock-order invariance, and wrapper equivalence. No illegal moves or card conservation failures observed. Extended strategy harness available for further analysis.
- Remaining assessment: enjoyment and comprehension of real human players, the value of a final-turn choice, opening-player edge, water-recovery usage, frequency of high-scoring trouble combinations, and tie frequency. Do not change scoring or deck quantities on simulated evidence alone.
- Local automated responsive/browser run not completed: Chromium binary unavailable. Browser test updated for the new table/lab and retained for future execution; physical mobile/assistive QA still required.


## V0.1D.1 — Play 9 and intuitive card decisions

- Original engine, deck, seven scoring recipes, standard opponent, final-turn and eight-turn rules remain byte-for-byte unchanged in the repository. The match wrapper consumes completed hole results only. Quick Hole and the isolated lab stay available.
- Match play: randomized opening player, alternation after each fresh 72-card deal, wins/losses/halves by net Dots, early closure if lead exceeds remaining holes, all-square match halved after nine. Cumulative Dots are informational; no sudden death or tiebreaker. 
- Versioned local-only match persistence reconstructs all deal seeds and move choices using legal engine actions, including a pending draw. A finished hole is counted from its state rather than appended repeatedly. Progress saves when going to the game menu; Quick Hole and the lab do not affect it. New-match replacement requires confirmation for an unfinished match. The UI decision toggle resets to Play & Swap on resume, not the draw.
- Draw/resolve: choice between deck and known discard; after drawing, a clearly identified drawn card, Play & Swap default, Discard & Reveal available only for the deck, legal targets highlighted, contextual instruction and latest two completed moves. No extra mandatory confirmation tap and no new legal actions.
- Match and card-table layout retain the V1.1 heritage colours and 64px header. Active play compresses the introduction, centralizes prompts and keeps the draw area stable; all six cards and the named score explanations remain visible. 
- 27 automated tests passed, including 400 seeded complete matches covering 3,191 holes, 216 early clinches and 59 halves (original scoring verification and 2,000 single-hole simulations repeated), match-ending fixtures, alternating starters, net-Dots-vs-match outcomes, replay of pending draws, rejection of malformed saves, and duplicate-free rehydration. 
- Human playing-time/enjoyment and small phone/safe-area testing remain open. The supplied headless Chromium executable is missing its actual binary; the updated browser suite is provided for future viewport verification. Live Pages smoke test: completed Quick Hole via stock rejection, hidden reveal and discard swap; started Play 9, refreshed during a pending stock draw and confirmed identical hand and pending card; played through an early 5 & 4 clinch with holes 6–9 unplayed, viewed scorecard and confirmed the completed match was listed on the menu. All checks passed. Browser extension emitted its own metadata warnings, unrelated to the game.
- Initial balance concerns remain unchanged: high-value recovery combinations, benefit of waiting to finish, water recovery frequency, ties and the opening-player edge. No tuning or production connections.

## V0.1D.2 — Two physical piles, direct card interaction

- Draw Pile and Active Pile are always in place; the pending stock card is visually overlaid as the active top card, never inserted into the actual discard array until the unchanged engine resolves it. No second draw can occur during resolution.
- Direct selection: stock draw starts unselected; tap a hidden card to reject/reveal, or tap Active Pile to select and tap any slot to swap. A second Active Pile tap deselects a stock draw without changing any engine state. Existing face-up Active Pile draws select and commit immediately (no reveal/cancel), preserving the original discard rule.
- Both pile names are permanent, one concise instruction updates with legal targets, selection uses text plus gold ring, face-up cards are disabled/dimmed only for stock reveal intent. Card pile stack and short flip animations respect reduced motion. Removed action menu and separate pending screen.
- Match saves remain compatible; pending card/hand are preserved, UI-only intent reverts to the source-specific default on resume. Standard engine, lab policies and match scoring files are byte-for-byte unchanged.
- 34 automated tests passed. New adapter tests cover stable pending identity, initial legal controls, stock reveal, selected swap, reversible selection, existing Active Pile swap commitment, save/restore, computer/ended controls, and 200 direct-pile simulated holes (738 swaps, 271 reveals, 461 existing Active Pile takes), with no invalid action, card loss or scoring changes. Original 27 tests also passed, including 400 complete seeded matches and 2,000 baseline holes.
- Browser behavior suite updated for direct-pile selection, deselection and stable pile geometry. Local headless mobile viewport suite still requires a Chromium installation; live Pages smoke tests separate.

## V0.1D.3 — Focused mobile table
- Removed the visible instruction strip while retaining the contextual text for screen readers and the active-pile selected state. Pile geometry is independent of instruction length.
- Quick Hole and Play 9 use a CSS-only compact play layout at widths up to 560px. Preserve safe-area padding, 48px minimum button targets, both hands, score explanations, scorecard, guide, rules, hints and Menu. Return to the normal header on Menu. No forced fullscreen API or scroll lock; small displays and enlarged text can still scroll.
- Final-turn status is visible in the existing turn indicator, the compact result does not repeat match standing, and advancing a hole resets scroll to top. The two newest moves remain on desktop; mobile shows the latest move.
- 34/34 rules, scoring, opponent, match, persistence and pile-adapter tests passed. Browser suite extended with mobile focus, hidden instruction, unchanged pile/hand geometry and next-hole scroll assertions. Local browser suite cannot launch because the supplied Chromium executable lacks its binary; physical Safari verification is required.

## V0.1D.4 — Header and spacing restoration
- Restored V0.1D.2 mobile table spacing, cards, gutters and full 64px Irish Par header with product menu in active play. Removed the over-compressed D.3 mobile layout; no forced fit or scroll lock. Kept the visible pile instruction removed and its accessible description, stable geometry and next-hole scroll reset.
- 34 rules, scoring, match and interaction tests passed. Browser assertions restored for visible header, product menu and footer during play. Local browser viewport runner remains blocked by missing Chromium binary; physical mobile validation remains open.

## V0.1D.5 — Distinct reveal and swap feedback
- Initial available piles have neutral outlines, pending stock card has no selection outline and “Tap to select” cue, reveal targets have dashed mint borders and Reveal label, selected Active Pile and six swap targets use solid gold feedback. Screen-reader slot labels include the legal action; no new action, menu or layout change.
- Existing 34 rules/scoring/match/adapter tests passed. Browser regression assertions cover outline/border, aria-pressed, legal target labels, selected state, toggling and stable hand geometry. Local headless mobile suite remains unavailable due to missing Chromium executable; physical mobile QA needed.


## V0.1E.1 — Traditional Dots and isolated scoring trial

- Classic: seven names updated/aligned, same IDs, cards, Dots, penalties and order. Before promotion, the trial must remain separate from Quick Hole and Play 9. Arnie adds Rough + Recovery + Green (+2 net) only; a matched Rough no longer incurs its -1 penalty. No new card types, deck changes, standalone One Putt points, additional actions or match-save changes.
- 39/39 automated tests pass. Independent fixed V0.1D.5 scoring oracle and Arnie oracle agree for all 2,994 legal six-card type multisets, including disjoint card identities; Classic is unchanged, 109 distinct multisets improve in the trial and both ranges remain -16 through +8. This is an unweighted count of type multisets, not a deal probability.
- 800 seeded complete holes across both catalogues and all five lab profiles verify identical starting deals, legal moves, score consistency, no card loss, deterministic replay and no cross-catalogue cache contamination; 65 of 200 paired profile/seed cases have different move histories. Existing 2,000 baseline simulated holes and 400 matches also pass.
- Design-study comparison (2,000 common seeded holes per candidate, standard opponent, before implementation): Arnie +2 increased mean played Dots from 3.338 to 3.429; halved holes 15.60% to 15.55%; average combined turns 9.165 to 9.171; Fishie final-hand incidence 5.08% to 4.50%. Arnie selected in 9.45% of final hands. These are simulation results, not human preference evidence.
- Open human playtest questions: Does retaining Rough for Arnie create a meaningful alternative to Scramble? Does competition for Recovery and Green undermine Barkie/Fishie/Greenie? Compare same seed/starter/strategy in both catalogues, especially across several holes. Do not promote Arnie to standard play without approval; future promotion would require explicit ruleset versioning for saved matches. One-Putt bonus, Chippie, Poley, Eagle and hole objectives deferred.
- Browser suite expanded to test Classic's guide, changing a pending lab configuration without changing the active catalogue, Arnie guide and same seeded deal, returning to Classic, and normal-mode isolation. Local viewport automation still requires the actual Chromium binary; physical mobile QA remains open.


## V0.1E.3 — Paired human playtest workflow

- V0.1E.2 was review-only: 27,000 simulated holes across 15 pairs of profiles, 1,500 paired match schedules, and a separate 2,000-hole equal-score audit. Arnie raised mean from 3.450 to 3.536, changed hole results (including halves) in 14.66% of paired holes, and more than doubled conditional Rough takes when holding Green or Recovery (9.89% to 20.51%). No human preference was established. Full report and reproducible evidence saved separately.
- Lab only: three verified example seeds, one-tap same-deal switch to alternate scoring catalogue, in-tab latest results per seed/profile/starter, explicit enjoyment preference and optional notes, manually copied feedback with selectable fallback. No persistence, telemetry, submission, new game action or standard match change. Repeat the same catalogue or use existing configurable deal form. A newly completed replay replaces the catalogue result and clears stale preference/notes for that pair.
- Equal-Arnie explanation is based on disjoint physical cards, rendered only for a completed Arnie lab hand, only when Arnie not already selected and its best achievable net total equals the official total. Engine and all opponent policies unchanged so penalty-sensitive decisions are unaffected.
- **45/45 automated checks passed**: all 39 earlier regressions plus six lab-review tests including 2,994 legal hand multisets checked for complete/valid equal routes; example seeds verified in each catalogue; mismatched/unfinished comparisons rejected, feedback isolated by seed/profile/starter and replay, and report text generated from actual completed results. Engine, lab-strategies, match and pile-interaction modules byte-for-byte unchanged.
- Local browser suite expanded to verify example presets, seed replay, alternate catalogue, paired results, manual feedback, main-mode isolation. Physical iPhone playtest and human preference remain open; local Chromium actual executable unavailable. The standard header, table card geometry, gameplay, scoring, saved matches and existing deck remain unchanged.


## V0.1F — Approved Arnie standard and discard strategy research

- New Quick Hole and Play 9 use current eight-Dot catalogue. Existing Classic v1 match scores, pending cards, seed/move sequence, future deals and match results remain original and continue serializing in v1. New matches use explicit v2 ruleset identity; unknown or mixed catalogues rejected. Existing storage key and match-play progression unchanged. Seed 29 real old v1 saved result (+3/+3) remains halved even though current catalogue on those exact cards would yield +4/+3.
- All 50 automated checks passed (45 earlier regressions plus five promotion/legacy/pending/mixed-catalogue tests). Existing 400-match suite now exercises standard Arnie matches and validates every result, replay, card conservation, alternating starters and early clinch. The two historical and trial scoring oracles still pass all 2,994 legal multisets; alternate equal routes remain valid. Main guide and final-only alternate routes use the current game catalogue; returning to menu shows eight standard Dots. Lab maintains both catalogues and comparison feedback.
- [Strategic depth research](STRATEGY.md): 6,750 paired simulated holes compare unchanged Patient strategy against two hypothetical discard-aware policies. Strong defense lowers known 2+ potential Dots gifts from 12.95% to 4.47% and slightly increases win rate from 47.38% to 49.33% across Standard, Builder and Patient opponents. Research code is not imported by deployed game. No new game action, profile, recipe or deck change as part of this release.
- Browser suite updated for eight standard recipes, legacy seven-recipe match and original rules label, new save catalogue, current lab comparison. Local headless viewport suite remains unavailable due to missing Chromium binary; human/physical mobile validation remains open.


## V0.1F.1 — Play 1 / 3 / 6 / 9

- The 72-card engine, Arnie catalogue, original opponent algorithm, and all legal pile actions remain unchanged. Match length controls progression, remaining holes, early-clinch, resume, progress strip and scorecard; Play 1 is the unsaved former Quick Hole, with a Play again label and reset single-hole numbering. Match starting-player selection and alternation remain unchanged.
- **57/57 automated tests passed.** Seven new tests cover supported lengths, exact win/halved/clinch conditions, legacy v1/v2 nine-hole round trips, v3 short-match pending draws, invalid lengths and 800 complete short matches (400 Play 3: 1,052 holes, 148 early finishes, 84 halves; 400 Play 6: 2,183 holes, 171 early finishes, 75 halves). Existing 400 Play 9 matches, 2,000 seeded holes and exhaustive scoring checks still pass. Every generated match verifies scoring, card conservation, alternating starter, scorecard size, replay and no advance after clinch.
- Browser test source expanded for short match headings, exact scorecard lengths and pending-draw persistence. Local headless Chromium binary remains unavailable; public preview smoke testing is separate from the full browser suite. Physical iPhone/playing-time validation remains open.
- One shared device save is retained; Play 1 never replaces it. Play 18 and a tactical opponent are deferred.


## V0.1G — Isolated Hold Once and par visibility lab

- Standard engine, match wrapper, pile adapter and index page remain unchanged. Lab-only trial wrapper reproduces the seeded shuffle's original reveal order and uses nested 3/2/1-card masks without changing deck/slots. Hold action consumes one turn, leaves the card on the Active Pile and never changes the hand or allows the opponent's final reply to extend play. It is intentionally unavailable on the player's last nominal turn.
- **64/64 automated tests pass:** seven new checks including 300 same-deal comparisons across visibility levels, precise Hold/card conservation/use-per-seat restrictions, original choices when disabled, 1,500 completed trials across all five lab profiles and six configurations, visible-information invariance, and isolated feedback keys. Prior 57 rules, scoring and saved-match tests still pass.
- 18,000 additional deterministic complete lab simulations validate legal choices, conservation, exact scoring and the eight-turn cap. Standard mirror combined turns (Hold off) by Par 3/4/5: 7.321 / 9.161 / 10.839. Hold on: 7.402 / 9.224 / 10.929. Separate research report and raw output in studies/.
- Shared app only loads experimental rules in the lab; standard app flow and save format unchanged. Browser test source covers trial setup, legal Hold, used status, stable pile/hand geometry, and original lab scoring comparison. Local headless Chromium binary unavailable; public preview smoke testing separately verifies the actual lab. Physical iPhone and human preference testing remain open.


## V0.1H — Par 36 and final-card Hold

- New Play 9 course: 4,4,3,5,4,4,3,5,4; initial reveals by par: 3/2/1. No change to deck, score, cap, final reply, ordinary pile interactions, or match-play points. Play 1/3/6 and resumed legacy matches remain original. v4 replay validates the fixed course and legal Holds, pending draws, exact scores and card conservation.
- Hold is only permitted with exactly five revealed, on a stock draw, once per player per hole, not on the opponent-triggered final reply or turn eight. It leaves the hand unchanged and consumes one turn. Button appears only in the eligible pending-stock state, unselected Active Pile. No permanent extra menu.
- 71 automated tests (64 regression + 7 new); 400 completed course matches (3,183 holes, 235 early clinches, 56 halved matches), 189 Holds total, replay verified each hole. Additional 600 current lab trials across par and all profiles, 46 Holds. Card conservation and legal decisions verified. Engine blob unchanged: 922a41c8d0cb889e3e390f5eee4e84c9eb4a8bab.
- Mean combined turns by par: 7.39 (3), 9.26 (4), 10.94 (5). These are automated opponent mirror games, not human timings or preference evidence. Monitor whether the information gradient feels distinct and whether players actually value Hold. No further recipes or deck changes.
- Browser regression source updated for final-card Hold and par scorecard. Local headless Chromium executable unavailable; physical iPhone testing remains open.


## V0.1H.1 — Single-screen table

Identical 2 × 3 cards and central reserved Hold are view-only. Card names, symbols, trouble penalties, recipe letters, draw/select/reveal semantics, current match status, guide and move history remain. Optional hints are in a dialog in main play; the lab remains scrollable. Footer/version heading are retained on menu, hidden visually during gameplay while the universal masthead remains. Dynamic viewport fitting preserves 48px minimum hand targets; unusual short/zoomed windows may scroll rather than clip. Updated browser regression checks symmetrical row geometry, 48px targets, no horizontal overflow, and no vertical excess at representative portrait viewports. Manual live measurement page: tests/viewport.html. Physical iPhone QA remains required. Engine, match, course rules, scoring and pile adapter source are not edited.

Verification: all 71 existing test cases passed using the exact repository test bodies and modules in a fallback JavaScript runner with assertions after the normal Node executor disconnected. App and browser-test syntax were checked. Actual browser viewport checks and physical iPhone tests were not confirmed in that environment; the viewport page is supplied for testing. No claim of measured single-screen fit is made until browser checks pass.

## Activity awareness (TIPCore 0.1.7)
The existing V0.1J match pilot now uses Activity Status 1.1.0, with the same save key, restore path, and direct resume query. Legacy metadata remains accepted; Play 1/lab and completed matches are excluded.
