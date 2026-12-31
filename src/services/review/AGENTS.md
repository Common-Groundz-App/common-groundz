# services/review

- Review page addresses live in `REVIEW_PAGE_PATHS` (writing routes first) and the page decides Hub/write/edit/timeline via `parseWriteRoute`, with `write` a reserved segment; writing addresses are derived from the entity page URL helpers and canonicalized in place, entry points keep ID-based `composerPath`, and `safeOrigin` accepts only the Hub among `/review` paths, so slugs like `edit` can't hit the wrong form and Back never loops.

- Shared chrome (sidebar, logo, account menu, sign out, notification clicks) leaves an open main review form only through `navigationLeaveGuard`, which the form registers with its own `requestLeave` while mounted; the Hub and the form sit in `ReviewShell`, Timeline Update pages use neither. BrowserRouter cannot block navigation, and an opt-in registry keeps every other page's navigation unchanged.

- The Hub's "Your reviews" is its own read (`fetchHubReviews`, session owner must equal the viewer, throws on any failure) cached under `['reviews', 'hub', viewerId]`, and the Hub's already-reviewed check treats a failed `findOwnReviewForEntity` as unknown; this keeps other `fetchUserReviews` callers unchanged, reuses the review-change refresh, and never shows an error as "no reviews" or "not reviewed".

- Service-role edge functions that read other people's reviews (search, AI summaries, relationships, similarity, embeddings, the assistant) filter `status = 'published'` and `visibility = 'public'` in the query, and the admin-only ones call `requireAdminOrService` first; RLS does not apply there, so the query is the only privacy gate. Media cleanup is the exception and must read every review, or Private media looks orphaned.

- Review embeddings exist only on published Public reviews: the `reviews_zz_embedding_visibility_guard` trigger clears them otherwise and must sort after `reviews_00_enforce_edit_window`, which rejects client changes to embedding columns; an earlier guard would block owners from switching a review to Private.

- Anything derived from reviews for shared use (review/entity AI summaries, review embeddings, relationship contributions) is saved only through the version-checked database routines (`store_review_ai_summary`, `store_entity_ai_summary`, `store_review_embedding`, `add_relationship_source`) and removed inside the review change itself by `zzz_reviews_invalidate_derived_data` (all-or-nothing, sorts after the Mux triggers); a late job or a failed cleanup can then never leave content from an edited, Private or deleted review.

- Relationship rows carry their source reviews in `metadata.source_reviews`; the table guard recomputes count, confidence and quote from them, and every reader (RLS policies, `search_all_content`, backend functions via `eligible_product_relationships`) requires all sources published and Public, with missing provenance treated as not eligible; the service role bypasses RLS, so backend code never reads `product_relationships` directly.

- `generate-embeddings` is backend-only: the service role key, or a database request signed with the Vault key and verified by `is_valid_embedding_request`; database callers go through `generate_embedding_async`, so the key never leaves the database and no caller can overwrite another record's embedding. `calculate-lifestyle-similarity` uses `requireSelfAdminOrService`.

- Journeys (`user_entity_journeys`) hold a review quote only under the table's source guard, are written by backend jobs only through `add_journey_from_review`, and are read for other users only through RLS or `eligible_user_entity_journeys`; the service role bypasses RLS, so a raw table read would share a Journey derived from a Private or deleted review.

- Entity-only search is the opt-in `scope: 'entities'` on `useEnhancedRealtimeSearch` (sent as `type` to `unified-search-v2`), used only by the review subject picker, with scope-prefixed cache keys; a separate search service or a client-side filter would either fork ranking or still fetch people and reviews.
