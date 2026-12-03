/**
 * Phase 3C Stage 2 — the frozen v1 question matrix, asserted per type.
 *
 * Every type gets `would_recommend` + `stood_out` (except `food`, whose Food Tags
 * already are its "what stood out"), its own repeat-intent wording (`course` has
 * none) and its extra dimension (`movie` and `others` have none).
 */
import { describe, expect, it } from 'vitest';
import { CANONICAL_ENTITY_TYPES } from '@/services/entityType';
import {
  LEGACY_UNLINKED_QUESTIONNAIRE,
  QUESTIONNAIRE_REGISTRY,
} from '@/components/profile/reviews/questionnaire/registry';

const EXPECTED: Record<string, { fields: string[]; repeatIntentLabel: string | null }> = {
  food: {
    fields: ['would_recommend', 'repeat_intent', 'portion', 'dish_familiarity', 'attribute_ratings', 'liked', 'could_be_better', 'food_tags', 'best_for'],
    repeatIntentLabel: 'Would you order it again?',
  },
  place: {
    fields: ['would_recommend', 'repeat_intent', 'visit_familiarity', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you visit again?',
  },
  product: {
    fields: ['would_recommend', 'repeat_intent', 'value', 'usage_duration', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you buy it again?',
  },
  brand: {
    fields: ['would_recommend', 'repeat_intent', 'trust', 'brand_familiarity', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you buy from this brand again?',
  },
  movie: {
    fields: ['would_recommend', 'repeat_intent', 'watch_count', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you watch it again?',
  },
  tv_show: {
    fields: ['would_recommend', 'repeat_intent', 'worth_time', 'watch_count', 'viewing_progress', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you keep watching?',
  },
  book: {
    fields: ['would_recommend', 'repeat_intent', 'worth_time', 'reading_count', 'reading_progress', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you read it again?',
  },
  game: {
    fields: ['would_recommend', 'repeat_intent', 'worth_time', 'game_familiarity', 'play_progress', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you play it again?',
  },
  app: {
    fields: ['would_recommend', 'repeat_intent', 'solves_problem', 'usage_duration', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you keep using it?',
  },
  course: {
    fields: ['would_recommend', 'worth_time', 'course_progress', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: null,
  },
  service: {
    fields: ['would_recommend', 'repeat_intent', 'value', 'service_engagement', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you use this service again?',
  },
  professional: {
    fields: ['would_recommend', 'repeat_intent', 'trust', 'professional_engagement', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you work with them again?',
  },
  event: {
    fields: ['would_recommend', 'repeat_intent', 'worth_time', 'event_familiarity', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you attend again?',
  },
  experience: {
    fields: ['would_recommend', 'repeat_intent', 'worth_time', 'experience_familiarity', 'attribute_ratings', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you do it again?',
  },
  others: {
    fields: ['would_recommend', 'repeat_intent', 'other_familiarity', 'liked', 'could_be_better', 'best_for'],
    repeatIntentLabel: 'Would you choose it again?',
  },
};

const STORED_VALUES: Record<string, string[]> = {
  would_recommend: ['yes', 'maybe', 'no'],
  repeat_intent: ['yes', 'maybe', 'no'],
  value: ['poor', 'fair', 'good', 'excellent'],
  worth_time: ['yes', 'mostly', 'no'],
  trust: ['low', 'medium', 'high'],
  solves_problem: ['yes', 'partly', 'no'],
  portion: ['small', 'just_right', 'large'],
};

import { EXPERIENCE_CONTEXT_FIELDS } from '@/components/profile/reviews/questionnaire/registry';
for (const fs of Object.values(EXPERIENCE_CONTEXT_FIELDS)) for (const f of fs) STORED_VALUES[f.id] ??= (f.options ?? []).map((o) => o.value);

describe('frozen v1 questionnaire matrix', () => {
  it('covers all 15 canonical types and nothing else', () => {
    expect(Object.keys(QUESTIONNAIRE_REGISTRY).sort()).toEqual([...CANONICAL_ENTITY_TYPES].sort());
    expect(Object.keys(EXPECTED).sort()).toEqual([...CANONICAL_ENTITY_TYPES].sort());
  });

  for (const type of CANONICAL_ENTITY_TYPES) {
    describe(type, () => {
      const config = QUESTIONNAIRE_REGISTRY[type];
      const fields = config.sections.flatMap((s) => s.fields);
      const expected = EXPECTED[type];

      it('declares exactly the frozen fields, in order', () => {
        expect(fields.map((f) => f.id)).toEqual(expected.fields);
      });

      it('uses the frozen repeat-intent wording', () => {
        const repeat = fields.find((f) => f.id === 'repeat_intent');
        expect(repeat?.label ?? null).toBe(expected.repeatIntentLabel);
      });

      it('requires only the recommendation — every other answer is optional', () => {
        expect(fields.filter((f) => f.required).map((f) => f.id)).toEqual(['would_recommend']);
      });

      it('uses the frozen stored codes for every choice field', () => {
        for (const field of fields) {
          if (field.kind !== 'single-choice') continue;
          expect(field.options?.map((o) => o.value)).toEqual(STORED_VALUES[field.id]);
        }
      });

      it('points curated tag fields at this type\'s own vocabulary', () => {
        for (const field of fields) {
          if (field.kind !== 'tags' || field.tagSet === 'food') continue;
          expect(field.tagSet).toBe(`${field.id}:${type}`);
        }
      });
    });
  }

  it('keeps food on the untouched FoodTagSelector vocabulary, with food observations and no stood_out', () => {
    const fields = QUESTIONNAIRE_REGISTRY.food.sections.flatMap((s) => s.fields);
    expect(fields.find((f) => f.id === 'food_tags')?.tagSet).toBe('food');
    expect(fields.some((f) => f.id === 'stood_out')).toBe(false);
    expect(fields.find((f) => f.id === 'liked')?.tagSet).toBe('liked:food');
    expect(fields.find((f) => f.id === 'could_be_better')?.tagSet).toBe('could_be_better:food');
    expect(fields.some((f) => f.id === 'value')).toBe(false);
  });

  it('gives legacy-unlinked reviews no questions at all', () => {
    expect(LEGACY_UNLINKED_QUESTIONNAIRE.sections).toEqual([]);
  });
});
