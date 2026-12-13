/**
 * Phase 13 Step 3C.1 — profile family registry.
 *
 * A family is a provider-neutral kind of subject ("dining", "lodging") inside
 * ONE canonical entity type. Families never change the canonical type.
 *
 * `active` is the activation gate: only an active family may select a
 * specialised questionnaire profile. Inactive families still take part in
 * classification, so a hotel with a restaurant is seen as a conflict instead
 * of being treated as a restaurant. Only dining is active after backend vocabulary registration.
 */
import type { CanonicalEntityType } from '@/services/entityType';

export const GENERAL_FAMILY = 'general' as const;

export const PROFILE_FAMILIES = {
  dining: { canonicalType: 'place', label: 'Dining', active: true },
  lodging: { canonicalType: 'place', label: 'Lodging', active: false },
  grooming: { canonicalType: 'place', label: 'Grooming & wellness', active: false },
  fitness: { canonicalType: 'place', label: 'Fitness', active: false },
  culture: { canonicalType: 'place', label: 'Culture', active: false },
  worship: { canonicalType: 'place', label: 'Places of worship', active: false },
  outdoors: { canonicalType: 'place', label: 'Outdoors', active: false },
  entertainment: { canonicalType: 'place', label: 'Entertainment', active: false },
  retail: { canonicalType: 'place', label: 'Retail', active: false },
  transit: { canonicalType: 'place', label: 'Transit', active: false },
  health: { canonicalType: 'place', label: 'Health care', active: false },
  automotive: { canonicalType: 'place', label: 'Automotive', active: false },
  local_services: { canonicalType: 'place', label: 'Local services', active: false },
  education: { canonicalType: 'place', label: 'Education', active: false },
  civic: { canonicalType: 'place', label: 'Civic', active: false },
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
 * Explicit category → family mappings, keyed by `categories.id`.
 * A populated `category_id` is NOT evidence by itself; only an id listed here
 * counts. Empty today: no live category reliably identifies a family.
 */
export const CATEGORY_PROFILE_FAMILIES: Readonly<Record<string, SpecificProfileFamilyId>> = {};
