import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RepeatIntentSignal } from '@/services/decisionSignalService';
import { repeatIntentCopy, repeatIntentDisplay } from '../repeatIntentDisplay';

const m = vi.hoisted(() => ({ authLoading: false }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, isLoading: m.authLoading }) }));
vi.mock('@/hooks/useEntityDecisionSignals', () => ({ useEntityDecisionSignals: () => ({}) }));
vi.mock('@/components/ui/info-tooltip', () => ({ InfoTooltip: () => null }));
import { RepeatIntentMetric } from '../RepeatIntentMetric';

function intent(yes = 0, maybe = 0, no = 0, eligible = false, rate: number | null = null, applicable = true): RepeatIntentSignal {
  return { applicable, yes, maybe, no, respondents: yes + maybe + no, display_eligible: eligible, yes_rate: rate };
}
function query(repeat: RepeatIntentSignal, entityEligible = true) {
  const scope = {
    total_reviews: 20,
    // Deliberately different from the repeat-intent population.
    recommendation: { yes: 9, maybe: 0, no: 0, explicit_respondents: 9, display_eligible: true, yes_rate: 100, inferred_yes: 0, inferred_no: 0, unknown: 0 },
    repeat_intent: repeat,
    rating: { respondents: 20, average: 4, distribution: { 1: 0, 2: 0, 3: 0, 4: 20, 5: 0 } },
    timeline: { reviews_with_updates: 0, total_updates: 0 }, curated: {}, attributes: [],
  };
  return { data: { version: 1, entity_id: 'e1', entity_eligible: entityEligible, circle: null, community: scope } as any, isPending: false, isError: false };
}
const loading = { data: undefined, isPending: true, isError: false };
beforeEach(() => { m.authLoading = false; });
afterEach(cleanup);

describe('repeat intent wording', () => {
  const LABELS: Record<string, [string, string]> = {
    place: ['Would Visit Again', 'would visit again'],
    product: ['Would Buy Again', 'would buy again'],
    food: ['Would Order Again', 'would order again'],
    movie: ['Would Watch Again', 'would watch again'],
    book: ['Would Read Again', 'would read again'],
    app: ['Would Keep Using', 'would keep using'],
    tv_show: ['Would Keep Watching', 'would keep watching'],
    game: ['Would Play Again', 'would play again'],
    experience: ['Would Do Again', 'would do again'],
    brand: ['Would Buy From Again', 'would buy from again'],
    event: ['Would Attend Again', 'would attend again'],
    service: ['Would Use Again', 'would use again'],
    professional: ['Would Work With Again', 'would work with again'],
    others: ['Would Choose Again', 'would choose again'],
  };
  for (const [type, [label, phrase]] of Object.entries(LABELS)) {
    it(`${type}: ${label}`, () => expect(repeatIntentCopy(type)).toEqual({ label, phrase }));
  }
  it('course has no repeat intent', () => expect(repeatIntentCopy('course')).toBeNull());
  it('an unknown type is never worded as others', () => {
    expect(repeatIntentCopy('widget')).toBeNull();
    expect(repeatIntentCopy(null)).toBeNull();
  });
});

describe('repeat intent presentation rules', () => {
  it('hides when the server says it does not apply', () => {
    expect(repeatIntentDisplay(intent(5, 0, 0, true, 100, false))).toEqual({ kind: 'hidden' });
  });
  it('uses server eligibility, not a client-side threshold', () => {
    expect(repeatIntentDisplay(intent(3, 0, 0, false, 100))).toEqual({ kind: 'sparse' });
  });
  it('never substitutes zero for a missing server rate', () => {
    expect(repeatIntentDisplay(intent(3, 0, 0, true, null))).toEqual({ kind: 'sparse' });
  });
  it('counts Maybe as a response, not as Yes', () => {
    expect(repeatIntentDisplay(intent(4, 1, 0, true, 80))).toEqual({ kind: 'eligible', rate: 80, yes: 4, respondents: 5 });
  });
  it('keeps a real eligible zero percent', () => {
    expect(repeatIntentDisplay(intent(0, 1, 2, true, 0))).toEqual({ kind: 'eligible', rate: 0, yes: 0, respondents: 3 });
  });
});

describe('repeat intent row', () => {
  it('shows the server rate with repeat-intent counts, not recommendation counts', () => {
    render(<RepeatIntentMetric entityType="place" decisionSignals={query(intent(4, 1, 0, true, 80))} />);
    expect(screen.getByText('Would Visit Again')).toBeTruthy();
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getByText('4 of 5 would visit again')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('80');
  });
  it('rounds the server rate for display only', () => {
    render(<RepeatIntentMetric entityType="product" decisionSignals={query(intent(1, 1, 1, true, 33.3))} />);
    expect(screen.getByText('33%')).toBeTruthy();
    expect(screen.getByText('1 of 3 would buy again')).toBeTruthy();
  });
  it('shows a real 0% as a result, not as missing data', () => {
    render(<RepeatIntentMetric entityType="movie" decisionSignals={query(intent(0, 1, 2, true, 0))} />);
    expect(screen.getByText('0%')).toBeTruthy();
    expect(screen.getByText('0 of 3 would watch again')).toBeTruthy();
    expect(screen.queryByText('Not enough responses yet')).toBeNull();
  });
  it('shows a ghost bar and caption, never 0%, when responses are insufficient', () => {
    render(<RepeatIntentMetric entityType="place" decisionSignals={query(intent(1, 0, 1))} />);
    expect(screen.getByText('Not enough responses yet')).toBeTruthy();
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
  it('renders for guests, with no lock', () => {
    render(<RepeatIntentMetric entityType="place" decisionSignals={query(intent(3, 0, 0, true, 100))} />);
    expect(screen.getByText('3 of 3 would visit again')).toBeTruthy();
    expect(screen.queryByText(/Sign up/)).toBeNull();
  });
  it('hides without reserving a row for course, unknown types and inapplicable signals', () => {
    for (const el of [
      <RepeatIntentMetric entityType="course" decisionSignals={loading} />,
      <RepeatIntentMetric entityType="widget" decisionSignals={query(intent(4, 1, 0, true, 80))} />,
      <RepeatIntentMetric entityType="place" decisionSignals={query(intent(0, 0, 0, false, null, false))} />,
      <RepeatIntentMetric entityType="place" decisionSignals={query(intent(4, 1, 0, true, 80), false)} />,
      <RepeatIntentMetric entityType="place" decisionSignals={{ data: undefined, isPending: false, isError: true }} />,
    ]) {
      const { container } = render(el);
      expect(container.innerHTML).toBe('');
      cleanup();
    }
  });
  it('shows only a skeleton, never a generic label, while the entity type resolves', () => {
    render(<RepeatIntentMetric entityType={null} decisionSignals={query(intent(4, 1, 0, true, 80))} />);
    expect(screen.getByTestId('repeat-intent-loading')).toBeTruthy();
    expect(screen.queryByText(/Would/)).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
  });
  it('shows the label with a skeleton, no value, while signals load', () => {
    render(<RepeatIntentMetric entityType="place" decisionSignals={loading} />);
    expect(screen.getByText('Would Visit Again')).toBeTruthy();
    expect(screen.queryByText('—')).toBeNull();
    expect(screen.queryByText('Not enough responses yet')).toBeNull();
  });
  it('does not show loaded values while the viewer is still settling', () => {
    m.authLoading = true;
    render(<RepeatIntentMetric entityType="place" decisionSignals={query(intent(4, 1, 0, true, 80))} />);
    expect(screen.queryByText('80%')).toBeNull();
  });
});
