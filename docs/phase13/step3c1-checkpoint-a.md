# Phase 13 Step 3C.1 — Checkpoint A (classification foundation)

Date: 2026-12-13. Scope: pure TypeScript only. No SQL, no migration, no composer
wiring, no new suggestions, no Places API change, no republish.

## What was added

`src/components/profile/reviews/questionnaire/classification/`

- `providerTypeInventory.ts` — Google Legacy Table 1 (96 types) and Table 2 lists,
  the family each domain type belongs to, neutral types, and a small set of
  Places API (New) identifiers flagged `origin: 'new'`.
- `profileFamilies.ts` — 15 place families (`dining`, `lodging`, `grooming`,
  `fitness`, `culture`, `worship`, `outdoors`, `entertainment`, `retail`,
  `transit`, `health`, `automotive`, `local_services`, `education`, `civic`),
  each with an `active` gate (all `false`), plus the empty explicit
  category → family map.
- `classifyEntity.ts` — the resolver.

Nothing imports the resolver yet; `resolveQuestionnaire` is unchanged.

## Resolution rules

1. Verified admin override — a caller-supplied argument only. It is never read
   from `entities.metadata`, which is not an admin-only store. No verified
   source exists yet, so nothing supplies it.
2. Explicit category mapping and provider primary type. A populated
   `category_id` is not evidence; only ids listed in `CATEGORY_PROFILE_FAMILIES`
   count (none today: live places are `Uncategorized` or null). If both exist
   and disagree → fallback.
3. Provider type list — used only when every non-neutral type is recognised and
   all agree on one family. Mixed families → fallback. Any unrecognised type →
   fallback.
4. Canonical questionnaire.

Families apply only to their own canonical type, so place evidence on a
non-place entity is ignored. The subtype is named by inventory order, never by
the provider's array order. `questionnaireProfile` is the family only when it is
active; otherwise `canonical`.

## Safeguards from review

- Type names: Table 1 was checked in this session against Google's "Place Types
  (Legacy)" page (first half visible) and Google's own client-library list of
  Table 1 (full; it omits `primary_school`, which the page lists). Table 2 was
  entered from prior knowledge of that page and was not re-read in this session;
  every Table 2 type seen in live data (`establishment`, `point_of_interest`,
  `food`, `health`, `landmark`, `locality`, `political`, `place_of_worship`) is
  covered. Corrections
  to the earlier draft table: `hotel`, `resort`, `motel`, `bed_and_breakfast`,
  `guest_house`, `hair_salon`, `barber_shop`, `fitness_center`, `yoga_studio`,
  `sports_complex`, `national_park`, `bistro` are not Legacy types. Legacy uses
  `lodging`, `hair_care`, `gym`. `resort` and `bistro` were dropped. The `new`
  identifiers were NOT verified against the Places API (New) list and must be
  re-checked when that API is adopted; they cannot be returned today.
- Category precedence: see rule 2.
- Vocabulary: untouched in this checkpoint (Checkpoint B).

## Executed results

- New suite `phase13Step3cClassification.test.ts`: 75/75 passed (inventory
  completeness and Legacy/New labelling, all 15 canonical types, malformed
  metadata, conflicts, unknown types, order independence, precedence, no
  metadata override, category id not evidence, existing resolver unchanged).
- Read-only run over the 346 live, non-deleted entities:
  - 243 non-place entities → canonical questionnaire (no evidence).
  - 103 places: 60 dining, 24 no evidence (13 have no stored types), 3 conflicts,
    16 single inactive families (culture 2, entertainment 2, fitness 1, health 1,
    local services 1, lodging 1, outdoors 2, retail 3, worship 3).
  - Conflicts: lodging + spa; restaurant + shopping mall; restaurant + bar +
    night club. All three keep today's questionnaire.
  - Kapoor's Cafe → dining / restaurant.
  - 0 unknown types; no stored primary type on any place.
  - Every entity still resolves to `questionnaireProfile: canonical`.

## Found for Checkpoint C (not changed)

- Direct `/write?entityId` and Edit both load the subject through `loadSubject`,
  which already selects `metadata` and `category_id`.
- Search selection builds the subject from the search result adapter; whether
  external and quick-add results carry `metadata.types` is not yet verified.
- `ComposerSubject.metadata` is typed as address only.
- Edit hydration resolves from the stored entity; it must use the same
  classification as the visible questionnaire.

## Not verified

- No browser check: nothing visible changed.
- Places API (New) identifiers (see above).
