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
  it('activates dining only and maps no category yet', () => {
    expect(Object.entries(PROFILE_FAMILIES).filter(([, f]) => f.active).map(([id]) => id)).toEqual(['dining']);
    expect(Object.keys(CATEGORY_PROFILE_FAMILIES)).toEqual([]);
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
      [['lodging'], 'lodging'],
      [['hair_care', 'point_of_interest'], 'grooming'],
      [['museum', 'tourist_attraction'], 'culture'],
      [['hindu_temple', 'place_of_worship'], 'worship'],
      [['park'], 'outdoors'],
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
  it('registers exactly five profile-only tags, all for place and the dining family', () => {
    const found = SETS.flatMap((s) => CURATED_TAG_VOCABULARIES[s].filter((t) => t.profile).map((t) => `${s}/${t.value}/${t.profile}`));
    expect(found.sort()).toEqual([
      'could_be_better:place/bland_food/dining',
      'could_be_better:place/slow_service/dining',
      'could_be_better:place/small_portions/dining',
      'liked:place/delicious_food/dining',
      'liked:place/generous_portions/dining',
    ]);
    for (const s of SETS) for (const t of CURATED_TAG_VOCABULARIES[s]) if (t.profile) expect(PROFILE_FAMILIES).toHaveProperty(t.profile);
  });

  it('appends them after the existing place tags, so no existing position moves', () => {
    expect(CURATED_TAG_VOCABULARIES['liked:place'].map((t) => t.value)).toEqual([
      'great_ambience', 'good_service', 'very_clean', 'convenient_location', 'good_value', 'helpful_staff',
      'delicious_food', 'generous_portions',
    ]);
    expect(CURATED_TAG_VOCABULARIES['could_be_better:place'].map((t) => t.value)).toEqual([
      'hard_to_find', 'long_wait', 'overpriced', 'poor_upkeep', 'unhelpful_service',
      'slow_service', 'bland_food', 'small_portions',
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
    expect(canonicalDefinitions().length).toBe(335);
  });
});
