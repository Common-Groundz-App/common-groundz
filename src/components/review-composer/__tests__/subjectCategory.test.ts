import { describe, expect, it } from 'vitest';
import { toSubject } from '../screen/loaders';

describe('subject category context (Phase 5B)', () => {
  const row = { id: 'e1', name: 'X', type: 'event' } as never;
  it('carries category_id when present', () => {
    expect(toSubject({ ...(row as object), category_id: 'c1' } as never, null).categoryId).toBe('c1');
  });
  it('is null when the entity has no category, so switching never keeps a stale one', () => {
    expect(toSubject(row, null).categoryId).toBeNull();
  });
});

/* Checkpoint C: suggestions only; persistence stays canonical. */
import { QUESTIONNAIRE_REGISTRY } from '@/components/profile/reviews/questionnaire/registry';
import { getSuggestedVocabulary } from '@/components/profile/reviews/questionnaire/vocabularies';
import { addCustomTag } from '@/components/profile/reviews/questionnaire/curatedTagInput';
const DINING_IDS = ['delicious_food', 'generous_portions', 'slow_service', 'bland_food', 'small_portions'];

import { getQuestionnaireContext, hydrateValues } from '../sections';
import { MODES } from '../modes';
import { emptyComposerValues, type StoredReviewRecord } from '../values';
import { buildCreateReviewPayload, buildEditReviewPayload } from '../saveBuilders';

const diningSubject = { id: 'dining-id', name: 'Cafe', type: 'place', metadata: { types: ['restaurant', 'food'] }, providerName: null };
const context = (types: string[]) => getQuestionnaireContext({
  caps: MODES['create-review'], values: { ...emptyComposerValues(), subject: { ...diningSubject, metadata: { types } } },
  stored: null, subjectOrigin: 'user-selected',
});
describe('dining activation (Checkpoint C)', () => {
  it('uses the exact approved ordered suggestion subsets', () => {
    expect(getSuggestedVocabulary('liked:place', 'dining').map(t => t.value)).toEqual(['delicious_food', 'great_ambience', 'good_service', 'generous_portions', 'good_value', 'very_clean']);
    expect(getSuggestedVocabulary('could_be_better:place', 'dining').map(t => t.value)).toEqual(['slow_service', 'long_wait', 'overpriced', 'bland_food', 'small_portions', 'poor_upkeep']);
    expect(getSuggestedVocabulary('best_for:place', 'dining').map(t => t.value)).toEqual(['family', 'friends', 'couples', 'celebrations', 'quick_stop', 'solo']);
  });
  it('keeps questions, attributes and category unchanged for dining', () => {
    const q = context(['restaurant']);
    expect(q.activeProfile).toBe('dining');
    expect(q.category).toBe('place');
    expect(q.resolution?.mode === 'canonical' && q.resolution.config).toBe(QUESTIONNAIRE_REGISTRY.place);
  });
  it.each([[], ['museum'], ['campground'], ['restaurant', 'lodging'], ['restaurant', 'unknown_type']].map(types => ({ types })))('keeps general suggestions for %j', ({ types }) => {
    expect(context(types).activeProfile).toBeNull();
  });
  it('typed matching uses the offered dining vocabulary only', () => {
    const result = addCustomTag({ selected: [], custom: [] }, 'Slow service', undefined, getSuggestedVocabulary('could_be_better:place', 'dining'));
    expect(result.answer).toEqual({ selected: ['slow_service'], custom: [] });
  });
  it.each(DINING_IDS)('saves, reopens and edits %s without changing historical answers', id => {
    const field = ['delicious_food', 'generous_portions'].includes(id) ? 'liked' : 'could_be_better';
    const values = { ...emptyComposerValues(), subject: diningSubject, rating: 4, questionnaire: { choices: { would_recommend: 'yes' }, curated: { [field]: { selected: [id], custom: [] } } } };
    const created = buildCreateReviewPayload({ values, userId: 'owner', subjectOrigin: 'entity-page', questionnaireTouched: new Set([field, 'would_recommend']) });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error('create rejected');
    expect(created.payload.category).toBe('place');
    const metadata = { ...created.payload.metadata, questionnaire: { ...(created.payload.metadata!.questionnaire as any), answers: { ...(created.payload.metadata!.questionnaire as any).answers, stood_out: { selected: ['quiet'], custom: ['old'] }, future_field: 'preserve' } } };
    const stored = { ...created.payload, id: 'review', entity: diningSubject, status: 'published', metadata } as unknown as StoredReviewRecord;
    const reopened = hydrateValues({ review: stored }, MODES['edit-review']);
    expect(reopened.questionnaire.curated[field]).toEqual({ selected: [id], custom: [] });
    const edited = buildEditReviewPayload({ values: reopened, stored, questionnaireTouched: new Set([field]) });
    expect(edited.ok).toBe(true);
    if (!edited.ok) throw new Error('edit rejected');
    expect((edited.payload.metadata!.questionnaire as any).answers[field].selected).toEqual([id]);
    expect((edited.payload.metadata!.questionnaire as any).answers.stood_out).toEqual({ selected: ['quiet'], custom: ['old'] });
    expect((edited.payload.metadata!.questionnaire as any).answers.future_field).toBe('preserve');
    expect(getQuestionnaireContext({ caps: MODES['edit-review'], values: reopened, stored, subjectOrigin: 'loaded' }).activeProfile).toBe('dining');
  });
});

/* Step 3C.2 Checkpoint 1: haircare. Suggestions only; storage stays canonical. */
const HAIRCARE_CATEGORY = '3b249ad9-3781-40e5-be37-72abce650a4a';
const HAIRCARE_IDS = ['gentle_on_scalp', 'pleasant_fragrance', 'good_texture', 'feels_drying', 'causes_buildup', 'overpowering_scent', 'poor_packaging'];
const shampoo = { id: 'shampoo-id', name: 'Shampoo', type: 'product', metadata: null, providerName: null, categoryId: HAIRCARE_CATEGORY };

describe('haircare lifecycle (Step 3C.2)', () => {
  it('carries the category from a loaded or picked entity row into the subject', () => {
    expect(toSubject({ id: 'e', name: 'Shampoo', type: 'product', category_id: HAIRCARE_CATEGORY } as never, null).categoryId).toBe(HAIRCARE_CATEGORY);
  });
  it('keeps product questions, attributes and saved category unchanged', () => {
    const q = getQuestionnaireContext({ caps: MODES['create-review'], values: { ...emptyComposerValues(), subject: shampoo }, stored: null, subjectOrigin: 'user-selected' });
    expect(q.category).toBe('product');
    expect(q.resolution?.mode === 'canonical' && q.resolution.config).toBe(QUESTIONNAIRE_REGISTRY.product);
  });
  it('offers haircare suggestions only for the Haircare category, from search and from the entity page', () => {
    const ctx = (categoryId: string | null, origin: 'user-selected' | 'entity-page' | 'loaded' = 'user-selected') =>
      getQuestionnaireContext({ caps: MODES[origin === 'loaded' ? 'edit-review' : 'create-review'], values: { ...emptyComposerValues(), subject: { ...shampoo, categoryId } }, stored: null, subjectOrigin: origin });
    expect(ctx(HAIRCARE_CATEGORY).activeProfile).toBe('haircare');
    expect(ctx(HAIRCARE_CATEGORY, 'entity-page').activeProfile).toBe('haircare');
    expect(ctx('14ea47ee-08f9-4025-ae04-837d4420f46a').activeProfile).toBe('skincare');
    for (const other of ['ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff', '123d6355-48e4-43c6-8876-347fe5024850', null]) {
      expect(ctx(other).activeProfile, String(other)).toBeNull();
    }
  });
  it.each(HAIRCARE_IDS)('saves, reopens and edits %s without changing historical answers', (id) => {
    const field = ['gentle_on_scalp', 'pleasant_fragrance', 'good_texture'].includes(id) ? 'liked' : 'could_be_better';
    const values = { ...emptyComposerValues(), subject: shampoo, rating: 4, questionnaire: { choices: { would_recommend: 'yes' }, curated: { [field]: { selected: [id, 'durable'], custom: ['typed'] } } } };
    const created = buildCreateReviewPayload({ values, userId: 'owner', subjectOrigin: 'entity-page', questionnaireTouched: new Set([field, 'would_recommend']) });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error('create rejected');
    expect(created.payload.category).toBe('product');
    const answers = (created.payload.metadata!.questionnaire as any).answers;
    expect(answers[field]).toEqual({ selected: [id, 'durable'], custom: ['typed'] });
    const metadata = { ...created.payload.metadata, questionnaire: { ...(created.payload.metadata!.questionnaire as any), answers: { ...answers, stood_out: { selected: ['packaging'], custom: ['old'] }, future_field: 'preserve' } } };
    const stored = { ...created.payload, id: 'review', entity: shampoo, status: 'published', metadata } as unknown as StoredReviewRecord;
    const reopened = hydrateValues({ review: stored }, MODES['edit-review']);
    expect(reopened.questionnaire.curated[field]).toEqual({ selected: [id, 'durable'], custom: ['typed'] });
    const edited = buildEditReviewPayload({ values: reopened, stored, questionnaireTouched: new Set([field]) });
    expect(edited.ok).toBe(true);
    if (!edited.ok) throw new Error('edit rejected');
    const after = (edited.payload.metadata!.questionnaire as any).answers;
    expect(after[field]).toEqual({ selected: [id, 'durable'], custom: ['typed'] });
    expect(after.stood_out).toEqual({ selected: ['packaging'], custom: ['old'] });
    expect(after.future_field).toBe('preserve');
    expect(getQuestionnaireContext({ caps: MODES['edit-review'], values: reopened, stored, subjectOrigin: 'loaded' }).activeProfile).toBe('haircare');
  });
});

/* Step 3C.2 Checkpoint 2: lodging. Suggestions only; storage stays canonical. */
const LODGING_IDS = ['comfortable_rooms', 'quiet_rooms', 'noisy_rooms', 'dated_facilities'];
const hotel = { id: 'hotel-id', name: 'Hotel', type: 'place', metadata: { types: ['establishment', 'lodging', 'point_of_interest'] }, providerName: null, categoryId: null };

describe('lodging lifecycle (Step 3C.2)', () => {
  const ctx = (types: string[], origin: 'user-selected' | 'entity-page' = 'user-selected', categoryId: string | null = null) =>
    getQuestionnaireContext({ caps: MODES['create-review'], values: { ...emptyComposerValues(), subject: { ...hotel, categoryId, metadata: { types } } }, stored: null, subjectOrigin: origin });
  it('keeps place questions, attributes and saved category unchanged', () => {
    const q = ctx(['lodging']);
    expect(q.category).toBe('place');
    expect(q.resolution?.mode === 'canonical' && q.resolution.config).toBe(QUESTIONNAIRE_REGISTRY.place);
  });
  it('offers lodging suggestions for a stay, from search and from the entity page', () => {
    expect(ctx(['establishment', 'lodging', 'point_of_interest']).activeProfile).toBe('lodging');
    expect(ctx(['lodging'], 'entity-page').activeProfile).toBe('lodging');
  });
  it.each([
    ['a stay with a spa', ['establishment', 'lodging', 'point_of_interest', 'spa']],
    ['a stay with a restaurant', ['lodging', 'restaurant']],
    ['a stay with an unknown type', ['lodging', 'space_elevator']],
    ['a museum', ['museum']],
    ['a campground', ['campground']],
    ['no types', []],
  ])('keeps general suggestions for %s', (_label, types) => {
    expect(ctx(types).activeProfile).toBeNull();
  });
  it('does not read lodging from the Hotels & Stays category', () => {
    expect(ctx([], 'user-selected', '0f3acdf4-0000-0000-0000-000000000000').activeProfile).toBeNull();
    expect(ctx(['lodging', 'spa'], 'entity-page', '0f3acdf4-0000-0000-0000-000000000000').activeProfile).toBeNull();
  });
  it.each(LODGING_IDS)('saves, reopens and edits %s without changing historical answers', (id) => {
    const field = ['comfortable_rooms', 'quiet_rooms'].includes(id) ? 'liked' : 'could_be_better';
    const values = { ...emptyComposerValues(), subject: hotel, rating: 4, questionnaire: { choices: { would_recommend: 'yes' }, curated: { [field]: { selected: [id, 'great_ambience'], custom: ['typed'] } } } };
    const created = buildCreateReviewPayload({ values, userId: 'owner', subjectOrigin: 'entity-page', questionnaireTouched: new Set([field, 'would_recommend']) });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error('create rejected');
    expect(created.payload.category).toBe('place');
    const answers = (created.payload.metadata!.questionnaire as any).answers;
    expect(answers[field]).toEqual({ selected: [id, 'great_ambience'], custom: ['typed'] });
    const metadata = { ...created.payload.metadata, questionnaire: { ...(created.payload.metadata!.questionnaire as any), answers: { ...answers, stood_out: { selected: ['quiet'], custom: ['old'] }, future_field: 'preserve' } } };
    const stored = { ...created.payload, id: 'review', entity: hotel, status: 'published', metadata } as unknown as StoredReviewRecord;
    const reopened = hydrateValues({ review: stored }, MODES['edit-review']);
    expect(reopened.questionnaire.curated[field]).toEqual({ selected: [id, 'great_ambience'], custom: ['typed'] });
    const edited = buildEditReviewPayload({ values: reopened, stored, questionnaireTouched: new Set([field]) });
    expect(edited.ok).toBe(true);
    if (!edited.ok) throw new Error('edit rejected');
    const after = (edited.payload.metadata!.questionnaire as any).answers;
    expect(after[field]).toEqual({ selected: [id, 'great_ambience'], custom: ['typed'] });
    expect(after.stood_out).toEqual({ selected: ['quiet'], custom: ['old'] });
    expect(after.future_field).toBe('preserve');
    expect(getQuestionnaireContext({ caps: MODES['edit-review'], values: reopened, stored, subjectOrigin: 'loaded' }).activeProfile).toBe('lodging');
  });
});

/* Step 3C.3 Checkpoint 1: skincare. Suggestions only; storage stays canonical. */
const SKINCARE_CATEGORY = '14ea47ee-08f9-4025-ae04-837d4420f46a';
const SKINCARE_IDS = ['gentle_on_skin', 'noticed_breakouts', 'feels_greasy', 'experienced_irritation'];
const serum = { id: 'serum-id', name: 'Serum', type: 'product', metadata: null, providerName: null, categoryId: SKINCARE_CATEGORY };

describe('skincare lifecycle (Step 3C.3)', () => {
  it('carries the category from a loaded or picked entity row into the subject', () => {
    expect(toSubject({ id: 'e', name: 'Serum', type: 'product', category_id: SKINCARE_CATEGORY } as never, null).categoryId).toBe(SKINCARE_CATEGORY);
  });
  it('keeps product questions, attributes and saved category unchanged', () => {
    const q = getQuestionnaireContext({ caps: MODES['create-review'], values: { ...emptyComposerValues(), subject: serum }, stored: null, subjectOrigin: 'user-selected' });
    expect(q.category).toBe('product');
    expect(q.resolution?.mode === 'canonical' && q.resolution.config).toBe(QUESTIONNAIRE_REGISTRY.product);
  });
  it('offers skincare suggestions only for the Skincare category, from search and from the entity page', () => {
    const ctx = (categoryId: string | null, origin: 'user-selected' | 'entity-page' | 'loaded' = 'user-selected') =>
      getQuestionnaireContext({ caps: MODES[origin === 'loaded' ? 'edit-review' : 'create-review'], values: { ...emptyComposerValues(), subject: { ...serum, categoryId } }, stored: null, subjectOrigin: origin });
    for (const origin of ['user-selected', 'entity-page'] as const) expect(ctx(SKINCARE_CATEGORY, origin).activeProfile, origin).toBe('skincare');
    expect(ctx(HAIRCARE_CATEGORY).activeProfile).toBe('haircare');
    for (const other of ['ae0cd38f-37b4-47a5-a1cf-da2e6c06ffff', '123d6355-48e4-43c6-8876-347fe5024850', null]) {
      expect(ctx(other).activeProfile, String(other)).toBeNull();
    }
    const q = ctx(SKINCARE_CATEGORY);
    expect(q.category).toBe('product');
    expect(q.resolution?.mode === 'canonical' && q.resolution.config).toBe(QUESTIONNAIRE_REGISTRY.product);
  });
  it.each(SKINCARE_IDS)('saves, reopens and edits %s without changing historical answers', (id) => {
    const field = id === 'gentle_on_skin' ? 'liked' : 'could_be_better';
    const reused = field === 'liked' ? 'good_texture' : 'feels_drying';
    const picked = [id, reused, 'gentle_on_scalp'];
    const values = { ...emptyComposerValues(), subject: serum, rating: 4, questionnaire: { choices: { would_recommend: 'yes' }, curated: { [field]: { selected: picked, custom: ['Caused irritation'] } } } };
    const created = buildCreateReviewPayload({ values, userId: 'owner', subjectOrigin: 'entity-page', questionnaireTouched: new Set([field, 'would_recommend']) });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error('create rejected');
    expect(created.payload.category).toBe('product');
    const answers = (created.payload.metadata!.questionnaire as any).answers;
    expect(answers[field]).toEqual({ selected: picked, custom: ['Caused irritation'] });
    const metadata = { ...created.payload.metadata, questionnaire: { ...(created.payload.metadata!.questionnaire as any), answers: { ...answers, stood_out: { selected: ['packaging'], custom: ['old'] }, future_field: 'preserve' } } };
    const stored = { ...created.payload, id: 'review', entity: serum, status: 'published', metadata } as unknown as StoredReviewRecord;
    const reopened = hydrateValues({ review: stored }, MODES['edit-review']);
    expect(reopened.questionnaire.curated[field]).toEqual({ selected: picked, custom: ['Caused irritation'] });
    expect(getQuestionnaireContext({ caps: MODES['edit-review'], values: reopened, stored, subjectOrigin: 'loaded' }).activeProfile).toBe('skincare');
    const edited = buildEditReviewPayload({ values: reopened, stored, questionnaireTouched: new Set([field]) });
    expect(edited.ok).toBe(true);
    if (!edited.ok) throw new Error('edit rejected');
    const after = (edited.payload.metadata!.questionnaire as any).answers;
    expect(after[field]).toEqual({ selected: picked, custom: ['Caused irritation'] });
    expect(after.stood_out).toEqual({ selected: ['packaging'], custom: ['old'] });
    expect(after.future_field).toBe('preserve');
  });
});

/* Step 3C.3 Checkpoint 2: parks & gardens (family id `outdoors`). Suggestions only; storage stays canonical. */
import { PROFILE_FAMILIES } from '@/components/profile/reviews/questionnaire/classification';
const PARK_IDS = ['peaceful_atmosphere', 'pleasant_greenery', 'too_crowded', 'poor_facilities'];
const park = { id: 'park-id', name: 'Park', type: 'place', metadata: { types: ['establishment', 'park', 'point_of_interest', 'tourist_attraction'] }, providerName: null, categoryId: 'f47565ec-5d6e-470d-9b76-6a08fc911204' };
const PARKS_LENS = PROFILE_FAMILIES.outdoors.active ? 'outdoors' : null;

describe('parks & gardens lifecycle (Step 3C.3)', () => {
  const ctx = (types: string[], origin: 'user-selected' | 'entity-page' = 'user-selected') =>
    getQuestionnaireContext({ caps: MODES['create-review'], values: { ...emptyComposerValues(), subject: { ...park, metadata: { types } } }, stored: null, subjectOrigin: origin });
  it('keeps place questions, attributes and saved category unchanged', () => {
    const q = ctx(['park']);
    expect(q.category).toBe('place');
    expect(q.resolution?.mode === 'canonical' && q.resolution.config).toBe(QUESTIONNAIRE_REGISTRY.place);
  });
  it('offers the parks list exactly when the family is switched on, from search and from the entity page', () => {
    expect(ctx(['establishment', 'park', 'point_of_interest']).activeProfile).toBe(PARKS_LENS);
    expect(ctx(park.metadata.types, 'entity-page').activeProfile).toBe(PARKS_LENS);
  });
  it.each([
    ['a park with a campground', ['park', 'campground']],
    ['a park that is a natural feature', ['park', 'natural_feature']],
    ['a park with a restaurant', ['park', 'restaurant']],
    ['a park with an unknown type', ['park', 'dog_park']],
    ['a campground', ['campground']],
    ['a natural feature', ['natural_feature', 'establishment']],
    ['no types', []],
  ])('keeps general suggestions for %s', (_label, types) => {
    expect(ctx(types).activeProfile).toBeNull();
    expect(ctx(types, 'entity-page').activeProfile).toBeNull();
  });
  it('leaves restaurants and stays on their own lists', () => {
    expect(ctx(['restaurant', 'food']).activeProfile).toBe('dining');
    expect(ctx(['lodging']).activeProfile).toBe('lodging');
  });
  it.each(PARK_IDS)('saves, reopens and edits %s without changing historical answers', (id) => {
    const field = ['peaceful_atmosphere', 'pleasant_greenery'].includes(id) ? 'liked' : 'could_be_better';
    const kept = field === 'liked' ? 'great_ambience' : 'long_wait';
    const values = { ...emptyComposerValues(), subject: park, rating: 4, questionnaire: { choices: { would_recommend: 'yes' }, curated: { [field]: { selected: [id, kept, 'comfortable_rooms'], custom: ['Lush greenery'] }, best_for: { selected: ['family'], custom: [] } } } };
    const created = buildCreateReviewPayload({ values, userId: 'owner', subjectOrigin: 'entity-page', questionnaireTouched: new Set([field, 'best_for', 'would_recommend']) });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error('create rejected');
    expect(created.payload.category).toBe('place');
    const answers = (created.payload.metadata!.questionnaire as any).answers;
    expect(answers[field]).toEqual({ selected: [id, kept, 'comfortable_rooms'], custom: ['Lush greenery'] });
    expect(answers.best_for).toEqual({ selected: ['family'] });
    const metadata = { ...created.payload.metadata, questionnaire: { ...(created.payload.metadata!.questionnaire as any), answers: { ...answers, stood_out: { selected: ['crowded', 'quiet'], custom: ['old'] }, future_field: 'preserve' } } };
    const stored = { ...created.payload, id: 'review', entity: park, status: 'published', metadata } as unknown as StoredReviewRecord;
    const reopened = hydrateValues({ review: stored }, MODES['edit-review']);
    expect(reopened.questionnaire.curated[field]).toEqual({ selected: [id, kept, 'comfortable_rooms'], custom: ['Lush greenery'] });
    const edited = buildEditReviewPayload({ values: reopened, stored, questionnaireTouched: new Set([field]) });
    expect(edited.ok).toBe(true);
    if (!edited.ok) throw new Error('edit rejected');
    const after = (edited.payload.metadata!.questionnaire as any).answers;
    expect(after[field]).toEqual({ selected: [id, kept, 'comfortable_rooms'], custom: ['Lush greenery'] });
    expect(after.best_for).toEqual({ selected: ['family'] });
    expect(after.stood_out).toEqual({ selected: ['crowded', 'quiet'], custom: ['old'] });
    expect(after.future_field).toBe('preserve');
    expect(getQuestionnaireContext({ caps: MODES['edit-review'], values: reopened, stored, subjectOrigin: 'loaded' }).activeProfile).toBe(PARKS_LENS);
  });
});
