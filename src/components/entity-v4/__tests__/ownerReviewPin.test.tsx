import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ user: { id: 'me' } as { id: string } | null, isLoading: false }));
const circle = vi.hoisted(() => ({ ids: [] as string[], loading: false, error: null as string | null }));
const prompt = vi.hoisted(() => ({ config: null as any, requireAuth: vi.fn() }));
vi.mock('@/hooks/useAuthPrompt', () => ({ useAuthPrompt: () => ({ requireAuth: (config: any) => { prompt.requireAuth(config); if (auth.user) return true; prompt.config = config; return false; } }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useCircleReviews', () => ({ useCircleReviews: () => ({ circleReviews: [], circleUserIds: circle.ids, isLoading: circle.loading, error: circle.error }) }));
vi.mock('@/utils/guestConversionTracker', () => ({ trackGuestEvent: vi.fn() }));
const { card, mounts } = vi.hoisted(() => {
  const mounts = { count: 0, byId: new Map<string, number>() };
  const React = require('react');
  const card = ({ review, bannerAction, isPrivateReview, isOwnerPublicReview, mediaSuspended }: any) => {
    React.useEffect(() => {
      if (isPrivateReview || isOwnerPublicReview) mounts.count++;
      mounts.byId.set(review.id, (mounts.byId.get(review.id) ?? 0) + 1);
    }, []);
    return (
      <article data-testid="review" data-id={review.id}>
        {(isPrivateReview || isOwnerPublicReview) && <div>{isPrivateReview ? 'Only visible to you' : 'Your Review · Public'}{bannerAction}</div>}
        {!mediaSuspended && <video data-testid="media" />}
        <button>owner action</button>
      </article>
    );
  };
  return { card, mounts };
});
vi.mock('@/components/ReviewCard', () => ({ default: card }));
vi.mock('@/components/entity-v4/TimelineReviewCard', () => ({ TimelineReviewCard: card }));
vi.mock('@/components/profile/reviews/ReviewTimelineViewer', () => ({ ReviewTimelineViewer: () => null }));
vi.mock('@/components/entity-v4/NetworkRecommendations', () => ({ NetworkRecommendations: () => null }));
vi.mock('@/components/entity/SiblingCarousel', () => ({ SiblingCarousel: () => null }));
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: any) => <>{children}</>,
  DropdownMenuContent: ({ children }: any) => <div>{children}</div>,
  DropdownMenuItem: ({ children, onClick }: any) => <div role="menuitem" onClick={onClick}>{children}</div>,
  DropdownMenuSeparator: () => null,
}));
import { ReviewsSection } from '@/components/entity-v4/ReviewsSection';

afterEach(() => { cleanup(); auth.user = { id: 'me' }; circle.ids = []; circle.loading = false; circle.error = null; auth.isLoading = false; prompt.config = null; prompt.requireAuth.mockClear(); sessionStorage.clear(); });
const row = (id: string, user_id: string, rating = 3, extra = {}) => ({ id, user_id, title: 't', description: 'd',
  user: { displayName: id }, rating, likes: 0, created_at: '2025-01-01', status: 'published', visibility: 'public',
  has_timeline: false, timeline_count: 0, ...extra }) as any;
const others = [row('a', 'u1', 5), row('b', 'u2', 2)];
const mine = row('mine', 'me', 1);
const view = (reviews: any[], priv: any = null, entityId = 'e1') =>
  <MemoryRouter initialEntries={[`/entity/${entityId}`]}><ReviewsSection reviews={reviews} ownerPrivateReview={priv} entityId={entityId} entityName="X" /></MemoryRouter>;
const listIds = () => screen.getAllByTestId('review').map(e => e.dataset.id);

describe('pinned owner review', () => {
  it('pins own public review once, outside filters, and counts only others', () => {
    render(view([...others, mine]));
    const pin = screen.getByTestId('pinned-public-review');
    expect(within(pin).getByText('Your Review · Public')).toBeTruthy();
    expect(listIds().filter(id => id === 'mine')).toHaveLength(1);
    expect(screen.getByText(/Showing 2 reviews/)).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: '4+ Rings' }));
    expect(screen.getByTestId('pinned-public-review')).toBeTruthy();
    expect(listIds()).toEqual(['mine', 'a']);
  });

  it('collapses to the banner only, unmounting media, and survives search/sort', () => {
    render(view([...others, mine]));
    const btn = screen.getByRole('button', { name: 'Collapse your review' });
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(btn);
    const pin = screen.getByTestId('pinned-public-review');
    expect(within(pin).queryByTestId('media')).toBeNull();
    expect(screen.getByRole('button', { name: 'Expand your review' }).getAttribute('aria-expanded')).toBe('false');
    fireEvent.change(screen.getByPlaceholderText('Search reviews...'), { target: { value: 'zzz' } });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Most Helpful' }));
    expect(screen.getByRole('button', { name: 'Expand your review' })).toBeTruthy();
  });

  it('keeps the card mounted across collapse/expand and hides it from focus and screen readers', () => {
    mounts.count = 0;
    render(view([...others, mine]));
    expect(mounts.count).toBe(1);
    for (let i = 0; i < 3; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Collapse your review' }));
      const body = document.getElementById('owner-review-mine');
      if (!body) throw new Error('Owner body missing');
      expect(body.hidden).toBe(true);
      expect(body.hasAttribute('inert')).toBe(true);
      expect(within(screen.getByTestId('pinned-public-review')).queryByRole('button', { name: 'owner action' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Expand your review' }));
      expect(document.getElementById('owner-review-mine')?.hidden).toBe(false);
      expect(within(screen.getByTestId('pinned-public-review')).getByTestId('media')).toBeTruthy();
    }
    expect(mounts.count).toBe(1);
  });

  it('private collapsed state keeps the privacy reassurance', () => {
    render(view(others, row('p', 'me', 4, { visibility: 'private' })));
    fireEvent.click(screen.getByRole('button', { name: 'Collapse your review' }));
    expect(within(screen.getByTestId('private-review-banner')).getByText('Only visible to you')).toBeTruthy();
  });

  it('resets collapse on entity change and never pins for other viewers', () => {
    const { rerender } = render(view([...others, mine]));
    fireEvent.click(screen.getByRole('button', { name: 'Collapse your review' }));
    rerender(view([...others, mine], null, 'e2'));
    expect(screen.getByRole('button', { name: 'Collapse your review' })).toBeTruthy();
    cleanup();
    auth.user = { id: 'someone-else' };
    render(view([...others, mine]));
    expect(screen.queryByTestId('pinned-public-review')).toBeNull();
    expect(screen.getByText(/Showing 3 reviews/)).toBeTruthy();
  });
});

describe('Phase 11.5 actual rating-sort stream', () => {
  const mixed = () => [
    row('hana', 'hana-user', 2, { latest_rating: 4, has_timeline: true, timeline_count: 3, latest_activity_at: '2026-10-17' }),
    row('hermione', 'hermione-user', 5),
    row('harry', 'harry-user', 4),
    row('linda', 'linda-user', 2, { latest_rating: 4, has_timeline: true, timeline_count: 1, latest_activity_at: '2025-06-09' }),
    row('anitha', 'anitha-user', 5),
    row('rishabh', 'rishabh-user', 4, { created_at: '2026-11-28' }),
  ];
  const setup = () => {
    circle.ids = ['hana-user', 'hermione-user', 'harry-user'];
    return render(view([...mixed(), mine]));
  };
  it('renders Highest Rated globally, then Show More reveals the same sequence', () => {
    setup();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Highest Rated' }));
    expect(listIds()).toEqual(['mine', 'hermione', 'anitha', 'rishabh', 'hana', 'linda']);
    fireEvent.click(screen.getByRole('button', { name: /Show 1 more review/ }));
    expect(listIds()).toEqual(['mine', 'hermione', 'anitha', 'rishabh', 'hana', 'linda', 'harry']);
    expect(screen.getByText(/Showing 6 reviews/)).toBeTruthy();
  });
  it('renders Lowest Rated globally with activity, creation and ID ties', () => {
    setup();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Lowest Rated' }));
    fireEvent.click(screen.getByRole('button', { name: /Show 1 more review/ }));
    expect(listIds()).toEqual(['mine', 'rishabh', 'hana', 'linda', 'harry', 'hermione', 'anitha']);
  });
  it('filters by latest effective rating and followed authors while leaving the owner pinned', () => {
    setup();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Lowest Rated' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '5 Rings' }));
    expect(listIds()).toEqual(['mine', 'hermione', 'anitha']);
    fireEvent.click(screen.getByRole('menuitem', { name: /My Circle/ }));
    expect(listIds()).toEqual(['mine', 'hermione']);
    fireEvent.change(screen.getByPlaceholderText('Search reviews...'), { target: { value: 'missing' } });
    expect(listIds()).toEqual(['mine']);
  });
  it('uses format-neutral Circle-first discovery and preserves Helpful groups', () => {
    setup();
    expect(listIds()).toEqual(['mine', 'hana', 'hermione', 'harry', 'rishabh', 'linda', 'anitha']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Most Helpful' }));
    expect(listIds()).toEqual(['mine', 'hana', 'hermione', 'harry', 'rishabh', 'linda', 'anitha']);
  });
  it('retains mounted Timeline cards when discovery and rating modes reorder them', () => {
    mounts.byId.clear();
    setup();
    for (const name of ['Highest Rated', 'Lowest Rated', 'Most Recent', 'Highest Rated']) {
      fireEvent.click(screen.getByRole('menuitem', { name }));
      expect(mounts.byId.get('hana')).toBe(1);
      expect(mounts.byId.get('linda')).toBe(1);
      expect(mounts.byId.get('mine')).toBe(1);
    }
  });
});

describe('Phase 11.5 discovery and guest authentication contracts', () => {
  const dataset = () => [
    row('circle-old', 'followed', 3, { created_at: '2025-01-01', has_timeline: true, timeline_count: 2, latest_activity_at: '2026-03-01' }),
    row('community-new', 'other', 5, { created_at: '2026-04-01' }),
    row('circle-new', 'followed', 2, { created_at: '2026-03-02' }),
  ];
  const clickSort = (name: string) => fireEvent.click(screen.getByRole('menuitem', { name: new RegExp(`^(✓\\s*)?${name}$`) }));
  const currentSort = (name: string) => screen.getByRole('button', { name });

  it('defaults authenticated users to Circle-first For You without Timeline priority', () => {
    circle.ids = ['followed'];
    render(view(dataset()));
    expect(currentSort('For You')).toBeTruthy();
    expect(listIds()).toEqual(['circle-new', 'circle-old', 'community-new']);
  });
  it.each([{ ids: [] as string[] }, { ids: ['not-on-this-entity'] }])('includes all community reviews with no eligible Circle matches (%j)', ({ ids }) => {
    circle.ids = ids;
    render(view(dataset()));
    expect(currentSort('For You')).toBeTruthy();
    expect(listIds()).toEqual(['community-new', 'circle-new', 'circle-old']);
  });
  it('keeps all 100 public reviews accessible in the no-Circle default, sorted before slicing', () => {
    const rows = Array.from({ length: 100 }, (_, i) => row(`r${i.toString().padStart(3, '0')}`, 'other'));
    render(view(rows));
    expect(listIds()).toEqual(['r099', 'r098', 'r097', 'r096', 'r095']);
    while (screen.queryByRole('button', { name: /Show \d+ more reviews?/ })) {
      fireEvent.click(screen.getByRole('button', { name: /Show \d+ more reviews?/ }));
    }
    expect(listIds()).toEqual([...rows].reverse().map(r => r.id));
  });
  it('Most Recent ignores Circle and uses latest eligible activity', () => {
    circle.ids = ['followed'];
    render(view(dataset()));
    clickSort('Most Recent');
    expect(listIds()).toEqual(['community-new', 'circle-new', 'circle-old']);
  });
  it('defaults guests to Most Recent and keeps reviews and sort unchanged on prompt dismissal', () => {
    auth.user = null;
    render(view(dataset()));
    const before = listIds();
    clickSort('For You');
    expect(prompt.requireAuth).toHaveBeenCalledTimes(1);
    expect(currentSort('Most Recent')).toBeTruthy();
    expect(listIds()).toEqual(before);
    prompt.config.onDismiss();
    expect(listIds()).toEqual(before);
    expect(currentSort('Most Recent')).toBeTruthy();
  });
  it('dismissed For You intent cannot override a later explicit sort after sign-in', () => {
    auth.user = null;
    const ui = render(view(dataset()));
    clickSort('For You'); prompt.config.onDismiss(); clickSort('Lowest Rated');
    auth.user = { id: 'me' }; circle.ids = ['followed']; ui.rerender(view(dataset()));
    expect(currentSort('Lowest Rated')).toBeTruthy();
    expect(listIds()).toEqual(['circle-new', 'circle-old', 'community-new']);
  });
  it('honors requested For You after successful in-place sign-in', () => {
    auth.user = null;
    const ui = render(view(dataset()));
    clickSort('Highest Rated'); clickSort('For You');
    auth.user = { id: 'me' }; circle.ids = ['followed']; ui.rerender(view(dataset()));
    expect(currentSort('For You')).toBeTruthy();
    expect(listIds()).toEqual(['circle-new', 'circle-old', 'community-new']);
  });
  it('cancels requested For You when the user subsequently chooses another sort', () => {
    auth.user = null;
    const ui = render(view(dataset()));
    clickSort('For You'); prompt.config.onAuthStart(); clickSort('Highest Rated');
    auth.user = { id: 'me' }; circle.ids = ['followed']; ui.rerender(view(dataset()));
    expect(currentSort('Highest Rated')).toBeTruthy();
    expect(listIds()).toEqual(['community-new', 'circle-old', 'circle-new']);
    expect(sessionStorage.getItem('review-discovery-auth-intent')).toBeNull();
  });
  it('restores the one-time request after redirect sign-in remount', () => {
    auth.user = null;
    render(view(dataset())); clickSort('For You'); prompt.config.onAuthStart(); cleanup();
    auth.user = { id: 'me' }; circle.ids = ['followed']; render(view(dataset()));
    expect(currentSort('For You')).toBeTruthy();
    expect(listIds()).toEqual(['circle-new', 'circle-old', 'community-new']);
    expect(sessionStorage.getItem('review-discovery-auth-intent')).toBeNull();
  });
  it('does not apply a stored intent to another entity', () => {
    auth.user = null;
    render(view(dataset())); clickSort('Highest Rated');
    fireEvent.click(screen.getByRole('menuitem', { name: /My Circle/ })); prompt.config.onAuthStart(); cleanup();
    auth.user = { id: 'me' }; circle.ids = ['followed']; render(view(dataset(), null, 'another-entity'));
    expect(currentSort('For You')).toBeTruthy();
    expect(listIds()).toContain('community-new');
  });
  it('gates guest My Circle without changing public results and cancels on dismissal', () => {
    auth.user = null;
    const ui = render(view(dataset()));
    fireEvent.click(screen.getByRole('menuitem', { name: /My Circle/ }));
    expect(listIds()).toEqual(['community-new', 'circle-new', 'circle-old']);
    expect(prompt.config.action).toBe('review_circle'); prompt.config.onDismiss();
    auth.user = { id: 'me' }; ui.rerender(view(dataset()));
    expect(listIds()).toContain('community-new');
  });
  it('honors guest My Circle after sign-in while retaining the requested sort', () => {
    auth.user = null;
    const ui = render(view(dataset())); clickSort('Highest Rated');
    fireEvent.click(screen.getByRole('menuitem', { name: /My Circle/ }));
    auth.user = { id: 'me' }; circle.ids = ['followed']; ui.rerender(view(dataset()));
    expect(currentSort('Highest Rated')).toBeTruthy();
    expect(listIds()).toEqual(['circle-old', 'circle-new']);
  });
  it('clears only My Circle when showing community, retaining ring filters and sort', () => {
    render(view(dataset())); clickSort('Highest Rated');
    fireEvent.click(screen.getByRole('menuitem', { name: '5 Rings' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /My Circle/ }));
    expect(screen.queryAllByTestId('review')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Show community reviews' }));
    expect(currentSort('Highest Rated')).toBeTruthy();
    expect(listIds()).toEqual(['community-new']);
  });
  it('waits for Circle hydration rather than flashing fallback or an empty My Circle list', () => {
    circle.loading = true;
    const ui = render(view(dataset()));
    expect(screen.getByRole('status', { name: 'Loading reviews' })).toBeTruthy();
    expect(screen.queryAllByTestId('review')).toHaveLength(0);
    fireEvent.click(screen.getByRole('menuitem', { name: /My Circle/ }));
    expect(screen.queryByRole('button', { name: 'Show community reviews' })).toBeNull();
    circle.ids = ['followed']; circle.loading = false; ui.rerender(view(dataset()));
    expect(listIds()).toEqual(['circle-new', 'circle-old']);
  });
  it('distinguishes Circle failure from confirmed emptiness and retains public fallback', () => {
    circle.error = 'offline'; circle.ids = ['followed'];
    render(view(dataset()));
    expect(listIds()).toEqual(['community-new', 'circle-new', 'circle-old']);
    fireEvent.click(screen.getByRole('menuitem', { name: /My Circle/ }));
    expect(screen.queryAllByTestId('review')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Show community reviews' })).toBeTruthy();
  });
  it('on logout from For You clears Circle filter and pinned Private review', () => {
    circle.ids = ['followed'];
    const priv = row('secret', 'me', 3, { visibility: 'private' });
    const ui = render(view(dataset(), priv));
    fireEvent.click(screen.getByRole('menuitem', { name: /My Circle/ }));
    auth.user = null; ui.rerender(view(dataset(), priv));
    expect(currentSort('Most Recent')).toBeTruthy();
    expect(screen.queryByTestId('pinned-private-review')).toBeNull();
    expect(listIds()).toEqual(['community-new', 'circle-new', 'circle-old']);
  });
  it('clears the previous viewer Circle selection on account switch', () => {
    circle.ids = ['followed'];
    const ui = render(view(dataset()));
    fireEvent.click(screen.getByRole('menuitem', { name: /My Circle/ }));
    auth.user = { id: 'new-viewer' }; circle.ids = []; ui.rerender(view(dataset()));
    expect(listIds()).toEqual(['community-new', 'circle-new', 'circle-old']);
  });
  it('delayed auth resolution chooses the signed-in default without a false initial empty state', () => {
    auth.user = null; auth.isLoading = true;
    const ui = render(view(dataset()));
    expect(screen.getByRole('status', { name: 'Loading reviews' })).toBeTruthy();
    auth.user = { id: 'me' }; auth.isLoading = false; circle.ids = ['followed']; ui.rerender(view(dataset()));
    expect(currentSort('For You')).toBeTruthy();
    expect(listIds()).toEqual(['circle-new', 'circle-old', 'community-new']);
  });
  it('delayed auth resolution never replaces an explicit chronological selection', () => {
    auth.user = null; auth.isLoading = true;
    const ui = render(view(dataset())); clickSort('Most Recent');
    auth.user = { id: 'me' }; auth.isLoading = false; circle.ids = ['followed']; ui.rerender(view(dataset()));
    expect(currentSort('Most Recent')).toBeTruthy();
    expect(listIds()).toEqual(['community-new', 'circle-new', 'circle-old']);
  });
});
