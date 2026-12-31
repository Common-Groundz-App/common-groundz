# services/review

- Review page addresses live in `REVIEW_PAGE_PATHS` (writing routes first) and the page decides Hub/write/edit/timeline via `parseWriteRoute`, with `write` a reserved segment; writing addresses are derived from the entity page URL helpers and canonicalized in place, entry points keep ID-based `composerPath`, and `safeOrigin` accepts only the Hub among `/review` paths, so slugs like `edit` can't hit the wrong form and Back never loops.

- Shared chrome (sidebar, logo, account menu, sign out, notification clicks) leaves an open main review form only through `navigationLeaveGuard`, which the form registers with its own `requestLeave` while mounted; the Hub and the form sit in `ReviewShell`, Timeline Update pages use neither. BrowserRouter cannot block navigation, and an opt-in registry keeps every other page's navigation unchanged.

- The Hub's "Your reviews" is its own read (`fetchHubReviews`, session owner must equal the viewer, throws on any failure) cached under `['reviews', 'hub', viewerId]`, and the Hub's already-reviewed check treats a failed `findOwnReviewForEntity` as unknown; this keeps other `fetchUserReviews` callers unchanged, reuses the review-change refresh, and never shows an error as "no reviews" or "not reviewed".

- Service-role edge functions that read other people's reviews (search, AI summaries, relationships, similarity, embeddings, the assistant) filter `status = 'published'` and `visibility = 'public'` in the query, and the admin-only ones call `requireAdminOrService` first; RLS does not apply there, so the query is the only privacy gate. Media cleanup is the exception and must read every review, or Private media looks orphaned.

- Review embeddings exist only on published Public reviews: the `reviews_zz_embedding_visibility_guard` trigger clears them otherwise and must sort after `reviews_00_enforce_edit_window`, which rejects client changes to embedding columns; an earlier guard would block owners from switching a review to Private.
