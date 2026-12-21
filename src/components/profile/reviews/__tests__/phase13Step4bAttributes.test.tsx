/** Phase 13 Step 4B — detailed-rating catalog, profile resolver, activation and saved-rating lifecycle. */
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CANONICAL_ENTITY_TYPES } from '@/services/entityType';
import {
  ATTRIBUTE_RATINGS,
  PROFILE_ATTRIBUTE_IDS,
  PROFILE_ONLY_ATTRIBUTES,
  getAttributeCatalog,
  getEntityProfileAttributes,
  getProfileAttributes,
} from '../questionnaire/attributeProfiles';
import * as attributeProfiles from '../questionnaire/attributeProfiles';
import { PROFILE_FAMILIES, type SpecificProfileFamilyId } from '../questionnaire/classification';
import { ATTRIBUTE_RATINGS_FIELD_ID, getQuestionnaireConfig, type QuestionnaireConfig } from '../questionnaire/registry';
import {
  attributeRatingKey,
  buildQuestionnairePatch,
  hydrateQuestionnaireAnswers,
  readQuestionnaireEnvelope,
  readValidAttributeRatings,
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
/** Kept under its Step 4B.1 name: the live place questionnaire now carries all five details. */
const activatedPlace: QuestionnaireConfig = livePlace;
const patch = (config: QuestionnaireConfig, read: EnvelopeRead, choices: Record<string, string>, touched: string[]) =>
  buildQuestionnairePatch({ read, category: 'place', config, choices, curated: {}, touchedFieldIds: new Set(touched) });

describe('catalog versus canonical defaults', () => {
  it('keeps the canonical Place fallback at three and the full Place catalog at five', () => {
    expect(ids(ATTRIBUTE_RATINGS.place)).toEqual(PLACE_DEFAULT);
    expect(ids(getAttributeCatalog('place'))).toEqual([...PLACE_DEFAULT, 'food_quality', 'room_comfort']);
    expect(getAttributeCatalog('place').slice(3).map((a) => a.label)).toEqual(['Food quality', 'Room comfort']);
  });
  it('adds nothing to any other type', () => {
    for (const type of CANONICAL_ENTITY_TYPES) {
      if (type !== 'place') expect(getAttributeCatalog(type)).toBe(ATTRIBUTE_RATINGS[type]);
    }
  });
  it('never repeats an id inside a catalog and keeps profile-only attributes out of the canonical defaults', () => {
    for (const type of CANONICAL_ENTITY_TYPES) {
      const all = ids(getAttributeCatalog(type))!;
      expect(new Set(all).size).toBe(all.length);
      for (const extra of PROFILE_ONLY_ATTRIBUTES[type] ?? []) {
        expect(ids(ATTRIBUTE_RATINGS[type])).not.toContain(extra.id);
      }
    }
  });
  it('lists only attributes of the profile\'s own canonical type, for active profiles', () => {
    for (const [profile, list] of Object.entries(PROFILE_ATTRIBUTE_IDS)) {
      const family = PROFILE_FAMILIES[profile as SpecificProfileFamilyId];
      expect(family.active).toBe(true);
      const catalog = ids(getAttributeCatalog(family.canonicalType))!;
      for (const id of list!) expect(catalog).toContain(id);
      expect(new Set(list).size).toBe(list!.length);
    }
  });
});

describe('activation (Step 4B.3)', () => {
  it('registers both new details in the live catalog, questionnaire and database vocabulary', () => {
    const field = livePlace.sections.flatMap((s) => s.fields).find((f) => f.kind === 'attribute-ratings')!;
    expect(ids(field.attributes!)).toEqual([...PLACE_DEFAULT, 'food_quality', 'room_comfort']);
    const defined = canonicalDefinitions().filter((d) => d.kind === 'attribute');
    expect(defined.filter((d) => d.entity_type === 'place').sort((x, y) => x.ordinal - y.ordinal).map((d) => d.id))
      .toEqual([...PLACE_DEFAULT, 'food_quality', 'room_comfort']);
    expect(defined.filter((d) => d.id === 'food_quality' || d.id === 'room_comfort').map((d) => d.entity_type)).toEqual(['place', 'place']);
  });
  it('has no temporary switch left in the resolver', () => {
    expect(Object.keys(attributeProfiles).filter((k) => /ACTIVE|PENDING/i.test(k))).toEqual([]);
    expect(getAttributeCatalog.length).toBe(1);
    expect(getProfileAttributes.length).toBe(2);
    expect(getEntityProfileAttributes.length).toBe(1);
  });
  it('leaves the canonical defaults of all 15 types exactly as before', () => {
    expect(Object.fromEntries(CANONICAL_ENTITY_TYPES.map((t) => [t, ids(ATTRIBUTE_RATINGS[t])]))).toEqual({
      movie: ['story', 'acting', 'visuals', 'pacing'], tv_show: ['story', 'acting', 'visuals', 'pacing'],
      book: ['writing_style', 'depth', 'pacing'], food: ['taste_flavor', 'texture', 'freshness', 'presentation'],
      place: PLACE_DEFAULT, product: PRODUCT_DEFAULT, app: ['ease_of_use', 'reliability', 'design'],
      game: ['gameplay', 'visuals', 'performance'], brand: ['overall_quality', 'customer_support'],
      service: ['quality_of_work', 'communication', 'reliability'], professional: ['expertise', 'communication', 'professionalism'],
      event: ['organization', 'atmosphere'], experience: ['organization', 'atmosphere'],
      course: ['content_quality', 'teaching', 'structure'], others: [],
    });
  });
});

describe('profile resolver', () => {
  const on = (profile: string | null, type: unknown) => ids(getProfileAttributes(profile, type));
  it('returns the approved ordered details for the five profiles', () => {
    expect(on('dining', 'place')).toEqual(['food_quality', 'service', 'cleanliness', 'atmosphere']);
    expect(on('lodging', 'place')).toEqual(['room_comfort', 'cleanliness', 'service']);
    expect(on('outdoors', 'place')).toEqual(['atmosphere', 'cleanliness']);
    expect(on('haircare', 'product')).toEqual(PRODUCT_DEFAULT);
    expect(on('skincare', 'product')).toEqual(PRODUCT_DEFAULT);
  });
  it('keeps the canonical fallback for all 15 types without a profile', () => {
    for (const type of CANONICAL_ENTITY_TYPES) {
      expect(getProfileAttributes(null, type)).toBe(ATTRIBUTE_RATINGS[type]);
      expect(getProfileAttributes('canonical', type)).toBe(ATTRIBUTE_RATINGS[type]);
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
    expect(getProfileAttributes('dining', 'legacy_unlinked')).toBeNull();
    expect(getProfileAttributes(null, undefined)).toBeNull();
  });
});

describe('entities resolve through the shared classification', () => {
  const place = (types: string[]) => ids(getEntityProfileAttributes({ type: 'place', metadata: { types } }));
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
    expect(ids(getEntityProfileAttributes({ type: 'product', categoryId: '3b249ad9-3781-40e5-be37-72abce650a4a' }))).toEqual(PRODUCT_DEFAULT);
    expect(ids(getEntityProfileAttributes({ type: 'product', categoryId: '14ea47ee-08f9-4025-ae04-837d4420f46a' }))).toEqual(PRODUCT_DEFAULT);
    expect(getEntityProfileAttributes({ type: 'not_a_type' })).toBeNull();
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

describe('new details through create → save → reopen → edit', () => {
  const reopen = (envelope: unknown) => readQuestionnaireEnvelope({ questionnaire: envelope }, 'place');
  for (const [name, id, others] of [
    ['Dining', 'food_quality', { service: '4', cleanliness: '5', atmosphere: '3' }],
    ['Lodging', 'room_comfort', { cleanliness: '4', service: '2' }],
  ] as const) {
    it(`${name}: a new ${id} rating is saved, reopened with its value, changed and cleared on its own`, () => {
      // create
      const draft = { [K(id)]: '5', ...Object.fromEntries(Object.entries(others).map(([k, v]) => [K(k), v])) };
      const created = patch(livePlace, { status: 'absent' }, draft, Object.keys(draft)) as any;
      expect(created.action).toBe('write');
      const expected = { [id]: 5, ...Object.fromEntries(Object.entries(others).map(([k, v]) => [k, Number(v)])) };
      expect(created.envelope.answers.attribute_ratings).toEqual(expected);
      expect(readValidAttributeRatings(created.envelope.answers.attribute_ratings)).toEqual(expected);
      // reopen
      const read = reopen(created.envelope);
      expect(read.status).toBe('valid');
      const reopened = hydrateQuestionnaireAnswers(read, livePlace);
      expect(reopened.choices[K(id)]).toBe('5');
      // edit only the new detail
      const edited = patch(livePlace, read, { ...reopened.choices, [K(id)]: '2' }, [K(id)]) as any;
      expect(edited.envelope.answers.attribute_ratings).toEqual({ ...expected, [id]: 2 });
      // clear only the new detail
      const again = reopen(edited.envelope);
      const { [K(id)]: _removed, ...rest } = hydrateQuestionnaireAnswers(again, livePlace).choices;
      const cleared = patch(livePlace, again, rest, [K(id)]) as any;
      const { [id]: _gone, ...remaining } = expected;
      expect(cleared.envelope.answers.attribute_ratings).toEqual(remaining);
    });
  }
  it('rejects a value outside 1–5 for a new detail instead of saving it', () => {
    expect(readValidAttributeRatings({ food_quality: 6, room_comfort: 0, service: 4 })).toEqual({ service: 4 });
  });
});

describe('review form prompts', () => {
  const noop = () => {};
  const LABELS = ['Atmosphere', 'Cleanliness', 'Service', 'Food quality', 'Room comfort'];
  const show = (activeProfile: string | null, choices: Record<string, string> = {}, type: 'place' | 'product' = 'place') =>
    render(
      <QuestionnaireSections
        config={getQuestionnaireConfig(type)}
        activeProfile={activeProfile}
        answers={{ tags: {}, text: {}, choices, curated: {} }}
        onAddTag={noop} onRemoveTag={noop} onTextChange={noop} onChoiceChange={noop} onCuratedChange={noop}
      />,
    );
  /** Prompted detail labels in the order the form shows them. */
  const prompted = (labels = LABELS) => {
    const seen: string[] = [];
    document.querySelectorAll('span').forEach((el) => {
      const text = el.textContent ?? '';
      if (labels.includes(text) && !seen.includes(text)) seen.push(text);
    });
    return seen;
  };

  it('generic and mixed Place prompt the three canonical details', () => {
    for (const profile of [null, 'canonical', 'nature_camping']) {
      show(profile);
      expect(prompted()).toEqual(['Atmosphere', 'Cleanliness', 'Service']);
      cleanup();
    }
  });
  it('Dining prompts Food quality, Service, Cleanliness, Atmosphere in that order', () => {
    show('dining');
    expect(prompted()).toEqual(['Food quality', 'Service', 'Cleanliness', 'Atmosphere']);
  });
  it('Lodging prompts Room comfort, Cleanliness, Service and not Atmosphere, even when Atmosphere was saved', () => {
    show('lodging', { [K('atmosphere')]: '4' });
    expect(prompted()).toEqual(['Room comfort', 'Cleanliness', 'Service']);
  });
  it('Parks & Gardens prompts Atmosphere and Cleanliness, not Service, even when Service was saved', () => {
    show('outdoors', { [K('service')]: '3' });
    expect(prompted()).toEqual(['Atmosphere', 'Cleanliness']);
  });
  it('Haircare, Skincare and generic Product prompt the three Product details', () => {
    const product = ['Quality', 'Effectiveness', 'Ease of use'];
    for (const profile of [null, 'haircare', 'skincare']) {
      show(profile, {}, 'product');
      expect(prompted([...product, ...LABELS])).toEqual(product);
      cleanup();
    }
  });
});
