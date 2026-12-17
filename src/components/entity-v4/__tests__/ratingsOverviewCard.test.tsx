import React from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AttributeSignal } from '@/services/decisionSignalService';
import { ATTRIBUTE_RATINGS } from '@/components/profile/reviews/questionnaire/registry';
import { attributeRatingRows, overallRatingDisplay } from '../ratingsOverviewDisplay';

vi.mock('@/hooks/useTrustMetrics', () => ({
  useTrustMetrics: () => ({ data: { ratingBreakdown: { 5: 50, 4: 25, 3: 25, 2: 0, 1: 0 } }, isLoading: false }),
}));
vi.mock('@/hooks/useEntityDecisionSignals', () => ({ useEntityDecisionSignals: () => ({}) }));
import { RatingsOverviewCard } from '../RatingsOverviewCard';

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
const show = (stats: any, decisionSignals: any) =>
  render(<RatingsOverviewCard entityId="e1" userId={null} stats={stats} decisionSignals={decisionSignals} />);
afterEach(cleanup);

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

describe('ratings overview card', () => {
  it('is hidden with zero reviews', () => {
    show({ averageRating: null, reviewCount: 0 }, signals([]));
    expect(screen.queryByTestId('ratings-overview-card')).toBeNull();
  });

  it('one review without detailed ratings: overall and spread only, no empty column', () => {
    show({ averageRating: 5, reviewCount: 1 }, signals([]));
    const overall = within(screen.getByTestId('ratings-overview-overall'));
    expect(overall.getByText('5.0')).toBeTruthy();
    expect(overall.getByText('Excellent')).toBeTruthy();
    expect(overall.getByText('1 review')).toBeTruthy();
    expect(within(screen.getByTestId('ratings-overview-distribution')).getByText('50%')).toBeTruthy();
    expect(screen.queryByTestId('ratings-overview-attributes')).toBeNull();
    expect(screen.getByTestId('ratings-overview-card').querySelector('[data-layout]')?.getAttribute('data-layout')).toBe('two');
  });

  it('keeps the overall score and each attribute on their own counts', () => {
    show({ averageRating: 4.3, reviewCount: 20 }, signals([attr('atmosphere', 'Atmosphere', 4, 2), attr('cleanliness', 'Cleanliness', 1, 3), attr('service', 'Service', 0, 0)]));
    const overall = within(screen.getByTestId('ratings-overview-overall'));
    // Not the 2.5 mean of the attribute averages.
    expect(overall.getByText('4.3')).toBeTruthy();
    expect(overall.getByText('20 reviews')).toBeTruthy();
    const rows = screen.getAllByTestId('ratings-overview-attribute');
    expect(rows.map(row => row.textContent)).toEqual(['Atmosphere2.0(4 reviews)', 'Cleanliness3.0(1 review)']);
    expect(screen.getByRole('img', { name: 'Atmosphere: 2.0 of 5' })).toBeTruthy();
    expect(screen.getByTestId('ratings-overview-card').querySelector('[data-layout]')?.getAttribute('data-layout')).toBe('three');
  });

  it('still shows the overall score when the detailed ratings fail to load', () => {
    show({ averageRating: 4, reviewCount: 3 }, { data: undefined, isPending: false, isError: true });
    expect(within(screen.getByTestId('ratings-overview-overall')).getByText('3 reviews')).toBeTruthy();
    expect(screen.queryByTestId('ratings-overview-attributes')).toBeNull();
  });

  for (const [type, attributes] of Object.entries(ATTRIBUTE_RATINGS)) {
    it(`${type}: shows its ${attributes.length} detailed ratings`, () => {
      show({ averageRating: 4, reviewCount: 2 }, signals(attributes.map((a, i) => attr(a.id, a.label, i + 1, 4))));
      expect(screen.queryAllByTestId('ratings-overview-attribute').map(row => row.textContent))
        .toEqual(attributes.map((a, i) => `${a.label}4.0(${i + 1} ${i === 0 ? 'review' : 'reviews'})`));
      expect(!!screen.queryByTestId('ratings-overview-attributes')).toBe(attributes.length > 0);
    });
  }
});
