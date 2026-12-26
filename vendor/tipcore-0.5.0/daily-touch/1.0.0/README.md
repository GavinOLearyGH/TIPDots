# Daily Touch Contract 1.0.0

**TIPCore 0.5.0 · Registry 2.0.0 · Design System 1.1.0 · Strategy V1.6**

Did you touch golf today? A local signal of a meaningful, completed golf activity. No visit, screen time, click, Resume, or app install counts. No account, network service, tracking, leaderboard, identity, notification, reward or cross-device sync. Independent product data never leaves its owner.

## Normative event

[JSON Schema](schemas/event.schema.json) and semantic validator `validateEvent(event, now)` (strict exact fields). These are the only fields recorded:

| Field | Meaning |
|---|---|
| contractVersion | Exact string `1.0.0`. |
| eventId | Product ID + colon + 64 lower-case SHA-256 hex chars. Globally namespaced within this contract; stable for one qualifying completion. |
| productId | Permanent canonical Registry ID, not display name. |
| pillarId | Registry technical ID: `golf`, `games`, `studio`, `tipos` (V1.0 eligible pilots only games/tipos). |
| activityType | Approved, product-specific completion type below. |
| completedAt | UTC ISO timestamp with milliseconds and Z (actual completion instant, not a load or retry). |
| participationDate | Real Gregorian YYYY-MM-DD in America/New_York at completedAt. Recomputed during validation. |

No name, player/device ID, location, IP, source key, puzzle board, seed, score, exercises, check-in, health or coaching content. No event payload in query strings. Hashing is an identity/deduplication tool, not anonymisation or authentication. Only opaque non-personal completion keys (max 180 ASCII safe characters) are supplied transiently to the creator. Never hash whole saves, card moves or health data. JSON Schema describes structure; semantic checks independently enforce actual timestamp/calendar/clock, product-pillar binding, allowlist, exact ID namespace. Unknown version/product/type, malformed, extra or future fields and future instants fail closed. Do not trust the device clock for competitive scoring; Daily Touch is local motivational history, not authoritative evidence.

| Product | Type | Qualification |
|---|---|---|
| TIPPuzzle | `daily-puzzle-completed` | First valid on-time solve of one inventory daily puzzle, checked and saved. Practice, tutorial, archive recreational solves, completed-board review, reset, and existing three-puzzle streak not credited/imported. |
| TIPDots | `hole-completed` | Normal human-played Quick Play or Play 3/6/9 hole reaches engine 'ended' from live resolve with legitimate final results. Win/loss/halve all qualify; no lab/developer/autoplay/review/restoration/backfill. |
| TIP7 | `guided-session-completed` | Normal newly committed guided Foundation session with full work intervals elapsed for all 12 movements. No prep-only, skipped work, abandonment, completion-screen render, check-in or library browsing. Skipping prep is OK; revisiting and naturally completing a missed interval is OK. This signals completed timed guidance, not physical verification. |

Future approval adds product-specific types to the versioned allowlist and schema (not inferred from registry membership). No TIPGolf/TIPStudio/other Training producer approved yet. Contract shape, registry IDs and summary support all four pillars; historical pilot events retain meaning across future additive releases. Add a compatibility plan and tests before accepting new types. No implicit credit from opening an app or existing Activity Status records.

## Identity and retry rules

`createEvent({productId,activityType,completionKey,completedAt},{now})` (async) binds the fixed versioned ID digest to namespace + product + type + completionKey, excluding timestamp. The product must capture one original completion instant and reuse the exact event for retries. ID cannot change at midnight, on reload, across tabs, on reviewing a completion or because of retries. The digest has no authentication purpose. Producer owns the stable logical identity; adapter inputs must come from its trusted local completion transition. Retry the same event only if the original completion is still known; do not invent historical timestamps or scan/backfill existing progress. A duplicate identical event is idempotent; a changed event under the same ID is a conflict, first committed event wins (never replace/move credit). Invalid or failed storage never changes product progress. The reference adapters are examples of qualification guards, **not** proof against malicious same-origin code or fake inputs.

## Calendar and summary

All products use ET, including DST. A participation day is [midnight ET, next midnight ET), 23, 24 or 25 hours. Neither browser timezone nor UTC midnight nor adding 86,400,000 to a local midnight defines it. UTC date arithmetic is only used on already-resolved civil date labels. A completion exactly at midnight belongs to the new day. Clock is injectable for tests; reject future-dated events even when their ET date equals today. A local clock rollback may temporarily hide records and report partial data; do not rewrite history.

`summarize(events,{now})` validates, deduplicates, and sorts distinct civil dates. One or more events makes that day touched. Today's touched status is separate from current streak: if yesterday was touched and today has not closed yet, the current streak remains active; it resets at the following midnight if today was missed. No increase for several events on one day. Longest streak and total participation days retain all valid history; seven-day entries are oldest-to-today inclusive. Each day includes activity count and ordered product/pillar IDs; overall summary includes total activity count, days and participating products/pillars. A pure imported snapshot with conflicting representations of one ID excludes the ambiguous ID and reports invalid records. No future events accepted, never silently reinterpret stored timestamps.

## Storage interface

```js
import {createIndexedDBStore, puzzleCompletion} from './daily-touch/1.0.0/index.mjs';
const ledger = createIndexedDBStore();
// A product's genuine completion transition only:
const event = await puzzleCompletion(verifiedCompletionFacts);
if (event) {
  const result = await ledger.record(event); // recorded | duplicate | conflict | invalid | unavailable
  // Never make gameplay/check-in depend on this optional result.
}
const snapshot = await ledger.read(); // available | partial | unavailable
// Only read summary when non-null. Never communicate unavailable as zero.
```

The two-method async interface is transport-independent; a caller can inject an implementation that fulfils the same atomic insert-if-absent and read snapshot semantics. `createMemoryStore` is a synthetic test/reference only (not a durability fallback). Browser adapter uses **local IndexedDB** database `tipcore.daily-touch.v1`, version 1, object store `events`, keyPath `eventId`. No shared backend database. Every write uses one readwrite get/add transaction, reports recorded only on transaction completion, first write wins across concurrent contexts. Read snapshot filters invalid records; partial !== complete history. Never repair/overwrite corrupt records automatically. An absent/denied/blocked/quota-failed store results in unavailable, summary:null. No memory or localStorage fallback that pretends durability. An available empty store means no local records in this storage partition, not necessarily no activity elsewhere. Browser may purge, evict, separate or clear storage; no guaranteed retention. No pruning/automatic history deletion; future reset/export/retention needs explicit product/identity policy. A user clearing site storage loses history; do not try to recover it from game progress.

Only same-origin, same-storage-partition documents can access this ledger. GitHub Pages paths on `gavinolearygh.github.io` ordinarily share one origin in a normal browser profile; independent app manifests/service-worker scopes do not change origin, but installed web app storage/navigational context can be separate. WebKit documents that iOS/iPadOS home-screen installation copies cookies (not other local storage), and subsequent website data is not shared with the browser. Out-of-scope links may open Safari or another context. Never assume that separately installed products, Safari, private mode, Chrome, another device/domain or production website share that ledger. No URL relay, cross-origin iframe, redirect broker, cookie fallback or origin relaxation is approved. See [technical adoption audit](../../docs/architecture/daily-touch/Daily-Touch-architecture.md). Physical iPhone/Android installed/browser tests are a gate to describing an everyday Clubhouse habit as unified; if partitioned, present local-only status or defer that experience, do not misrepresent streaks.

Refresh Clubhouse on initial load, visible pageshow/focus/visibility changes and next ET midnight; recompute from actual now after backgrounding. Optional same-origin BroadcastChannel may signal invalidation only (no event data; no correctness dependence); no storage-event dependence for IndexedDB. If live same-tab updating is required, re-read after successful commits or on visibility. Respect screen-reader announcement and existing focus/Resume. Never block a transition for optional analytics-like bookkeeping; no auto-retries that invent or replay identities.

## Vendoring and compatibility

Pin the exact 0.5.0 TIPCore release commit containing this file and `registry/products.generated.mjs` from `npm run generate` at that same commit. Vendor `daily-touch/1.0.0/` and the matching Registry 2.0.0 generated module preserving relative paths. Validate bundle-manifest SHA-256. All existing Activity Status 1.2.0, Registry 2.0.0, Course Data Contract 1.0.0, Design System 1.1.0, navigation/focus and product release pins remain unchanged. No runtime CDN or forced upgrade. Existing independent product saves never read/written by this contract. Future My TIP may add optional consented identity/history portability only under separate approval; avoid making local event IDs a player identifier.

`npm run check` runs the dependency-free suite, including synthetic multi-day participation fixtures; `node tests/daily-touch-browser.mjs` (with Playwright Chromium and WebKit installed) exercises real transactions in isolated contexts. No consuming product changed or deployed.
