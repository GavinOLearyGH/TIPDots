# TIPDots Phase 3 — TIPCore pilot
UI release V0.1H.2. Gameplay baseline V0.1H.1 (1dad4ca99c6a913206f320b66dcc8b7e3a693656). TIPCore 0.1.0, registry 1.0.0, Design System 1.1.0, immutable source 873bdc1b655e435b35437dbdcf5ae9e1a2642d46. Approved scope: TIPDots only, GitHub Pages test publication after validation.

## Implementation
- Locally vendored pinned registry, tokens, shared header/disclosure; no cross-product runtime fetch.
- Current TIPDots marker, all three pillars with Special Events, TGN and Studio; same-tab public destinations, TIPDaily always LIVE /DailyChallenge/.
- Shared header only on normal entry. The actual active masthead is unchanged 64px geometry and wordmark, with discovery removed while a hole/match is active. Lab stays an active testing screen with its existing return-to-standard link. No in-game menu expansion. The two removed app.mjs lines are legacy navigation only. Guide, Hints, Menu, Restart, rules, save behavior and scorecards unchanged.
- Existing crest/browser icons match pinned TIPCore by Git blob SHA; retain original paths and social image. No PWA/manifest/storage migration.
- Core is version-pinned to the approved foundation and must not be updated automatically.

## Release gate and exceptions
Run all original rules / match / lab / engine tests, existing browser regression (menu check adapted only to new discovery guard), pinned-source SHA tests, entry navigation across V1.1 sizes and 10 viewport comparisons against the V0.1H.1 active table. Existing short-height or zoom fallback remains as before; no new scroll or clipping. Physical-device and assistive-tech review still required; desktop/phone emulation does not certify a real device.

Preserve card grid 2×3 symmetry, all 72 cards, scoring/hold/deal rules, computer opponent, match keys, saved data and lab. No other repo is changed. TIPDaily/TIPmas/live services remain protected. Future cross-app rollout requires explicit approval. Rollback via revert of pilot changes in TIPDots only; do not clear storage.
