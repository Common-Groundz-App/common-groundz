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
  it.each([[], ['lodging'], ['restaurant', 'lodging'], ['restaurant', 'unknown_type']].map(types => ({ types })))('keeps general suggestions for %j', ({ types }) => {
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
