# questionnaire

- Subtype-aware review suggestions go through `questionnaire/classification` (`classifyEntity` → profile family → `active` gate); composer code never reads provider types, unknown/mixed evidence falls back to the canonical questionnaire, and overrides are never read from entity metadata, so a provider change or bad data cannot pick a wrong questionnaire.

- Suggested profiles are presentation-only ordered ID subsets over the full vocabulary; new composer context selects the lens and passes it through StepFour, while saved IDs, canonical questionnaire configuration and metadata persistence stay unchanged. This preserves historical selections and frozen attributes.

- A category selects a profile family only through `CATEGORY_PROFILE_MAPPINGS` (matched by category id, with the expected slug/type recorded and verified by that family's vocabulary migration); no inheritance from parent or sibling categories and no category checks in composer code, so a broad or renamed category can never switch on the wrong suggestions.

- Per-profile suggestion subsets live in `PROFILE_SUGGESTION_IDS`; a tag set a profile omits keeps the general list, so a profile can customise any of Highlights, Watch-outs or Best For without new plumbing.

- A provider type that must not select a profile but should still block one (e.g. `campground` beside `park`) stays a domain type in its own inactive family, never neutral; neutral types are dropped before matching, so the mixed place would wrongly get the specialised list.

- Detailed-rating (attribute) lists resolve only through `attributeProfiles.ts`: canonical defaults, full catalog and per-profile ordered subsets are three separate things, and a catalog attribute ships only with its database definition already applied (parity-tested). The profile subset decides what the form prompts and the Overview shows; hydration, saving and review details always use the full catalog, so a profile or classification change can never drop a saved rating.
