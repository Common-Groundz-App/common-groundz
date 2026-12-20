import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttributeSignal } from '@/services/decisionSignalService';
import { isLovablePreviewHost } from '@/lib/previewHost';

const m = vi.hoisted(() => ({
  trust: { data: undefined as any, isLoading: false, error: null as any },
  track: vi.fn(),
  mounts: [] as string[],
  user: { id: 'A' } as { id: string } | null,
}));
vi.mock('@/hooks/useTrustMetrics', () => ({
  useTrustMetrics: (entityId: string) => { m.mounts.push(entityId); return m.trust; },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: m.user, isLoading: false }) }));
vi.mock('@/hooks/useEntityDecisionSignals', () => ({ useEntityDecisionSignals: () => ({}) }));
vi.mock('@/components/ui/info-tooltip', () => ({ InfoTooltip: () => null }));
vi.mock('@/utils/guestConversionTracker', () => ({ trackGuestEvent: m.track }));
import { RatingsAndTrustCard } from '../RatingsAndTrustCard';
import { RatingsTrustComparison } from '../RatingsTrustComparison';

function signals(attributes: AttributeSignal[], opts: { reviews?: number; rec?: [number, number]; repeat?: [number, number] } = {}) {
  const [recYes, recAll] = opts.rec ?? [0, 0];
  const [repYes, repAll] = opts.repeat ?? [0, 0];
  const scope = {
    total_reviews: opts.reviews ?? 20,
    recommendation: { yes: recYes, maybe: 0, no: recAll - recYes, explicit_respondents: recAll, display_eligible: recAll > 0, yes_rate: recAll ? Math.round((recYes / recAll) * 100) : null, inferred_yes: 0, inferred_no: 0, unknown: 0 },
    repeat_intent: { applicable: true, yes: repYes, maybe: 0, no: repAll - repYes, respondents: repAll, display_eligible: repAll > 0, yes_rate: repAll ? (repYes / repAll) * 100 : null },
    rating: { respondents: 20, average: 4, distribution: { 1: 0, 2: 0, 3: 0, 4: 20, 5: 0 } },
    timeline: { reviews_with_updates: 0, total_updates: 0 }, curated: {}, attributes,
  };
  return { data: { version: 1, entity_id: 'e1', entity_eligible: true, circle: null, community: scope } as any, isPending: false, isError: false };
}
const attr = (id: string, label: string, respondents: number, average: number): AttributeSignal => ({ id, label, respondents, average });
const show = (stats: any, decisionSignals: any, userId: string | null = 'A') =>
  render(
    <MemoryRouter>
      <RatingsAndTrustCard entityId="e1" userId={userId} entityType="place" stats={stats} decisionSignals={decisionSignals} />
    </MemoryRouter>,
  );
const compare = (preview: boolean) =>
  render(
    <MemoryRouter>
      <RatingsTrustComparison preview={preview} entityId="e1" userId="A" entityType="place" stats={{ averageRating: 4.3, reviewCount: 3 }} decisionSignals={signals([attr('service', 'Service', 3, 4)])} />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  });
  m.trust = { data: { ratingBreakdown: { 5: 33, 4: 67, 3: 0, 2: 0, 1: 0 }, ratingEvolution: [4, 4.3], lastUpdated: null, circleCertified: null }, isLoading: false, error: null };
  m.track.mockClear();
  m.user = { id: 'A' };
  m.mounts.length = 0;
  window.sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('unified Ratings & Trust card', () => {
  it('keeps the overall score, each detailed rating and each trust row on their own counts', () => {
    show({ averageRating: 4.3, reviewCount: 20 }, signals(
      [attr('atmosphere', 'Atmosphere', 4, 2), attr('cleanliness', 'Cleanliness', 1, 3), attr('service', 'Service', 0, 0)],
      { rec: [5, 6], repeat: [2, 8] },
    ));
    const overall = within(screen.getByTestId('ratings-trust-overall'));
    // Not the 2.5 mean of the detailed ratings.
    expect(overall.getByText('4.3')).toBeTruthy();
    expect(overall.getByText('20 reviews')).toBeTruthy();
    expect(screen.getAllByTestId('ratings-trust-attribute').map(row => row.textContent))
      .toEqual(['Atmosphere2.0(4 reviews)', 'Cleanliness3.0(1 review)']);
    const community = within(screen.getByTestId('ratings-trust-community'));
    expect(community.getByText('5 of 6 recommend')).toBeTruthy();
    expect(community.getByText('2 of 8 would visit again')).toBeTruthy();
    expect(community.getByText('Your Circle Recommends')).toBeTruthy();
    expect(screen.getByTestId('ratings-trust-card').querySelector('[data-layout]')?.getAttribute('data-layout')).toBe('three');
  });

  it('shows the same spread, Rating Evolution and last-updated wording as Trust Summary', () => {
    show({ averageRating: 4.3, reviewCount: 3 }, signals([]));
    const spread = within(screen.getByTestId('ratings-trust-distribution'));
    expect(spread.getByText('33%')).toBeTruthy();
    expect(spread.getByText('67%')).toBeTruthy();
    const evolution = within(screen.getByTestId('ratings-trust-evolution'));
    expect(evolution.getByText('Rating Evolution: 4 → 4.3')).toBeTruthy();
    expect(evolution.getByText('Last Updated: No recent activity')).toBeTruthy();
  });

  it('without detailed ratings: no detailed section and no empty column', () => {
    show({ averageRating: 3.6, reviewCount: 7 }, signals([]));
    expect(screen.queryByTestId('ratings-trust-attributes')).toBeNull();
    expect(screen.queryByText('Detailed Ratings')).toBeNull();
    expect(screen.getByTestId('ratings-trust-card').querySelector('[data-layout]')?.getAttribute('data-layout')).toBe('two');
  });

  it('with no reviews: stays visible, invents no score and shows no measured percentage', () => {
    m.trust = { data: { ratingBreakdown: {}, ratingEvolution: [], lastUpdated: null, circleCertified: null }, isLoading: false, error: null };
    show({ averageRating: null, reviewCount: 0 }, signals([], { reviews: 0 }));
    const card = screen.getByTestId('ratings-trust-card');
    expect(within(screen.getByTestId('ratings-trust-overall')).getByText('No ratings yet')).toBeTruthy();
    expect(screen.queryByTestId('ratings-trust-distribution')).toBeNull();
    expect(within(card).getByText('Rating Evolution: Not enough data')).toBeTruthy();
    expect(within(card).getAllByText('Not enough responses yet').length).toBeGreaterThan(0);
    expect(card.textContent).not.toMatch(/\d%/);
    expect(card.textContent).not.toMatch(/\d\.\d/);
  });

  it('one review: score and detailed ratings from the first reviewer', () => {
    show({ averageRating: 4, reviewCount: 1 }, signals([attr('story', 'Story', 1, 4)], { reviews: 1 }));
    expect(within(screen.getByTestId('ratings-trust-overall')).getByText('1 review')).toBeTruthy();
    expect(screen.getByTestId('ratings-trust-attribute').textContent).toBe('Story4.0(1 review)');
  });

  it('unavailable compact metrics have no measured progress, while an eligible zero stays measured', () => {
    show({ averageRating: 4, reviewCount: 3 }, signals([], { rec: [0, 3] }));
    const trust = within(screen.getByTestId('ratings-trust-community'));
    expect(trust.getAllByRole('progressbar')).toHaveLength(1);
    expect(trust.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
    expect(trust.getByText('0 of 3 recommend')).toBeTruthy();
    expect(trust.getByText('0%')).toBeTruthy();
  });

  it('guest compact Circle keeps the lock link without exposing a measured zero', () => {
    m.user = null;
    show({ averageRating: null, reviewCount: 0 }, signals([], { reviews: 0 }), null);
    const trust = within(screen.getByTestId('ratings-trust-community'));
    const link = trust.getByRole('link', { name: 'Sign up to unlock' });
    expect(link.getAttribute('href')).toContain('/auth?tab=signup&returnTo=');
    expect(trust.queryByRole('progressbar')).toBeNull();
    fireEvent.click(link);
    expect(m.track).toHaveBeenCalledWith('guest_clicked_signup_from_entity', { entityId: 'e1', surface: 'trust_summary_teaser' });
  });

  it('records the guest teaser once for a guest and never for a signed-in viewer', () => {
    const view = show({ averageRating: 4, reviewCount: 3 }, signals([]), null);
    view.rerender(
      <MemoryRouter>
        <RatingsAndTrustCard entityId="e1" userId={null} entityType="place" stats={{ averageRating: 4, reviewCount: 3 }} decisionSignals={signals([])} />
      </MemoryRouter>,
    );
    expect(m.track).toHaveBeenCalledTimes(1);
    expect(m.track).toHaveBeenCalledWith('guest_saw_trust_summary_teaser', { entityId: 'e1', surface: 'trust_summary_teaser' });
    cleanup();
    m.track.mockClear();
    show({ averageRating: 4, reviewCount: 3 }, signals([]));
    expect(m.track).not.toHaveBeenCalled();
  });

  it('a failed breakdown hides the spread and Rating Evolution but keeps the score', () => {
    m.trust = { data: undefined, isLoading: false, error: new Error('x') };
    show({ averageRating: 4, reviewCount: 3 }, signals([]));
    expect(screen.getByText('Unable to load trust metrics')).toBeTruthy();
    expect(screen.queryByTestId('ratings-trust-evolution')).toBeNull();
    expect(within(screen.getByTestId('ratings-trust-overall')).getByText('4.0')).toBeTruthy();
  });
});

describe('layout comparison switch', () => {
  it('outside a preview: the two existing cards, no switch, no unified card', () => {
    window.sessionStorage.setItem('cg:ratings-trust-layout', 'unified');
    compare(false);
    expect(screen.queryByTestId('ratings-trust-layout-switch')).toBeNull();
    expect(screen.queryByTestId('ratings-trust-card')).toBeNull();
    expect(screen.getByText('Trust Summary')).toBeTruthy();
    expect(screen.getByTestId('ratings-overview-card')).toBeTruthy();
  });

  it('in a preview: mounts only the chosen layout and remembers it for the session', () => {
    const first = compare(true);
    expect(screen.getByTestId('ratings-trust-card')).toBeTruthy();
    expect(screen.queryByText('Trust Summary')).toBeNull();
    expect(screen.queryByTestId('ratings-overview-card')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Classic cards' }));
    expect(screen.queryByTestId('ratings-trust-card')).toBeNull();
    expect(screen.getByText('Trust Summary')).toBeTruthy();
    expect(screen.getByTestId('ratings-overview-card')).toBeTruthy();
    expect(window.sessionStorage.getItem('cg:ratings-trust-layout')).toBe('classic');

    first.unmount();
    compare(true);
    expect(screen.getByRole('button', { name: 'Classic cards' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByTestId('ratings-trust-card')).toBeNull();
  });

  it('treats only Lovable preview addresses as a preview', () => {
    for (const host of [
      'id-preview--1ce0faa5-5842-4fa5-acb5-1f9e3bdad6b9.lovable.app',
      'id-preview-6--1ce0faa5-5842-4fa5-acb5-1f9e3bdad6b9.lovable.app',
      'preview--common-groundz.lovable.app',
      '1ce0faa5-5842-4fa5-acb5-1f9e3bdad6b9.lovableproject.com',
    ]) expect(isLovablePreviewHost(host), host).toBe(true);
    for (const host of ['common-groundz.lovable.app', 'commongroundz.com', 'preview--x.example.com', 'project--1ce0faa5-5842-4fa5-acb5-1f9e3bdad6b9.lovable.app', '', null])
      expect(isLovablePreviewHost(host), String(host)).toBe(false);
  });
});
