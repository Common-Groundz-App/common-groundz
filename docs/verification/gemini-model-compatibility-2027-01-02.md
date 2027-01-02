# Focused Gemini compatibility upgrade — 2027-01-02

## Changes and deployment

Default generation model: `gemini-3.5-flash-lite`. `_shared/aiModels.ts` supplies per-feature selection and a centralized endpoint helper. Existing `GEMINI_GROUNDED_MODEL` remains supported; retired model overrides fall back to the shared default. No secret was created, renamed, replaced, consolidated or deleted. The classifier retains its legacy `GOOGLE_AI_API_KEY` lookup and can use the existing configured primary Gemini key when that legacy setting is absent.

Affected/deployed functions: `generate-ai-summary`, `generate-entity-ai-summary`, `smart-assistant`, `extract-product-relationships`, `update-user-memory`, `search-products`, `classify-search-query`, `enrich-brand-data`, `analyze-entity-url`, `analyze-entity-url-v2`, `search-entity-candidates`.

The eleven functions previously referenced 1.5, 2.0 experimental or 2.5 Flash. Active generation model identifiers now live in the shared module. OpenAI GPT-4o-mini fallback and embedding models/pipeline are unchanged. Existing authorization, published/Public filters and version-checked derived-data saves remain intact. Provider error logging now records only status and approved categories. Grounded discovery rejects a successful HTTP response without actual source metadata; internal matches stay available.

## Live provider checks — synthetic inputs only

| Credential / capability | Observed result |
| --- | --- |
| Primary Gemini model listing | 200; requested model available |
| Primary Gemini text / JSON | 402 `RESOURCE_EXHAUSTED`, billing-related error |
| V2 Gemini model listing | 200; requested model available |
| V2 text and structured JSON | 200; actual text and parsed JSON |
| V2 JSON schema and seed | 200; response matched the synthetic schema |
| V2 existing topK/topP/thinking-budget parameters | 200; text returned |
| V2 URL Context | 200; actual successful retrieval of IANA public documentation (the first example.com probe returned retrieval errors, not a verified success) |
| V2 Google Search grounding | 429 `RESOURCE_EXHAUSTED`, quota/billing-related; no actual grounding metadata verified |
| V2 combined Search + URL Context | 429; combination remains unverified |
| Existing OpenAI GPT-4o-mini fallback | 429 `credit_balance_exhausted` / `insufficient_quota` |

Both Gemini credentials authenticate for model listing. Rotating the primary key alone has not removed its generation restriction. The V2 credential is independently functional for the tested non-search capabilities and has not been substituted for the primary key. These responses do not establish the project's billing plan or general free-tier allowance; no billing/plan change was attempted.

## Failure diagnosis and application boundary

The original frontend summary invocations are present and name the expected functions. Deployed summary/assistant endpoints were reached with synthetic, unauthenticated requests and returned 401; authorization remains enforced. No authorized external Supabase preview session was available. Historic function/request logs returned no relevant failures, so the exact original signed-in failure cannot be reconstructed.

Current independently confirmed blockers are the primary Gemini billing-related 402 and OpenAI exhausted-credit 429. Real summary fallback code was exercised with mocked providers: Gemini failure attempts GPT-4o-mini once, success returns the fallback summary, and failure of both returns no summary without a retry loop. Authorization/data gates precede provider attempts and were not bypassed. Review summaries still require Timeline updates; entity summaries still require eligible dynamic Public reviews. These are existing rules, not new restrictions.

No real reviews, private content or personal data were sent in compatibility checks, and no summaries or conversations were bulk-generated.

## Verification

- Existing URL-analysis Deno suite: tool reported exit 0.
- Final focused URL parsing, fallback and Amazon/non-Amazon tool configuration: 77 passed, 0 failed.
- Final targeted Gemini configuration/fallback/grounding, privacy, A4 authorization, Journey and entity-only search: 67 passed across six files; 20 new Gemini tests.
- Production build: passed; pre-existing large-chunk warning only.
- Automatic build/typecheck: build OK.
- Full regression suite not repeated to respect the focused cost limit; existing completed evidence retained.

## Remaining owner checks

1. Check the Google project associated with `GEMINI_API_KEY` for the reported generation restriction, and the OpenAI project's exhausted credits. No payment or billing change is authorized by this implementation.
2. Once provider generation is available, as an admin generate one summary for a published Public review with at least one Timeline update. Confirm text saves and remains after refresh.
3. Generate one entity summary where eligible Public dynamic reviews exist; confirm it saves and remains after refresh.
4. As a signed-in user ask one basic non-web assistant question. Confirm a response appears and the conversation can be reopened.
5. Test one URL analysis with V2. Google Search / grounded discovery is still quota-blocked; do not treat it as verified or repeatedly retry until access is available.

No database migration, infrastructure/memory change, UI publishing or Step 4 work. C2 is formally deferred and non-blocking. D waits for owner AI acceptance; the Review Hub remains unpublished.
