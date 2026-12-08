import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScopeSignals } from '@/services/decisionSignalService';
import { recommendationDisplay } from '../recommendationDisplay';

const m = vi.hoisted(() => ({
  user: null as { id: string } | null,
  query: { data: undefined as any, isPending: false, isError: false },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: m.user, isLoading: false }) }));
vi.mock('@/hooks/useEntityDecisionSignals', () => ({ useEntityDecisionSignals: () => m.query }));
vi.mock('@/components/ui/info-tooltip', () => ({ InfoTooltip: () => null }));
vi.mock('@/utils/guestConversionTracker', () => ({ trackGuestEvent: vi.fn() }));
import { RecommendationMetrics } from '../RecommendationMetrics';

function scope(yes = 0, maybe = 0, no = 0, eligible = false, rate: number | null = null, total = 7): ScopeSignals {
  return {
    total_reviews: total,
    recommendation: { yes, maybe, no, explicit_respondents: yes + maybe + no, display_eligible: eligible, yes_rate: rate, inferred_yes: 5, inferred_no: 1, unknown: 0 },
    repeat_intent: { applicable: false, yes: 0, maybe: 0, no: 0, respondents: 0, display_eligible: false, yes_rate: null },
    rating: { respondents: 7, average: 3.6, distribution: { 1: 0, 2: 1, 3: 2, 4: 3, 5: 1 } },
    timeline: { reviews_with_updates: 0, total_updates: 0 }, curated: {}, attributes: [],
  };
}
function payload(circle: ScopeSignals | null, community: ScopeSignals) {
  return { version: 1, entity_id: 'e1', entity_eligible: true, circle, community };
}
beforeEach(() => { m.user = { id: 'A' }; m.query = { data: undefined, isPending: false, isError: false }; });
afterEach(cleanup);

describe('explicit recommendation presentation rules', () => {
  it('does not mix five inferred Yes answers into one explicit No', () => {
    expect(recommendationDisplay(scope(0, 0, 1))).toEqual({ kind: 'sparse' });
  });
  it('uses server eligibility, not a client-side respondent threshold', () => {
    expect(recommendationDisplay(scope(3, 0, 0, false, 100))).toEqual({ kind: 'sparse' });
  });
  it('never substitutes zero for a missing server rate', () => {
    expect(recommendationDisplay(scope(3, 0, 0, true, null))).toEqual({ kind: 'sparse' });
  });
  it('retains a real eligible zero-percent consensus', () => {
    expect(recommendationDisplay(scope(0, 2, 3, true, 0))).toEqual({ kind: 'eligible', rate: 0, yes: 0, respondents: 5 });
  });
  it('counts Maybe and No as explicit respondents without treating them as Yes', () => {
    expect(recommendationDisplay(scope(4, 1, 0, true, 80))).toEqual({ kind: 'eligible', rate: 80, yes: 4, respondents: 5 });
  });
  it('keeps one Yes, one Maybe and one No eligible when the server allows display', () => {
    expect(recommendationDisplay(scope(1, 1, 1, true, 33.3))).toEqual({ kind: 'eligible', rate: 33.3, yes: 1, respondents: 3 });
  });
  it('keeps three explicit No or Maybe responses eligible at zero percent', () => {
    expect(recommendationDisplay(scope(0, 1, 2, true, 0))).toEqual({ kind: 'eligible', rate: 0, yes: 0, respondents: 3 });
  });
  it('distinguishes an empty Circle from historical reviews without explicit responses', () => {
    expect(recommendationDisplay(scope(0, 0, 0, false, null, 0))).toEqual({ kind: 'empty' });
    expect(recommendationDisplay(scope())).toEqual({ kind: 'sparse' });
  });
  it('renders each eligible scope independently with its server-provided rate', () => {
    m.query.data = payload(scope(), scope(4, 1, 0, true, 80));
    render(<MemoryRouter><RecommendationMetrics entityId="e1" decisionSignals={m.query} /></MemoryRouter>);
    const bars = screen.getAllByRole('progressbar');
    expect(bars).toHaveLength(1);
    expect(bars[0].getAttribute('aria-valuenow')).toBe('80');
  });
  it('does not retain a previous viewer percentage while the new partition loads', () => {
    m.query.data = payload(scope(4, 1, 0, true, 80), scope());
    const { rerender } = render(<MemoryRouter><RecommendationMetrics entityId="e1" decisionSignals={m.query} /></MemoryRouter>);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('80');
    m.user = { id: 'B' };
    m.query = { data: undefined, isPending: true, isError: false };
    rerender(<MemoryRouter><RecommendationMetrics entityId="e1" decisionSignals={m.query} /></MemoryRouter>);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});