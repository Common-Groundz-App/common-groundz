# services/review

- Review page addresses live in `REVIEW_PAGE_PATHS` (writing routes first) and the page decides Hub/write/edit/timeline via `parseWriteRoute`, with `write` a reserved segment; writing addresses are derived from the entity page URL helpers and canonicalized in place, entry points keep ID-based `composerPath`, and `safeOrigin` accepts only the Hub among `/review` paths, so slugs like `edit` can't hit the wrong form and Back never loops.
