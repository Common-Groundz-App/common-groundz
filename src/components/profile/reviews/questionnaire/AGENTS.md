# questionnaire

- Subtype-aware review suggestions go through `questionnaire/classification` (`classifyEntity` → profile family → `active` gate); composer code never reads provider types, unknown/mixed evidence falls back to the canonical questionnaire, and overrides are never read from entity metadata, so a provider change or bad data cannot pick a wrong questionnaire.
