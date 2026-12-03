import { describe, expect, it } from 'vitest';
import { parseEntityDecisionSignals } from '../decisionSignalService';
import { entityDecisionSignalsQueryKey } from '@/hooks/useEntityDecisionSignals';

const scope = (o: Record<string, unknown> = {}) => ({
  total_reviews: 3,
  recommendation: { yes: 1, maybe: 1, no: 1, explicit_respondents: 3, display_eligible: true, yes_rate: 33.3, inferred_yes: 0, inferred_no: 0, unknown: 0 },
  repeat_intent: { applicable: true, yes: 0, maybe: 0, no: 0, respondents: 0, display_eligible: false, yes_rate: null },
  rating: { respondents: 3, average: 3.7, distribution: { 1: 0, 2: 0, 3: 1, 4: 2, 5: 0 } },
  timeline: { reviews_with_updates: 1, total_updates: 2 },
  curated: { liked: { respondents: 0, display_eligible: false, tags: [] } },
  attributes: [],
  ...o,
});
const payload = (circle: unknown) => ({ version: 1, entity_id: 'e', entity_eligible: true, community: scope(), circle });

describe('decision-signal contract', () => {
  it('accepts guest payloads only with a null Circle', () => {
    expect(parseEntityDecisionSignals(payload(null), true).circle).toBeNull();
    expect(() => parseEntityDecisionSignals(payload(scope()), true)).toThrow();
  });
  it('requires a Circle scope for signed-in viewers', () => {
    expect(parseEntityDecisionSignals(payload(scope({ total_reviews: 0 })), false).circle?.total_reviews).toBe(0);
    expect(() => parseEntityDecisionSignals(payload(null), false)).toThrow();
  });
  it('rejects malformed or unversioned payloads instead of rendering partial data', () => {
    expect(() => parseEntityDecisionSignals({ ...payload(null), version: 2 }, true)).toThrow();
    expect(() => parseEntityDecisionSignals({ ...payload(null), community: scope({ recommendation: { yes: -1 } }) }, true)).toThrow();
  });
  it('partitions cache keys by viewer', () => {
    expect(entityDecisionSignalsQueryKey('e', null)).toEqual(['entity-decision-signals', 'e', 'guest']);
    expect(entityDecisionSignalsQueryKey('e', 'u1')).not.toEqual(entityDecisionSignalsQueryKey('e', 'u2'));
  });
});