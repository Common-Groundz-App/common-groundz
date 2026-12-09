# Phase 13 Step 3A — What Reviewers Mention (2026-12-09)

## Exact changes
- `curatedHighlightsDisplay.ts`: pure Community-only adapter; checks entity, field and tag eligibility; ignores unknown fields; suppresses duplicate tag IDs without adding counts; preserves each server-returned array order. Desktop prefixes are 3/2/3/3. Mobile reserves one slot per active group, then allocates remaining slots up to six by the next server-ordered tag's reviewer count, with group-order ties. Expanded lists reveal every eligible tag.
- `ReviewHighlightsCard.tsx`: Highlights, Watch-outs, Best For and food-only Food descriptors; passive compact badges with existing semantic color tokens, server labels/emoji/counts, accessible reviewer-count wording and a unique `useId` expansion target. A design-system button has a 44px minimum height, keyboard focus and `aria-expanded`. Expansion remounts by entity + AuthContext viewer identity.
- `EntityTabsContent.tsx`: one unconditional instance of the unchanged decision hook, passing data/loading/error state to both sibling displays. Highlights sits between About and Trust Summary.
- `TrustSummaryCard.tsx`: receives the existing query state instead of starting its own subscription. Legacy trust query, recommendation/repeat-intent children and rating presentation unchanged.
- `__tests__/curatedHighlights.test.tsx` and `vitest.config.ts`: sixteen tests plus registration, including an integration test using the actual React Query hook and both existing metrics.
- `AGENTS.md`, `roadmap.md` and this verification record: shared-query architecture and evidence.

## Preserved boundaries
No SQL, RPC, query-key/options/invalidation changes; no composer, custom-text aggregation, header, rings, review interactions, other tabs or category attributes changes. Server `display_eligible` flags remain authoritative; no frontend 3/2 threshold calculation or invented ordinal. Custom tags remain on individual reviews.

No highlights skeleton or empty reserved card. Initial loading/error without data hides the section; cached same-entity data stays visible on background refresh failure. Auth settling hides the section; the existing hook switches viewer partitions and refuses old responses, while the display additionally checks entity identity.

## Verification
| Check | Result | Evidence classification |
|---|---|---|
| New focused tests | PASS, 16 | Server flags/order, exact limits, diversity, count preservation, duplicates, food scope, hidden states, expansion, entity/account reset, background cache, one actual hook with mocked service and viewer-keyed refresh |
| Existing recommendation + repeat-intent tests | PASS, 40 | Existing metric behavior |
| Full regression | PASS, 142 files; 1,563 passed / 3 skipped | No test failures |
| Automatic preview build | PASS | Latest observability entry reports build OK; no standalone build/typecheck run |
| Live guest Isha, Cosmix | PASS at 1280×1800 and 393×851 | Sparse highlights hidden; exactly one decision RPC per navigation; no horizontal overflow |
| Live guest product and movie | PASS | yeast-protein and f1-the-movie: sparse section hidden, one successful decision RPC, no page errors |
| Eligible place/food fixtures | PASS at desktop/mobile, light/dark | Local network-substituted canonical vocabulary, not live review data: desktop 8/11, mobile 6 with all groups represented, expanded 17/24; no overflow/page errors; one decision RPC |
| Accessible expansion | PASS, browser | Unique target, correct expanded state, 44px target, successful expand/collapse; reviewer counts have explicit hidden context |
| Delayed mobile insertion | Observed expected layout shift | With the user at Trust Summary before signals arrive, eligible card adds 390px plus 24px spacing: title top moves 413→827px; scroll position remains 1072px. No animation/auto-scroll. This is the accepted insertion trade-off, not zero layout shift. |
| Genuine signed-in browser | UNVERIFIED | `lovable auth-session --json --self` refused because Supabase is user-managed; account-boundary behavior covered by automated tests, not live authenticated evidence |

Desktop/mobile collapsed and expanded screenshots were inspected, including dark mode. All eligible observations shown in screenshots are explicitly local fixtures. No live reviews or database rows were written.

## Separate follow-ups
- Composer input currently normalizes NFC and trims boundaries; repeated internal whitespace is not collapsed. Documented only, unchanged here.
- Existing Phase 12C release gates, private-media/security work and mobile Rating Evolution/Last Updated wrapping remain separate.
- Review this visual result before starting category-specific attributes.