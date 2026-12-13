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

describe('profile registry (Checkpoint A)', () => {
  it('activates no specialised profile and maps no category yet', () => {
    expect(Object.values(PROFILE_FAMILIES).some((f) => f.active)).toBe(false);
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
