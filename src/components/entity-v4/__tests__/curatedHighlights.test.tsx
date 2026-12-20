import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { EntityDecisionSignals, CuratedFieldSignal } from '@/services/decisionSignalService';
import { curatedHighlightsDisplay, showMoreLabel, visibleMentions } from '../curatedHighlightsDisplay';

const state = vi.hoisted(() => ({ user: null as { id: string } | null, loading: false, mobile: false, fetch: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: state.user, isLoading: state.loading }) }));
vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => state.mobile }));
vi.mock('@/services/decisionSignalService', () => ({ fetchEntityDecisionSignals: (...args: unknown[]) => state.fetch(...args) }));
vi.mock('@/hooks/useTrustMetrics', () => ({ useTrustMetrics: () => ({ data: { ratingBreakdown: {}, ratingEvolution: [] }, isLoading: false }) }));
vi.mock('@/hooks/use-entity-posts', () => ({ useEntityPosts: () => ({ items: [], isLoading: false, fetchFirst: vi.fn(), fetchNext: vi.fn(), reset: vi.fn() }) }));
vi.mock('@/components/ui/info-tooltip', () => ({ InfoTooltip: () => null }));
vi.mock('@/utils/guestConversionTracker', () => ({ trackGuestEvent: vi.fn() }));
import { ReviewHighlightsCard } from '../ReviewHighlightsCard';
import { EntityTabsContent } from '../EntityTabsContent';

function field(prefix: string, count = 5): CuratedFieldSignal {
  return { respondents: 8, display_eligible: true, tags: Array.from({ length: count }, (_, index) => ({ id: `${prefix}_${index}`, label: `${prefix} ${index}`, emoji: '✨', sentiment: null, reviewers: 8 - index, display_eligible: true })) };
}
function payload(entity_id = 'e1'): EntityDecisionSignals {
  return { version: 1, entity_id, entity_eligible: true, circle: null, community: {
    total_reviews: 20,
    recommendation: { yes: 4, maybe: 1, no: 0, explicit_respondents: 5, display_eligible: true, yes_rate: 80, inferred_yes: 0, inferred_no: 0, unknown: 0 },
    repeat_intent: { applicable: true, yes: 3, maybe: 1, no: 1, respondents: 5, display_eligible: true, yes_rate: 60 },
    rating: { respondents: 0, average: null, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
    timeline: { reviews_with_updates: 0, total_updates: 0 }, attributes: [],
    curated: { liked: field('liked'), could_be_better: field('watch'), best_for: field('best'), food_tags: field('food') },
  } };
}
const query = (data?: EntityDecisionSignals, isPending = false, isError = false) => ({ data, isPending, isError });
const props = (data = payload(), entityId = 'e1', entityType = 'food') => ({ entityId, entityType, decisionSignals: query(data) });
beforeEach(() => {
  state.user = null; state.loading = false; state.mobile = false; state.fetch.mockReset();
  // jsdom has no ResizeObserver; the Ratings & Trust card measures its width with one.
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('server-authoritative curated display', () => {
  it('requires the field display flag even with eight respondents', () => {
    const data = payload(); data.community.curated.liked.display_eligible = false;
    expect(curatedHighlightsDisplay(data, 'food').map(g => g.field)).not.toContain('liked');
  });
  it('requires the tag display flag even with eight reviewers', () => {
    const data = payload(); data.community.curated.liked.tags[0].display_eligible = false;
    expect(curatedHighlightsDisplay(data, 'food')[0].tags.map(t => t.id)).not.toContain('liked_0');
  });
  it('preserves server order without inventing an ordinal or a new ranking', () => {
    const data = payload(); data.community.curated.liked.tags.reverse();
    expect(curatedHighlightsDisplay(data, 'food')[0].tags.map(t => t.id)).toEqual(['liked_4', 'liked_3', 'liked_2', 'liked_1', 'liked_0']);
  });
  it('suppresses duplicate ids without adding their reviewer counts', () => {
    const data = payload(); data.community.curated.liked.tags.push(data.community.curated.liked.tags[0]);
    const tags = curatedHighlightsDisplay(data, 'food')[0].tags;
    expect(tags).toHaveLength(5); expect(tags[0].reviewers).toBe(8);
  });
  it('hides food descriptors on non-food entities and ignores unknown fields', () => {
    const data = payload(); data.community.curated.custom = field('custom');
    expect(curatedHighlightsDisplay(data, 'place').map(g => g.field)).toEqual(['liked', 'could_be_better', 'best_for']);
  });
  it('does not read Circle tags or custom-only observations', () => {
    const data = payload(); data.circle = data.community; data.community = { ...data.community, curated: {} };
    expect(curatedHighlightsDisplay(data, 'food')).toEqual([]);
  });
  it('applies exact desktop initial limits 3/2/3/3', () => {
    const shown = visibleMentions(curatedHighlightsDisplay(payload(), 'food'), false, false);
    expect(shown.groups.map(g => g.tags.length)).toEqual([3, 2, 3, 3]); expect(shown.hidden).toBe(9);
  });
  it('caps mobile at six and reserves a slot for every eligible group', () => {
    const shown = visibleMentions(curatedHighlightsDisplay(payload(), 'food'), true, false);
    expect(shown.groups.map(g => g.tags.length)).toEqual([2, 2, 1, 1]); expect(shown.hidden).toBe(14);
  });
  it('fills spare mobile capacity without exceeding per-group caps', () => {
    const groups = curatedHighlightsDisplay(payload(), 'place').filter(g => g.field === 'liked');
    expect(visibleMentions(groups, true, false).groups[0].tags).toHaveLength(3);
  });
  it('expands all eligible tags, retaining each server-ordered list', () => {
    const groups = curatedHighlightsDisplay(payload(), 'food');
    const shown = visibleMentions(groups, true, true);
    expect(shown.groups).toEqual(groups); expect(shown.hidden).toBe(0);
  });
  it('hides an ineligible entity and empty fields', () => {
    const data = payload(); data.entity_eligible = false;
    expect(curatedHighlightsDisplay(data, 'food')).toEqual([]);
    data.entity_eligible = true; data.community.curated = {};
    expect(curatedHighlightsDisplay(data, 'food')).toEqual([]);
  });
});

describe('recurring custom phrases from the server', () => {
  it('shows a custom phrase like any other mention: plain text, server count, no source badge', () => {
    const data = payload();
    data.community.curated.liked.tags.unshift({ id: 'custom:liked:abc', label: '<img src=x> Quite place', sentiment: 'positive', emoji: null, reviewers: 9, display_eligible: true, source: 'custom' });
    render(<ReviewHighlightsCard {...props(data)} />);
    const first = within(screen.getByRole('list', { name: 'Highlights' })).getAllByRole('listitem')[0];
    expect(first.textContent).toBe('<img src=x> Quite place · 9, 9 reviewers');
    expect(first.querySelector('img')).toBeNull();
    expect(screen.getByRole('region').textContent).not.toMatch(/custom/i);
  });
  it('still requires the server display flag for a custom phrase', () => {
    const data = payload();
    data.community.curated.liked.tags.unshift({ id: 'custom:liked:abc', label: 'Once only', sentiment: 'positive', emoji: null, reviewers: 1, display_eligible: false, source: 'custom' });
    expect(curatedHighlightsDisplay(data, 'food')[0].tags.map(t => t.label)).not.toContain('Once only');
  });
});

describe('phone places for reviewer-typed phrases', () => {
  const tag = (label: string, reviewers: number, typed = false) => ({ id: `${typed ? 'custom:' : ''}${label}`, label, emoji: null, sentiment: null, reviewers, display_eligible: true, ...(typed ? { source: 'custom' as const } : { source: 'canonical' as const }) });
  const kapoor = () => {
    const data = payload();
    data.community.curated = {
      liked: { respondents: 3, display_eligible: true, tags: [tag('Great ambience', 3), tag('Good service', 3), tag('Very clean', 3), tag('Quite place', 3, true)] },
      could_be_better: { respondents: 3, display_eligible: true, tags: [tag('Hard to find', 3), tag('pricey', 2, true)] },
      best_for: { respondents: 3, display_eligible: true, tags: [tag('Family', 3), tag('Celebrations', 3), tag('party', 2, true)] },
    };
    return data;
  };
  const labels = (data: EntityDecisionSignals, mobile = true, expanded = false) => {
    const shown = visibleMentions(curatedHighlightsDisplay(data, 'place'), mobile, expanded);
    return { labels: shown.groups.map(g => g.tags.map(t => t.label)), hidden: shown.hidden, tags: shown.groups.flatMap(g => g.tags) };
  };

  it('shows two typed phrases among six on a phone, keeping every group leader and server order', () => {
    const shown = labels(kapoor());
    expect(shown.labels).toEqual([['Great ambience', 'Quite place'], ['Hard to find', 'pricey'], ['Family', 'Celebrations']]);
    expect(shown.hidden).toBe(3);
  });
  it('never changes the reviewer counts it is given', () => {
    expect(labels(kapoor()).tags.map(t => t.reviewers)).toEqual([3, 3, 3, 2, 3, 3]);
  });
  it('leaves the desktop selection and the expanded list in server order', () => {
    expect(labels(kapoor(), false).labels).toEqual([['Great ambience', 'Good service', 'Very clean'], ['Hard to find', 'pricey'], ['Family', 'Celebrations', 'party']]);
    expect(labels(kapoor(), true, true).labels[0]).toEqual(['Great ambience', 'Good service', 'Very clean', 'Quite place']);
  });
  it('gives typed phrases at most two places and one per group, choosing the most reviewers', () => {
    const data = kapoor();
    data.community.curated.liked.tags.push(tag('roomy', 2, true));
    data.community.curated.best_for.tags[2] = tag('party', 3, true);
    const shown = labels(data);
    expect(shown.labels).toEqual([['Great ambience', 'Good service', 'Quite place'], ['Hard to find'], ['Family', 'party']]);
    expect(shown.tags.filter(t => t.source === 'custom')).toHaveLength(2);
  });
  it('counts a typed phrase that already leads its group towards the two places', () => {
    const data = kapoor();
    data.community.curated.could_be_better.tags = [tag('pricey', 3, true), tag('Hard to find', 2)];
    expect(labels(data).tags.filter(t => t.source === 'custom').map(t => t.label)).toEqual(['Quite place', 'pricey']);
  });
  it('keeps the previous phone selection when no typed phrase is eligible', () => {
    const data = kapoor();
    Object.values(data.community.curated).forEach(f => { f.tags = f.tags.filter(t => t.source !== 'custom'); });
    expect(labels(data).labels).toEqual([['Great ambience', 'Good service', 'Very clean'], ['Hard to find'], ['Family', 'Celebrations']]);
  });
  it('never exceeds six mentions or a group limit', () => {
    const data = payload();
    Object.values(data.community.curated).forEach(f => f.tags.forEach((t, i) => { if (i > 0) t.source = 'custom'; }));
    const shown = visibleMentions(curatedHighlightsDisplay(data, 'food'), true, false);
    expect(shown.groups.map(g => g.tags.length)).toEqual([2, 2, 1, 1]);
    expect(shown.groups.flatMap(g => g.tags).filter(t => t.source === 'custom')).toHaveLength(2);
  });
});

describe('show more wording', () => {
  it('uses the singular for one hidden mention and the plural otherwise', () => {
    expect(showMoreLabel(1)).toBe('Show 1 more mention');
    expect(showMoreLabel(2)).toBe('Show 2 more mentions');
    expect(showMoreLabel(14)).toBe('Show 14 more mentions');
  });
  it('renders the singular, then Show fewer once expanded', () => {
    const data = payload();
    data.community.curated = { liked: field('liked', 4) };
    render(<ReviewHighlightsCard {...props(data)} />);
    const button = screen.getByRole('button');
    expect(button.textContent).toBe('Show 1 more mention');
    fireEvent.click(button);
    expect(button.textContent).toBe('Show fewer');
    fireEvent.click(button);
    expect(button.textContent).toBe('Show 1 more mention');
  });
});

describe('progressive disclosure and partition boundaries', () => {
  it('shows six mobile mentions and expands/collapses all twenty eligible mentions', () => {
    state.mobile = true; render(<ReviewHighlightsCard {...props()} />);
    const region = screen.getByRole('region');
    expect(within(region).getAllByRole('listitem')).toHaveLength(6);
    fireEvent.click(within(region).getByRole('button'));
    expect(within(region).getAllByRole('listitem')).toHaveLength(20);
    fireEvent.click(within(region).getByRole('button'));
    expect(within(region).getAllByRole('listitem')).toHaveLength(6);
  });
  it('resets expansion on entity and account changes before showing the next partition', () => {
    const view = render(<ReviewHighlightsCard {...props()} />);
    fireEvent.click(screen.getByRole('button'));
    view.rerender(<ReviewHighlightsCard {...props(payload('e2'), 'e2')} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(11);
    fireEvent.click(screen.getByRole('button'));
    state.user = { id: 'B' };
    view.rerender(<ReviewHighlightsCard {...props(payload('e2'), 'e2')} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(11);
  });
  it('rejects previous entity data and stays quiet during initial loading/error/auth settling', () => {
    const view = render(<ReviewHighlightsCard {...props(payload(), 'e2')} />);
    expect(screen.queryByRole('region')).toBeNull();
    view.rerender(<ReviewHighlightsCard entityId="e1" decisionSignals={query(undefined, true)} />);
    expect(screen.queryByRole('region')).toBeNull();
    view.rerender(<ReviewHighlightsCard entityId="e1" decisionSignals={query(undefined, false, true)} />);
    expect(screen.queryByRole('region')).toBeNull();
    state.loading = true; view.rerender(<ReviewHighlightsCard {...props()} />);
    expect(screen.queryByRole('region')).toBeNull();
  });
  it('keeps same-entity cached mentions during a background refresh error', () => {
    render(<ReviewHighlightsCard {...props()} decisionSignals={query(payload(), false, true)} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(11);
  });
});

it('shares one real query between highlights and existing metrics, preserving viewer-keyed refresh', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  state.fetch.mockResolvedValue(payload());
  const entity = { id: 'e1', name: 'Example', type: 'food' } as React.ComponentProps<typeof EntityTabsContent>['entity'];
  const tree = () => <QueryClientProvider client={client}><MemoryRouter><EntityTabsContent entity={entity} /></MemoryRouter></QueryClientProvider>;
  const view = render(tree());
  await waitFor(() => expect(screen.getByRole('region', { name: 'What Reviewers Mention' })).toBeInTheDocument());
  expect(state.fetch).toHaveBeenCalledTimes(1);
  expect(screen.getAllByRole('progressbar').map(bar => bar.getAttribute('aria-valuenow')).filter(value => value !== null)).toEqual(['80', '60']);
  view.rerender(tree());
  expect(state.fetch).toHaveBeenCalledTimes(1);
  await client.invalidateQueries({ queryKey: ['entity-decision-signals', 'e1', 'guest'] });
  expect(state.fetch).toHaveBeenCalledTimes(2);
  let resolve: ((value: EntityDecisionSignals) => void) | undefined;
  state.fetch.mockImplementation(() => new Promise<EntityDecisionSignals>(done => { resolve = done; }));
  state.user = { id: 'B' }; view.rerender(tree());
  await waitFor(() => expect(state.fetch).toHaveBeenCalledTimes(3));
  expect(screen.queryByRole('region', { name: 'What Reviewers Mention' })).toBeNull();
  expect(screen.queryAllByRole('progressbar').filter(bar => bar.hasAttribute('aria-valuenow'))).toHaveLength(0);
  resolve?.({ ...payload(), circle: payload().community });
  await waitFor(() => expect(screen.getByRole('region', { name: 'What Reviewers Mention' })).toBeInTheDocument());
  expect(state.fetch.mock.calls[2].slice(0, 2)).toEqual(['e1', 'B']);
  view.unmount(); client.clear();
});

describe('typed food descriptors (Step 3B.1 server shape)', () => {
  // Shape returned by the deployed aggregation for a reviewer-typed descriptor:
  // custom id, no sentiment, no emoji, source "custom".
  const typed = { id: 'custom:food_tags:' + 'a'.repeat(64), label: 'Garlicky', sentiment: null, emoji: null, reviewers: 3, display_eligible: true, source: 'custom' as const };
  const single = { ...typed, id: 'custom:food_tags:' + 'b'.repeat(64), label: 'Smoky', reviewers: 1, display_eligible: false };
  const spicy = { id: 'Spicy', label: 'Spicy', sentiment: null, emoji: '🌶️', reviewers: 2, display_eligible: true, source: 'canonical' as const };
  const food = () => { const data = payload(); data.community.curated.food_tags = { respondents: 3, display_eligible: true, tags: [typed, spicy, single] }; return data; };

  it('passes the fail-closed parser unchanged', async () => {
    const { parseEntityDecisionSignals } = await vi.importActual<typeof import('@/services/decisionSignalService')>('@/services/decisionSignalService');
    expect(parseEntityDecisionSignals(JSON.parse(JSON.stringify(food())), true).community.curated.food_tags.tags[0]).toEqual(typed);
  });
  it('shows an eligible typed descriptor beside predefined ones in server order, for food entities only', () => {
    const group = curatedHighlightsDisplay(food(), 'food').find(g => g.field === 'food_tags');
    expect(group?.tags.map(t => [t.label, t.reviewers])).toEqual([['Garlicky', 3], ['Spicy', 2]]);
    expect(curatedHighlightsDisplay(food(), 'place').map(g => g.field)).not.toContain('food_tags');
  });
  it('renders it as plain text with its count and no badge', () => {
    render(<ReviewHighlightsCard {...props(food())} />);
    const chip = screen.getByText('Garlicky').closest('li');
    expect(chip).not.toBeNull();
    expect(chip?.textContent).toContain('3');
    expect(chip?.textContent?.toLowerCase()).not.toContain('custom');
    expect(screen.queryByText('Smoky')).toBeNull();
  });
});
