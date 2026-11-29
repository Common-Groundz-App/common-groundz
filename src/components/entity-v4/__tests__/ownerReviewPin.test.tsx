import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ user: { id: 'me' } as { id: string } | null, isLoading: false }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useCircleReviews', () => ({ useCircleReviews: () => ({ circleReviews: [], circleUserIds: [], isLoading: false }) }));
vi.mock('@/utils/guestConversionTracker', () => ({ trackGuestEvent: vi.fn() }));
const { card, mounts } = vi.hoisted(() => {
  const mounts = { count: 0 };
  const React = require('react');
  const card = ({ review, bannerAction, isPrivateReview, isOwnerPublicReview, mediaSuspended }: any) => {
    React.useEffect(() => { if (isPrivateReview || isOwnerPublicReview) mounts.count++; }, []);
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

afterEach(() => { cleanup(); auth.user = { id: 'me' }; });
const row = (id: string, user_id: string, rating = 3, extra = {}) => ({ id, user_id, title: 't', description: 'd',
  user: { displayName: id }, rating, likes: 0, created_at: '2025-01-01', status: 'published', visibility: 'public',
  has_timeline: false, timeline_count: 0, ...extra }) as any;
const others = [row('a', 'u1', 5), row('b', 'u2', 2)];
const mine = row('mine', 'me', 1);
const view = (reviews: any[], priv: any = null, entityId = 'e1') =>
  <MemoryRouter><ReviewsSection reviews={reviews} ownerPrivateReview={priv} entityId={entityId} entityName="X" /></MemoryRouter>;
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
      const body = document.getElementById('owner-review-mine')!;
      expect(body.hidden).toBe(true);
      expect(body.hasAttribute('inert')).toBe(true);
      expect(within(screen.getByTestId('pinned-public-review')).queryByRole('button', { name: 'owner action' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Expand your review' }));
      expect(document.getElementById('owner-review-mine')!.hidden).toBe(false);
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
