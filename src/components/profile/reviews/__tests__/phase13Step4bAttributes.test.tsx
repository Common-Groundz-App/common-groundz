/** Phase 13 Step 4B.1 — detailed-rating catalog, profile resolver, activation gate and preservation. */
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CANONICAL_ENTITY_TYPES } from '@/services/entityType';
import {
  ATTRIBUTE_RATINGS,
  NEW_ATTRIBUTES_ACTIVE,
  PENDING_ATTRIBUTE_IDS,
  PROFILE_ATTRIBUTE_IDS,
  PROFILE_ONLY_ATTRIBUTES,
  getAttributeCatalog,
  getEntityProfileAttributes,
  getProfileAttributes,
} from '../questionnaire/attributeProfiles';
import { PROFILE_FAMILIES, type SpecificProfileFamilyId } from '../questionnaire/classification';
import { ATTRIBUTE_RATINGS_FIELD_ID, getQuestionnaireConfig, type QuestionnaireConfig } from '../questionnaire/registry';
import {
  attributeRatingKey,
  buildQuestionnairePatch,
  hydrateQuestionnaireAnswers,
  type EnvelopeRead,
} from '../questionnaire/envelope';
import QuestionnaireSections from '../questionnaire/QuestionnaireSections';
import { canonicalDefinitions } from '../../../../../scripts/phase12b/registry';

afterEach(cleanup);

const ids = (list: readonly { id: string }[] | null) => list?.map((x) => x.id) ?? null;
const PLACE_DEFAULT = ['atmosphere', 'cleanliness', 'service'];
const PRODUCT_DEFAULT = ['quality', 'effectiveness', 'ease_of_use'];
const K = (id: string) => attributeRatingKey(ATTRIBUTE_RATINGS_FIELD_ID, id);
const stored = (answers: Record<string, unknown>): EnvelopeRead => ({ status: 'valid', answers });

const livePlace = getQuestionnaireConfig('place');
/** The place questionnaire as it will be once the new attributes are switched on. */
const activatedPlace: QuestionnaireConfig = {
  ...livePlace,
  sections: livePlace.sections.map((s) => ({
    ...s,
    fields: s.fields.map((f) => (f.kind === 'attribute-ratings' ? { ...f, attributes: getAttributeCatalog('place', true) } : f)),
  })),
};
const patch = (config: QuestionnaireConfig, read: EnvelopeRead, choices: Record<string, string>, touched: string[]) =>
  buildQuestionnairePatch({ read, category: 'place', config, choices, curated: {}, touchedFieldIds: new Set(touched) });

describe('catalog versus canonical defaults', () => {
  it('keeps the canonical Place fallback at three and the full Place catalog at five', () => {
    expect(ids(ATTRIBUTE_RATINGS.place)).toEqual(PLACE_DEFAULT);
    expect(ids(getAttributeCatalog('place', true))).toEqual([...PLACE_DEFAULT, 'food_quality', 'room_comfort']);
    expect(getAttributeCatalog('place', true).slice(3).map((a) => a.label)).toEqual(['Food quality', 'Room comfort']);
  });
  it('adds nothing to any other type', () => {
    for (const type of CANONICAL_ENTITY_TYPES) {
      if (type !== 'place') expect(getAttributeCatalog(type, true)).toBe(ATTRIBUTE_RATINGS[type]);
    }
  });
  it('never repeats an id inside a catalog and gates only profile-only attributes', () => {
    for (const type of CANONICAL_ENTITY_TYPES) {
      const all = ids(getAttributeCatalog(type, true))!;
      expect(new Set(all).size).toBe(all.length);
      const extras = (PROFILE_ONLY_ATTRIBUTES[type] ?? []).map((a) => a.id);
      for (const id of PENDING_ATTRIBUTE_IDS[type] ?? []) expect(extras).toContain(id);
    }
  });
  it('lists only attributes of the profile\'s own canonical type, for active profiles', () => {
    for (const [profile, list] of Object.entries(PROFILE_ATTRIBUTE_IDS)) {
      const family = PROFILE_FAMILIES[profile as SpecificProfileFamilyId];
      expect(family.active).toBe(true);
      const catalog = ids(getAttributeCatalog(family.canonicalType, true))!;
      for (const id of list!) expect(catalog).toContain(id);
      expect(new Set(list).size).toBe(list!.length);
    }
  });
});

describe('activation gate (new attributes not registered in the database yet)', () => {
  it('is off, so the live catalog, questionnaire and database vocabulary are unchanged', () => {
    expect(NEW_ATTRIBUTES_ACTIVE).toBe(false);
    expect(ids(getAttributeCatalog('place'))).toEqual(PLACE_DEFAULT);
    const field = livePlace.sections.flatMap((s) => s.fields).find((f) => f.kind === 'attribute-ratings')!;
    expect(ids(field.attributes!)).toEqual(PLACE_DEFAULT);
    const defined = canonicalDefinitions().filter((d) => d.kind === 'attribute');
    expect(defined.some((d) => d.id === 'food_quality' || d.id === 'room_comfort')).toBe(false);
    expect(defined.filter((d) => d.entity_type === 'place').map((d) => d.id).sort()).toEqual([...PLACE_DEFAULT].sort());
  });
  it('keeps Dining and Lodging on the canonical Place details until activation', () => {
    expect(ids(getProfileAttributes('dining', 'place'))).toEqual(PLACE_DEFAULT);
    expect(ids(getProfileAttributes('lodging', 'place'))).toEqual(PLACE_DEFAULT);
  });
  it('applies Parks & Gardens now, because it needs no new attribute', () => {
    expect(ids(getProfileAttributes('outdoors', 'place'))).toEqual(['atmosphere', 'cleanliness']);
  });
});

describe('profile resolver once activated', () => {
  const on = (profile: string | null, type: unknown) => ids(getProfileAttributes(profile, type, true));
  it('returns the approved ordered details for the five profiles', () => {
    expect(on('dining', 'place')).toEqual(['food_quality', 'service', 'cleanliness', 'atmosphere']);
    expect(on('lodging', 'place')).toEqual(['room_comfort', 'cleanliness', 'service']);
    expect(on('outdoors', 'place')).toEqual(['atmosphere', 'cleanliness']);
    expect(on('haircare', 'product')).toEqual(PRODUCT_DEFAULT);
    expect(on('skincare', 'product')).toEqual(PRODUCT_DEFAULT);
  });
  it('keeps the canonical fallback for all 15 types without a profile', () => {
    for (const type of CANONICAL_ENTITY_TYPES) {
      expect(getProfileAttributes(null, type, true)).toBe(ATTRIBUTE_RATINGS[type]);
      expect(getProfileAttributes('canonical', type, true)).toBe(ATTRIBUTE_RATINGS[type]);
    }
    expect(on(null, 'others')).toEqual([]);
  });
  it('never applies a profile to another canonical type, an inactive family or an unknown name', () => {
    expect(on('dining', 'product')).toEqual(PRODUCT_DEFAULT);
    expect(on('lodging', 'food')).toEqual(ids(ATTRIBUTE_RATINGS.food));
    expect(on('haircare', 'place')).toEqual(PLACE_DEFAULT);
    expect(on('grooming', 'place')).toEqual(PLACE_DEFAULT);
    expect(on('nature_camping', 'place')).toEqual(PLACE_DEFAULT);
    expect(on('made_up', 'place')).toEqual(PLACE_DEFAULT);
    expect(on('constructor', 'place')).toEqual(PLACE_DEFAULT);
  });
  it('returns null for a type that is not canonical', () => {
    expect(getProfileAttributes('dining', 'legacy_unlinked', true)).toBeNull();
    expect(getProfileAttributes(null, undefined, true)).toBeNull();
  });
});

describe('entities resolve through the shared classification', () => {
  const place = (types: string[]) => ids(getEntityProfileAttributes({ type: 'place', metadata: { types } }, true));
  it('resolves a restaurant, a hotel and a park', () => {
    expect(place(['establishment', 'restaurant', 'food', 'point_of_interest'])).toEqual(['food_quality', 'service', 'cleanliness', 'atmosphere']);
    expect(place(['establishment', 'lodging', 'point_of_interest'])).toEqual(['room_comfort', 'cleanliness', 'service']);
    expect(place(['establishment', 'park', 'point_of_interest'])).toEqual(['atmosphere', 'cleanliness']);
  });
  it('keeps mixed, unknown and plain places on the canonical Place details', () => {
    expect(place(['establishment', 'lodging', 'point_of_interest', 'spa'])).toEqual(PLACE_DEFAULT); // Mulberry Shades
    expect(place(['lodging', 'restaurant'])).toEqual(PLACE_DEFAULT);
    expect(place(['park', 'campground'])).toEqual(PLACE_DEFAULT);
    expect(place(['park', 'natural_feature'])).toEqual(PLACE_DEFAULT);
    expect(place(['park', 'never_seen_type'])).toEqual(PLACE_DEFAULT);
    expect(place([])).toEqual(PLACE_DEFAULT);
  });
  it('keeps Product details for haircare and skincare categories and null for a bad type', () => {
    expect(ids(getEntityProfileAttributes({ type: 'product', categoryId: '3b249ad9-3781-40e5-be37-72abce650a4a' }, true))).toEqual(PRODUCT_DEFAULT);
    expect(ids(getEntityProfileAttributes({ type: 'product', categoryId: '14ea47ee-08f9-4025-ae04-837d4420f46a' }, true))).toEqual(PRODUCT_DEFAULT);
    expect(getEntityProfileAttributes({ type: 'not_a_type' }, true)).toBeNull();
  });
});

describe('saved ratings survive profiles (hydrate → edit → save)', () => {
  const GENERIC = { would_recommend: 'yes', attribute_ratings: { atmosphere: 4, cleanliness: 5, service: 3 } };

  it('hydrates every saved rating, including ones the profile does not prompt', () => {
    const h = hydrateQuestionnaireAnswers(stored(GENERIC), activatedPlace);
    expect([h.choices[K('atmosphere')], h.choices[K('cleanliness')], h.choices[K('service')]]).toEqual(['4', '5', '3']);
  });
  it('reclassified generic Place → Lodging: adds Room comfort, keeps Atmosphere, remaps nothing', () => {
    const h = hydrateQuestionnaireAnswers(stored(GENERIC), activatedPlace);
    const result = patch(activatedPlace, stored(GENERIC), { ...h.choices, [K('room_comfort')]: '5' }, [K('room_comfort')]);
    expect(result).toEqual({
      action: 'write',
      envelope: expect.objectContaining({
        answers: { would_recommend: 'yes', attribute_ratings: { atmosphere: 4, cleanliness: 5, service: 3, room_comfort: 5 } },
      }),
    });
  });
  it('reclassified generic Place → Dining: adds Food quality and keeps the rest', () => {
    const result = patch(activatedPlace, stored(GENERIC), { [K('food_quality')]: '4' }, [K('food_quality')]);
    expect((result as any).envelope.answers.attribute_ratings).toEqual({ atmosphere: 4, cleanliness: 5, service: 3, food_quality: 4 });
  });
  it('reclassified generic Place → Parks: editing a prompted detail keeps the hidden Service rating', () => {
    const result = patch(livePlace, stored(GENERIC), { [K('atmosphere')]: '2' }, [K('atmosphere')]);
    expect((result as any).envelope.answers.attribute_ratings).toEqual({ atmosphere: 2, cleanliness: 5, service: 3 });
  });
  it('clearing one detail removes only that key', () => {
    const before = { attribute_ratings: { atmosphere: 4, cleanliness: 5, service: 3, room_comfort: 5, retired_detail: 2 } };
    const result = patch(activatedPlace, stored(before), {}, [K('cleanliness')]);
    expect((result as any).envelope.answers.attribute_ratings).toEqual({ atmosphere: 4, service: 3, room_comfort: 5, retired_detail: 2 });
  });
  it('an edit elsewhere leaves the saved ratings exactly as they were', () => {
    const ratings = { atmosphere: 4, service: 3, food_quality: 5 };
    const result = patch(livePlace, stored({ attribute_ratings: ratings }), {}, ['would_recommend']);
    expect((result as any).envelope?.answers.attribute_ratings ?? ratings).toBe(ratings);
    expect(patch(livePlace, stored({ attribute_ratings: ratings }), {}, [])).toEqual({ action: 'none' });
  });
  it('a Lodging/Dining rating survives a later return to the generic Place form', () => {
    const before = { attribute_ratings: { room_comfort: 5, service: 3 } };
    const result = patch(activatedPlace, stored(before), { [K('atmosphere')]: '4' }, [K('atmosphere')]);
    expect((result as any).envelope.answers.attribute_ratings).toEqual({ room_comfort: 5, service: 3, atmosphere: 4 });
  });
});

describe('review form prompts', () => {
  const noop = () => {};
  const show = (activeProfile: string | null, choices: Record<string, string> = {}) =>
    render(
      <QuestionnaireSections
        config={livePlace}
        activeProfile={activeProfile}
        answers={{ tags: {}, text: {}, choices, curated: {} }}
        onAddTag={noop} onRemoveTag={noop} onTextChange={noop} onChoiceChange={noop} onCuratedChange={noop}
      />,
    );
  const prompted = () =>
    ['Atmosphere', 'Cleanliness', 'Service', 'Food quality', 'Room comfort'].filter((label) => screen.queryByText(label, { selector: 'span' }));

  it('generic Place, Dining and Lodging prompt the three canonical details while the gate is off', () => {
    for (const profile of [null, 'dining', 'lodging']) {
      show(profile);
      expect(prompted()).toEqual(['Atmosphere', 'Cleanliness', 'Service']);
      cleanup();
    }
  });
  it('Parks & Gardens prompts Atmosphere and Cleanliness, not Service, even when Service was saved', () => {
    show('outdoors', { [K('service')]: '3' });
    expect(prompted()).toEqual(['Atmosphere', 'Cleanliness']);
  });
});
