# Review publishing permission fix (42501)

## Cause
`reviews_01_require_recommendation` (BEFORE INSERT on `public.reviews`) ran `reviews_require_recommendation()` as the
calling role, which has no EXECUTE on `public.resolve_review_recommendation` (postgres only). Every client insert failed
with `42501 permission denied for function resolve_review_recommendation`.

## Change (migration 20261209105107)
`ALTER FUNCTION public.reviews_require_recommendation()` → `SECURITY DEFINER`, `search_path = ''`, EXECUTE revoked from
PUBLIC/anon/authenticated. Body, owner (postgres) and trigger definition unchanged. Nothing else altered.

## Catalog after
- `reviews_require_recommendation`: definer, owner postgres, `search_path=""`, ACL postgres + service_role only.
- `resolve_review_recommendation`: ACL postgres only (unchanged).
- `review_updates_require_recommendation`: invoker, unchanged (calls no helper).
- No other invoker trigger function on `reviews` / `review_updates` calls a restricted helper.

## API checks (public key, non-owner role with the same missing helper privilege; zero rows created)
| Request | Result |
|---|---|
| Insert, explicit yes / maybe / no, public | validator passed; stopped by the next check (unknown subject, 23503) |
| Insert, explicit yes, private | same |
| Insert, no answer / invalid answer / mismatched type | 23514 `recommendation_required` |
| Insert for a real entity with another user's id | rejected by row-level security |
| Direct call to `resolve_review_recommendation` | 42501 |
| Direct call to `reviews_require_recommendation` | not exposed (404) |
| Timeline update insert without sign-in | table permission denied (unchanged) |

## Not verified
A complete signed-in publish, historical edit and Timeline update through the app: this project's backend does not allow
minting a signed-in test session. Pending the owner's retry of the existing draft.
