# V0.1J.2 — Gameplay Navigation Alignment

Baseline: TIPDots 2401ae319369eb890ac917bca18cd4479b752a3a (V0.1J.1).
Normal entry navigation and TIPCore/Activity/Daily Touch pins are unchanged.
The focused game masthead gains an accessible Menu button (48px target).
The native modal offers Continue playing, TIPDots Home, TIPClubhouse on the approved HTTPS Pages host, and the existing Restart hole option for unfinished Quick Play. Escape and close restore focus; the table utility row contains only Dot guide, Hints and How to play. TIP's existing turn and dealing timers continue while the dialog is open as with other game dialogs. Between holes the primary Next hole action remains identical. Completed Quick Play and matches offer Play Again and a direct Clubhouse shortcut in the result area.

All departures use the original save path; unfinished Quick Play retains the existing discard confirmation. A failed match save must be explicitly acknowledged before leaving. Direct Clubhouse return stays in the same tab and origin, stops further table actions, and allows at most one second for already initiated Daily Touch completion writes to settle. Browser Back after a completed departure returns to the normal entry screen, including a back/forward-cache restore. No new credit is emitted by leaving or entering a screen. Existing local save bytes, sidecar, Daily Touch producer, Resume metadata and lab are unchanged. No new network service or shared data.

Verification: existing deterministic source/rules suite, Daily Touch integration in Chromium/WebKit (V0.5A), current TIPClubhouse V0.6.0 pinned at f4602e4bf8668f3dc9ca6ae689a6dcf33ced5556 for direct leave/Resume verification. Test 375x667, 390x844 and 430x932 portrait; preserve accessible scroll fallback on very short or zoomed viewports. Physical iPhone Safari/Home Screen testing remains required. Only TIPDots preview deployment is in scope.
