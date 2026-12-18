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
