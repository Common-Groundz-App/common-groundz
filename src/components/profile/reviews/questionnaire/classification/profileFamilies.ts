/**
 * Phase 13 Step 3C.1 — profile family registry.
 *
 * A family is a provider-neutral kind of subject ("dining", "lodging") inside
 * ONE canonical entity type. Families never change the canonical type.
 *
 * `active` is the activation gate: only an active family may select a
 * specialised questionnaire profile. Inactive families still take part in
 * classification, so a hotel with a restaurant is seen as a conflict instead
 * of being treated as a restaurant. A family is switched on only after its tags
 * are registered in the database vocabulary.
 */
import type { CanonicalEntityType } from '@/services/entityType';

export const GENERAL_FAMILY = 'general' as const;

export const PROFILE_FAMILIES = {
  dining: { canonicalType: 'place', label: 'Dining', active: true },
  lodging: { canonicalType: 'place', label: 'Lodging', active: true },
  grooming: { canonicalType: 'place', label: 'Grooming & wellness', active: false },
  fitness: { canonicalType: 'place', label: 'Fitness', active: false },
  culture: { canonicalType: 'place', label: 'Culture', active: false },
  worship: { canonicalType: 'place', label: 'Places of worship', active: false },
  // Parks and gardens only. The id stays `outdoors` so earlier overrides keep working.
  outdoors: { canonicalType: 'place', label: 'Parks & gardens', active: false },
  // Never activated with `outdoors`: kept as its own family so a park that is also a
  // campground or a natural feature is seen as a conflict and stays general.
  nature_camping: { canonicalType: 'place', label: 'Camping & nature', active: false },
  entertainment: { canonicalType: 'place', label: 'Entertainment', active: false },
  retail: { canonicalType: 'place', label: 'Retail', active: false },
  transit: { canonicalType: 'place', label: 'Transit', active: false },
  health: { canonicalType: 'place', label: 'Health care', active: false },
  automotive: { canonicalType: 'place', label: 'Automotive', active: false },
  local_services: { canonicalType: 'place', label: 'Local services', active: false },
  education: { canonicalType: 'place', label: 'Education', active: false },
  civic: { canonicalType: 'place', label: 'Civic', active: false },
  haircare: { canonicalType: 'product', label: 'Haircare', active: true },
  skincare: { canonicalType: 'product', label: 'Skincare', active: true },
} as const satisfies Record<string, { canonicalType: CanonicalEntityType; label: string; active: boolean }>;

export type SpecificProfileFamilyId = keyof typeof PROFILE_FAMILIES;
export type ProfileFamilyId = SpecificProfileFamilyId | typeof GENERAL_FAMILY;

export function isSpecificProfileFamily(value: unknown): value is SpecificProfileFamilyId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PROFILE_FAMILIES, value);
}

/** True only when the family exists AND belongs to this canonical type. */
export function familyAppliesTo(family: SpecificProfileFamilyId, type: CanonicalEntityType): boolean {
  return PROFILE_FAMILIES[family].canonicalType === type;
}

/**
 * Explicit category → family mappings. This is the ONLY place a category is
 * tied to a family; composer code never checks a category itself.
 *
 * - Matching is by `categories.id`, which every way into the review form
 *   already carries, so no caller has to supply a slug.
 * - `slug` and `entityType` record which category the id is expected to be;
 *   the database change that registers a family's tags refuses to run unless
 *   the live category still has that identity.
 * - No inheritance: a parent, sibling or child category is mapped only by
 *   adding its own row here. Personal Hygiene and the broad Beauty &
 *   Personal Care parent are deliberately absent.
 * - A populated `category_id` that is not listed is NOT evidence of anything.
 */
export interface CategoryProfileMapping {
  categoryId: string;
  family: SpecificProfileFamilyId;
  slug: string;
  entityType: CanonicalEntityType;
}

export const CATEGORY_PROFILE_MAPPINGS: readonly CategoryProfileMapping[] = [
  { categoryId: '3b249ad9-3781-40e5-be37-72abce650a4a', family: 'haircare', slug: 'haircare', entityType: 'product' },
  { categoryId: '14ea47ee-08f9-4025-ae04-837d4420f46a', family: 'skincare', slug: 'skincare', entityType: 'product' },
];

export const CATEGORY_PROFILE_FAMILIES: Readonly<Record<string, SpecificProfileFamilyId>> = Object.fromEntries(
  CATEGORY_PROFILE_MAPPINGS.map((m) => [m.categoryId, m.family]),
);
