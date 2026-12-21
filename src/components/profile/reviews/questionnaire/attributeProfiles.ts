/**
 * Phase 13 Step 4B — detailed-rating (attribute) catalog and profile resolver.
 *
 * Three separate things, deliberately not merged:
 *  - `ATTRIBUTE_RATINGS`      canonical defaults: what a type prompts when no profile applies.
 *  - `getAttributeCatalog`    every recognised attribute of a type (defaults + profile-only ones).
 *                             Used for hydration, saving, review details and the database vocabulary.
 *  - `getProfileAttributes`   the ordered subset a profile PROMPTS in the review form and SHOWS on
 *                             the Overview. It never decides which saved ratings survive an edit.
 *
 * Every catalog attribute must have a matching database definition before it ships (Food quality
 * and Room comfort were registered in Step 4B.2); `decisionSignals.test.ts` checks the parity.
 */
import { parseEntityTypeAtBoundary, type CanonicalEntityType } from '@/services/entityType';
import { classifyEntity, type ClassifyEntityInput } from './classification/classifyEntity';
import {
  PROFILE_FAMILIES,
  familyAppliesTo,
  isSpecificProfileFamily,
  type SpecificProfileFamilyId,
} from './classification/profileFamilies';
import type { QuestionnaireAttribute } from './registry';

const a = (id: string, label: string): QuestionnaireAttribute => ({ id, label });

/** Canonical defaults. Attribute ids are interpreted in the context of the canonical type. */
export const ATTRIBUTE_RATINGS: Record<CanonicalEntityType, readonly QuestionnaireAttribute[]> = {
  movie: [a('story', 'Story'), a('acting', 'Acting'), a('visuals', 'Visuals'), a('pacing', 'Pacing')],
  tv_show: [a('story', 'Story'), a('acting', 'Acting'), a('visuals', 'Visuals'), a('pacing', 'Pacing')],
  book: [a('writing_style', 'Writing style'), a('depth', 'Depth'), a('pacing', 'Pacing')],
  food: [
    a('taste_flavor', 'Taste & flavor'),
    a('texture', 'Texture'),
    a('freshness', 'Freshness'),
    a('presentation', 'Presentation'),
  ],
  place: [a('atmosphere', 'Atmosphere'), a('cleanliness', 'Cleanliness'), a('service', 'Service')],
  product: [a('quality', 'Quality'), a('effectiveness', 'Effectiveness'), a('ease_of_use', 'Ease of use')],
  app: [a('ease_of_use', 'Ease of use'), a('reliability', 'Reliability'), a('design', 'Design')],
  game: [a('gameplay', 'Gameplay'), a('visuals', 'Visuals'), a('performance', 'Performance')],
  brand: [a('overall_quality', 'Overall quality'), a('customer_support', 'Customer support')],
  service: [a('quality_of_work', 'Quality of work'), a('communication', 'Communication'), a('reliability', 'Reliability')],
  professional: [a('expertise', 'Expertise'), a('communication', 'Communication'), a('professionalism', 'Professionalism')],
  event: [a('organization', 'Organization'), a('atmosphere', 'Atmosphere')],
  experience: [a('organization', 'Organization'), a('atmosphere', 'Atmosphere')],
  course: [a('content_quality', 'Content quality'), a('teaching', 'Teaching'), a('structure', 'Structure')],
  others: [],
};

/**
 * Attributes only a specialised profile prompts. Appended after the canonical defaults in the
 * catalog (so existing database ordinals never move) and never part of a canonical fallback.
 */
export const PROFILE_ONLY_ATTRIBUTES: Partial<Record<CanonicalEntityType, readonly QuestionnaireAttribute[]>> = {
  place: [a('food_quality', 'Food quality'), a('room_comfort', 'Room comfort')],
};

/** Every recognised attribute of a type, canonical defaults first. */
export function getAttributeCatalog(type: CanonicalEntityType): readonly QuestionnaireAttribute[] {
  const extras = PROFILE_ONLY_ATTRIBUTES[type] ?? [];
  return extras.length > 0 ? [...ATTRIBUTE_RATINGS[type], ...extras] : ATTRIBUTE_RATINGS[type];
}

/**
 * Ordered attribute ids per profile. A profile that is absent keeps the canonical defaults of its
 * type (Haircare and Skincare keep the Product dimensions).
 */
export const PROFILE_ATTRIBUTE_IDS: Partial<Record<SpecificProfileFamilyId, readonly string[]>> = {
  dining: ['food_quality', 'service', 'cleanliness', 'atmosphere'],
  lodging: ['room_comfort', 'cleanliness', 'service'],
  outdoors: ['atmosphere', 'cleanliness'],
};

/**
 * The attributes to prompt and to show for this profile and type, in order.
 *
 * Returns `null` when the type is not one of the canonical types (callers keep their own list).
 * Falls back to the canonical defaults when there is no profile, the profile is unknown, inactive,
 * belongs to another canonical type or has no list of its own.
 */
export function getProfileAttributes(
  activeProfile: string | null | undefined,
  entityType: unknown,
): readonly QuestionnaireAttribute[] | null {
  const type = parseEntityTypeAtBoundary(entityType);
  if (!type) return null;
  const defaults = ATTRIBUTE_RATINGS[type];
  if (!isSpecificProfileFamily(activeProfile)) return defaults;
  if (!PROFILE_FAMILIES[activeProfile].active || !familyAppliesTo(activeProfile, type)) return defaults;
  const ids = PROFILE_ATTRIBUTE_IDS[activeProfile];
  if (!ids) return defaults;

  const catalog = getAttributeCatalog(type);
  return ids.map((id) => {
    const attr = catalog.find((candidate) => candidate.id === id);
    if (!attr) throw new Error(`Missing ${activeProfile} attribute: ${type}/${id}`);
    return attr;
  });
}

/** Same resolution for a whole entity, through the shared classification. */
export function getEntityProfileAttributes(entity: ClassifyEntityInput): readonly QuestionnaireAttribute[] | null {
  const classification = classifyEntity(entity);
  return getProfileAttributes(
    classification.isActiveProfile ? classification.questionnaireProfile : null,
    classification.canonicalType,
  );
}
