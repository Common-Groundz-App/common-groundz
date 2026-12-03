import { describe, expect, it } from 'vitest';
import { initialComposerState } from '../store';
import { validateForSubmit } from '../stepEngine';
import { RECOMMENDATION_REQUIRED_ERROR } from '../sections';

const timeline = (mode: 'create-timeline-update' | 'edit-timeline-update', recommendation: { baseOnRating: boolean; choice: 'yes' | 'maybe' | 'no' | null }) => {
  const s = initialComposerState({ sessionKey: 'k', mode });
  return validateForSubmit({ ...s, values: { ...s.values, text: 'Changed', recommendation } });
};

describe('required recommendation', () => {
  it('a new Timeline update without Yes/Maybe/No is blocked', () => {
    const v = timeline('create-timeline-update', { baseOnRating: false, choice: null });
    expect(v.ok).toBe(false);
    expect(v.errors.recommendation).toBe(RECOMMENDATION_REQUIRED_ERROR);
  });
  it('a new Timeline update cannot fall back to the rating', () => {
    expect(timeline('create-timeline-update', { baseOnRating: true, choice: null }).ok).toBe(false);
  });
  it('a new Timeline update with an answer passes', () => {
    for (const choice of ['yes', 'maybe', 'no'] as const) expect(timeline('create-timeline-update', { baseOnRating: false, choice }).ok).toBe(true);
  });
  it('editing a historical update is never re-prompted', () => {
    expect(timeline('edit-timeline-update', { baseOnRating: false, choice: null }).ok).toBe(true);
    expect(timeline('edit-timeline-update', { baseOnRating: true, choice: null }).ok).toBe(true);
  });
});

describe('required recommendation on Main Reviews', () => {
  const PLACE = { id: 'e1', name: 'Cafe', type: 'place' } as any;
  const review = (mode: 'create-review' | 'edit-review', choice: string | undefined) => {
    const s = initialComposerState({ sessionKey: 'k', mode });
    const values = { ...s.values, rating: 4, subject: PLACE, questionnaire: { choices: choice ? { would_recommend: choice } : {}, curated: {} } };
    return validateForSubmit({ ...s, values, subjectOrigin: 'user-selected', stored: mode === 'edit-review' ? ({ id: 'r', entity_id: 'e1', entity: PLACE } as any) : null });
  };
  it('a new review without an answer is blocked', () => {
    expect(review('create-review', undefined).errors.questionnaire).toBe(RECOMMENDATION_REQUIRED_ERROR);
  });
  it('a new review with an answer passes the recommendation check', () => {
    expect(review('create-review', 'maybe').errors.questionnaire).toBeNull();
  });
  it('editing a historical review is never re-prompted', () => {
    expect(review('edit-review', undefined).errors.questionnaire ?? null).toBeNull();
  });
});
