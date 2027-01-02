# Roadmap

## Main Review Experience — UI/UX refinement (separate project from Phases 0–13; started 2026-12-29)
Decisions (owner, 2026-12-29): `/review` is the Review Hub; writing uses readable `/review/write/:slug` and `/review/write/:parentSlug/:childSlug`; edit and Timeline Update addresses stay as they are; standard desktop sidebar on both pages if leaving can be protected, focused header without bottom navigation on the phone writing page; "Your reviews" on the Hub; saved drafts / "Pick up where you left off" are a separate future project; Timeline Update form untouched. **Nothing is published until Steps 1–3 are complete, verified and approved.** Each step needs the owner's review before the next starts.

### Step 1 — page separation and routing (built 2026-12-29; owner verified and closed 2026-12-30)
- [x] `/review` shows only the existing search / add-something-new picker, moved unchanged; a pick opens that entity's writing address and Back returns to the Hub with the search text restored.
- [x] `/review/write/...` opens the existing form for that entity, resolved the same way as entity pages (current slug, id, slug history) and corrected in place to the canonical address (renamed entity, wrong or missing parent, id in the address).
- [x] Legacy `/review?entityId=<id>` (every existing "Write a review" entry point) replaces itself with the writing address and keeps where the person came from; no extra history entry.
- [x] Return destinations: only the Hub itself (with or without its search text) is accepted among review addresses; writing, edit, timeline and legacy addresses and outside links are still refused. A direct link without an origin returns to the Hub.
- [x] "Choose something else" on a new review goes to the Hub through the form's existing leave path (asks first for any entered rating, answer, text, media or upload; cleans up abandoned uploads). Not offered when editing a saved review.
- [x] Removed, unknown or malformed entities show "Subject not found" with a way to the Hub; a failed load offers Retry; no form opens on an incomplete entity.
- [x] One-review-per-person: unchanged and still enforced on the writing page and at save for every entry point (Hub, entity page, direct link).
- [x] Route order and reserved segment `write` checked against the registered path list (`/review/write/edit`, `/review/write/timeline/new` are writing addresses).
- [x] Automated (not manual acceptance): 49 new tests in 4 files plus the previously unregistered `composerRoutes3d` suite now running; full suite 155 files, 2,019 passed, 3 skipped; build OK. Signed-out preview check: all new addresses send a visitor to the landing page as before, no errors.
- [x] Owner signed-in check in preview — **accepted 2026-12-30: owner manually verified every scenario.** Hub search → pick → form; Back/Cancel returns to the Hub with the search restored; "Write a review" on an entity page; an already-reviewed entity; "Choose something else" with and without entered content; publish; edit and Timeline Update still open.
- Known, unchanged: a signed-out visitor is sent to the landing page and is not brought back to the review address after signing in (existing behaviour of all protected pages).
- Fixed in Step 3: search result rows for reviews linked to `/review/<id>`, an address that never existed (`ReviewResultItem.tsx`).
- Known, small, outside Step 2 by owner decision: Retry on the "Couldn't load this" panels (legacy address and writing page) does not cancel its request if the page is left mid-load (harmless today); an unused variable in the expired-edit panel.
- Known, unchanged: a very rapid double Back can pass the Back protection before it re-arms (documented in Step 3B); no router migration planned.
- Deferred to Step 3: richer "already reviewed" card on the Hub (today the writing page shows the existing notice with Add timeline update), "Your reviews", Hub loading/empty/offline states.

### Step 2 — application shell and safe navigation (built 2026-12-30; waiting for owner review)
Scope (owner, 2026-12-30): the new layout applies only to `/review`, `/review/write/...` and `/review/:reviewId/edit`. Timeline Updates (create and edit) are completely untouched — no new layout, no new leave protection, `TimelineComposerScreen` not modified.
- [x] Review Hub: sidebar on desktop; on phones and tablets the usual top bar (logo, notifications) and bottom navigation. No footer at any screen size (owner refinement, 2026-12-30).
- [x] Main review form (new and edit): sidebar on desktop; on phones and tablets only the form's own header and no bottom navigation. No footer at any screen size; its former spacing, divider and legal-link row are removed. The form and its sticky Publish/Save bar are unchanged. Privacy, Terms and Cookies remain available at their existing platform addresses and in the standard footer on other pages (owner refinement, 2026-12-30).
- [x] Every way out through shared navigation asks the open form first, through its existing leave path (same questions for unsaved changes, saving and unconfirmed save; same upload cleanup): sidebar links, logo, account menu (View Profile, Settings), Sign out, and a notification that goes somewhere. Opening or closing the notifications panel or the account menu is not leaving. Staying keeps the address, the content and the signed-in session; on Sign out, cleanup finishes before the session ends.
- [x] Opt-in: the form registers while it is open and unregisters when it closes (`navigationLeaveGuard`); with nothing registered the sidebar, logo, account menu and notifications behave exactly as before on every other page. New-tab clicks are left alone.
- [x] No sidebar item is highlighted on the review pages.
- [x] Automated (not manual acceptance): 43 new tests (leave guard 5, layout 4, guarded navigation 23, form registration 7, page layout 3, Back history after a sidebar exit 1); full suite 159 files, 2,062 passed, 3 skipped; build OK. Signed-out preview check: the review addresses still send a visitor to the landing page, no errors. The new layout itself was not seen in a browser from here (needs sign-in).
- [x] Footer removal refinement (2026-12-30): both review-page footers, their divider/spacing and the compact legal-link row are gone at every breakpoint; the Hub's bottom-navigation spacing and the form's sticky Publish/Save bar remain. Targeted 57 tests passed; full suite 159 files, 2,062 passed, 3 skipped; build OK. `Footer.tsx` and `TimelineComposerScreen.tsx` are unchanged. Signed-in visual confirmation remains with the owner.
- [ ] Owner signed-in check in preview (cannot sign in from here) — desktop: sidebar on the Hub and on the form; with something entered, click Home / Explore / My Stuff / Profile / Settings / the logo / View Profile → question appears; Keep editing keeps everything; Discard goes where clicked. Sign out with something entered → question; Keep editing stays signed in. Notifications: open and close freely; click a notification with something entered → question. Nothing entered → all leave at once. Phone: Hub shows top bar and bottom navigation; the form shows neither; neither page shows a footer; Publish bar not covered. Light and dark. Edit review behaves the same; Timeline Update pages look exactly as before.
- Known: when the question is answered "Keep editing" after clicking a notification, the notifications panel has already closed and that notification is already marked read.
- The Hub's Step 1 "Back / Write a review" bar was removed in Step 3.
- Owner decision 2026-12-30: this manual check is batched with the Step 3 check below; it stays open until done.
- Known: toasts or other pages' in-page links are not part of shared navigation; the form has none besides its own buttons.
### Step 3 — Review Hub UI/UX (built 2026-12-30; waiting for owner review) — approval checkpoint before Step 4
- [x] Look: warm-tinted search area with "Your experience matters." / "Share what you've experienced and help others make better choices." / "What would you like to review?" / "Can't find it? Add something new". The "Back / Write a review" bar is gone on every screen size; a small Back shows only when the person came from another page in the app. No footer.
- [x] Search, outside-result saving, "add something new" and search restoration (`?q=`) are the existing picker, unchanged; the Hub only hides its old heading and passes new wording (opt-in settings, other users of the picker unchanged).
- [x] Two states: "Your reviews" shows by default, hides while there is search text, and returns from cache when the search is cleared (no second load).
- [x] Already reviewed, on pick: one owner-scoped check per chosen entity (`findOwnReviewForEntity`, now also returning the posting time and current rating). Found → card in place with Add an update (existing Timeline Update page), Edit review only inside the one-hour window (`canEditReview`), View entity, Choose something else. Check failed → "We couldn't check…" with Try again; never treated as "not reviewed". A second pick while checking is ignored and a late answer for an abandoned pick is dropped. The writing page and database keep the authoritative one-review-per-person rule.
- [x] Your reviews: up to five most recent own reviews (Public and Private) — thumbnail or fallback icon, name, type, date, read-only rings with the current rating, Private mark, Add update, and a menu with View entity and Edit review (when eligible); View all opens the profile Reviews tab. Skeleton while loading, a first-review line when empty, and "couldn't load / you're offline" with Try again on failure (never shown as empty; search keeps working).
- [x] Data: Hub-only read `fetchHubReviews` (owner from the session and must equal the viewer; any failure throws), cached as `['reviews', 'hub', viewerId]` so the existing review-change bridge refreshes it and accounts never share a list. `fetchUserReviews` and its users are unchanged.
- [x] "View entity" is the label (no page or link for a single review exists; the author's own review is pinned at the top of the entity page).
- [x] Search link fix: review rows in search results open the entity page through `getEntityUrlWithParent`; `search-all` now returns the entity id, slug, parent id and parent slug for review results (deployed 2026-12-30, additive). Note: no screen currently renders review search rows (`ReviewResultItem` is imported by the Search page but not used).
- [x] Automated (not manual acceptance): 20 new tests (Hub screen 11, Hub read 5, search link 2, search privacy 2) and the Step 1 page tests updated for the new Hub; full suite 163 files, 2,082 passed, 3 skipped; build OK.
- [x] Visual check from here with sample data (stubbed sign-in and responses, not a real account): default and search states at 1280px and 390px, light and dark; no sideways scrolling. The already-reviewed card and real-account behaviour were not seen in a browser.
- [ ] Owner signed-in check in preview (batched with Step 2): Hub look on desktop and phone, light and dark; search → pick something new → form; Back restores the search; pick something already reviewed → card → Add an update / View entity / Choose something else; a review under an hour old shows Edit review; Your reviews shows your latest five including Private ones; Add update and the menu work; View all opens your profile Reviews tab; typing hides Your reviews and clearing brings it back; publish a review and return to the Hub → it is listed.
- Later, separate (owner decision): review rows in search use generic star icons instead of the rings (`ReviewResultItem.tsx`).
- Known: `unified-search-v2` review results do not carry the parent slug (only `search-all` was extended); their links still open the entity page, which corrects its own address.

### Privacy fix — global search returned non-Public reviews (fixed and deployed 2026-12-30)
- Root cause: `search-all` and `unified-search-v2` read reviews with the service role (row-level rules do not apply) and filtered only by `status = published`, so Private / Circle-only reviews matching the text were included in the response (title, text, rating, author, entity). No screen rendered those rows, but the response was readable by any caller, including signed-out ones.
- [x] Both services now also require `visibility = public` in the query itself (so limits and counts cannot include others). No database or permission change; owners still see their own non-Public reviews in the Hub, profile and entity page.
- [x] Verified live as a signed-out caller after deploy: searches for words from the four existing Private reviews (xm5, Big Bang, Pixi, Afnan, theory) return none of them from either service; Public review results still return. A source test guards both queries.
- Not verified: calls as different signed-in accounts (cannot sign in from here) — the filter does not depend on the caller. Past exposure cannot be determined: the review search was added 2025-05/06 and responses are not logged, so there is no record of who received what; the four Private reviews date from 2026-10-05 to 2026-11-26.
- [x] Follow-up audit and server-side protections completed in Privacy & Visibility Remediation Tasks 1–1b below; signed-in verification remains batched for D.
### Step 4 — main review composer UI/UX (not started; design discussed first)
### Step 5 — final verification and sign-off (not started)
### Future project — persistent review drafts ("Pick up where you left off")

## Phase 13 — COMPLETE (closed 2026-12-21)
Owner approved the final implementation and accepted all remaining manual signed-in verification (Circle metrics, account transitions, specialized review tags, detailed ratings). Final evidence: full suite 1,955 passed, 3 skipped; production build successful; 356 canonical definitions in parity between the app and the shared database. Not published — the published site changes only when the owner asks to publish. No further Phase 13 features or redesigns. Next project: to be chosen by the owner from the broader roadmap.

## Backlog (deferred from Phase 13 — not Phase 13 work)
- [ ] Publish the Phase 13 work (owner approval only), then re-check the published address.
- [ ] Admin screen for blocking phrases (owner wants a practical takedown process before wider rollout).
- [ ] Admin phrase-block / food-descriptor block functions called by a real signed-in admin, plus refusal for a real user/moderator, on the live database (isolated-database coverage only).
- [ ] Places API (New) migration assessment.
- [ ] Mobile polish: stack Rating Evolution and Last Updated to avoid awkward wrapping.
- [ ] Polish: "Show 1 more mentions" singular wording; phone tag ordering on Kapoor's Cafe — owner decision.
- [ ] Live eligible / real 0% / course repeat-intent states — data-dependent, waits on real answers and a course entity.
- [ ] Performance: entity page repeats some unrelated reads on first load (follower count 3×, entity/parent/child lookups 2×); `useTrustMetrics` still computes the retired Circle Certified figure (two extra reads).
- [ ] Security: pre-existing database security notices (448, including leaked-password protection off) — not introduced by Phase 13; review as a separate task.
- [ ] Phase 12C release gates and older signed-in checks remain in their own sections below.

## Phase 13 Step 4B — category-specific detailed ratings

Approved details (owner, 2026-12-21): Dining — Food quality (new), Service, Cleanliness, Atmosphere; Lodging — Room comfort (new), Cleanliness, Service; Parks & Gardens — Atmosphere, Cleanliness; generic Place — Atmosphere, Cleanliness, Service; Haircare, Skincare and generic Product — Quality, Effectiveness, Ease of use. Only two new ids: `food_quality`, `room_comfort`.

### Step 4B.1 — catalog, resolver and fallback isolation (done 2026-12-21)
- [x] `questionnaire/attributeProfiles.ts`: canonical defaults (`ATTRIBUTE_RATINGS`, unchanged), full catalog (`getAttributeCatalog`), `PROFILE_ATTRIBUTE_IDS`, `getProfileAttributes` / `getEntityProfileAttributes` with canonical-type and active-family checks, and the one temporary gate `NEW_ATTRIBUTES_ACTIVE = false`.
- [x] Gate off: Food quality and Room comfort are not in the live catalog, cannot be prompted or saved, and Dining and Lodging keep the three canonical Place details. The app vocabulary still equals the database (354).
- [x] Parks & Gardens is live in the preview now (needs no new id): the review form prompts Atmosphere and Cleanliness; the Overview shows only those two.
- [x] Review form prompts and Overview rows come from the same resolver. Hydration, saving and review details use the full catalog, so a saved rating that is no longer prompted is kept and still shown on the review itself.
- [x] Tests (`phase13Step4bAttributes.test.tsx`, 23): five profiles, 15 canonical fallbacks, wrong-type / inactive / unknown profiles, mixed places (hotel + spa, park + campground), reclassification Place → Lodging / Dining / Parks, single-key clearing, untouched passthrough, prompts with the gate off. Overview filter and order tests added. Full suite: see Step 4B.2 line.
- [x] Found and fixed: `ratingsOverviewDisplay.test.ts` was not in the test runner's list after its rename in Step 4A.3 (it had not been running); it runs again.
- Known limitation (accepted for now): a saved rating for a detail the current profile does not prompt cannot be changed or cleared in the review form; it is kept as saved.

### Step 4B.2 — database definitions (applied and verified 2026-12-21)
- [x] Draft `docs/phase13/step4b2-migration.sql` and `step4b2-rollback.sql`; isolated run `scripts/phase13/step4b2/run-local.sh` on a throwaway database passed (evidence in `docs/phase13/step4b-checkpoint.md`). Existing attribute rows store sentiment and emoji as NULL, so the two rows do too.
- [x] Owner approved; applied unchanged (`supabase/migrations/20261221091205_…`). Shared database read back: 356 definitions, 44 attributes, place details Atmosphere 0, Cleanliness 1, Service 2, Food quality 3, Room comfort 4 (sentiment and emoji empty); fingerprint of all 356 rows equals the isolated post-apply state that passed parity with the app registry switched on. The review form is still switched off (gate), so nothing can save the new ids yet.

### Step 4B.3 — activation and verification (done 2026-12-21) — Step 4B technically complete in preview
- [x] Food quality (Dining) and Room comfort (Lodging) are live through the shared resolver; the temporary gate (`NEW_ATTRIBUTES_ACTIVE`, `PENDING_ATTRIBUTE_IDS`, the `--activated` parity option) is removed. Generic and mixed Place, Parks & Gardens, Haircare, Skincare and all 15 canonical defaults are unchanged.
- [x] App vocabulary vs shared database, read 2026-12-21: 356 definitions on both sides, identical row fingerprint; no review stores the new ids yet. The Step 4B.2 file is in the parity test's list.
- [x] Automated (not manual acceptance): resolver and prompts for the five profiles, generic/mixed fallbacks and Product; create → save → reopen → edit → clear of `food_quality` and `room_comfort` in the save logic; Overview rows for restaurant, hotel, hotel + spa and plain place in the real card; aggregation of the new ids in the isolated database run (`scripts/phase13/step4b2/run-local.sh`, 13 assertions, type isolation, validity, rollback). Full suite 150 files, 1,955 passed, 3 skipped; production build OK.
- [x] Preview as a guest: Kapoor's Cafe shows Service, Cleanliness, Atmosphere (Dining order; nobody has rated Food quality yet); Citrus Classic, Mulberry Shades, Cubbon Park, a haircare and a skincare product and a book show no detailed ratings (none saved) and no errors. With a simulated server answer carrying all five place details the card showed the right subset and order on all four places (Mulberry Shades stayed generic).
- [x] Owner accepted Step 4B on 2026-12-21 after testing the category-specific detailed ratings in the signed-in preview (owner's statement; the exact steps taken were not itemised). Live data read afterwards: the Citrus Classic review stores Room comfort 4 and the public insights return Room comfort 4.0 (1 review) beside Cleanliness and Service; the Mulberry Shades review stores only the generic Atmosphere, Cleanliness, Service. No live review stores a Food quality rating, so a saved Food quality average has not been observed on live data.
- Known limitation (unchanged): a saved rating for a detail the current profile does not prompt is kept but cannot be edited or cleared in the form.
- Withdrawing later: remove the id from the profile list in `PROFILE_ATTRIBUTE_IDS` (prompts and Overview rows disappear, saved answers stay); leave the database definitions in place.

### Phase 13 final verification and closeout (2026-12-21) — **PHASE 13 CLOSED**, owner accepted; not published
Verified here (automated or read from live data; none of this is manual acceptance):
- [x] Step 4B accepted by the owner (see Step 4B.3). App registry and shared database both hold 356 definitions with the same fingerprint `06c35d4d991980a4d6a490f187d5e70c`, recomputed from both sides on 2026-12-21.
- [x] Circle rules read from the deployed functions: `get_entity_decision_signals` builds Circle only from published + public reviews whose author the caller (`auth.uid()`) follows, returns `circle: null` without a caller, and aggregates Circle with the same rules as Community; `get_circle_rating` refuses a missing or mismatched caller. Guest call on two live entities returned `circle: null`. Cache/session tests pass: Circle isolation 3, decision-signal cache 6, recommendation rows 10.
- [x] Step 3C automated lifecycle (create → save → reopen → edit, storage stays canonical) for Dining, Lodging, Haircare, Skincare and Parks & Gardens: 59 + 219 + 22 tests pass. Aggregation of these tags is covered only on the throwaway database copy (last run during Step 4B.3).
- [x] Request audit, guest, first load of Kapoor's Cafe, Isha Foundation and Cubbon Park: the trust metrics run once (four review reads and one update read, each a different question), decision signals once, live stats once. No duplicate trust-metrics request and no change proposed.
- [x] Full suite 150 files, 1,955 passed, 3 skipped; production build OK.

Owner manual signed-in verification (accepted 2026-12-21; owner confirmed Circle metrics, logout/account switch, specialized review tags and detailed ratings all work):
- [x] Signed-in Circle row on the Ratings & Trust card with a real account, then logout and account switch. The functions could not be called as a signed-in user from here either, so the live Circle numbers are unobserved. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- [x] Step 3C: pick a specialized tag → save → reopen → edit on a Dining, Lodging, Skincare and Parks & Gardens entity, plus one Haircare product. On 2026-12-21 no live review stores any of the 24 specialized tags, so live persistence and their appearance in public insights have never been observed. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- [x] Optional: save a Food quality rating on a Dining place and confirm its average on the Overview (no live review stores one). — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**

Non-blocking follow-up (not Phase 13 work):
- Entity page repeats a few unrelated reads on first load: follower count 3×, entity by id 2×, parent lookup 2×, child entities 2×, and an empty profile lookup 2× on a zero-review page.
- `useTrustMetrics` still computes the retired Circle Certified figure for signed-in viewers (two extra reads, shown nowhere) and logs to the console.
- Publishing, admin screen for phrase blocks, Places API (New) assessment, mobile wrapping of Rating Evolution / Last Updated, Phase 12C release gates, older signed-in checks listed in their own sections.

## Phase 13 Step 4A — unified Ratings & Trust card

### Step 4A.1 — Build unified card (built 2026-12-20, owner accepted)
- [x] `RatingsAndTrustCard`: overall score, Rating Breakdown, Detailed Ratings, Community Trust (Circle Recommends, Community Recommends, repeat intent — the existing components unchanged) and Rating Evolution / Last Updated (same wording as Trust Summary). Detailed-rating colours use the existing ring colour mapping. No database, composer or calculation change.
- [x] Preview-only "Unified card / Classic cards" switch (dev server and Lovable preview addresses only), choice kept for the browser session, only the chosen layout mounted. The published site shows the two existing cards with no switch. `TrustSummaryCard` and `RatingsOverviewCard` untouched.
- [x] Zero reviews: card stays visible with "No ratings yet", "No rating data available", "Not enough data"; the spread shows a dash rather than 0% (deliberate difference from Trust Summary, which prints 0%).
- [x] Checked in the preview as a guest at 1280, 820 and 390 wide on Kapoor's Cafe (3 reviews, 3 details), Isha Foundation (no details), Transformers (1 review), Nandi Hills (partial details) and Cubbon Park UB City (0 reviews): no overflow, switch works and survives navigation. Suite 149 files, 1,922 passed, 3 skipped.
- [x] Not checked: signed-in view (Circle row with real Circle data); the built preview address itself (checked on the dev server; host rule covered by a test). — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- [x] Community Trust layout refined in 4A.2. Connected Rings remain unchanged (whole-ring representation); exact decimal averages and respondent counts are authoritative.

### Step 4A.2 — Verify & refine (implemented 2026-12-20; owner visual acceptance given)
- [x] Compact Community Trust grid responds to the card's available width: three / two / one columns; consistent metric heading height and no nested cards. Shared metric changes are opt-in; Classic defaults and both Classic card files remain unchanged.
- [x] Concise zero-review state: no empty overall rings or five empty distribution bars; informational copy, trust labels/locks, guest teaser and Rating Evolution fallback preserved. Unavailable trust metrics have no measured progress bar; eligible 0% results remain valid measured data.
- [x] Detailed ratings restored to compact horizontal label → Connected Rings → decimal average → respondent count rows. Overview layout still responds to available card width; no empty attribute column.
- [x] Removed CSS containment from the card; available-width measurement preserves the responsive layouts without trapping tooltip positioning. Shared tooltip behavior and Classic cards remain unchanged.
- [x] Targeted corrections regression: 149 test files passed; 1,924 tests passed, 3 skipped. Classic cards, shared tooltip wrappers and Connected Rings have no changes from Step 4A.1.
- [x] Targeted tooltip verification as a guest: Your Circle Recommends, Community Recommends, Would Visit Again and Rating Evolution in both Unified and Classic at 1280 / 820 / 600 / 390px; desktop/tablet hover and Escape dismissal, existing mobile tap and second-tap dismissal. Each explanation stayed near its icon and inside the viewport. Desktop click-to-open is not supported by the existing InfoTooltip; no behavior change introduced.
- [x] Final browser rerun: five representative states at 1280 / 820 / 600 / 390px; attributes horizontally aligned with no label/ring overlap, card/page overflow or uncaught page errors; all four Unified/Classic information icons and session persistence passed again. Intermediate widths use one attribute column when two would crowd the labels. Additional 978px current-preview-width check passed. Screenshots reviewed at desktop, tablet and mobile widths. This is automated browser verification, not owner manual acceptance.
- [x] Full regression suite: 149 files, 1,924 passed / 3 skipped. Includes unavailable vs eligible-zero distinction, guest lock destination/click analytics, independent denominators, unchanged default Classic readers and session-persistent single-layout comparison. Automatic build OK.
- [x] Final guest browser verification: five representative entities (Kapoor's Cafe, Isha Foundation, Transformers, Nandi Hills, Cubbon Park UB City) at 1280 / 820 / 600 / 390px; three / two / one Community Trust columns confirmed, expected attributes and empty states, no page/card overflow or uncaught page errors, Classic switch and reload persistence checked. Desktop, intermediate and mobile screenshots visually reviewed. Focused Classic/unified tests: 75 passed.
- Observed outside the edited card: Transformers' cover image request and `/sounds/like.wav` returned 404 during browser checks. Left untouched under the requested scope; these are not uncaught card errors.
- [x] Owner visual acceptance (reported 2026-12-20): the owner reviewed the refined zero-review state, compact Detailed Ratings and Community Trust layout in the preview and approved the unified card as the final Ratings & Trust presentation.

### Step 4A.3 — Replace & clean up (done 2026-12-20) — Step 4A complete
- [x] `RatingsAndTrustCard` is mounted directly in `EntityTabsContent` as the only ratings/trust summary on the Overview, for the preview and the next publish alike.
- [x] Removed after a reference audit found no other consumer: `RatingsTrustComparison` (switch + session-storage choice), `TrustSummaryCard`, `RatingsOverviewCard`, `src/lib/previewHost.ts` (used only by the switch) and a stale `TrustSummaryCard` mock in the entity doorway test.
- [x] Kept: `RecommendationMetrics`, `RepeatIntentMetric`, `ratingsOverviewDisplay`, `useTrustMetrics`, the decision-signal hook, `InfoTooltip`, guest tracking, Connected Rings. Old-card tests moved onto the unified card (every entity type's detailed ratings, failed detailed-ratings load); helper rules kept in `ratingsOverviewDisplay.test.ts`.
- [x] Guest browser check on eight entities at 1280 / 820 / 390px — zero reviews (Cubbon Park UB City, Cafe Nandini, Mulberry Shades, Isha foundation), one review (Transformers), several reviews with details (Kapoor's Cafe), without details (Isha Foundation Chikkaballapura), partial details (Nandi Hills): one card, no switch, no old cards, all four information icons anchored, guest lock link present, no overflow or page errors, exactly one decision-signal request and one guest teaser event per page view.
- [x] Full regression suite: 148 files, 1,915 passed / 3 skipped (was 149 / 1,924: the comparison-switch and old-card tests were removed, their still-relevant cases moved onto the unified card). Two existing tests adjusted because the unified card now mounts under tests: the Overview shared-query test names the highlights region and stubs `ResizeObserver`. Automatic build OK.
- [x] Not verified: signed-in view in a browser (Circle row with real Circle data) — sign-in cannot be minted here; covered by automated tests only, which are not manual acceptance. The published site still shows the previous cards until the owner publishes. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- Left in place on purpose: the unused non-compact presentation inside `RecommendationMetrics` / `RepeatIntentMetric` (still covered by their own tests); removing it is optional follow-up, not part of this cleanup.

- See Step 4B at the top. Step 3C manual save/reopen/edit checks stay open in the 3C sections.

### Earlier prototype (2026-12-17)

- [x] New "Ratings Overview" card directly below Trust Summary on the Overview tab: overall score, rating spread, detailed ratings. No database, composer or Trust Summary change.
- [x] Rules: overall score and review count = the page header's; spread = Trust Summary's Rating Breakdown; each detailed rating shows from its first reviewer with its own count; unrated details hidden; no details → two-part layout; zero reviews → card hidden. Community-wide only.
- [x] Checked in the preview as a guest at desktop, 1011px and phone widths on Kapoor's Cafe, Isha Foundation, Transformers, Nandi Hills and Cubbon Park UB City (0 reviews); automated tests cover all 15 types. Suite 148 files, 1,912 passed, 3 skipped.
- [x] Owner decision 2026-12-20: move to one unified card (Step 4A.1–4A.3 above).
- [x] Not checked: signed-in view; real data for types other than place and movie (only four entities have detailed ratings). — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- See Step 4B at the top. Step 3C manual save/reopen/edit checks stay open in the 3C sections.

## Phase 13 Step 4 — attribute ratings and Overview insights (assessment only)
- [x] Audit and recommendations delivered 2026-12-15 (no code or database change).
- [x] Owner decisions 2026-12-17: show averaged detail ratings in a new card below Trust Summary, from the first reviewer with the count shown (no minimum of 3). Hiding or adding rated details per profile moves to Step 4B.

## Phase 13 Step 3C.4 — closeout and profile freeze
- [x] Closed 2026-12-15 (docs/phase13/step3c4-closeout.md): five profiles audited (Dining, Lodging, Parks & Gardens, Haircare, Skincare); resolver, family registry and tag mappings have no leftovers; live tag list re-read — 354 definitions across 15 types, fingerprint equal to the app; no phrase blocks; full suite 147 files, 1,889 passed, 3 skipped. No defect found, no database change.
- Manual acceptance recorded as display checks only: Dining 2026-12-13, Haircare 2026-12-14, Lodging, Skincare and Parks & Gardens 2026-12-15. Pick → save → reopen → edit is NOT verified for Dining (owner confirmed 2026-12-15 that the 13 Dec check was display only), Lodging, Skincare and Parks & Gardens; no profile tag has been seen in live public insights (no live review stores one). These stay open in their own sections below.
- Specialised tag profiles are frozen for the rest of Phase 13 (a Phase 13 boundary, not a platform limit). Future candidates are listed in the closeout document only.

## Phase 13 Step 3C.3 — Skincare, then Parks & Gardens, then freeze
- [x] Checkpoint 1 (Skincare, product) prepared 2026-12-15: reused tags verified app vs live, family + category mapping (inactive), four new tags recognised but not offered, SQL + rollback tested in isolation (docs/phase13/step3c3-checkpoint-1.md)
- [x] Checkpoint 1 applied 2026-12-15: owner approved the exact SQL, applied unchanged, live list verified (350, matches the app), skincare switched on, lifecycle tests + full suite pass (1,816 passed, 3 skipped)
- [x] Checkpoint 1: owner manual UI acceptance passed (reported 2026-12-15, signed-in preview) — Skincare COMPLETE for development. Scope the owner confirmed: the skincare suggestions display and behave as expected in the review form. The owner confirmed this was a display check only.
- [x] Checkpoint 1, NOT verified in a signed-in browser by anyone: on a Skincare product, pick a skincare tag → save → reopen → edit and confirm it persists. No review on the live database stores a skincare tag, so live persistence and the tags appearing in public insights are unverified; both are covered only by automated tests and an isolated database copy. Waits on the owner; the sandbox cannot sign in. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- [x] Checkpoint 2 (Parks & Gardens, place) prepared 2026-12-15: family id `outdoors` kept with label "Parks & gardens" (Legacy `park` only); campground / rv_park / natural_feature moved to an inactive `nature_camping` family so mixed places conflict and stay general; four new tags recognised but not offered; six reused tags verified app vs live; SQL + rollback tested in isolation, including full resolver precedence, typed-phrase promotion and phrase-block checks (docs/phase13/step3c3-checkpoint-2.md)
- [x] Checkpoint 2 applied 2026-12-15: owner approved the exact SQL, applied unchanged, live list verified (354, fingerprint matches the app; the four rows as approved; the six reused tags and all other place tags unmoved; no phrase blocks), `outdoors` switched on, picker + lifecycle tests and full suite pass (147 files; 1,889 passed, 3 skipped). Guest insights for Cubbon Park UB City and Lalbagh Botanical Garden still respond with the same content as before.
- [x] Checkpoint 2: owner manual UI acceptance passed (reported 2026-12-15, signed-in preview) — the Parks & Gardens suggestions display correctly on Cubbon Park. Display check only; Lalbagh Botanical Garden was not reported.
- [x] Checkpoint 2, NOT verified in a signed-in browser by anyone: on a park, pick a parks tag → save → reopen → edit and confirm it persists; parks tags appearing in live public insights (no live review stores one). Covered only by automated tests and an isolated database copy. Waits on the owner; the sandbox cannot sign in. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- Step 3C.3 is closed for development with the Skincare and Parks manual checks above outstanding; they are not reported as passed.

## Phase 13 Step 3C.2 — category-aware suggestions beyond dining
- [x] Checkpoint 1 (Haircare, product) prepared: family + category mapping, seven tags recognised but not offered, SQL + rollback tested in isolation (docs/phase13/step3c2-checkpoint-1.md)
- [x] Checkpoint 1: SQL approved, applied unchanged, verified live (342 definitions, registry fingerprint match), haircare switched on, lifecycle checks pass
- [x] Checkpoint 1: owner signed-in acceptance completed 2026-12-14 — Haircare COMPLETE
- [x] Checkpoint 2 (Lodging, place) prepared: tag audit done ("Maintenance issues" dropped, "Poorly maintained" reused; four new tags), tags recognised but not offered, SQL + rollback tested in isolation (docs/phase13/step3c2-checkpoint-2.md)
- [x] Checkpoint 2: SQL approved and applied unchanged 2026-12-14, live vocabulary matches the app (346), lodging switched on, lifecycle checks and full suite pass
- [x] Checkpoint 2: owner manual UI acceptance passed (reported 2026-12-15) — Citrus Classic Bengaluru shows the lodging suggestions; Mulberry Shades (stay + spa) keeps the general place suggestions.
- [x] Checkpoint 2, NOT verified in a signed-in browser by anyone: on a lodging place, pick a lodging tag → save → reopen → edit and confirm it persists, and that earlier selections/custom text survive. Covered only by automated tests and an isolated database copy. Waits on the owner; the sandbox cannot sign in. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- Step 3C.2 is closed for development with that one manual check outstanding (owner decision 2026-12-15); it is not reported as passed.
- Deferred, tracked separately: restaurant dish capture; haircare-specific Best For.

## Review publishing permission fix (42501)
- [x] Review validator made SECURITY DEFINER (body, owner, trigger scope unchanged); resolver stays client-restricted; Timeline validator untouched. API checks passed with no rows created (docs/verification/review-publish-permission-fix.md).
- [ ] Owner retry of the Kapoor's Cafe draft from a real signed-in session — signed-in sessions cannot be minted for this project.

## Phase 11.5 For You / Most Recent refinement
- [x] Implement inclusive Circle-first For You, chronological Most Recent, guest intent continuation/dismissal and viewer/loading isolation.
- [x] Verified focused tests, full Vitest (134 files; 1,477 passed / 3 skipped), real guest desktop/mobile prompt dismissal and public-list preservation; automatic build OK. Independent TypeScript/production commands prohibited by harness instructions.
- [ ] Real signed-in redirect/OAuth, logout, cross-account and Timeline mutation/playback browser QA — blocked by user-managed Supabase session minting; stop before final Phase 11 signoff.

## Phase 11.5 targeted rating-sort correction
- [x] Render strict global Highest/Lowest Rated streams with activity/root/id ties; retain discovery and Helpful semantics, owner pinning and retained-card identity.
- [x] Verify effective Timeline rating eligibility and deterministic chronology via canonical persisted score (92 roots, zero mismatches); test displayed order, filters and progressive Show More.
- [x] Full regression suite: 1,446 passed / 3 skipped; real guest DOM order in all four modes, ring filter and retained Timeline read checks passed; automatic build OK. See docs/verification/phase-11-5-rating-sort.md.
- [ ] Signed-in owner/Circle and live Timeline mutation acceptance blocked by user-managed session access; independent TypeScript/production build blocked by harness restrictions. Stop before final signoff.

## Entity V4 Timeline indicator correction
- [x] Restore context-matched Timeline accents with shared expanded/collapsed/loading styling; preserve approved owner headers and behavior.
- [x] Regression suite: 1,438 passed / 3 skipped; isolated computed-style checks at 963px/360px, light/dark and reduced motion passed; automatic build OK. See docs/verification/entity-v4-timeline-accent.md.
- [ ] Real signed-in owner/cross-viewer acceptance — user-managed Supabase cannot mint a preview session; standalone TypeScript/production-build checks unavailable under harness restrictions. Phase 11.5 remains unstarted.

## Phase 11 — Helpful (product decisions finalized)
- [x] 11.1 implementation — exact cleanup, RPC/table security, rollback-only authorization tests, full regression suite; see docs/verification/phase-11-1-helpful.md
- [ ] 11.1 verification closeout — true overlapping-session tests and real signed-in vote/readback blocked by unavailable external Supabase session/PG connection; separate TypeScript/production build evidence unavailable (automatic build OK only)
- [x] 11.2 — Entity V4 standard/Timeline Helpful controls implemented; signed-in browser QA (vote/unvote, account switch, mobile look) pending owner check
- [x] 11.3 implementation — Profile/Details shared Helpful, guest counts, viewer isolation; 1,378 tests passed / 3 skipped; automatic build OK (docs/verification/phase-11-3-helpful.md)
- [ ] 11.3 acceptance — real signed-in Profile/Details vote/readback and cross-account/theme QA blocked by user-managed Supabase session access; standalone TypeScript/production build evidence unavailable under environment restrictions
- [x] 11.4 — Most Helpful sorting (Entity V4 + Profile), complete paged retrieval with consistency checks, batched Helpful counts, Show More, stable positions (docs/verification/phase-11-4-most-helpful.md)
- [ ] 11.4 acceptance — signed-in voting/stable-position browser QA pending owner check (same session limitation as 11.3)
- [x] 11.4 polish — compact progressive Show More and format-neutral published-activity Helpful tie-breaking; 23 focused tests, full suite 1,401 passed / 3 skipped, public Entity browser check passed (docs/verification/phase-11-4-polish.md)
- [x] 11.4A implementation — secure owner-only historical Helpful RPC, passive counts across Profile/Entity/direct Details, unified owner ranking, complete enrichment and viewer/visibility isolation; 17 rollback-only database-role assertions, 38 focused tests, full suite 1,430 passed / 3 skipped, automatic build OK; see docs/verification/phase-11-4A-historical-helpful.md
- [ ] 11.4A authenticated acceptance — real signed-in transitions/cross-account/direct Details QA blocked by external user-managed Supabase session minting; documented for Phase 11.5, not started
- [ ] 11.5 — Cross-account regression and signoff (not started)
- Review Comments/Q&A is a separate future enhancement, not a pre-launch blocker.

## Phase 10 — Visibility simplification stabilization (original Phases 11–13 paused)
- [x] 10.1 — Approved Nandi Hills dummy converted; public-only canonical viewer endorsements; correct RLS preserved; 39 database-role checks, six guest API checks and public details browser verification passed (docs/verification/phase-10-1-visibility.md)
- [ ] 10.1 signed-in browser acceptance — owner/Hana/outsider profile and Circle checks blocked by external unmanaged Supabase session minting; database-role checks are not real login sessions
- [x] 10.2 — Review/Experience queries, Timeline/media privacy and public counts
- [ ] Before Launch checklist (docs/roadmap/before-launch.md) — private photos required before real-user Private photos; private Mux video assessment
- [x] 10.3 — Public + Private authoring controls for reviews and Experiences; coordinate strict database visibility enforcement with client removal of Circle Only
- [x] 10.4 — Owner private-review first card with Private badge (not community ranking); reader-side Circle integration without changing working Circle rating
- [ ] 10.5 — Automated gate PASSED (docs/verification/phase-10-visibility-closeout.md); PENDING owner manual cross-account QA before signoff; then resume 11 → 12 → 13

## One-time historical Mux reconciliation (approved 2026-10-25)
- [x] Recheck the exact 72 historical assets, references and exclusions
- [x] Reconcile 68 externally missing assets with truthful audits; four survivors receive fresh 24-hour grace
- [x] Verify exact outcomes, audit totals, untouched upload history and both excluded test assets
- [ ] Four surviving historical assets finish normal cleanup after fresh grace; waiting on time and scheduled worker

## Unavailable composer video recovery (approved 2026-10-25)
- [x] Conservative server-error recognition and persistent upload-specific submission block
- [x] Recovery tile, Replace/Remove, toast and mobile media scroll across Post/Review/Timeline create/edit
- [x] Submit-handler regression tests and mobile/desktop visual fixture verification; cleanup backend unchanged
- [ ] Authenticated real-Mux acceptance — external unmanaged Supabase prevents automated authenticated testing; owner QA remains

## Silent Mux abandonment (approved 2026-10-24)
- [x] Explicit abandonment across Post/Review/Timeline create/edit — owner verified complete
- [x] Apply both reason constraints and bounded silent reconciliation through existing run-start hook
- [x] Verify TTL for all three kinds, saved skip, explicit reason preservation, idempotence, real attachment rescue and exact historical protection; rollback-only database suite passed, no fixtures remain

## Phase 3B — questionnaire specification (spec only, no code)
- [x] Recommendation-intent contract frozen (v4 + reviewer amendments)
- [x] Deterministic "latest timeline intent" ordering (`created_at DESC, id DESC`)
- [x] DB-boundary authorization contract for timeline intent writes (verified gap)
- [x] Executable shared-fixture parity contract (Vitest + Deno/SQL harness)
- [x] Whole-dataset + controlled-fixture trust-score verification contract
- [x] Curated tag vocabularies for the 14 non-food types (ids, labels, emojis, sentiment)

## Phase 3C — implementation

### Stage 0 — freeze the data contract (docs only) — FROZEN
Vocabulary spec frozen at `docs/phase-3b-tag-vocabularies.md`; Stage 2's registry lint must match it exactly.
- [x] Evaluative tag ids/labels; preference-dependent traits stay neutral
- [x] Tag identity is composite `(type, field id, tag id)`; no global ontology
- [x] Food excluded from generic `stood_out` (Food Tags already fill that role)
- [x] `FoodTagSelector` is regression-identical in behaviour, not byte-identical source
- [x] Timeline history is append-only; owner may undo only the newest entry, via an atomic RPC
- [x] Forward-compatibility: unknown questionnaire data is never rendered and never destroyed
- [x] Legacy category-mismatch reviews stay in compatibility mode until the subject is reselected

### Stage 1 — database foundation (delivered and reviewed)
- [x] `would_recommend` column, check constraint, partial index on `review_updates`
- [x] INSERT authorization requires review ownership; drop ordinary UPDATE/DELETE
- [x] Server-owned chronology (client `created_at` overwritten, not rejected)
- [x] Shared per-review advisory lock helper; insert path locks before mutating
- [x] Atomic owner LIFO undo RPC with expected-update conflict result
- [x] `service_role`-only maintenance removal path
- [x] Function privilege hardening: REVOKE PUBLIC, explicit GRANTs, privilege tests
- [x] Shared post-mutation recompute function; recursion-safe trigger gating
- [x] Pure SQL/TS recommendation resolver + review-aware wrapper, one shared fixture
      (frozen output contract: `source` is `timeline_explicit | review_explicit |
      rating_inferred`; a latest `auto` event resolves to `intent: null`,
      `source: rating_inferred` — `auto` stays historical event data, never resolved intent)
- [x] Explicit `OWNER TO postgres` on every privileged/internal function (definer chain
      documented in SQL, not assumed from the migration runner)
- [x] Maintenance RPC re-checks the target row under the advisory lock and verifies the
      deleted row count, so a lost race returns `not_found`, never a false `deleted`
- [x] Trigger consolidation with whole-dataset and concurrency regression checks
- [x] Explicitly assert RLS is enabled on `review_updates` in the authorization tests
- [x] Test-harness rules: no `SET ROLE` inside a `SECURITY DEFINER` harness (role/privilege
      denial must be attempted from a real session running as that role); one correctly
      typed scalar `SELECT ... INTO` per assertion; direct UPDATE/DELETE inside the harness
      is labelled test-only fixture manipulation; chronology asserts the client value did
      not survive *and* that the stored value equals `transaction_timestamp()` — the trigger
      uses `now()` (transaction start), so comparing against a later `clock_timestamp()`
      captured inside the harness produces false failures; fixture user/entity ids are
      confirmed to exist and match the review category before running; the harness and its
      results table are dropped once evidence is captured, so no permanent privileged
      surface remains
- [x] Strict envelope `version`: JSON numeric `1` only; string `"1"` is malformed and must
      resolve as *absent* (fix SQL resolver, TS resolver and shared fixture together)
- [x] SQL parity consumes `recommendationTruthTable.json` through the committed
      generator at run time — never a hand-copied JSON blob inside a migration
- [x] Label `SET LOCAL ROLE` checks as *database-role privilege* tests, not real Supabase
      sessions; verify sanctioned owner INSERT / owner undo / non-owner INSERT denial from a
      genuine authenticated session (`auth.uid()` present) or report them UNVERIFIED
- [x] Close-out evidence table stays temporary, no `PUBLIC` SELECT, dropped after capture

- [ ] Advisory-lock concurrency (insert vs undo, undo vs undo, maintenance vs undo, two
      different reviews) requires independent parallel sessions — never reported as passing
      on the strength of the single-session self-test
- [ ] Authenticated owner INSERT / owner undo / non-owner INSERT denial via real Supabase
      session (`auth.uid()` present)

- [x] Supabase generated types reconciled (Phase 3D.0): the checked-in
      `src/integrations/supabase/types.ts` already carries `review_updates.would_recommend`
      and the Stage 1 RPCs (`delete_latest_review_update`, `recompute_review_timeline_state`,
      `resolve_review_recommendation`, `lookup_latest_recommendation_intent`) — the unchecked
      item was stale bookkeeping, not a stale file

### Stage 2 — questionnaire UI + persistence (delivered and reviewed)
- [x] Registry entries for all 15 canonical types + `CuratedTagSelector`; Food Tags untouched
- [x] Curated vocabularies live in one module; registry lint test proves parity with the approved matrix doc
- [x] Envelope written as `metadata.questionnaire` with numeric `version: 1`, `type` = `reviews.category` (never a display resolver)
- [x] Field-level dirty patching: only answered fields are written; clearing the last answer removes the envelope
- [x] Over-cap stored tags are grandfathered on read (caps govern creation/modification, not passive viewing)
- [x] Reset answers and subject-specific metadata on any `entity_id` change
- [x] Render-vs-persist separation with forward-compatibility tests (unknown field ids / future versions preserved, never rendered)
- [x] End-to-end materialization test — runs through the ONE shared save helper (`buildReviewMetadataForSave`), asserts in SQL, and cleans up by fixture id only

### Stage 3 — timeline intent + cleanup (delivered and reviewed)
- [x] "Would you still recommend it?" with `auto` reset and honest source copy
- [x] `addReviewUpdate` accepts `yes | maybe | no | auto | null`; skipped/cleared → column omitted; only explicit reset writes `auto`
- [x] `ChoiceChips` in `ReviewTimelineViewer` with re-tap-to-clear semantics
- [x] Honest source-copy helper: provenance claims only when caller has complete timeline history
- [x] Atomic owner-only LIFO undo wrapper around `delete_latest_review_update`, refetches parent review
- [x] Removed Convert-to-recommendation call sites and wiring (action was already a silent no-op due to trigger)
- [x] Regression tests for `no`+`null` vs `no`+`auto` resolver outcomes
- [x] Vitest + production build green

## Phase 3D — cleanup (delivered; close-out gaps reopened, see below)
Close-out invariant: no review-authoring or questionnaire module depends on a five-bucket
type or mapping; surviving five-bucket logic is documented as search/filter compatibility only.

- [x] 3D.0 Generated types reconciled; duplicate stale Phase 3D roadmap block removed
- [x] 3D.1 Repo-wide five-bucket audit, every occurrence classified REMOVE / KEEP / DEFER
- [x] 3D.2 Bucket mapping lives in `src/services/reviewCategoryBuckets.ts` and is documented as a
      search/filter projection. The Deno-mirror parity cases were merged into
      `src/services/__tests__/reviewCategoryBuckets.test.ts` and the old
      `src/components/profile/reviews/__tests__/reviewCategoryBucketParity.test.ts` deleted, so the
      strong invariant holds literally: nothing under the review-authoring tree references the
      five-bucket module (grep: 0 hits in `src/components/profile/reviews`).
- [x] 3D.3 Form-level five-bucket state removed; `reviews.category` truth table extracted to
      `categoryPersistence.ts` and unit-tested; unresolvable case blocks the save
- [x] 3D.4 `SubjectPrefill` / `deriveSubjectPrefill` / `SubjectLike` removed, `subjectSelection.ts`
      deleted; `legacyTitle` / `legacyVenue` legacy-unlinked adapter kept
- [x] 3D.5 Questionnaire versioning and forward compatibility — permanent contract, not scaffolding
- [x] 3D.6 `reviews.is_converted` audited (no DB view, function, RPC, edge-function or client
      consumer); documented as deprecated historical column, unused client field removed
- [x] 3D.7 Acceptance case 7 (same-type subject replacement resets subject-specific answers) now
      has named tests: persistence-layer cases through `buildReviewMetadataForSave` in
      `phase3dCompatibility.test.ts`, plus behaviour-layer `ReviewFormSubjectReset.test.tsx`
      driving the real form (product→product and food→food, each with a distinct same-type id and
      an identical-id no-reset mirror).
- [x] 3D.8 Stale alias and import audit
- [x] Full Vitest suite (38 files / 633 tests), `tsgo --noEmit` clean and production build green
      after the reopened items were re-closed

## Phase 4 — retire the standalone recommendation feature

Boundary rule (three separate concepts, never conflated):
- `reviews.is_recommended` (explicit answer → latest timeline answer → rating fallback) is the **only**
  endorsement truth. Untouched by Phase 4.
- `posts.post_type='recommendation'` is an **editorial label** for contextual advice. Kept untouched;
  it must never contribute to endorsement truth, counts, trust or ranking.
- The standalone `public.recommendations` record is the retirement target. Identify legacy targets by
  destination (writes to `public.recommendations`), never by visible label or symbol name.

- [x] 4.0 Read-only audit and design capture — `docs/verification/phase-4-recommendations-audit.md`.
      Every legacy routine classified by semantic replacement (endorsement / engagement / plumbing /
      obsolete), every reader inventoried, post-type isolation confirmed, review-post rating source
      confirmed (`structured_fields.rating`), legacy card anatomy captured in
      `docs/verification/assets/`. **Gate: nothing removed until reviewed.**
- [x] 4.1 Stop legacy creation only — audit classifications corrected first (`UserRecommendationCard`
      and `RecommendationsModal` reclassified as separate features to keep; review post type added to
      the concept table with composer-write evidence; deletion gate written as "by data dependency,
      never by name"). Legacy "Recommend" button removed from `EntityDetail` (pre-v4 branch) and
      `EntityDetailV2` — removed, not relabelled, since both already had a Review CTA beside it. v4
      needed no change: it has no legacy creation CTA. Dormant listener, submit handler, upload hook
      and mounted form removed from `SmartComposerButton`. Legacy form/services left on disk and
      unreachable until 4.3
- [x] 4.2 Apply the per-consumer decisions: endorsement maths reads only `reviews.is_recommended`;
      engagement inputs (trending, reputation, similarity, who-to-follow, personalisation, profile and
      directory counts, feed polling) get their own replacement or removal. Before/after numbers
      recorded per surface. No mechanical substitution
- [x] 4.2A Endorsement-truth migration done: fallback, Circle discovery/rating/counts/activity
      gate and global counts all read canonical review truth (visibility → canonical row →
      endorsement), Circle routines identity-enforced, new `get_entity_recommenders` RPC does
      canonical selection/filter/order/pagination in SQL, client service + circle-rating hook +
      stale threshold copy updated. Reviewer corrections all applied: (a) averages use **all**
      canonical visible ratings while counts filter to `is_recommended` — shared selection, not
      shared filtering; (b) recommender id/username/avatar arrays share one deterministic
      ordering (`username NULLS LAST, id`); (c) recommender pagination ends in `recommended_at
      DESC NULLS LAST, user_id ASC`; (d) `has_network_activity` frozen as **endorsement
      activities** with the comment corrected; (e) `OWNER TO postgres` on every touched/new
      routine, `PUBLIC` execute revoked, and the new `SECURITY INVOKER` RPC verified under real
      RLS as `anon` and as `authenticated`. Fixture proof (BEGIN…ROLLBACK, generated ids,
      deterministic limit, no external trigger side effects): raw recommending rows 3, people
      recommending 2, average 3.0. Whole-dataset parity unchanged (78 reviews / 58 recommended /
      same checksum). Evidence: `docs/verification/phase-4-2a-recommendation-truth.md`
- [x] 4.2B Intelligence/scoring migration (trending, similarity, influence, reputation,
      collaborative + social client pipelines). Complete — every subphase 4.2B.0–4.2B.4B done and
      verified live. Deliberately open: `discoveryService.getNewThisWeek`'s `average >= 4.0`
      branch, awaiting its own impact measurement and approval

- [x] 4.2B.0 visible-number cutover: additive review-only entity stats materialized view
      (`entity_stats_v2`); canonicalize before aggregating; every reader switched without
      double-counting; directory counts and feed polling migrated; owner, idempotent single
      refresh job, indexes, grants verified live; zero active readers of old view and zero
      stats-readers of old records. Evidence: `docs/verification/phase-4-2b0-entity-stats-cutover.md`
      (49 canonical reviewers / 36 recommending; 633 tests, clean typecheck and build).
      Deliberately open: legacy record *listing* in search/entity pages, removed in 4.3.
- [x] 4.2B.1 scoring contract + machine-readable fixtures (docs only); contract v2 and 48 fixtures
      approved and frozen. Evidence: `docs/verification/phase-4-2b-scoring-contract.md`,
      `docs/verification/phase-4-2b-scoring-fixtures.json`
- [x] 4.2B.2 additive v2 scoring build: `trending_score_v2` column + pure scorer + candidate
      selector + orchestrator; `social_influence_scores_v2` + pure calculator + reconciling refresh
      orchestrator; similarity/reputation/who-to-follow/personalised v2 routines; secured unscheduled
      `refresh-social-influence-v2` Edge Function; one-time trending + influence bootstrap; no v1 or
      consumer changes. Evidence: `docs/verification/phase-4-2b-2-implementation-record.md`
- [x] 4.2B.3 schedule influence refresh via cron → protected Edge Function → Vault secret (no direct pg_cron call; guard needs service_role JWT)
- [x] 4.2B.3 consumer cutover: switch each pipeline atomically to v2 (trending thresholds rescaled,
      similarity NULL semantics, influence read-only v2 table), schedule the influence function,
      remove the browser `setInterval` updater in `backgroundService.ts`
- [x] 4.2B.4A proof gate only — evidence recorded in
      `docs/verification/phase-4-2b4a-proof-gate.md`; `calculate_trending_hashtags` confirmed a
      name-match false positive (no dependency); two open decisions: nothing schedules the trending
      v2 orchestrator (all `trending_score_v2` values are 0), and the zero-impact 3.5 filter
- [x] 4.2B.4A-bis activate the Trending producer and settle Decision 2: hourly Supabase cron job
      `refresh-trending-scores-v2-hourly` → protected `update-trending-scores` (Vault-backed secret,
      admin bearer or `x-cron-secret`, incremental mode only) → `update_all_trending_scores_v2(false)`;
      rejection matrix and two idempotent 200 runs recorded, B3's inaccurate workflow claim corrected,
      and the 3.5 Circle eligibility filter removed so endorsement alone decides eligibility.
      Evidence: `docs/verification/phase-4-2b4a-proof-gate.md` §8
- [x] 4.2B.4B retirement executed: dropped the two `has_network_recommendations` overloads and the
      single `get_network_entity_recommendations` overload (signatures corrected from live `pg_proc`),
      the stale quality-score table with its dead writer, the three v1 trending routines, the five v1
      similarity/who-to-follow/personalized/reputation/influence routines, the empty v1 influence
      table, `entity_stats_view` + its hourly job, and `entities.trending_score` + its two indexes.
      No CASCADE, nothing stopped; the live circle-count and Circle-card routines untouched. Only
      threshold change applied: `getQualityNewThisWeek` no longer reads the quality table.
      `discoveryService.getNewThisWeek`'s `average >= 4.0` branch deferred for separate approval.
      Evidence: `docs/verification/phase-4-2b4a-proof-gate.md` §9


- [x] 4.3 Remove the legacy application layer **and** its dummy data together, in six gates
      (revision 5 plan). Nothing is removed for having "recommendation" in its name — only for
      reading the legacy tables. `posts.post_type = 'recommendation'` untouched throughout
  - [x] 4.3 Gate 1 complete write freeze: revoke `anon`/`authenticated` INSERT/UPDATE/DELETE/
        TRUNCATE/REFERENCES/TRIGGER (SELECT stays, nothing new granted) + drop write policies on
        the four legacy tables; narrow `service_role` to SELECT/DELETE only (Gate 4 never UPDATEs
        the legacy tables — review markers live on `reviews`); shared comment/interaction routines
        become post-only with identical identity signatures/return shapes/owner/grants and pinned
        `search_path`; legacy-only routines lose EXECUTE from PUBLIC/anon/authenticated AND
        `service_role` (Gate 4 uses direct audited DML); migration executes atomically
  - [x] 4.3 Gate 2 client + Edge Function cutover (feed/search/entity surfaces are post- and
        endorsement-backed; legacy services, hooks, feed card, search item and interaction cache
        deleted; `RecommendationCard` kept presentational without the broken legacy delete;
        `RecommendationView` is a static no-read tombstone; evidence
        `docs/verification/phase-4-3-gate-2-client-cutover.md`);
        `/recommendations/:id` deliberately stays alive as a controlled tombstone
  - [x] 4.3 Gate 3 prove deployed consumers no longer touch the legacy layer, then capture the
        secured audit manifest (stored in the owner-only `audit` schema, never in the repo; repo
        document carries counts, queries and the capture id only). Reviewer corrections applied:
        per-capture `capture_id` created atomically in the same statement as the snapshot;
        counts scoped to that capture with zero-count kinds recorded; notification cohort
        selected by exact audited ids and exact enumerated legacy route forms (never substring
        matching); whole capture is one statement under REPEATABLE READ so all source tables
        share one snapshot without locking live `notifications`/`reviews`; audit schema, tables
        and sequences hard-denied to `anon`, `authenticated`, `service_role`, `authenticator`
        and `dashboard_user` (existence of the last two verified live); Gate 4 execution
        identity documented as administrative/owner, not `service_role`
        (evidence `docs/verification/phase-4-3-gate-3-manifest.md`)
  - [x] 4.3 Gate 4 one audited transactional cleanup, executed in the administrative/owner
        context (not `service_role`): hardened per both review rounds — all 8 count kinds
        asserted non-null, bidirectional exact-identity cohort checks on every legacy table,
        audited review rows locked `FOR UPDATE`, exact two-form `?commentId=` URLs (no
        wildcards), full polymorphic-children and notification zero assertions; completed with
        zero aborts, all four legacy tables empty, markers cleared
        (evidence `docs/verification/phase-4-3-gate-4-cleanup.md`)
  - [x] 4.3 Gate 5 removed the route, `RecommendationView`, `RecommendationContentViewer`, the
        `/recommendations/*` redirect line and the legacy notification destination mappings
        (retired `entity_type='recommendation'` rows resolve to no destination instead of falling
        through to their stored legacy `action_url`); content routes, thumbnails, grouping and
        `commentsService` are post-only; `recommendations.image_url` dropped from both
        orphan-media reference sets (last live readers). No schema changes.
        Closure audit second pass: `RecommendationCard`'s three retired-route navigations
        removed — linked endorsements now open their canonical entity page (subject `slug`
        added to the review subject lookup), unlinked ones are inert, and the dead
        comment-count controls are gone; stale `supabase/functions/add_comment.sql` deleted
        (authoritative post-only routines live in the Gate 1 migration).
        RECORD CORRECTION: the profile Recs tab is RETAINED as a review-endorsement surface
        (`reviews.is_recommended`) with zero legacy-table dependency — do not remove it in 4.4/4.5
        (evidence `docs/verification/phase-4-3-gate-5-surface-removal.md`)
  - [x] 4.3 Gate 6 preservation + live zero-dependency verification: recommendation posts,
        `reviews.is_recommended` (58 endorsements), v4 recommending count (6 on the reference
        entity), Circle card, who-to-follow, fallback/network services, chat + journey cards all
        preserved; both retired routes render 404; legacy tables empty, app roles SELECT-only,
        legacy-only RPCs `postgres=X` only, exactly 5 cron jobs. Two defects fixed: the share
        no-op (`shareUrl` helper, share hidden without a canonical destination) and Gate 5's
        replacement navigation, which used non-existent type-prefixed paths — now
        `getEntityUrlWithParent` (`/entity/:slug`). Two dead pre-freeze snapshot files deleted
        (`supabase/functions/get_comments_with_profiles.sql`, `increment_comment_count.sql`).
        Signed-in checks closed by owner manual observation on 2026-09-16 (external Supabase,
        no mintable session): Recs tab + card click-through + Share, Entity V4
        recommending/from-circle counts + Circle card, recommendation-post create/comment/
        like/notification — all verified working as expected. Gate 6 and Phase 4.3 are
        fully complete, every gate PASS, no leftovers, no defects
        (evidence `docs/verification/phase-4-3-gate-6-preservation.md`)

- [x] 4.4 Verify zero remaining dependencies in code, routines, policies, triggers and indexes
      (read-only proof gate, 2026-09-16: structural + textual + operational layers; exact
      routine signatures; trigger instances vs shared functions; backup retention decisions;
      zero UNRESOLVED; authoritative no-CASCADE 4.5 order; evidence
      `docs/verification/phase-4-4-drop-readiness.md`)
- [x] 4.5 Separately approved schema removal executed (2026-09-16): the four retired tables,
      the seven retired routines, `reviews.recommendation_id` (+ FK) and `reviews.is_converted` dropped —
      no CASCADE, guarded single-transaction migrations, typecheck before DDL, types regenerated once.
      KEPT: `recommendation_visibility` (types posts/reviews/backups) and `recommendation_category`
      (required by the retained `recommendations_backup`); backup/audit retention deferred to close-out.
      Preservation verified (58 endorsements, 5 cron jobs, bucket policies, entity_stats_v2); linter 436→426,
      all deltas explained; 633/633 tests, build OK. Evidence `docs/verification/phase-4-5-removal.md`

## Phase 5 — incremental feed-card polish (after Phase 4)

Boundary: editorial post type, a review post's own `structured_fields.rating`, and review endorsement
truth (`reviews.is_recommended`) are three separate concepts. Feed-card presentation must not infer or
cross-read between them.

- [x] 5.0A Badge placement only — moved the existing post-type badge from the metadata line to a
      collapsing trailing region beside the owner menu; preserve all typography, density, identity
      behavior, body ordering and actions; removed the duplicate detail-page badge. Verified on public
      post detail at desktop/mobile/dark widths, a simulated long identity, and an unbadged experience;
      633/633 tests, typecheck, and production build pass. Stopped for visual review
- [x] 5.0B Explicitly skipped after visual review — 5.0A already produced balanced, compact spacing;
      the title → body → media → entity chips → location tags → actions order remains unchanged
- [x] 5.0C Post-local Review rating — strict finite numeric `structured_fields.rating` from 1–5,
      compact connected rings, no endorsement/review/entity lookup, exactly once in shared feed/detail
      anatomy; verified on real public Review details at desktop/mobile/dark widths, including rating-only
      detail collapse; 654/654 tests, typecheck, and preview build pass. Stopped for visual approval
- [x] 5.1 Cross-card acceptance on real feed/detail surfaces — accepted with no design change; dispositions
      recorded as PASS / TEST-STATIC-COVERED / NOT APPLICABLE (no FAIL, no unresolved BLOCKED)
- [x] 5.2 Explicitly skipped — the small header and rating changes did not earn a `FeedCardShell` abstraction
- [x] 5.3 Deferred — type-specific Question/Comparison layouts are separate future product work
- [x] 5.4 Close-out verified — 654/654 tests, typecheck, production build, zero runtime page errors, one
      rating per eligible Review card, keyboard/responsive/dark/reduced-motion checks, post-local data
      boundary, and a baseline-aware sweep proving no new generic-star rating or legacy dependency.
      Evidence: `docs/verification/phase-5-feed-card.md`. PHASE 5 FULLY COMPLETE

## Post–Phase 5 follow-up — posted entity-pill polish

- [x] Share one local missing/broken-image fallback between the composer and posted entity pills
- [x] Replace shared posted-card entity tags with read-only composer-style pills and remove only their category row
- [x] Verify long, multiple, missing/broken-image, responsive, and dark-mode states; stopped for visual approval
- [x] Refine the posted-only pill to a quieter stable 36px treatment with available-width truncation and measured-overflow tooltip; add interaction tests and refresh visual evidence
- [x] Final posted-only visual refinement — 34px pill, 24px thumbnail, soft semantic orange tint, unchanged fluid truncation and behavior; verified at desktop/mobile in light/dark
- [x] Posted-only type/scale pass — 13px label, 30px pill, 22px thumbnail; verified on real cards at desktop/mobile in light/dark and reduced motion
- [x] Step 5 inventory gate — app-wide entity-image fallback audit (read-only); matrix, helper classification and migration groups in docs/verification/entity-image-fallback-inventory.md; no surface migrated
- [x] Step 5 Groups 0A/0B/1 — canonical fallback contract, future-write stock-placeholder hygiene, and selected composer-chip proof; stopped before Group 2
- [x] Step 5 Groups 0A/0B/1 proof gate closed — direct write-path regression tests (explicit `image_url: null`, legitimate Unsplash preserved, reuse writes nothing) plus controlled selected-chip fixture (32px pill, 20×20 frame, missing/broken parity, source reset); authenticated runtime capture unavailable (`external_unmanaged`); stopped before Group 2A
- [x] Step 5 Group 2A — search/selection thumbnails (EntityResultItem, ProductSearch, SubjectSelectStep, UnifiedEntitySelector modal+inline entity rows) on the shared fallback contract; frames/sizes/crops preserved verbatim; entity initials replaced by canonical type icons while user avatar initials untouched (People branch verified in mixed-view test); 710 tests, typecheck, build OK; stopped before Group 2B (EntityChildrenCard parent-image source rule needs documentation and written approval first)
- [x] Step 5 Group 2B — child rows, sidebar parent/related rows, and recommendation entity thumbnails on the shared fallback contract; parent-image substitution removed as an approved fallback shortcut (thumbnail source only; parent relationship/description/navigation unchanged); all frames, crop modes, navigation, analytics, and user initials preserved; 724 tests, typecheck, and build pass; stopped before later groups
- [x] Step 5 Group 3A — Saved, chat, and review-preview card thumbnails on the shared fallback contract; local 6-type icon map, chat stock helpers and unknown→product coercion removed; EntityPreviewCard's "No image" text replaced by an accessibly labelled canonical icon (approved one-time content change); all frames/crops preserved; 738 tests, typecheck, and build pass; stopped before Group 3B

- [x] Group 3B — profile review/recommendation large subject-image area on the shared fallback contract (author media separated from subject image; hideEntityFallbacks and compact semantics preserved; 750 tests)

- [x] Group 4 — explore grids and entity collections (FeaturedEntities, all three CategoryHighlights branches, SiblingCarousel, RelatedEntitiesSection) on the shared fallback contract via EntityCollectionImage; per-surface real-image precedence preserved (optimal resolution on explore, raw image_url on siblings/related); hover zoom only where it exists; non-live EntityRelatedCard example and the loading skeleton excluded; 759 tests, typecheck, build clean
- [x] Group 5 — live Entity V4 header picture on the shared fallback contract via new EntityHeaderImage (stock substitution removed in EntityV4; entityImage now string|null; dead entityData.image removed; responsive 96px/192px frames, brand object-contain and refresh overlay preserved; overlay only after a genuine load failure and reset on entity id + source change); 776 tests, typecheck, build clean

## Deferred
- [x] Group 6A — outside-result search rows (SearchResultHandler) and Add to My Stuff picker rows (EntitySearch) on the shared fallback; picker preview never carries a stock address; 785 tests
- [x] Group 6B — retire entity page v1/v2/v3 and the version switch (show deletion manifest first)
- [x] Group 6C — retired ProductSearch page, 5 legacy category pages, ProductResultItem, RecommendationForm (no redirects)
- [x] Group 6D — admin pictures: classify by role, approve, then migrate only entity-own-picture slots
- [x] Group 6E — EntityTabsContent child cards: broken present picture → icon; missing stays omitted
- [x] Post-group cleanup — ImageWithFallback simplification, legacy stock-helper deletion once zero active callers are proven, optional historical database cleanup of known stock placeholder rows, the getOptimalEntityImageUrl resolver decision, final inventory audit
- [ ] Phase 2.5B — optional wizard consolidation (semantic step ids, Subject → Review → Publish)
- [ ] Manual remediation of legacy unlinked reviews

- [x] Group 6B: retire legacy entity pages v1/v2/v3 (V4 untouched)
- [x] Group 6C: removed proven-unused pages and components
- [x] Group 6D: admin pictures, decided row by row
- [x] Group 6E: entity tab child cards

- [x] 6D addendum — suggestion review picture + "URL already exists" window
- [x] 6E — entity page tab cards
- [x] Post-6 Step 1 — removed dead EntityProductsCard (zero callers) and unused ImageWithFallback import in EntityRelatedCard
- [x] Post-6 Step 2 — ImageWithFallback stock fallback removed (relay retry kept)
- [x] Post-6 Step 3 — deleted all client stock-photo lists (imageUtils, urlUtils, entityImageUtils, entityTypeHelpers, fallbackImageUtils) after repo-wide zero-caller proof; legacy-placeholder registry kept; 862 tests, tsgo clean
- [x] Post-6 Step 3f — server-side stock producers removed: unified-search-v2 (local type list deleted), search-places, search-google-books now return image_url: null; ProductSearchResult.image_url widened to string|null; proxy-external-image allowlist kept; deno check + 862 tests + live smoke (11/101 places returned null, no stock URL anywhere)
- [x] Post-6 Step 4 — soft-deleted "Learn HANA in 1 Day" had its stock link cleared (guarded update, 1 row); 0 stock links in entities (active+deleted); audit logs kept
- [x] Post-6 Step 5 — getOptimalEntityImageUrl left unchanged (documented); final inventory classified; 862 tests, tsgo, build, live search OK. Entity-image fallback programme complete.
- [x] Post-6 cleanup (ImageWithFallback, stock helpers, optional DB, resolver decision, final audit)
- [x] Image-fallback project closed (2026-09-25): Steps 1–5 verified, 0 stock links in entities, only documented exceptions remain.

## Review Experience & Structured Insights (contract: docs/review-experience-contract.md)
- [x] Phase 0 — decisions locked + read-only audits (docs/verification/review-phase-0.md); close-out decisions recorded 2026-10-02: duplicate pairs identified for manual user deletion (re-check pending), ReviewTimelineViewer approved as full-review foundation, legacy type mismatches not migrated, uniqueness gate required before Phase 1
- [x] Phase 0 final approval — duplicate rows deleted manually by the user; re-check 2026-10-02 07:20 UTC shows zero duplicate user/entity pairs (74 reviews, 26 unlinked). PHASE 0 COMPLETE
- [ ] Phase 1 — core form (no headline, recommend promoted, type hints, star wording, observations v2, details fold)
- [ ] Phase 2 — 15-type matrix (approve first), then build
- [ ] Phase 3 — answers on reviews, shared full view, spoilers, Helpful (likes reset re-approved), tracking
- [ ] Phase 4 — layout decision (steps vs single form)
- [ ] Phase 5 — entity summaries (public + Circle, per-metric minimums)


## Review Lifecycle Consistency (Review Experience Phases 1–5 paused, not discarded)
- [x] Step 1 — one review per person per subject (unique index, shared own-review lookup, form guard, entity-page any-visibility check, race recovery) — awaiting user approval; docs/verification/review-lifecycle-step-1.md
- [ ] Step 2 — shared owner menu on every own review + 1-hour edit window (client + review-specific DB trigger) — waits for Step 1 approval
- [ ] Step 3 — one shared review composer (plan approved; parts 3.0 → 3E)
  - [ ] 3.0 design gate document (docs/review-composer-design.md) — awaiting approval
  - [ ] 3A–3E blocked until 3.0 approved
- [x] Step 1 follow-ups: readable update links, outside results in review form, live entity stats (awaiting signed-in checks)
- [x] Step 1 navigation polish implemented: pre-resolved readable destination, one-time state consumed after ownership check, same-URL history replacement, missing-address retry, legacy query links retained. Focused tests (43), full suite (891), type check and preview build pass.
- [ ] Step 1 signed-in acceptance: confirm immediate readable URL and update opening, Back/Forward does not reopen, missing-address retry and legacy UUID query links; blocked by external-unmanaged authentication in automated preview.

- [x] Step 2 database rules (edit window, subject lock, system fields, timeline edit, thread delete)
- [x] Step 2 screens: shared owner menu, timeline update menu, confirmations, subject lock in Edit, expired-edit fallback
- [x] Step 2 bug fixes: ReviewChangeInvalidationBridge (single review-change listener: entity-detail, reviews, entity-stats); deleted cards removed at once; already-deleted treated as deleted; timeline window closes only on confirmed gone; stale timeline requests ignored; Edit always shows locked subject (loading / unavailable + retry)
- [x] Step 2 polish: keep eligible Edit actions visible, explain the one-hour window, and preserve accurate admin/latest-only behavior
- [x] Step 2 mobile tooltip polish: portalled, viewport-safe wrapped Edit explanations beside review and latest timeline-update rows on phones; menus and post tooltips unchanged
- [ ] Step 2 signed-in acceptance — needs your manual check (automated sign-in not available)

## Step 3.0A — audit fixes before 3A
- [x] 3.0A-1 F3 timeline privacy (RLS + reader audit); private/Circle behavior manually unverified
- [x] 3.0A-2 F2 auto recommendation round-trip
- [x] 3.0A-3 F1 author actions owner-only, separate moderation removal
- [x] 3.0A-4 F4 legacy identity read-only, omitted from Edit
- [x] 3.0A-5 F5 no entity image as review media (10 legacy rows counted, untouched)
- [x] Owner Change visibility after the edit window
- [ ] Signed-in manual checklist (docs/review-composer-design.md) — waiting on user
- [x] 3.0A approved (signed-in step 1 checked by user)
- [x] 3A — composer foundation (unused): design doc reconciled, modes, typed store, sections, allowlisted save builders, upload session, step engine, typed server results, ambiguity evidence; 61 new tests; see docs/verification/review-composer-3a.md
- [x] 3A approved
- [ ] 3B — review page (new + edit review) behind the rollout switch (off) — IN PROGRESS; see docs/verification/review-composer-3b.md
  - [x] First signed-in checklist passed (user)
  - [x] 3B close-out: upload race/slots/late uploads, photos-step parity, navigation protection (clean/dirty/saving/ambiguous)
  - [x] 3B audit: "too many files" warning fixed; location prompt confirmed working (skipped when browser already allows location)
  - [ ] Your check: pick 6 photos → warning shows
  - [ ] Signed-in re-test of real uploads + navigation protection — waiting on user
- [x] 3B approved
- [x] 3C — timeline modes on the page (signed-in checks passed; final audit in docs/verification/review-composer-3c.md)
- [x] 3C.1 close-out built and tested (Clear removed, timeout panel + Back tests); awaiting your approval of the report
  - [ ] Your decision: rapid double-Back escapes on the timeline pages — accept or fix
- [x] Media lifecycle audit + deletion report (docs/verification/media-lifecycle-audit.md)
- [x] Delete the 8 orphan files — done by owner, verified (8 gone, 4 kept photos open, no data changed)
- [x] Review/timeline forms photo-only (existing videos kept, not removable)
- [x] Read-only Mux check: 3 non-test hosted videos linked nowhere (origin unknown)
- [x] D2 server cleanup of removed review/timeline photos — built and verified end-to-end (processing OFF, unscheduled)
- [x] Review video (Mux) — COMPLETE (2026-10-13): Phases 1–4 delivered and verified, final acceptance smoke test passed. Setting stays OFF; turning it on for everyone is a separate owner decision. Plan .lovable/plan/review-video-mux-final-plan-2026-10-11.md; evidence docs/verification/review-video-phase-1.md, -phase-2.md, -phase-3.md, -phase-4-checklist.md
  - [x] Phase 1 server foundation: applied (docs/verification/review-video-phase-1.md)
  - [x] Phase 1 close-out: strict one-hour rule (broken-video exception removed), 39/39 database tests, outage check
  - [x] Phase 1 concurrency races — closed: functional behaviour passed; true overlap unverified (SQL Editor runs one query at a time)
  - [x] Phase 1 complete (2026-10-12)
  - [x] Phase 2 composers (create/edit, review + timeline) — built behind "Review videos" setting (OFF); unit 1026/1026 suite + 8/8 rolled-back DB tests (docs/verification/review-video-phase-2.md)
  - [x] Phase 2 browser checks of the four modes — done by the owner's signed-in Phase 4 session (review create/edit, timeline create/edit; docs/verification/review-video-phase-4-checklist.md)
  - [ ] Phase 2 public activation — owner decision only: flip `reviews.video_enabled` ON when ready (all verification is complete)
  - [x] Phase 3 shared player + display — built; 1,060 app tests; browser/signed-in checks moved to Phase 4 (docs/verification/review-video-phase-3.md)
  - [x] Phase 3 complete (2026-10-13); real playback checks carried into Phase 4
  - [x] Phase 4 prep: one video manager per entity page; explicit unknown-length rule for review videos; test files; checklist (docs/verification/review-video-phase-4-checklist.md)
  - [x] Phase 4 Block 1 preflight passed (connected = Linda Williams, outsider = Anitha Sr)
  - [x] Phase 4 Block 2 composers passed (2 items untested, update-video autoplay carried to Block 4)
  - [x] Phase 4 complete (2026-10-13, condensed final session; all 7 checks passed; accepted-untested items listed in the checklist). Review videos OFF
  - [x] Final acceptance smoke test passed (2026-10-13 12:33 UTC): suite 1066/3 skipped, typecheck and build clean, setting OFF in DB, owner confirmed home feed, entity-page media and post video all normal
  - [ ] Separate decision: Phase 1 overlap unverified
  - [ ] Later decision: posts' unknown-length gap (NaN passes the 60 s check)
  - [ ] Later product decision: Circle reviews are author-only today (no Circle read rule)
- [ ] Mux asset cleanup (abandoned /create uploads, removed/deleted videos, historical unlinked assets)
  - [x] Phase 1 pure read-only audit — complete; manual Mux deletions explain historical drift.
  - [ ] Phase 2A new-upload correlation metadata implemented/deployed; tests pass; real signed-in provider round-trip blocked. See docs/verification/mux-cleanup-phase-2.md.
  - [ ] Phase 2B classifier implemented/deployed; tests pass; fresh Mux inventory blocked by absent authenticated admin session. Database-only fresh report recorded; awaiting owner review, no historical mutations.
  - [ ] Phase 3 deletion queue, durable attachment/deletion barrier and pg_cron worker — not authorized; waits for owner review.
  - [ ] Historical/live deletion activation — separate owner approval; four historical candidates protected.
- [ ] Later: private / Circle review video playback (signed Mux playback)
- [x] 3D — cutover of entry points: complete and verified by the owner's signed-in ON/OFF test (all 8 checklist steps passed: write from home and entity page, text-only and photo-removal edits, add/edit timeline update, read-only viewer, `?compose=update` owner vs non-owner, mid-draft switch-off, inline undo/delete, popup restored when OFF). Switch left ON. Evidence: docs/verification/review-composer-3d.md
- [ ] 3E — remove the legacy popup, the rollout switch and `?compose=update` compatibility: DEFERRED until the next round of new-review-page changes is stable. Until then the legacy popup form (`ReviewForm`) and the legacy inline timeline form in `ReviewTimelineViewer` are FROZEN — rollback path only; no new features or product changes there; all review/timeline work targets the new page composer only; the switch stays available for emergency rollback

## Post and Review video: closing the gaps (approved 2026-10-14)
- [x] Ready-before-publish UX implementation (2026-10-14): Post + new Review/Timeline create/edit gates, truthful stages, processed preview, successful-save refresh and duplicate-save safeguards. Automated suite: 1092 passed, 3 skipped. Evidence: docs/verification/composer-video-readiness.md. No real uploads or setting changes; Phase 3 not started.
- [ ] Ready-before-publish authenticated real-Mux acceptance: separately authorized upload/publish/playback check required; unavailable in this environment (`external_unmanaged`).
- [x] Phase 1: shared "Video processing" / "Video unavailable" tiles for posts, reviews, updates
- [x] Phase 2: post server rules (+ read-only old-posts report) — 31/31 rolled-back DB tests (docs/verification/post-video-phase-2.md)
- [x] Phase 3: post linking in one save (/create unchanged) — 8/8 Phase 3 + 31/31 Phase 2 rerun DB tests; simultaneous races unverified (docs/verification/post-video-phase-3.md)
- [ ] Phase 4: stable post video IDs
  - [x] Step 1 read-only audit (approved)
  - [x] Step 2 server side complete (2026-10-15): migration live and validated (164 Posts unchanged, historical data preserved, no backfill); Phase 4 DB suite 29/29; Phase 3 regression 8/8; Phase 2 production-safe suite 27 passed / 0 failed / 7 agreed blocked; both Edge Functions deployed (direct mapping inserts retired, server catch-up only); owner smoke test passed (stable video media ID survived photo removal; mapping media_id matched; final status patched/Mux ready; playback verified); app suite 1,097 passed; typecheck clean; Phase 3 compatibility note corrected
  - [x] Step 3: stable-identity app/UI work implemented — mediaKey/findByMediaKey helper; composer clientKey (UI-only, never persisted) keys tiles/preview registries; server-ID adoption via reconcileComposerMedia without remount; lightbox keyed path (initialMediaKey) with close-on-disappear and legacy numeric path unchanged; resume/handoff by media ID; 1102 tests passed, 3 skipped, tsgo clean. Remaining: focused manual QA, then Phase 4 close-out
  - [x] Fix 1: one shared Post display order (video first) for feed + lightbox; lightbox reveal on no-op seek and 2.5s non-playing safety reveal. Awaiting manual QA
  - [x] Fix 2: loading budget for managed feed videos (max 2 attached: handoff pin > active > grace > nearest preload; poster-only teardown with position snapshot). Suite 1111 passed / 3 skipped, typecheck clean. Awaiting combined Fix 1 + Fix 2 manual QA; signed-in network measurement still to do (preview sign-in unavailable here)
  - [x] Fix 3: composer upload handshake optimization (see below)
  - [ ] Step 4: view-tracking groundwork (only if Step 1 showed it needed)
  - [ ] Step 5: owner close-out check (edit post, remove photo, confirm right video plays and stays linked)
- [x] Phase 5: review + timeline-update view counts — verified via Phase 6 owner QA (docs/verification/review-video-phase-5.md)
- [x] Phase 6: final video-program verification — COMPLETE (2026-10-17): automation, standalone typecheck/build and owner QA batches A/B/C passed; accepted limitations recorded in docs/verification/phase-6-e2e-closeout.md. Production Review videos OFF.
- [x] POST & REVIEW VIDEO PROGRAM — COMPLETE (2026-10-17). Next items (Review rollout, 3E cleanup, questionnaire/timeline) not started.
- Deferred: admin stuck/failed post video count
- [ ] Payments: collect customer payments — blocked: built-in payments need Lovable Cloud; project uses an external Supabase

## Fix 1 record correction + Fix 1/2 follow-up
- Correction: the original Fix 1 commit missed removing the lightbox 720p/rendition URL options; removed now (lightbox uses the canonical feed URL).
- [x] Seekable-aware once-only handoff seek; already-reached targets complete immediately; explicit pause/scrub only override intent.
- [x] Upcoming preload preempts passed grace within the 2-slot cap; direction hysteresis; cold-mount prompt activation; poster instead of loader on budget standby.
- [ ] Combined Fix 1 + Fix 2 manual QA (user).
- [x] Fix 3 composer upload (Posts only): poster off critical path, abortable PUT, late poster scoped to active attempt — automated tests pass; real-upload manual QA pending.

## Fix 3 follow-up — 100% → preview gap (Posts composer)
- [x] Timing marks per upload attempt (`[post-video-timing]` in browser console, verbose level)
- [x] Video tile + local preview appears right after checks; enriched in place by (clientKey, attemptId)
- [x] Truthful labels: Uploading X% → Upload sent — finishing… → Processing → Ready
- [x] Remove at any stage cancels that attempt; late results ignored; slot counted once
- [ ] Real upload timing breakdown + replace check — waiting on user's manual QA

## Mux cleanup Phase 3
- [x] Review package prepared (docs/verification/mux-cleanup-phase-3.md) — not applied
- [ ] Owner review → apply migration → run DB tests (blocked on approval)
- [ ] Cron + 48–72h dry-run observation (separate approval)
- [ ] Live deletion worker (separate future package)

- [ ] Phase 3: fix dry-run worker lock order (asset advisory lock before candidate row lock), add lock-order DB test, then apply migration + run 21+ DB checks
- [ ] Phase 3: protect historical soft-deleted Post purges (protected_ambiguous, not pending_grace) + DB tests T14/T15

## Mux cleanup admin dashboard
- [x] Draft SQL v2 + run-detail lookup + rollback (not applied)
- [x] Mux Videos sub-tab UI (shows "not installed" until SQL applied)
- [x] Verification procedure written (not run)
- [x] Apply SQL + run checks
- [ ] Owner signed-in screen check

## Mux cleanup — operational dashboard polish (approved scope)
- [x] Telemetry: `mux_cleanup_live_runs` table + start/finish RPCs (service_role only) + admin read RPCs
- [x] Cron-health fix (ChatGPT): `admin_mux_live_status` overdue/last-run based ONLY on `trigger_source='cron'` rows; admin runs never mask cron overdue
- [x] Worker: record start/finish telemetry for every invocation incl. paused runs; server-derived trigger_source; finite error_category
- [x] UI: compact Automatic Mux cleanup panel (orange healthy states), live worker first in Automation health, abnormal counts highlighted only when non-zero, Sweep/Dry Run/Inventory demoted to diagnostics, admin Run now via same worker path
- [ ] Verify: first real cron telemetry row appears after the next :50 run; owner checks ON/OFF/Run now in the dashboard

## Phase 12B (complete)
- [x] Prepare complete executable Phase 12B SQL with 330 canonical definitions for approval; shared database untouched.
- [x] Local PostgreSQL: 79 PASS / 0 FAIL / 0 SKIP; loaded vocabulary parity across 15 types; focused Vitest 9 passed; full Vitest 1,493 passed / 3 skipped. Evidence: docs/phase12b/verification.md.
- [x] Applied to shared database; 330 definitions hash-identical to reviewed file; private schema/helpers denied to API roles; live guest RPC matches independent counts on 8 entities.
- [x] Composer: required recommendation (review + Timeline "Would you recommend it now?"), Auto button removed; historical edits never re-prompted
- [x] Database: every new review/update needs explicit Yes/Maybe/No (same v1 envelope reader, no role bypass); rollback-only verification 35/35 PASS
- [x] decisionSignalService + useEntityDecisionSignals (viewer-keyed); invalidation on review/Timeline/visibility changes, follow/unfollow, account switch/logout.
- [x] Full Vitest 1,497 passed / 3 skipped; automatic build OK. Signed-in Circle check against live API not run (no test session).

## Phase 12C (development acceptance complete; release gates retained — see docs/phase12c/verification-report.md)
- [x] Read-only parity (6 entities) + latency/payload; mocked cache harness 6/6; local PG17 79/79 + parity
- [x] User-provided real-browser evidence: RS 4.3/3, Hana 2.7/3, Anitha empty/0, Guest null; Community 3.6/7 consistent; viewer keys/zero other partitions and settled logout. Authenticated blocker closed; not evidence of live races or mutation freshness.
- [ ] Scale latency measurement (no large fixture; non-blocking for Phase 13 development, required before wider launch)
- [x] Development-only read-only diagnostic harness, dynamic slug lookup, real hook/session and viewer/cache telemetry; gate unit/production-transform checks and real guest browser refresh PASS (docs/phase12c/diagnostic-harness.md).
- [x] User accessed controlled development diagnostics, evidenced by four screenshots; hosted dev URL still not verified and strict production gate unchanged.
- [x] Phase 12C scoped development acceptance: GO for Phase 13 development only; no Phase 13 implementation started. Preserve prior local and live evidence classifications.
- [ ] Release gate: live same-runtime account switch, delayed-response isolation and authorized follow/unfollow/mutation freshness — awaits safe authorized browser sequences; no production-visible test reviews.
- [ ] Release gate: deployed-stack lifecycle evidence in isolated safe environment and full production artifact diagnostic-exclusion check — no shared mutation fixture/full release artifact available in this verification.
- [x] Legacy privacy defect fixed 2026-12-04: get_overall_rating(uuid) dropped with RESTRICT after zero-dependency recheck; anon call now 404; live stats and decision signals verified.

## Phase 13 Step 2A — explicit recommendation rows only
- [x] Replace displayed Circle Certified with explicit Circle/Community rows; retain existing slim bars, tooltips, guest signup/analytics, rating metrics and Repurchase placeholder.
- [x] Verification: 18 focused tests; full suite 1,515 passed / 3 skipped; automatic build OK; real guest Isha/Cosmix desktop/mobile and hover/tap/auto-dismiss tooltip checks passed. See docs/phase13/step2a-verification.md.
- [x] Live signed-in sparse/eligible states, logout and account-switch browser verification — blocked by unavailable authorized user-managed Supabase session. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- Step 2B not started; Phase 12C release gates above remain open.

## Phase 13 Step 2A — focused sparse-state visual polish
- [x] Restore muted ghost tracks and per-row subcaptions; preserve guest, empty Circle, eligible including 0%, loading/error and tooltip behavior; remove the standalone shared sentence.
- [x] Verify focused regression tests (10) and full suite (1,517 passed / 3 skipped); inspect live guest Isha desktop/mobile screenshots, no overflow or page errors.
- [x] Genuine signed-in Circle sparse/empty/eligible browser checks — blocked by unavailable authorized user-managed Supabase session; automated evidence is not live authenticated verification. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- Moved to Backlog (deferred from Phase 13) at closeout.
- Step 2B remains unstarted; no calculation, RPC, threshold or rating-metric changes.

## Phase 13 Step 2B — repeat intent row
- [x] Replace the hardcoded Repurchase Rate placeholder with Community repeat intent from the already-mounted decision hook; type-specific wording from the canonical reader phrases; hidden for course/inapplicable; ghost bar when insufficient; real 0% kept; independent skeleton while the entity type resolves.
- [x] Verification: 30 focused tests; full suite 1,547 passed / 3 skipped; build OK; guest browser checks on Isha (place), Cosmix (brand), a product and a movie at 1280 and 393 wide. See docs/phase13/step2b-verification.md.
- Moved to Backlog (deferred from Phase 13) at closeout.
- [x] Genuine signed-in browser check of the row — blocked by unavailable authorized user-managed Supabase session. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- Category attributes not started; mobile Rating Evolution wrapping polish still deferred.

## Phase 13 Step 3A — What Reviewers Mention
- [x] Share the unchanged decision query in Overview; canonical-only community groups, server ordering/flags, desktop 3/2/3/3 and mobile six-tag diversity, passive accessible counts and expansion keyed by entity/viewer.
- [x] Verification: 16 new + 40 metric tests; full suite 1,563 passed / 3 skipped; automatic build OK; live guest sparse pages and eligible place/food fixtures desktop/mobile/light/dark, one decision RPC per navigation. See docs/phase13/step3a-verification.md; expected asynchronous insertion shift measured, not zero-jank.
- [x] Genuine authenticated browser acceptance — blocked by unavailable authorized user-managed Supabase session. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- Composer internal whitespace is not collapsed by current NFC + trim normalization; separate follow-up, no composer changes in this step.

## Phase 13 Step 3B — recurring custom phrases
- [x] Draft `docs/phase13/step3b-migration.sql`: custom `liked`/`could_be_better`/`best_for` aggregation, shared normalization, full SHA-256 ids, `source`, blocklist with append-only history, fail-closed admin RPCs.
- [x] Isolated verification: Phase 12B 79/79 before and after (one intended expectation change), Step 3B 91/91, production vs local parity 49/49 entities, 47/49 unchanged apart from custom tags (2 respondent-only changes). See docs/phase13/step3b-verification.md.
- [x] Applied to the live database 2026-12-11 (baseline re-checked, rollback script rehearsed); installed definitions equal the tested ones; live output 49/49 equal to the tested output; Kapoor's Cafe shows "Quite place" 3, "pricey" 2, "party" 2; guest desktop/phone browser check passed; block/unblock verified through the owner path with unchanged respondents. See docs/phase13/step3b-verification.md "Deployment".
- Moved to Backlog (deferred from Phase 13) at closeout.
- Moved to Backlog (deferred from Phase 13) at closeout.
- Moved to Backlog (deferred from Phase 13) at closeout.
- [x] Step 3B close-out (2026-12-11): phone selection shows up to two reviewer-typed phrases among six (group leaders kept, one per group); "Show 1 more mention" grammar; 127 entity-v4 tests pass; preview guest desktop/phone checked.
- Moved to Backlog (deferred from Phase 13) at closeout.
- [x] Signed-in Overview/Circle — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).** Admin block/unblock by a real admin moved to the Backlog.
- [x] Step 3C category-aware suggestions closed for development 2026-12-15 (Step 3C.4); manual persistence checks stay open in the 3C sections. Restaurant dish capture is deferred, not part of Phase 13.
- No admin screen for phrase blocks yet; RPC only.

## Phase 13 Step 3B.1 — typed food descriptors
- [x] Draft `docs/phase13/step3b1-migration.sql` (constraint, admin field list, three edits in `aggregate_scope`) plus two-part non-destructive rollback.
- [x] Isolated verification: 12B 79/79, 3B 91/91, 3B.1 47/47, non-food parity 48/48 real + 16/16 synthetic, rollback rehearsed with and without block records. See docs/phase13/step3b1-verification.md.
- [x] Applied to the live database 2026-12-11 (`20261211090032_…`): installed definitions equal the tested ones; guest output 49/49 identical before/after; blocks/history preserved; food-field takedown checked through the owner path; 3 frontend fixture tests added.
- Moved to Backlog (deferred from Phase 13) at closeout.
- [x] Owner closed Step 3B.1 (2026-12-13).

## Phase 13 Step 3C.1 — subtype-aware suggestions (dining first)
- [x] Checkpoint A — classification foundation (type inventory, profile families, resolver; nothing activated; 75 tests; live read-only run). See docs/phase13/step3c1-checkpoint-a.md.
- [x] Checkpoint B prepared — five dining tags registered in the app (not offered), additive SQL with conflict guards and targeted rollback drafted and verified in isolation. See docs/phase13/step3c1-checkpoint-b.md.
- [x] Owner approved exact SQL; applied unchanged 2026-12-13; live 335-definition checksum matches app, five rows verified.
- [x] Checkpoint C implementation — dining-only subsets, subject metadata through local mouse/keyboard, external/quick-add and direct/edit loaders; five save/reopen/edit tests, isolated desktop/mobile browser, 11 aggregation assertions and full regression suite (1,673 passed / 3 skipped) passed. See docs/phase13/step3c1-checkpoint-c.md.
- [x] Checkpoint C real signed-in acceptance — owner checks search/external quick-add, direct/entity-page entry and historical edit; external Supabase cannot mint a sandbox session. No live fixture reviews were created. — **Accepted 2026-12-21: owner manual signed-in verification (Phase 13 closeout).**
- Moved to Backlog (deferred from Phase 13) at closeout.

## Privacy & Visibility Remediation (2026-12-31; Step 4 paused, Review Hub UI unpublished)

Order agreed with the owner: privacy fixes → entity-only search → retire `circle_only` (app + policies) → combined Step 2–3 sign-off (C2 enum replacement formally deferred, non-blocking) → Step 4.

### Task 1 — privacy fixes (built, deployed and verified 2026-12-31)
- [x] `generate-ai-summary`, `generate-entity-ai-summary`, `extract-product-relationships`, `backfill-review-embeddings`: admin-or-backend caller check before anything is read (`_shared/callerAuth.ts`), and published + Public reviews only.
- [x] `calculate-lifestyle-similarity`: review counts and categories use published + Public reviews only.
- [x] `smart-assistant`: other people's reviews (text fallback, category fallback, shared interests, similar-user outcomes) are published + Public only; the caller's own history/interests reads unchanged.
- [x] `generate-embeddings`: a saved review is checked (published + Public) before its text is sent to the provider.
- [x] Migration: `match_reviews` / `search_all_content` filter Public + published, memories fail closed without an owner, deactivated profiles excluded, empty search path with qualified objects, backend-only execution; embedding trigger skips ineligible reviews and ignores the cooldown when a review becomes eligible; `reviews_zz_embedding_visibility_guard` clears the embedding on any non-Public or unpublished review; 4 existing Private-review embeddings cleared (review dates untouched).
- [x] Left unchanged by decision: `track-media-view`, `cleanup-orphan-media`, `cleanup-orphan-media-execute` (cleanup must keep seeing Private reviews).
- [x] Test `src/services/__tests__/reviewPrivacyServerReads.test.ts`.
- [ ] Signed-in checks the owner must run: an admin can still generate summaries / run relationship extraction from the admin screens; the assistant still answers from Public reviews.

Findings from Task 1 resolved in A4 (Task 1b):
- [x] `generate-embeddings` is backend-only, with signed database requests and caller authorization.
- [x] `calculate-lifestyle-similarity` restricts requests to self, admin or backend.
- [x] Entity summaries and relationship contributions are invalidated with review changes; the obsolete deleted-review relationship was removed.
- `match_reviews` never worked before this fix (vector operator not found), so the assistant's semantic review search starts working now, on Public reviews only.

### Task 1b — A4: authorization & derived-data lifecycle (built, deployed and automatically verified 2026-12-31; signed-in verification pending for D)
- [x] Embedding worker backend-only: service key, or a short-lived signature made inside the database from a Vault key (the key never leaves the database). All four callers kept: assistant, backfill, memory updater (now calls with the service key), database triggers.
- [x] Lifestyle similarity: self, admin or backend only (`requireSelfAdminOrService`).
- [x] Derived-data lifecycle: review edit / Private / unpublish / delete and timeline-update edit / delete invalidate the review AI summary, entity AI summary, relationship contributions, embedding and cached similarity inside the review change (all-or-nothing, three retries on lock conflicts, no retry queue). Adding a timeline update clears nothing.
- [x] Relationships: sources recorded per review, fields recomputed by the table guard, read gate for app users, `search_all_content` and backend readers (`eligible_product_relationships`); missing provenance fails closed.
- [x] Late jobs: `store_review_ai_summary`, `store_entity_ai_summary`, `store_review_embedding`, `add_relationship_source`.
- [x] One-time cleanup: the one relationship whose only source review was deleted is removed; the valid one remains.
- [x] Tests: `src/services/__tests__/derivedDataAuthorization.test.ts`; 16 database checks run in a cancelled transaction; live signed-out and signed-request checks.
- [ ] Owner's signed-in checks (batched with Task 1): admin summary generation and relationship extraction, the assistant, a Public → Private → Public switch on a disposable review, own-account similarity is not refused.
- Not verified live: a signed-in ordinary user and an admin calling the two services (no session available from the build environment); the service-key callers are covered by code checks only.
- Journey quote finding: resolved in Task 1c.
- Open finding (not built): the similarity save has never worked (missing column `calculation_metadata`), so no score was ever stored; if repaired it must save through a fenced routine.
- Open finding (not built): the assistant's relationship lookup queries columns that do not exist, so it has never returned anything.
- Deferred by the owner: see "Deferred from the privacy work" below.

### Task 1c — A4 closeout: Journey quote protection (built, deployed and verified 2026-12-31)
- [x] Table guard on `user_entity_journeys`: a quote exists only with a published, Public source review by the same user; otherwise the link and quote are dropped on save.
- [x] Public review edited (or its timeline update edited/deleted): quote cleared, link kept. Private / unpublished / deleted: quote cleared and link removed, rest of the Journey kept. Runs inside the review change (same all-or-nothing step as Task 1b). Source link is now `ON DELETE SET NULL`.
- [x] Other signed-in people see a Journey only while its source review is published and Public (was: every Journey); owners still see their own. Backend readers use `eligible_user_entity_journeys` (digest, smart notifications, personalized transitions, similarity); the digest no longer reads the quote.
- [x] Late jobs: extraction saves Journeys only through `add_journey_from_review` (review must be Public, published and unchanged; backend-only).
- [x] Tests: `src/services/__tests__/journeyQuoteProtection.test.ts`; 11 database checks on a real review in a cancelled transaction (0 Journey rows before and after).
- Not verified live: a signed-in user reading another person's Journey (no session from the build environment; the table is empty).
- Note: `user_entity_journeys` now has two SELECT policies for signed-in users (performance advisory only; merge in a later migration).

### Task 2 — Milestone B: entity-only search on `/review` (built, deployed and verified 2026-12-31; unpublished frontend)
- [x] `unified-search-v2` honours `type: 'entities'` (people and reviews never queried); any other value keeps the full search.
- [x] `useEnhancedRealtimeSearch` takes `scope: 'all' | 'entities'`: entities scope sends `type: 'entities'` on both tiers, skips the hashtag lookup, drops any people/reviews in a response, and uses its own cache keys (`scope:entities|…`) in memory and in `cg_search_cache_v1`, so older saved entries can't reach it.
- [x] `UnifiedEntitySelector` opts in only in `mode="subject"`; Explore, Search, Quick Search, `EnhancedSearchInput`, post creation and the post tag modal are unchanged.
- [x] Tests: `src/hooks/__tests__/enhancedSearchScope.test.tsx`; live response compared in both modes (same entities and external results, 0 people / 0 reviews in entities mode).
- [ ] Owner's signed-in check (batched): on `/review`, search, pick a local entity and an external one, add a missing entity, restore `?q=`; in post creation, tagging and @mentions still work.

### Deferred from the privacy work (documented, not built — each needs its own approval)
- Lifestyle similarity never saves a score (writes a missing column `calculation_metadata`); if repaired, save through a version-checked routine.
- The assistant's product relationship lookup queries columns that do not exist, so it never returns anything.
- `get-personalized-transitions` selects a `category` column that does not exist on Journeys, so its Journey read always fails and it falls back to relationships.
- Entity AI summaries are cleared when a contributing review changes and stay empty until an admin regenerates them; no automatic regeneration.
- Read-only, categorized inventory of the 442 older database warnings (separate Database Security & Maintenance Audit).
- `user_entity_journeys`: merge the two signed-in SELECT policies; decide whether the unused client INSERT policy should stay.
- Generic star icons in `ReviewResultItem.tsx` (should be Connected Rings); persistent drafts; Timeline Update form redesign.

### Task 3 — C1: retire `circle_only` in the app and policies (implemented and automatically verified 2026-12-31; signed-in checks pending for D)
- [x] Rechecked all four tables before changes: `reviews` 0/98, `posts` 0/176, `reviews_backup` 0/39, `recommendations_backup` 0/14 obsolete values. Migration repeats the zero-row guard before dropping policies. No records or backups removed.
- [x] Removed the two obsolete follower-access policies on `post_entities` and `post_user_mentions`; existing Public and owner-only Private policies remain unchanged. Enum and generated database types remain Public/Private/Circle Only until C2.
- [x] Removed obsolete branches, handwritten type members and inaccurate visibility comments from active application code, including the Hub's Circle Only badge. Circles social features, following, trust, Circle Certified and recommendation logic untouched.
- [x] Added a strict Public/Private boundary parser for review reads (unknown values are rejected, never promoted to Public), with tests. Updated the refresh-event test fixture to include the required visibility returned by the database.
- [x] Targeted tests: 43 passed across 6 files. Full suite: 167 files, 2,129 passed, 3 skipped. Latest platform build/typecheck: OK. Production Vite build: passed (existing large-bundle warning; no unrelated optimization).
- [x] Live signed-out access: 35 Public tagged-entity rows returned, 0 Private tagged-entity rows. Mention read succeeds with 0 rows (the table has no mentions, so this is not a populated Private-mention test). Both remaining Public/Private access rules inspected unchanged; RLS still enabled. Final table counts unchanged and zero obsolete values; 0 obsolete policies. No generated-type change.
- [ ] Owner's signed-in verification (batch D): Public and Private authoring/editing, Hub Private badge, private Experience tags and mentions visible only to owner, global Circle/follow/trust functionality unchanged. The user-managed Supabase project does not provide a minted preview session.

### Task 4 — C2: enum retirement FORMALLY DEFERRED (not blocking D or Step 4)
- [x] C1 dependency audit; proposal saved in `.lovable/reviews/c2-visibility-enum.sql`, review in `.lovable/reviews/c2-visibility-enum.md`. Added mandatory before/after metadata guards (RLS, all policies, views, enum/function ownership and ACL grantors, safety settings, defaults, constraints, indexes, trigger order, schedules). Strengthened draft not yet rehearsed.
- [x] Owner approved rehearsal ONLY (2026-12-31). First attempt cancelled during review index rebuilding: 61 MB required, `maintenance_work_mem` 32 MB. It used exception cancellation, not the requested literal ROLLBACK; not an accepted rehearsal. No database migration committed. Post-conversion runtime tests did not run.
- [x] Independent post-attempt verification: original enum/OID, 2276-entry metadata fingerprint, all four table counts/fingerprints/timestamps and derived-data counts unchanged. Statistics snapshot changed 350 → 351 rows during ordinary hourly refreshes; schedule/definition/permissions unchanged. Full evidence and limitation in the C2 review.
- [x] Revised draft SQL/PLpgSQL syntax passed; existing targeted privacy/authorization/Journey/search/authoring regressions: 6 files, 54 passed. Not live C2 converted-schema runtime validation.
- [ ] Obtain a documented no-independent-commit, single-connection executor; run complete literal `BEGIN ... ROLLBACK` rehearsal with runtime assertions. `.lovable/reviews/c2-visibility-rehearsal.sql` is a draft, not a finished test. Resolve/rehearse index memory requirement without permanent setting/index changes or unrelated fixes.
- [ ] Confirm recent recoverable backup/PITR window in Supabase Database → Backups (not observable with current tools; active WAL archiving alone is not proof). Disclose any SQL changes, pass privacy/lifecycle/access/creation/edit/deletion/runtime and post-rollback checks, then request separate FINAL approval.
- [ ] Only after final approval: transactional enum replacement; regenerate schema types through migration tool; compatibility/access/privacy/search/full regression/production-build checks. No CASCADE, record/backup deletion, historical migration rewriting, Timeline Update changes or Circles changes. No further C2 rehearsals, migrations, memory settings or infrastructure upgrades approved. Review Hub unpublished; C2 does not block D or Step 4.

### Task 5 — D: consolidated verification and closeout (C2 non-blocking)
- [x] Owner reports completed manual privacy, Review Hub, entity-only search, navigation and Public/Private checks; no new failures except AI. Non-admin one-hour edit window passed; admin override preserved. Reuse existing automated evidence.
- [ ] AI compatibility upgrade and owner AI recheck remain for D. Step 4 stays paused until D is accepted; C2 is not a dependency. Do not publish automatically.

### Focused Gemini compatibility upgrade (implemented/deployed 2027-01-02; provider limits and owner AI recheck outstanding)
- [x] Shared `_shared/aiModels.ts`, feature settings and endpoint helper across all 11 affected functions. Removed active 1.5/2.0/2.5 references; `GEMINI_GROUNDED_MODEL` retained and retired overrides cannot undo the upgrade. Existing secret names/values, OpenAI fallback, embeddings and A3/A4 guards unchanged. No database changes.
- [x] Direct synthetic checks: both Gemini keys list the requested model. Primary `GEMINI_API_KEY` generation returns HTTP 402 / RESOURCE_EXHAUSTED (billing-related); `OPENAI_API_KEY` fallback returns HTTP 429 / credit_balance_exhausted. V2 key passes text, JSON, structured schema + seed, legacy parameters and real public URL retrieval. V2 Search grounding and combined tools return quota/billing-related 429; grounding not verified. No billing changes or key substitution.
- [x] Original frontend calls confirmed in code; deployed summaries and assistant reached by unauthenticated probes and refuse with 401. No historical application error logs were available to prove the exact original failure; no authorized external Supabase preview session available for signed-in generation/persistence verification.
- [x] Existing URL-analysis suite passed via Deno tool; 77 focused URL/tool/parsing tests and 67 targeted Gemini/privacy/Journey/entity-only tests passed (20 new Gemini tests). Production build passed with existing large-chunk warning; latest automatic typecheck build OK. No unnecessary full-suite rerun.
- [x] All 11 affected functions deployed. Safe provider diagnostics exclude raw error/body text; grounded discovery refuses missing source evidence and keeps internal matches available.
- [ ] Owner checks primary Gemini and OpenAI quota/credit availability; repeat one eligible Public Timeline review summary, one entity dynamic summary and one basic assistant question after access is available. Verify URL analysis with V2; grounded search remains unavailable until its provider allowance is available. No billing activation approved.
- [ ] Owner AI acceptance needed to close D and consider Step 4. C2 remains deferred; Review Hub remains unpublished.
