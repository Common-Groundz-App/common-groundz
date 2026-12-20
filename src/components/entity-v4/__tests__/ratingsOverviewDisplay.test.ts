import { describe, expect, it } from 'vitest';
import type { AttributeSignal } from '@/services/decisionSignalService';
import { attributeRatingRows, overallRatingDisplay } from '../ratingsOverviewDisplay';

function signals(attributes: AttributeSignal[], entityEligible = true) {
  const scope = {
    total_reviews: 20,
    recommendation: { yes: 0, maybe: 0, no: 0, explicit_respondents: 0, display_eligible: false, yes_rate: null, inferred_yes: 0, inferred_no: 0, unknown: 0 },
    repeat_intent: { applicable: true, yes: 0, maybe: 0, no: 0, respondents: 0, display_eligible: false, yes_rate: null },
    rating: { respondents: 20, average: 4, distribution: { 1: 0, 2: 0, 3: 0, 4: 20, 5: 0 } },
    timeline: { reviews_with_updates: 0, total_updates: 0 }, curated: {}, attributes,
  };
  return { data: { version: 1, entity_id: 'e1', entity_eligible: entityEligible, circle: null, community: scope } as any, isPending: false, isError: false };
}
const attr = (id: string, label: string, respondents: number, average: number): AttributeSignal => ({ id, label, respondents, average });

describe('ratings overview rules', () => {
  it('has no overall score without a rated review', () => {
    expect(overallRatingDisplay(null)).toBeNull();
    expect(overallRatingDisplay({ averageRating: null, reviewCount: 0 })).toBeNull();
    expect(overallRatingDisplay({ averageRating: 0, reviewCount: 0 })).toBeNull();
  });
  it('words the review count in singular and plural', () => {
    expect(overallRatingDisplay({ averageRating: 4, reviewCount: 1 })?.countLabel).toBe('1 review');
    expect(overallRatingDisplay({ averageRating: 4.3, reviewCount: 20 })?.countLabel).toBe('20 reviews');
  });
  it('shows an attribute from its first respondent and drops unrated ones', () => {
    const rows = attributeRatingRows(signals([attr('atmosphere', 'Atmosphere', 1, 4), attr('service', 'Service', 0, 0), attr('cleanliness', 'Cleanliness', 4, 4.25)]).data);
    expect(rows.map(r => [r.id, r.average, r.countLabel])).toEqual([['atmosphere', 4, '1 review'], ['cleanliness', 4.25, '4 reviews']]);
  });
  it('shows no attributes for an ineligible entity', () => {
    expect(attributeRatingRows(signals([attr('atmosphere', 'Atmosphere', 3, 4)], false).data)).toEqual([]);
    expect(attributeRatingRows(undefined)).toEqual([]);
  });
});
