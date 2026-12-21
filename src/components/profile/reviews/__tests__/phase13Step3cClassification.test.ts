import { describe, it, expect } from 'vitest';
import { CANONICAL_ENTITY_TYPES } from '@/services/entityType';
import {
  CATEGORY_PROFILE_FAMILIES,
  GOOGLE_LEGACY_TABLE_1,
  GOOGLE_LEGACY_TABLE_2,
  NEUTRAL_PROVIDER_TYPES,
  PROFILE_FAMILIES,
  PROVIDER_TYPE_INVENTORY,
  classifyEntity,
  lookupProviderType,
} from '../questionnaire/classification';
import { resolveQuestionnaire } from '../questionnaire/resolve';
import { QUESTIONNAIRE_REGISTRY } from '../questionnaire/registry';

const LEGACY = new Set<string>([...GOOGLE_LEGACY_TABLE_1, ...GOOGLE_LEGACY_TABLE_2]);
const place = (types: unknown, extra: Record<string, unknown> = {}) =>
  classifyEntity({ type: 'place', metadata: { types, ...extra } });

describe('provider type inventory', () => {
  it('recognises every Legacy Table 1 and Table 2 type as domain or neutral', () => {
    for (const t of LEGACY) expect(lookupProviderType(t).kind, t).not.toBe('unknown');
  });

  it('marks a type legacy exactly when Google Legacy lists it', () => {
    for (const [type, entry] of PROVIDER_TYPE_INVENTORY) {
      expect(LEGACY.has(type), type).toBe(entry.origin === 'legacy');
    }
  });

  it('never lists a type as both neutral and domain, and maps only to known families', () => {
    for (const [type, entry] of PROVIDER_TYPE_INVENTORY) {
      expect(NEUTRAL_PROVIDER_TYPES.has(type), type).toBe(false);
      expect(PROFILE_FAMILIES[entry.family], type).toBeDefined();
    }
  });

  it('normalises case and whitespace, and reports anything else as unknown', () => {
    expect(lookupProviderType('  Restaurant ').kind).toBe('domain');
    expect(lookupProviderType('establishment').kind).toBe('neutral');
    expect(lookupProviderType('space_elevator').kind).toBe('unknown');
  });
});

describe('profile registry (dining activation)', () => {
  it('activates dining, lodging, parks & gardens, haircare and skincare only and maps exactly two categories', () => {
    expect(Object.entries(PROFILE_FAMILIES).filter(([, f]) => f.active).map(([id]) => id).sort()).toEqual(['dining', 'haircare', 'lodging', 'outdoors', 'skincare']);
    expect(CATEGORY_PROFILE_FAMILIES).toEqual({ '3b249ad9-3781-40e5-be37-72abce650a4a': 'haircare', '14ea47ee-08f9-4025-ae04-837d4420f46a': 'skincare' });
  });

  it('ties every family to one of the 15 canonical types', () => {
    for (const f of Object.values(PROFILE_FAMILIES)) expect(CANONICAL_ENTITY_TYPES).toContain(f.canonicalType);
  });
});

describe('classifyEntity — fallbacks across all canonical types', () => {
  it.each(CANONICAL_ENTITY_TYPES)('%s without evidence uses the canonical questionnaire', (type) => {
    const c = classifyEntity({ type });
    expect(c).toMatchObject({
      canonicalType: type,
      profileFamily: 'general',
      source: 'canonical_fallback',
      fallbackReason: 'no_evidence',
      questionnaireProfile: 'canonical',
      isActiveProfile: false,
    });
  });

  it.each(CANONICAL_ENTITY_TYPES.filter((t) => t !== 'place'))(
    '%s ignores place-only evidence, including an override for a place family',
    (type) => {
      const c = classifyEntity({
        type,
        metadata: { types: ['restaurant', 'food'], primaryType: 'restaurant' },
        verifiedProfileOverride: 'dining',
      });
      expect(c.canonicalType).toBe(type);
      expect(c.profileFamily).toBe('general');
      expect(c.evidence.families).toEqual([]);
    },
  );

  it('reports an unparseable type without inventing a canonical one', () => {
    const c = classifyEntity({ type: 'restaurant-ish', metadata: { types: ['restaurant'] } });
    expect(c).toMatchObject({ canonicalType: null, profileFamily: 'general', fallbackReason: 'invalid_canonical_type' });
  });

  it.each([null, undefined, 'x', 7, [], { types: 'restaurant' }, { types: [1, null, {}, ''] }, { types: {} }])(
    'treats malformed metadata %j as no evidence',
    (metadata) => {
      expect(classifyEntity({ type: 'place', metadata })).toMatchObject({
        profileFamily: 'general',
        fallbackReason: 'no_evidence',
      });
    },
  );
});

describe('classifyEntity — provider type lists', () => {
  it('classifies the stored Kapoor’s Cafe types as dining', () => {
    const c = place(['establishment', 'food', 'point_of_interest', 'restaurant']);
    expect(c).toMatchObject({
      profileFamily: 'dining',
      resolvedSubtype: 'restaurant',
      source: 'provider_types',
      fallbackReason: null,
    });
  });

  it('keeps one family for several dining types and names the subtype by inventory order', () => {
    const a = place(['bar', 'cafe', 'meal_takeaway', 'food']);
    const b = place(['food', 'meal_takeaway', 'cafe', 'bar']);
    expect(a).toEqual(b);
    expect(a).toMatchObject({ profileFamily: 'dining', resolvedSubtype: 'cafe' });
  });

  it.each([
    [['lodging', 'restaurant'], ['dining', 'lodging']],
    [['bar', 'night_club'], ['dining', 'entertainment']],
    [['cafe', 'book_store', 'store'], ['dining', 'retail']],
    [['gym', 'spa'], ['fitness', 'grooming']],
    [['restaurant', 'place_of_worship'], ['dining', 'worship']],
  ])('falls back when %j spans several families', (types, families) => {
    const c = place(types);
    expect(c).toMatchObject({ profileFamily: 'general', fallbackReason: 'conflicting_families' });
    expect(c.evidence.families).toEqual(families);
  });

  it('falls back when any type is unrecognised, even beside a clear one', () => {
    const c = place(['restaurant', 'space_elevator']);
    expect(c).toMatchObject({ profileFamily: 'general', fallbackReason: 'unknown_provider_type' });
    expect(c.evidence.unknownProviderTypes).toEqual(['space_elevator']);
  });

  it('treats generic and address types alone as no evidence', () => {
    expect(place(['establishment', 'point_of_interest', 'tourist_attraction', 'locality', 'political'])).toMatchObject({
      profileFamily: 'general',
      fallbackReason: 'no_evidence',
    });
  });

  it('classifies inactive families without activating a profile', () => {
    for (const [types, family] of [
      [['hair_care', 'point_of_interest'], 'grooming'],
      [['museum', 'tourist_attraction'], 'culture'],
      [['hindu_temple', 'place_of_worship'], 'worship'],
      [['campground'], 'nature_camping'],
      [['clothing_store', 'store'], 'retail'],
    ] as const) {
      expect(place(types)).toMatchObject({ profileFamily: family, isActiveProfile: false, questionnaireProfile: 'canonical' });
    }
  });

  it('does not mutate its input', () => {
    const metadata = Object.freeze({ types: Object.freeze(['restaurant', 'lodging']) });
    expect(() => classifyEntity({ type: 'place', metadata })).not.toThrow();
  });
});

describe('classifyEntity — precedence', () => {
  it('lets a provider primary type settle a mixed type list', () => {
    expect(place(['lodging', 'restaurant'], { primaryType: 'hotel' })).toMatchObject({
      profileFamily: 'lodging',
      resolvedSubtype: 'hotel',
      source: 'provider_primary',
    });
    expect(place(['lodging', 'restaurant'], { primary_type: 'restaurant' })).toMatchObject({
      profileFamily: 'dining',
      source: 'provider_primary',
    });
  });

  it('ignores a neutral primary type and falls back on an unknown one', () => {
    expect(place(['restaurant'], { primaryType: 'establishment' })).toMatchObject({
      profileFamily: 'dining',
      source: 'provider_types',
    });
    expect(place(['restaurant'], { primaryType: 'space_elevator' })).toMatchObject({
      profileFamily: 'general',
      fallbackReason: 'unknown_provider_type',
    });
  });

  it('gives a verified override precedence, but only for a real family of this type', () => {
    expect(
      classifyEntity({ type: 'place', metadata: { types: ['lodging', 'restaurant'] }, verifiedProfileOverride: 'dining' }),
    ).toMatchObject({ profileFamily: 'dining', source: 'admin_override' });
    expect(
      classifyEntity({ type: 'place', metadata: { types: ['lodging'] }, verifiedProfileOverride: 'not_a_family' }),
    ).toMatchObject({ profileFamily: 'lodging', source: 'provider_types' });
  });

  it('never reads an override from entity metadata', () => {
    const c = place(['lodging'], { verifiedProfileOverride: 'dining', questionnaire_profile: 'dining', profile: 'dining' });
    expect(c.profileFamily).toBe('lodging');
  });

  it('does not treat a populated category id as evidence', () => {
    const c = classifyEntity({ type: 'place', categoryId: '11111111-1111-4111-8111-111111111111' });
    expect(c).toMatchObject({ profileFamily: 'general', fallbackReason: 'no_evidence' });
  });
});

describe('existing questionnaire is untouched by Checkpoint A', () => {
  it.each(CANONICAL_ENTITY_TYPES)('%s still resolves to its canonical config', (type) => {
    const r = resolveQuestionnaire({ entityId: 'e1', subjectType: type });
    expect(r.mode).toBe('canonical');
    if (r.mode === 'canonical') expect(r.config).toBe(QUESTIONNAIRE_REGISTRY[type]);
  });
});

/* ---------------- Checkpoint B — dining vocabulary (registered, not offered) ---------------- */
import { readFileSync } from 'node:fs';
import { canonicalDefinitions } from '../../../../../scripts/phase12b/registry';
import { CURATED_TAG_VOCABULARIES, findCuratedTag, getSuggestedVocabulary, type CuratedTagSet } from '../questionnaire/vocabularies';
import { addCustomTag } from '../questionnaire/curatedTagInput';
import { hydrateQuestionnaireAnswers, readQuestionnaireEnvelope } from '../questionnaire/envelope';

const DINING_IDS = ['delicious_food', 'generous_portions', 'slow_service', 'bland_food', 'small_portions'];
const SETS = Object.keys(CURATED_TAG_VOCABULARIES) as CuratedTagSet[];

describe('dining vocabulary (Checkpoint B)', () => {
  it('registers profile-only tags for dining, lodging and parks (place) and haircare and skincare (product) only', () => {
    const found = SETS.flatMap((s) => CURATED_TAG_VOCABULARIES[s].filter((t) => t.profile).map((t) => `${s}/${t.value}/${t.profile}`));
    expect(found.sort()).toEqual([
      'could_be_better:place/bland_food/dining',
      'could_be_better:place/dated_facilities/lodging',
      'could_be_better:place/noisy_rooms/lodging',
      'could_be_better:place/poor_facilities/outdoors',
      'could_be_better:place/slow_service/dining',
      'could_be_better:place/small_portions/dining',
      'could_be_better:place/too_crowded/outdoors',
      'could_be_better:product/causes_buildup/haircare',
      'could_be_better:product/experienced_irritation/skincare',
      'could_be_better:product/feels_drying/haircare',
      'could_be_better:product/feels_greasy/skincare',
      'could_be_better:product/noticed_breakouts/skincare',
      'could_be_better:product/overpowering_scent/haircare',
      'could_be_better:product/poor_packaging/haircare',
      'liked:place/comfortable_rooms/lodging',
      'liked:place/delicious_food/dining',
      'liked:place/generous_portions/dining',
      'liked:place/peaceful_atmosphere/outdoors',
      'liked:place/pleasant_greenery/outdoors',
      'liked:place/quiet_rooms/lodging',
      'liked:product/gentle_on_scalp/haircare',
      'liked:product/gentle_on_skin/skincare',
      'liked:product/good_texture/haircare',
      'liked:product/pleasant_fragrance/haircare',
    ]);
    for (const s of SETS) for (const t of CURATED_TAG_VOCABULARIES[s]) if (t.profile) expect(PROFILE_FAMILIES).toHaveProperty(t.profile);
  });

  it('appends them after the existing place tags, so no existing position moves', () => {
    expect(CURATED_TAG_VOCABULARIES['liked:place'].map((t) => t.value)).toEqual([
      'great_ambience', 'good_service', 'very_clean', 'convenient_location', 'good_value', 'helpful_staff',
      'delicious_food', 'generous_portions', 'comfortable_rooms', 'quiet_rooms', 'peaceful_atmosphere', 'pleasant_greenery',
    ]);
    expect(CURATED_TAG_VOCABULARIES['could_be_better:place'].map((t) => t.value)).toEqual([
      'hard_to_find', 'long_wait', 'overpriced', 'poor_upkeep', 'unhelpful_service',
      'slow_service', 'bland_food', 'small_portions', 'noisy_rooms', 'dated_facilities', 'too_crowded', 'poor_facilities',
    ]);
  });

  it('offers none of them without a dining lens, and leaves every other list as it was', () => {
    for (const s of SETS) {
      const offered = getSuggestedVocabulary(s);
      expect(offered.some((t) => DINING_IDS.includes(t.value)), s).toBe(false);
      expect(offered).toEqual(CURATED_TAG_VOCABULARIES[s].filter((t) => !t.profile));
    }
    expect(getSuggestedVocabulary('liked:place').length).toBe(6);
    expect(getSuggestedVocabulary('could_be_better:place').length).toBe(5);
    expect(getSuggestedVocabulary('liked:place', 'dining').length).toBe(6);
    expect(getSuggestedVocabulary('liked:place', 'lodging').length).toBe(6);
  });

  it('keeps typed text as typed text until the tag is offered', () => {
    const typed = addCustomTag({ selected: [], custom: [] }, 'Slow service', undefined, getSuggestedVocabulary('could_be_better:place'));
    expect(typed.answer).toEqual({ selected: [], custom: ['Slow service'] });
  });

  it('recognises and keeps a saved dining tag on any place review', () => {
    expect(findCuratedTag('liked:place', 'delicious_food')?.label).toBe('Delicious food');
    const hydrated = hydrateQuestionnaireAnswers(
      readQuestionnaireEnvelope(
        { questionnaire: { version: 1, type: 'place', answers: { liked: { selected: ['delicious_food', 'very_clean', 'retired_tag'], custom: ['x'] } } } },
        'place',
      ),
      QUESTIONNAIRE_REGISTRY.place,
    );
    expect(hydrated.curated.liked).toEqual({ selected: ['delicious_food', 'very_clean', 'retired_tag'], custom: ['x'] });
  });

  it('matches the drafted database rows exactly', () => {
    const sql = readFileSync('docs/phase13/step3c1-migration.sql', 'utf8');
    const wanted = JSON.parse(sql.slice(sql.indexOf("jsonb := '") + 10, sql.indexOf("]';") + 1));
    const app = canonicalDefinitions().filter((d) => DINING_IDS.includes(d.id));
    const key = (d: { field: string; id: string }) => `${d.field}/${d.id}`;
    expect([...app].sort((a, b) => key(a).localeCompare(key(b)))).toEqual(
      [...wanted].sort((a: never, b: never) => key(a).localeCompare(key(b))),
    );
    expect(canonicalDefinitions().length).toBe(356); // 354 tags and details + the two Step 4B.2 place details
  });
});

/* ---------------- Step 3C.2 Checkpoint 1 — haircare (product) ---------------- */
import { CATEGORY_PROFILE_MAPPINGS } from '../questionnaire/classification';

const HAIRCARE = '3b249ad9-3781-40e5-be37-72abce650a4a';
const SKINCARE = '14ea47ee-08f9-4025-ae04-837d4420f46a';
const BEAUTY = 'ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff';
const HYGIENE = '123d6355-48e4-43c6-8876-347fe5024850';
const UNCATEGORIZED = '00000000-0000-0000-0000-000000000000';
const HAIRCARE_IDS = ['gentle_on_scalp', 'pleasant_fragrance', 'good_texture', 'feels_drying', 'causes_buildup', 'overpowering_scent', 'poor_packaging'];

describe('haircare classification (Step 3C.2)', () => {
  it('records the expected identity of every mapped category, each for a family of the same type', () => {
    expect(CATEGORY_PROFILE_MAPPINGS).toEqual([
      { categoryId: HAIRCARE, family: 'haircare', slug: 'haircare', entityType: 'product' },
      { categoryId: SKINCARE, family: 'skincare', slug: 'skincare', entityType: 'product' },
    ]);
    for (const m of CATEGORY_PROFILE_MAPPINGS) expect(PROFILE_FAMILIES[m.family].canonicalType).toBe(m.entityType);
    expect(new Set(CATEGORY_PROFILE_MAPPINGS.map((m) => m.categoryId)).size).toBe(CATEGORY_PROFILE_MAPPINGS.length);
  });

  it('classifies a product in the Haircare category from its category id alone', () => {
    expect(classifyEntity({ type: 'product', categoryId: HAIRCARE })).toMatchObject({
      canonicalType: 'product',
      profileFamily: 'haircare',
      source: 'category_mapping',
      fallbackReason: null,
    });
    expect(classifyEntity({ type: 'product', categoryId: HAIRCARE, metadata: { types: ['restaurant'], brand: 'x' } }).profileFamily).toBe('haircare');
  });

  it.each([
    ['Beauty & Personal Care (parent)', BEAUTY],
    ['Personal Hygiene (sibling)', HYGIENE],
    ['Uncategorized', UNCATEGORIZED],
    ['no category', null],
    ['an upper-case copy of the id', HAIRCARE.toUpperCase()],
    ['the slug instead of the id', 'haircare'],
  ])('keeps %s on the general product questionnaire', (_label, categoryId) => {
    expect(classifyEntity({ type: 'product', categoryId })).toMatchObject({ profileFamily: 'general', fallbackReason: 'no_evidence' });
  });

  it.each(CANONICAL_ENTITY_TYPES.filter((t) => t !== 'product'))('%s with the Haircare category id stays general', (type) => {
    const c = classifyEntity({ type, categoryId: HAIRCARE, verifiedProfileOverride: 'haircare' });
    expect(c.profileFamily).toBe('general');
    expect(c.evidence.families).toEqual([]);
  });

  it('never reads haircare from metadata, names or a dining override', () => {
    expect(classifyEntity({ type: 'product', metadata: { category: 'haircare', profile: 'haircare', name: 'Shampoo' } }).profileFamily).toBe('general');
    expect(classifyEntity({ type: 'product', categoryId: HAIRCARE, verifiedProfileOverride: 'dining' }).profileFamily).toBe('haircare');
  });
});

describe('haircare vocabulary (Step 3C.2)', () => {
  it('appends the seven tags after the existing product tags, so no existing position moves', () => {
    expect(CURATED_TAG_VOCABULARIES['liked:product'].map((t) => t.value).slice(0, 8)).toEqual([
      'solid_build', 'easy_to_use', 'works_as_described', 'durable', 'great_design',
      'gentle_on_scalp', 'pleasant_fragrance', 'good_texture',
    ]);
    expect(CURATED_TAG_VOCABULARIES['could_be_better:product'].map((t) => t.value).slice(0, 8)).toEqual([
      'stopped_working', 'flimsy', 'not_as_described', 'hard_to_clean',
      'feels_drying', 'causes_buildup', 'overpowering_scent', 'poor_packaging',
    ]);
    expect(CURATED_TAG_VOCABULARIES['best_for:product'].some((t) => t.profile)).toBe(false);
  });

  it('gives each tag one clear label and the approved sentiment', () => {
    const got = (['liked:product', 'could_be_better:product'] as const).flatMap((s) =>
      CURATED_TAG_VOCABULARIES[s].filter((t) => t.profile === 'haircare').map((t) => `${t.value}|${t.label}|${t.sentiment}`));
    expect(got).toEqual([
      'gentle_on_scalp|Gentle on scalp|positive', 'pleasant_fragrance|Pleasant fragrance|positive', 'good_texture|Good texture|positive',
      'feels_drying|Feels drying|negative', 'causes_buildup|Causes buildup|negative',
      'overpowering_scent|Overpowering scent|negative', 'poor_packaging|Poor packaging|negative',
    ]);
    const labels = (['liked:product', 'could_be_better:product', 'best_for:product'] as const).flatMap((s) => CURATED_TAG_VOCABULARIES[s].map((t) => t.label.toLowerCase()));
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('offers the approved haircare subsets, reusing works_as_described, and leaves Best For as it is', () => {
    expect(getSuggestedVocabulary('liked:product', 'haircare').map((t) => t.value)).toEqual(['works_as_described', 'gentle_on_scalp', 'pleasant_fragrance', 'good_texture']);
    expect(getSuggestedVocabulary('could_be_better:product', 'haircare').map((t) => t.value)).toEqual(['feels_drying', 'causes_buildup', 'overpowering_scent', 'poor_packaging']);
    expect(getSuggestedVocabulary('best_for:product', 'haircare')).toEqual(getSuggestedVocabulary('best_for:product'));
  });

  it('offers none of them to other products, other types or other lenses', () => {
    for (const lens of [null, 'dining', 'grooming', 'toString', 'general']) {
      for (const s of SETS) {
        if (lens === 'dining' && s.endsWith(':place')) continue;
        expect(getSuggestedVocabulary(s, lens).some((t) => t.profile === 'haircare'), `${s}/${lens}`).toBe(false);
      }
      expect(getSuggestedVocabulary('liked:product', lens).map((t) => t.value)).toEqual(['solid_build', 'easy_to_use', 'works_as_described', 'durable', 'great_design']);
      expect(getSuggestedVocabulary('could_be_better:product', lens).map((t) => t.value)).toEqual(['stopped_working', 'flimsy', 'not_as_described', 'hard_to_clean']);
    }
    for (const s of SETS) if (!s.endsWith(':product')) expect(getSuggestedVocabulary(s, 'haircare'), s).toEqual(getSuggestedVocabulary(s));
  });

  it('recognises a saved haircare tag on any product review and keeps saved tags outside the subset', () => {
    expect(findCuratedTag('could_be_better:product', 'causes_buildup')?.label).toBe('Causes buildup');
    const hydrated = hydrateQuestionnaireAnswers(
      readQuestionnaireEnvelope(
        { questionnaire: { version: 1, type: 'product', answers: { liked: { selected: ['gentle_on_scalp', 'durable', 'retired_tag'], custom: ['x'] } } } },
        'product',
      ),
      QUESTIONNAIRE_REGISTRY.product,
    );
    expect(hydrated.curated.liked).toEqual({ selected: ['gentle_on_scalp', 'durable', 'retired_tag'], custom: ['x'] });
  });

  it('turns typed text into the tag only when the haircare list is offered', () => {
    const general = addCustomTag({ selected: [], custom: [] }, 'feels  DRYING', undefined, getSuggestedVocabulary('could_be_better:product'));
    expect(general.answer).toEqual({ selected: [], custom: ['feels  DRYING'] });
    const haircare = addCustomTag({ selected: [], custom: [] }, 'Feels drying', undefined, getSuggestedVocabulary('could_be_better:product', 'haircare'));
    expect(haircare.answer).toEqual({ selected: ['feels_drying'], custom: [] });
  });

  it('matches the drafted database rows exactly', () => {
    const sql = readFileSync('docs/phase13/step3c2-haircare-migration.sql', 'utf8');
    const wanted = JSON.parse(sql.slice(sql.indexOf("jsonb := '") + 10, sql.indexOf("]';") + 1));
    const key = (d: { field: string; id: string }) => `${d.field}/${d.id}`;
    const app = canonicalDefinitions().filter((d) => d.entity_type === 'product' && HAIRCARE_IDS.includes(d.id));
    expect([...app].sort((a, b) => key(a).localeCompare(key(b)))).toEqual([...wanted].sort((a: never, b: never) => key(a).localeCompare(key(b))));
    expect(sql).toContain(`c.id = '${HAIRCARE}'::uuid`);
    expect(sql).toContain("c.slug = 'haircare' AND c.entity_type::text = 'product'");
  });
});

/* ---------------- Step 3C.2 Checkpoint 2 — lodging (place) ---------------- */
const LODGING_IDS = ['comfortable_rooms', 'quiet_rooms', 'noisy_rooms', 'dated_facilities'];

describe('lodging classification (Step 3C.2)', () => {
  it('classifies a plain stay from its provider types, with no category mapping involved', () => {
    expect(place(['establishment', 'lodging', 'point_of_interest'])).toMatchObject({
      profileFamily: 'lodging', resolvedSubtype: 'lodging', source: 'provider_types', fallbackReason: null,
    });
    expect(place(['establishment', 'lodging', 'point_of_interest'])).toMatchObject({ isActiveProfile: true, questionnaireProfile: 'lodging' });
    expect(CATEGORY_PROFILE_MAPPINGS.some((m) => m.family === 'lodging')).toBe(false);
  });

  it.each([
    [['establishment', 'lodging', 'point_of_interest', 'spa'], 'conflicting_families'],
    [['lodging', 'restaurant'], 'conflicting_families'],
    [['lodging', 'bar', 'food'], 'conflicting_families'],
    [['lodging', 'gym'], 'conflicting_families'],
    [['lodging', 'space_elevator'], 'unknown_provider_type'],
    [['establishment', 'point_of_interest'], 'no_evidence'],
  ])('keeps a mixed or unclear place %j on the general questionnaire', (types, reason) => {
    expect(place(types)).toMatchObject({ profileFamily: 'general', questionnaireProfile: 'canonical', fallbackReason: reason });
  });

  it('does not treat the Hotels & Stays or any other category as lodging evidence', () => {
    for (const categoryId of ['0f3acdf4-6306-4e36-b908-8763e7b2ad4b', 'f47565ec-5d6e-470d-9b76-6a08fc911204']) {
      expect(classifyEntity({ type: 'place', categoryId })).toMatchObject({ profileFamily: 'general', fallbackReason: 'no_evidence' });
      expect(classifyEntity({ type: 'place', categoryId, metadata: { types: ['lodging', 'restaurant'] } }).profileFamily).toBe('general');
    }
  });

  it.each(CANONICAL_ENTITY_TYPES.filter((t) => t !== 'place'))('%s with lodging evidence stays general', (type) => {
    expect(classifyEntity({ type, metadata: { types: ['lodging'] }, verifiedProfileOverride: 'lodging' }).profileFamily).toBe('general');
  });
});

describe('lodging vocabulary (Step 3C.2)', () => {
  it('gives each new tag one clear label and the approved sentiment', () => {
    const got = (['liked:place', 'could_be_better:place'] as const).flatMap((s) =>
      CURATED_TAG_VOCABULARIES[s].filter((t) => t.profile === 'lodging').map((t) => `${t.value}|${t.label}|${t.sentiment}`));
    expect(got).toEqual([
      'comfortable_rooms|Comfortable rooms|positive', 'quiet_rooms|Quiet rooms|positive',
      'noisy_rooms|Noisy rooms|negative', 'dated_facilities|Dated facilities|negative',
    ]);
    expect(CURATED_TAG_VOCABULARIES['best_for:place'].some((t) => t.profile)).toBe(false);
  });

  it('adds no second upkeep tag: "Poorly maintained" is reused and "Maintenance issues" does not exist', () => {
    const place = (['liked:place', 'could_be_better:place', 'best_for:place'] as const).flatMap((s) => CURATED_TAG_VOCABULARIES[s]);
    expect(place.filter((t) => /maint|upkeep/i.test(`${t.value} ${t.label}`)).map((t) => t.value)).toEqual(['poor_upkeep']);
    const labels = place.map((t) => t.label.toLowerCase());
    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(place.map((t) => t.value)).size).toBe(place.length);
  });

  it('offers the approved lodging subsets, reusing six existing place tags, and leaves Best For as it is', () => {
    expect(getSuggestedVocabulary('liked:place', 'lodging').map((t) => t.value)).toEqual(['comfortable_rooms', 'very_clean', 'convenient_location', 'good_service', 'quiet_rooms', 'good_value']);
    expect(getSuggestedVocabulary('could_be_better:place', 'lodging').map((t) => t.value)).toEqual(['noisy_rooms', 'dated_facilities', 'poor_upkeep', 'overpriced']);
    expect(getSuggestedVocabulary('could_be_better:place', 'lodging').find((t) => t.value === 'poor_upkeep')?.label).toBe('Poorly maintained');
    expect(getSuggestedVocabulary('best_for:place', 'lodging')).toEqual(getSuggestedVocabulary('best_for:place'));
  });

  it('offers none of the new tags to general places, restaurants, other types or other lenses', () => {
    for (const lens of [null, 'dining', 'haircare', 'grooming', 'toString', 'general']) {
      for (const s of SETS) expect(getSuggestedVocabulary(s, lens).some((t) => t.profile === 'lodging'), `${s}/${lens}`).toBe(false);
    }
    expect(getSuggestedVocabulary('liked:place').map((t) => t.value)).toEqual(['great_ambience', 'good_service', 'very_clean', 'convenient_location', 'good_value', 'helpful_staff']);
    expect(getSuggestedVocabulary('could_be_better:place').map((t) => t.value)).toEqual(['hard_to_find', 'long_wait', 'overpriced', 'poor_upkeep', 'unhelpful_service']);
    for (const s of SETS) if (!s.endsWith(':place')) expect(getSuggestedVocabulary(s, 'lodging'), s).toEqual(getSuggestedVocabulary(s));
  });

  it('recognises a saved lodging tag on any place review and keeps saved tags outside the subset', () => {
    expect(findCuratedTag('could_be_better:place', 'noisy_rooms')?.label).toBe('Noisy rooms');
    const hydrated = hydrateQuestionnaireAnswers(
      readQuestionnaireEnvelope(
        { questionnaire: { version: 1, type: 'place', answers: { liked: { selected: ['comfortable_rooms', 'helpful_staff', 'delicious_food', 'retired_tag'], custom: ['x'] } } } },
        'place',
      ),
      QUESTIONNAIRE_REGISTRY.place,
    );
    expect(hydrated.curated.liked).toEqual({ selected: ['comfortable_rooms', 'helpful_staff', 'delicious_food', 'retired_tag'], custom: ['x'] });
  });

  it('turns typed text into the tag only when the lodging list is offered; "Maintenance issues" stays typed text', () => {
    const general = addCustomTag({ selected: [], custom: [] }, 'noisy  ROOMS', undefined, getSuggestedVocabulary('could_be_better:place'));
    expect(general.answer).toEqual({ selected: [], custom: ['noisy  ROOMS'] });
    const lodging = getSuggestedVocabulary('could_be_better:place', 'lodging');
    expect(addCustomTag({ selected: [], custom: [] }, 'Noisy rooms', undefined, lodging).answer).toEqual({ selected: ['noisy_rooms'], custom: [] });
    expect(addCustomTag({ selected: [], custom: [] }, 'Maintenance issues', undefined, lodging).answer).toEqual({ selected: [], custom: ['Maintenance issues'] });
  });

  it('matches the drafted database rows exactly, and the migration guards every reused tag', () => {
    const sql = readFileSync('docs/phase13/step3c2-lodging-migration.sql', 'utf8');
    const wanted = JSON.parse(sql.slice(sql.indexOf("jsonb := '") + 10, sql.indexOf("]';") + 1));
    const key = (d: { field: string; id: string }) => `${d.field}/${d.id}`;
    const app = canonicalDefinitions().filter((d) => d.entity_type === 'place' && LODGING_IDS.includes(d.id));
    expect([...app].sort((a, b) => key(a).localeCompare(key(b)))).toEqual([...wanted].sort((a: never, b: never) => key(a).localeCompare(key(b))));
    const offered = (['liked', 'could_be_better'] as const).flatMap((f) => getSuggestedVocabulary(`${f}:place`, 'lodging').map((t) => ({ f, t })));
    for (const { f, t } of offered.filter((x) => !x.t.profile)) {
      const def = canonicalDefinitions().find((d) => d.entity_type === 'place' && d.field === f && d.id === t.value)!;
      expect(sql, t.value).toContain(`('${f}','${t.value}','${def.label}','${def.sentiment}',${def.ordinal})`);
    }
    expect(offered.filter((x) => !x.t.profile).length).toBe(6);
  });
});

/* ---------------- Step 3C.3 Checkpoint 1 — skincare (product) ---------------- */
const SKINCARE_IDS = ['gentle_on_skin', 'noticed_breakouts', 'feels_greasy', 'experienced_irritation'];
const SKINCARE_REUSED = ['works_as_described', 'good_texture', 'feels_drying', 'poor_packaging'];
const GENERAL_LIKED = ['solid_build', 'easy_to_use', 'works_as_described', 'durable', 'great_design'];
const GENERAL_WATCH = ['stopped_working', 'flimsy', 'not_as_described', 'hard_to_clean'];

describe('skincare classification (Step 3C.3)', () => {
  it('classifies a product in the Skincare category from its category id alone', () => {
    expect(classifyEntity({ type: 'product', categoryId: SKINCARE })).toMatchObject({
      canonicalType: 'product', profileFamily: 'skincare', source: 'category_mapping', fallbackReason: null,
    });
    expect(classifyEntity({ type: 'product', categoryId: SKINCARE, metadata: { types: ['spa'], brand: 'x' } }).profileFamily).toBe('skincare');
  });

  it('offers the specialised list exactly when the family is switched on', () => {
    const c = classifyEntity({ type: 'product', categoryId: SKINCARE });
    expect(PROFILE_FAMILIES.skincare.active).toBe(true);
    expect(c.isActiveProfile).toBe(true);
    expect(c.questionnaireProfile).toBe('skincare');
  });

  it('keeps Haircare and Skincare apart', () => {
    expect(classifyEntity({ type: 'product', categoryId: HAIRCARE }).profileFamily).toBe('haircare');
    expect(classifyEntity({ type: 'product', categoryId: SKINCARE, verifiedProfileOverride: 'dining' }).profileFamily).toBe('skincare');
  });

  it.each([
    ['Beauty & Personal Care (parent)', BEAUTY],
    ['Personal Hygiene (sibling)', HYGIENE],
    ['Uncategorized', UNCATEGORIZED],
    ['no category', null],
    ['an upper-case copy of the id', SKINCARE.toUpperCase()],
    ['the slug instead of the id', 'skincare'],
    ['the name instead of the id', 'Skincare'],
  ])('keeps %s on the general product questionnaire', (_label, categoryId) => {
    expect(classifyEntity({ type: 'product', categoryId })).toMatchObject({ profileFamily: 'general', fallbackReason: 'no_evidence', questionnaireProfile: 'canonical' });
  });

  it.each(CANONICAL_ENTITY_TYPES.filter((t) => t !== 'product'))('%s with the Skincare category id stays general', (type) => {
    const c = classifyEntity({ type, categoryId: SKINCARE, verifiedProfileOverride: 'skincare' });
    expect(c.profileFamily).toBe('general');
    expect(c.evidence.families).toEqual([]);
  });

  it('never reads skincare from metadata, names or descriptions', () => {
    expect(classifyEntity({ type: 'product', metadata: { category: 'skincare', profile: 'skincare', name: 'Face serum', types: ['skincare'] } }).profileFamily).toBe('general');
  });
});

describe('skincare vocabulary (Step 3C.3)', () => {
  it('appends the four tags after every existing product tag, so no existing position moves', () => {
    expect(CURATED_TAG_VOCABULARIES['liked:product'].map((t) => t.value)).toEqual([
      ...GENERAL_LIKED, 'gentle_on_scalp', 'pleasant_fragrance', 'good_texture', 'gentle_on_skin',
    ]);
    expect(CURATED_TAG_VOCABULARIES['could_be_better:product'].map((t) => t.value)).toEqual([
      ...GENERAL_WATCH, 'feels_drying', 'causes_buildup', 'overpowering_scent', 'poor_packaging',
      'noticed_breakouts', 'feels_greasy', 'experienced_irritation',
    ]);
    expect(CURATED_TAG_VOCABULARIES['best_for:product'].some((t) => t.profile)).toBe(false);
  });

  it('gives each tag the approved wording, as the reviewer\'s own experience', () => {
    const got = (['liked:product', 'could_be_better:product'] as const).flatMap((s) =>
      CURATED_TAG_VOCABULARIES[s].filter((t) => t.profile === 'skincare').map((t) => `${t.value}|${t.label}|${t.sentiment}`));
    expect(got).toEqual([
      'gentle_on_skin|Gentle on skin|positive', 'noticed_breakouts|Noticed breakouts|negative',
      'feels_greasy|Feels greasy|negative', 'experienced_irritation|Experienced irritation|negative',
    ]);
    const all = (['liked:product', 'could_be_better:product', 'best_for:product'] as const).flatMap((s) => CURATED_TAG_VOCABULARIES[s]);
    expect(new Set(all.map((t) => t.label.toLowerCase())).size).toBe(all.length);
    for (const rejected of ['caused_irritation', 'irritating', 'absorbs_well', 'causes_breakouts']) expect(all.some((t) => t.value === rejected), rejected).toBe(false);
    for (const t of all) expect(t.label, t.value).not.toMatch(/\//);
  });

  it('offers the approved skincare subsets in the approved order, reusing four existing tags, and leaves Best For as it is', () => {
    expect(getSuggestedVocabulary('liked:product', 'skincare').map((t) => t.label)).toEqual(['Works as described', 'Gentle on skin', 'Good texture']);
    expect(getSuggestedVocabulary('could_be_better:product', 'skincare').map((t) => t.label)).toEqual([
      'Noticed breakouts', 'Feels greasy', 'Feels drying', 'Experienced irritation', 'Poor packaging',
    ]);
    expect(getSuggestedVocabulary('best_for:product', 'skincare')).toEqual(getSuggestedVocabulary('best_for:product'));
    const offered = (['liked:product', 'could_be_better:product'] as const).flatMap((s) => getSuggestedVocabulary(s, 'skincare').map((t) => t.value));
    expect([...offered].sort()).toEqual([...SKINCARE_IDS, ...SKINCARE_REUSED].sort());
    for (const haircareOnly of ['gentle_on_scalp', 'pleasant_fragrance', 'causes_buildup', 'overpowering_scent']) expect(offered).not.toContain(haircareOnly);
  });

  it('offers none of the new tags to other products, other types or other lenses, and leaves haircare as approved', () => {
    for (const lens of [null, 'dining', 'lodging', 'haircare', 'grooming', 'toString', 'general']) {
      for (const s of SETS) expect(getSuggestedVocabulary(s, lens).some((t) => t.profile === 'skincare'), `${s}/${lens}`).toBe(false);
    }
    expect(getSuggestedVocabulary('liked:product').map((t) => t.value)).toEqual(GENERAL_LIKED);
    expect(getSuggestedVocabulary('could_be_better:product').map((t) => t.value)).toEqual(GENERAL_WATCH);
    expect(getSuggestedVocabulary('liked:product', 'haircare').map((t) => t.value)).toEqual(['works_as_described', 'gentle_on_scalp', 'pleasant_fragrance', 'good_texture']);
    expect(getSuggestedVocabulary('could_be_better:product', 'haircare').map((t) => t.value)).toEqual(['feels_drying', 'causes_buildup', 'overpowering_scent', 'poor_packaging']);
    for (const s of SETS) if (!s.endsWith(':product')) expect(getSuggestedVocabulary(s, 'skincare'), s).toEqual(getSuggestedVocabulary(s));
  });

  it('recognises a saved skincare tag on any product review and keeps saved tags outside the subset', () => {
    expect(findCuratedTag('could_be_better:product', 'experienced_irritation')?.label).toBe('Experienced irritation');
    const hydrated = hydrateQuestionnaireAnswers(
      readQuestionnaireEnvelope(
        { questionnaire: { version: 1, type: 'product', answers: {
          liked: { selected: ['gentle_on_skin', 'durable', 'gentle_on_scalp', 'retired_tag'], custom: ['x'] },
          could_be_better: { selected: ['noticed_breakouts', 'causes_buildup', 'caused_irritation'], custom: ['Caused irritation'] },
        } } },
        'product',
      ),
      QUESTIONNAIRE_REGISTRY.product,
    );
    expect(hydrated.curated.liked).toEqual({ selected: ['gentle_on_skin', 'durable', 'gentle_on_scalp', 'retired_tag'], custom: ['x'] });
    expect(hydrated.curated.could_be_better).toEqual({ selected: ['noticed_breakouts', 'causes_buildup', 'caused_irritation'], custom: ['Caused irritation'] });
  });

  it('turns typed text into the tag only when the skincare list is offered; the earlier wording stays typed text', () => {
    const general = getSuggestedVocabulary('could_be_better:product');
    const haircare = getSuggestedVocabulary('could_be_better:product', 'haircare');
    const skincare = getSuggestedVocabulary('could_be_better:product', 'skincare');
    for (const list of [general, haircare]) {
      expect(addCustomTag({ selected: [], custom: [] }, 'feels  GREASY', undefined, list).answer).toEqual({ selected: [], custom: ['feels  GREASY'] });
    }
    expect(addCustomTag({ selected: [], custom: [] }, 'Experienced irritation', undefined, skincare).answer).toEqual({ selected: ['experienced_irritation'], custom: [] });
    expect(addCustomTag({ selected: [], custom: [] }, 'Feels drying', undefined, skincare).answer).toEqual({ selected: ['feels_drying'], custom: [] });
    expect(addCustomTag({ selected: [], custom: [] }, 'Caused irritation', undefined, skincare).answer).toEqual({ selected: [], custom: ['Caused irritation'] });
  });

  it('matches the drafted database rows exactly, and the change checks the category and every reused tag', () => {
    const sql = readFileSync('docs/phase13/step3c3-skincare-migration.sql', 'utf8');
    const wanted = JSON.parse(sql.slice(sql.indexOf("jsonb := '") + 10, sql.indexOf("]';") + 1));
    const key = (d: { field: string; id: string }) => `${d.field}/${d.id}`;
    const app = canonicalDefinitions().filter((d) => d.entity_type === 'product' && SKINCARE_IDS.includes(d.id));
    expect(app.length).toBe(4);
    expect([...app].sort((a, b) => key(a).localeCompare(key(b)))).toEqual([...wanted].sort((a: never, b: never) => key(a).localeCompare(key(b))));
    expect(sql).toContain(`c.id = '${SKINCARE}'::uuid`);
    expect(sql).toContain("c.slug = 'skincare' AND c.entity_type::text = 'product'");
    for (const id of SKINCARE_REUSED) {
      const d = canonicalDefinitions().find((x) => x.entity_type === 'product' && x.id === id)!;
      expect(sql, id).toContain(`('${d.field}','${d.id}','${d.label}','${d.sentiment}',${d.ordinal})`);
    }
    const rollback = readFileSync('docs/phase13/step3c3-skincare-rollback.sql', 'utf8');
    for (const d of app) expect(rollback, d.id).toContain(`('${d.field}','${d.id}','${d.label}','${d.sentiment}',${d.ordinal})`);
    for (const id of SKINCARE_REUSED) expect(rollback.split('DELETE FROM')[1], id).not.toContain(`'${id}'`);
  });
});

/* ---------------- Step 3C.3 Checkpoint 2 — parks & gardens (place, family id `outdoors`) ---------------- */
const PARK_IDS = ['peaceful_atmosphere', 'pleasant_greenery', 'too_crowded', 'poor_facilities'];
const PARK_REUSED = ['very_clean', 'convenient_location', 'good_value', 'poor_upkeep', 'overpriced', 'hard_to_find'];
const CUBBON = ['establishment', 'park', 'point_of_interest'];
const LALBAGH = ['establishment', 'park', 'point_of_interest', 'tourist_attraction'];
const PARKS_ON = PROFILE_FAMILIES.outdoors.active;

describe('parks & gardens classification (Step 3C.3)', () => {
  it('keeps the outdoors id with the Parks & gardens label, and a separate family for camping and nature that is never switched on', () => {
    expect(PROFILE_FAMILIES.outdoors).toMatchObject({ canonicalType: 'place', label: 'Parks & gardens' });
    expect(PROFILE_FAMILIES.nature_camping).toEqual({ canonicalType: 'place', label: 'Camping & nature', active: false });
    expect(CATEGORY_PROFILE_MAPPINGS.some((m) => m.family === 'outdoors' || m.family === 'nature_camping')).toBe(false);
  });

  it('identifies parks and gardens from the Legacy park type only', () => {
    const outdoors = [...PROVIDER_TYPE_INVENTORY].filter(([, e]) => e.family === 'outdoors');
    expect(outdoors.filter(([, e]) => e.origin === 'legacy').map(([t]) => t)).toEqual(['park']);
    expect(outdoors.filter(([, e]) => e.origin === 'new').map(([t]) => t).sort()).toEqual(['botanical_garden', 'garden']);
    for (const t of ['campground', 'rv_park', 'natural_feature', 'national_park']) {
      expect(lookupProviderType(t), t).toMatchObject({ kind: 'domain', entry: { family: 'nature_camping' } });
    }
  });

  it.each([['Cubbon Park', CUBBON], ['Lalbagh Botanical Garden', LALBAGH], ['a bare park', ['park']]])('classifies %s as parks & gardens', (_n, types) => {
    expect(place(types)).toMatchObject({
      profileFamily: 'outdoors', resolvedSubtype: 'park', source: 'provider_types', fallbackReason: null,
      isActiveProfile: PARKS_ON, questionnaireProfile: PARKS_ON ? 'outdoors' : 'canonical',
    });
  });

  it.each([
    [['park', 'campground'], ['nature_camping', 'outdoors']],
    [['park', 'rv_park'], ['nature_camping', 'outdoors']],
    [['park', 'natural_feature', 'establishment'], ['nature_camping', 'outdoors']],
    [['park', 'restaurant', 'food'], ['dining', 'outdoors']],
    [['park', 'cafe'], ['dining', 'outdoors']],
    [['park', 'amusement_park'], ['entertainment', 'outdoors']],
    [['park', 'zoo', 'tourist_attraction'], ['entertainment', 'outdoors']],
    [['park', 'lodging'], ['lodging', 'outdoors']],
    [['park', 'museum'], ['culture', 'outdoors']],
    [['park', 'stadium'], ['entertainment', 'outdoors']],
  ])('keeps the mixed place %j on the general questionnaire', (types, families) => {
    for (const list of [types, [...types].reverse()]) {
      const c = place(list);
      expect(c).toMatchObject({ profileFamily: 'general', fallbackReason: 'conflicting_families', isActiveProfile: false, questionnaireProfile: 'canonical' });
      expect(c.evidence.families).toEqual(families);
    }
  });

  it.each([
    [['campground'], 'campground'], [['rv_park', 'campground'], 'campground'], [['natural_feature', 'establishment'], 'natural_feature'],
    [['rv_park', 'lodging'], null],
  ])('never offers the parks list for %j', (types, subtype) => {
    const c = place(types);
    expect(c.questionnaireProfile).toBe('canonical');
    expect(c.isActiveProfile).toBe(false);
    if (subtype) expect(c).toMatchObject({ profileFamily: 'nature_camping', resolvedSubtype: subtype });
    else expect(c.profileFamily).toBe('general');
  });

  it('falls back on an unknown type beside park, and on generic types alone', () => {
    expect(place(['park', 'dog_park'])).toMatchObject({ profileFamily: 'general', fallbackReason: 'unknown_provider_type' });
    expect(place(['tourist_attraction', 'point_of_interest', 'establishment'])).toMatchObject({ profileFamily: 'general', fallbackReason: 'no_evidence' });
  });

  describe('full precedence', () => {
    it('1. a verified override wins over any evidence, for a place only', () => {
      expect(classifyEntity({ type: 'place', metadata: { types: ['park', 'campground'] }, verifiedProfileOverride: 'outdoors' }))
        .toMatchObject({ profileFamily: 'outdoors', source: 'admin_override', questionnaireProfile: PARKS_ON ? 'outdoors' : 'canonical' });
      expect(classifyEntity({ type: 'place', metadata: { types: ['restaurant'] }, verifiedProfileOverride: ' Outdoors ' }).profileFamily).toBe('outdoors');
      expect(classifyEntity({ type: 'place', metadata: { types: CUBBON }, verifiedProfileOverride: 'dining' })).toMatchObject({ profileFamily: 'dining', source: 'admin_override' });
      expect(classifyEntity({ type: 'place', metadata: { types: CUBBON }, verifiedProfileOverride: 'lodging' }).questionnaireProfile).toBe('lodging');
      expect(classifyEntity({ type: 'place', metadata: { types: CUBBON }, verifiedProfileOverride: 'nature_camping' }))
        .toMatchObject({ profileFamily: 'nature_camping', questionnaireProfile: 'canonical' });
    });

    it('1. ignores an override that is not a place family, and never reads one from metadata', () => {
      for (const override of ['haircare', 'skincare', 'parks_and_gardens', 'parks', 'general', '']) {
        expect(classifyEntity({ type: 'place', metadata: { types: CUBBON }, verifiedProfileOverride: override }), override)
          .toMatchObject({ profileFamily: 'outdoors', source: 'provider_types' });
      }
      expect(place(['restaurant'], { verifiedProfileOverride: 'outdoors', profile: 'outdoors', questionnaire_profile: 'outdoors' }).profileFamily).toBe('dining');
    });

    it('2. no category maps to parks: place categories are not evidence and product mappings never apply to a place', () => {
      for (const categoryId of ['f47565ec-5d6e-470d-9b76-6a08fc911204', '0f3acdf4-6306-4e36-b908-8763e7b2ad4b', HAIRCARE, SKINCARE, UNCATEGORIZED, null]) {
        expect(classifyEntity({ type: 'place', categoryId }), String(categoryId)).toMatchObject({ profileFamily: 'general', fallbackReason: 'no_evidence' });
        expect(classifyEntity({ type: 'place', categoryId, metadata: { types: LALBAGH } }), String(categoryId)).toMatchObject({ profileFamily: 'outdoors', source: 'provider_types' });
        expect(classifyEntity({ type: 'place', categoryId, metadata: { types: ['park', 'campground'] } }).profileFamily).toBe('general');
      }
    });

    it('2. existing category mappings keep working beside park evidence', () => {
      expect(classifyEntity({ type: 'product', categoryId: HAIRCARE, metadata: { types: ['park'] } })).toMatchObject({ profileFamily: 'haircare', source: 'category_mapping' });
      expect(classifyEntity({ type: 'product', categoryId: SKINCARE, metadata: { types: ['park'], primaryType: 'park' }, verifiedProfileOverride: 'outdoors' }))
        .toMatchObject({ profileFamily: 'skincare', source: 'category_mapping' });
    });

    it('2. a provider primary type settles a mixed list (not supplied by the Legacy API in use today)', () => {
      expect(place(['park', 'campground'], { primaryType: 'park' })).toMatchObject({ profileFamily: 'outdoors', source: 'provider_primary', resolvedSubtype: 'park' });
      expect(place(['park', 'campground'], { primaryType: 'campground' })).toMatchObject({ profileFamily: 'nature_camping', questionnaireProfile: 'canonical' });
      expect(place(['park', 'restaurant'], { primary_type: 'restaurant' })).toMatchObject({ profileFamily: 'dining', questionnaireProfile: 'dining' });
      expect(place(['park'], { primaryType: 'tourist_attraction' })).toMatchObject({ profileFamily: 'outdoors', source: 'provider_types' });
      expect(place(['park'], { primaryType: 'dog_park' })).toMatchObject({ profileFamily: 'general', fallbackReason: 'unknown_provider_type' });
    });

    it.each(CANONICAL_ENTITY_TYPES.filter((t) => t !== 'place'))('4. %s with park evidence and an outdoors override stays general', (type) => {
      const c = classifyEntity({ type, metadata: { types: ['park'], primaryType: 'park' }, verifiedProfileOverride: 'outdoors' });
      expect(c.questionnaireProfile).toBe('canonical');
      expect(c.evidence.families.includes('outdoors' as never)).toBe(false);
    });
  });

  it('leaves Dining, Lodging, Haircare and Skincare classification exactly as approved', () => {
    expect(place(['establishment', 'food', 'point_of_interest', 'restaurant'])).toMatchObject({ profileFamily: 'dining', resolvedSubtype: 'restaurant', questionnaireProfile: 'dining' });
    expect(place(['bar', 'cafe', 'meal_takeaway', 'food'])).toMatchObject({ profileFamily: 'dining', resolvedSubtype: 'cafe' });
    expect(place(['establishment', 'lodging', 'point_of_interest'])).toMatchObject({ profileFamily: 'lodging', questionnaireProfile: 'lodging' });
    expect(place(['establishment', 'lodging', 'point_of_interest', 'spa'])).toMatchObject({ profileFamily: 'general', fallbackReason: 'conflicting_families' });
    expect(place(['lodging', 'restaurant'])).toMatchObject({ profileFamily: 'general', fallbackReason: 'conflicting_families' });
    expect(classifyEntity({ type: 'product', categoryId: HAIRCARE })).toMatchObject({ profileFamily: 'haircare', questionnaireProfile: 'haircare' });
    expect(classifyEntity({ type: 'product', categoryId: SKINCARE })).toMatchObject({ profileFamily: 'skincare', questionnaireProfile: 'skincare' });
    expect(classifyEntity({ type: 'product', categoryId: BEAUTY }).profileFamily).toBe('general');
    for (const f of ['dining', 'lodging', 'outdoors', 'haircare', 'skincare'] as const) expect(PROFILE_FAMILIES[f].active, f).toBe(true);
    for (const [type, entry] of PROVIDER_TYPE_INVENTORY) {
      if (entry.family === 'dining') expect(['restaurant', 'cafe', 'bakery', 'bar', 'meal_takeaway', 'meal_delivery', 'coffee_shop', 'fast_food_restaurant', 'pizza_restaurant', 'steak_house', 'sandwich_shop', 'ice_cream_shop', 'pub', 'wine_bar']).toContain(type);
      if (entry.family === 'lodging') expect(['lodging', 'hotel', 'resort_hotel', 'motel', 'bed_and_breakfast', 'guest_house', 'hostel', 'inn']).toContain(type);
    }
  });
});

describe('parks & gardens vocabulary (Step 3C.3)', () => {
  const placeTags = (['liked:place', 'could_be_better:place', 'best_for:place'] as const).flatMap((s) => CURATED_TAG_VOCABULARIES[s]);

  it('gives each new tag the approved wording and sentiment', () => {
    const got = (['liked:place', 'could_be_better:place'] as const).flatMap((s) =>
      CURATED_TAG_VOCABULARIES[s].filter((t) => t.profile === 'outdoors').map((t) => `${t.value}|${t.label}|${t.sentiment}`));
    expect(got).toEqual([
      'peaceful_atmosphere|Peaceful atmosphere|positive', 'pleasant_greenery|Pleasant greenery|positive',
      'too_crowded|Too crowded|negative', 'poor_facilities|Poor facilities|negative',
    ]);
    expect(CURATED_TAG_VOCABULARIES['best_for:place'].some((t) => t.profile)).toBe(false);
    for (const rejected of ['lush_greenery', 'limited_seating', 'scenic_views', 'crowded']) expect(placeTags.some((t) => t.value === rejected), rejected).toBe(false);
    for (const t of placeTags) expect(t.label, t.value).not.toMatch(/\//);
  });

  it('adds no duplicate meaning: unique ids and labels, and facilities, upkeep and age stay three separate tags', () => {
    expect(new Set(placeTags.map((t) => t.label.toLowerCase())).size).toBe(placeTags.length);
    expect(new Set(placeTags.map((t) => t.value)).size).toBe(placeTags.length);
    expect(placeTags.filter((t) => /facilit|maint|upkeep/i.test(`${t.value} ${t.label}`)).map((t) => `${t.value}|${t.label}`).sort())
      .toEqual(['dated_facilities|Dated facilities', 'poor_facilities|Poor facilities', 'poor_upkeep|Poorly maintained']);
    expect(placeTags.filter((t) => /crowd|ambien|atmos|peace|quiet/i.test(`${t.value} ${t.label}`)).map((t) => t.value).sort())
      .toEqual(['great_ambience', 'peaceful_atmosphere', 'quiet_rooms', 'too_crowded']);
  });

  it('offers the approved subsets in the approved order, reusing six existing place tags, and leaves Best For as it is', () => {
    expect(getSuggestedVocabulary('liked:place', 'outdoors').map((t) => t.label)).toEqual(['Peaceful atmosphere', 'Pleasant greenery', 'Very clean', 'Convenient location', 'Good value']);
    expect(getSuggestedVocabulary('could_be_better:place', 'outdoors').map((t) => t.label)).toEqual(['Too crowded', 'Poor facilities', 'Poorly maintained', 'Overpriced', 'Hard to find']);
    expect(getSuggestedVocabulary('best_for:place', 'outdoors')).toEqual(getSuggestedVocabulary('best_for:place'));
    const offered = (['liked:place', 'could_be_better:place'] as const).flatMap((s) => getSuggestedVocabulary(s, 'outdoors').map((t) => t.value));
    expect([...offered].sort()).toEqual([...PARK_IDS, ...PARK_REUSED].sort());
    expect(offered.some((id) => [...DINING_IDS, ...LODGING_IDS].includes(id))).toBe(false);
  });

  it('offers none of the new tags to general places, restaurants, stays, camping, other types or other lenses', () => {
    for (const lens of [null, 'dining', 'lodging', 'haircare', 'skincare', 'nature_camping', 'grooming', 'toString', 'general']) {
      for (const s of SETS) expect(getSuggestedVocabulary(s, lens).some((t) => t.profile === 'outdoors'), `${s}/${lens}`).toBe(false);
    }
    expect(getSuggestedVocabulary('liked:place').map((t) => t.value)).toEqual(['great_ambience', 'good_service', 'very_clean', 'convenient_location', 'good_value', 'helpful_staff']);
    expect(getSuggestedVocabulary('could_be_better:place').map((t) => t.value)).toEqual(['hard_to_find', 'long_wait', 'overpriced', 'poor_upkeep', 'unhelpful_service']);
    expect(getSuggestedVocabulary('liked:place', 'dining').map((t) => t.value)).toEqual(['delicious_food', 'great_ambience', 'good_service', 'generous_portions', 'good_value', 'very_clean']);
    expect(getSuggestedVocabulary('could_be_better:place', 'dining').map((t) => t.value)).toEqual(['slow_service', 'long_wait', 'overpriced', 'bland_food', 'small_portions', 'poor_upkeep']);
    expect(getSuggestedVocabulary('liked:place', 'lodging').map((t) => t.value)).toEqual(['comfortable_rooms', 'very_clean', 'convenient_location', 'good_service', 'quiet_rooms', 'good_value']);
    expect(getSuggestedVocabulary('could_be_better:place', 'lodging').map((t) => t.value)).toEqual(['noisy_rooms', 'dated_facilities', 'poor_upkeep', 'overpriced']);
    for (const s of SETS) if (!s.endsWith(':place')) expect(getSuggestedVocabulary(s, 'outdoors'), s).toEqual(getSuggestedVocabulary(s));
  });

  it('recognises a saved parks tag on any place review and keeps every earlier selection', () => {
    expect(findCuratedTag('could_be_better:place', 'poor_facilities')?.label).toBe('Poor facilities');
    const answers = {
      liked: { selected: ['peaceful_atmosphere', 'great_ambience', 'delicious_food', 'quiet_rooms', 'retired_tag'], custom: ['Lush greenery'] },
      could_be_better: { selected: ['too_crowded', 'long_wait', 'dated_facilities', 'limited_seating'], custom: ['Limited seating'] },
    };
    const hydrated = hydrateQuestionnaireAnswers(readQuestionnaireEnvelope({ questionnaire: { version: 1, type: 'place', answers } }, 'place'), QUESTIONNAIRE_REGISTRY.place);
    expect(hydrated.curated.liked).toEqual(answers.liked);
    expect(hydrated.curated.could_be_better).toEqual(answers.could_be_better);
  });

  it('turns typed text into the tag only when the parks list is offered; rejected wording stays typed text', () => {
    const empty = { selected: [], custom: [] };
    for (const lens of [null, 'dining', 'lodging']) {
      expect(addCustomTag(empty, 'too  CROWDED', undefined, getSuggestedVocabulary('could_be_better:place', lens)).answer, String(lens)).toEqual({ selected: [], custom: ['too  CROWDED'] });
    }
    const watch = getSuggestedVocabulary('could_be_better:place', 'outdoors');
    const liked = getSuggestedVocabulary('liked:place', 'outdoors');
    expect(addCustomTag(empty, 'Too crowded', undefined, watch).answer).toEqual({ selected: ['too_crowded'], custom: [] });
    expect(addCustomTag(empty, 'poorly maintained', undefined, watch).answer).toEqual({ selected: ['poor_upkeep'], custom: [] });
    expect(addCustomTag(empty, 'pleasant greenery', undefined, liked).answer).toEqual({ selected: ['pleasant_greenery'], custom: [] });
    expect(addCustomTag(empty, 'Crowded', undefined, watch).answer).toEqual({ selected: [], custom: ['Crowded'] });
    expect(addCustomTag(empty, 'Limited seating', undefined, watch).answer).toEqual({ selected: [], custom: ['Limited seating'] });
    expect(addCustomTag(empty, 'Lush greenery', undefined, liked).answer).toEqual({ selected: [], custom: ['Lush greenery'] });
  });

  it('matches the drafted database rows exactly; the change guards every reused tag and the undo touches only the four new rows', () => {
    const sql = readFileSync('docs/phase13/step3c3-parks-migration.sql', 'utf8');
    const wanted = JSON.parse(sql.slice(sql.indexOf("jsonb := '") + 10, sql.indexOf("]';") + 1));
    const key = (d: { field: string; id: string }) => `${d.field}/${d.id}`;
    const app = canonicalDefinitions().filter((d) => d.entity_type === 'place' && PARK_IDS.includes(d.id));
    expect(app.length).toBe(4);
    expect(canonicalDefinitions().filter((d) => PARK_IDS.includes(d.id)).length).toBe(4);
    expect([...app].sort((a, b) => key(a).localeCompare(key(b)))).toEqual([...wanted].sort((a: never, b: never) => key(a).localeCompare(key(b))));
    for (const id of PARK_REUSED) {
      const d = canonicalDefinitions().find((x) => x.entity_type === 'place' && x.id === id && x.field !== 'best_for')!;
      expect(sql, id).toContain(`('${d.field}','${d.id}','${d.label}','${d.sentiment}',${d.ordinal})`);
    }
    const rollback = readFileSync('docs/phase13/step3c3-parks-rollback.sql', 'utf8');
    for (const d of app) expect(rollback, d.id).toContain(`('${d.field}','${d.id}','${d.label}','${d.sentiment}',${d.ordinal})`);
    for (const id of PARK_REUSED) expect(rollback.split('DELETE FROM')[1], id).not.toContain(`'${id}'`);
  });
});
