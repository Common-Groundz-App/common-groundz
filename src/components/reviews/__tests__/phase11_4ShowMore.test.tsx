import React from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { nextReviewBatchSize } from '../ShowMoreReviews';

vi.mock('@/hooks/useAuthPrompt', () => ({ useAuthPrompt: () => ({ requireAuth: () => true }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'viewer' }, isLoading: false }) }));
vi.mock('@/hooks/useCircleReviews', () => ({ useCircleReviews: () => ({ circleReviews: [], circleUserIds: ['circle'], isLoading: false }) }));
vi.mock('@/utils/guestConversionTracker', () => ({ trackGuestEvent: vi.fn() }));
vi.mock('@/components/ReviewCard', () => ({ default: ({ review }: any) => <article data-testid="review" data-id={review.id} /> }));
vi.mock('@/components/entity-v4/TimelineReviewCard', () => ({ TimelineReviewCard: ({ review }: any) => <article data-testid="review" data-id={review.id} /> }));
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

afterEach(cleanup);
const rows = Array.from({ length: 24 }, (_, i) => ({ id: `r${i}`, user_id: i < 12 ? 'circle' : 'community',
  title: 'review', description: 'review', user: { displayName: 'Reviewer' }, rating: 3, likes: 1,
  created_at: '2025-01-01', status: 'published', visibility: 'public', has_timeline: false, timeline_count: 0 }) as any);
const subject = (reviews = rows) => <MemoryRouter><ReviewsSection reviews={reviews} entityId="entity" entityName="Subject" /></MemoryRouter>;
const count = (group: HTMLElement) => within(group).getAllByTestId('review').length;

describe('progressive review expansion', () => {
  it('next batch is exactly 1, 5, or the smaller actual remainder', () => {
    expect(nextReviewBatchSize(1, 5)).toBe(1);
    expect(nextReviewBatchSize(20, 5)).toBe(5);
    expect(nextReviewBatchSize(3, 5)).toBe(3);
    expect(nextReviewBatchSize(0, 5)).toBe(0);
  });
  it('expands each audience independently by five then the remainder, and resets on search and sort', () => {
    render(subject());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Most Helpful' }));
    const circle = screen.getByRole('region', { name: 'From Your Circle' });
    const community = screen.getByRole('region', { name: 'Community Reviews' });
    expect([count(circle), count(community)]).toEqual([5, 5]);
    fireEvent.click(within(circle).getByRole('button'));
    expect([count(circle), count(community)]).toEqual([10, 5]);
    fireEvent.click(within(circle).getByRole('button'));
    expect([count(circle), count(community)]).toEqual([12, 5]);
    fireEvent.click(within(community).getByRole('button'));
    expect([count(circle), count(community)]).toEqual([12, 10]);
    fireEvent.change(screen.getByPlaceholderText('Search reviews...'), { target: { value: 'review' } });
    expect([count(circle), count(community)]).toEqual([5, 5]);
    fireEvent.click(within(circle).getByRole('button'));
    fireEvent.click(screen.getByRole('menuitem', { name: '3+ Rings' }));
    expect([count(circle), count(community)]).toEqual([5, 5]);
    fireEvent.click(within(circle).getByRole('button'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Most Recent' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Most Helpful' }));
    expect([count(screen.getByRole('region', { name: 'From Your Circle' })), count(screen.getByRole('region', { name: 'Community Reviews' }))]).toEqual([5, 5]);
  });
  it('keeps card positions on vote updates while removing absent reviews', () => {
    const view = render(subject());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Most Helpful' }));
    const ids = () => screen.getAllByTestId('review').map(el => el.getAttribute('data-id'));
    const before = ids();
    view.rerender(subject(rows.map((r: any) => ({ ...r, likes: r.id === before[1] ? 100 : r.likes }))));
    expect(ids()).toEqual(before);
    view.rerender(subject(rows.filter((r: any) => r.id !== before[0])));
    expect(ids()).not.toContain(before[0]);
  });
});