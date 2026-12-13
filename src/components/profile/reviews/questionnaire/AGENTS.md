# questionnaire

- Subtype-aware review suggestions go through `questionnaire/classification` (`classifyEntity` → profile family → `active` gate); composer code never reads provider types, unknown/mixed evidence falls back to the canonical questionnaire, and overrides are never read from entity metadata, so a provider change or bad data cannot pick a wrong questionnaire.

- Suggested profiles are presentation-only ordered ID subsets over the full vocabulary; new composer context selects the lens and passes it through StepFour, while saved IDs, canonical questionnaire configuration and metadata persistence stay unchanged. This preserves historical selections and frozen attributes.
