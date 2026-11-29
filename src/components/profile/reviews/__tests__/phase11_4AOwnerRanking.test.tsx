import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ viewer: 'owner', reviews: [] as any[], isLoading: false, isFetching: false, error: null as Error | null, retry: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: state.viewer } }) }));
vi.mock('@/hooks/use-reviews', () => ({ useReviews: () => ({ reviews: state.reviews, isLoading: state.isLoading, isFetching: state.isFetching, error: state.error, refreshReviews: state.retry }) }));
vi.mock('@/hooks/useReviewComposerNavigate', () => ({ useReviewComposerNavigate: () => ({ open: vi.fn() }) }));
vi.mock('@/components/reviews/helpful/ReviewHelpfulContext', () => ({ ReviewHelpfulProvider: ({ children }: any) => children }));
vi.mock('../ReviewCard', () => ({ default: ({ review }: any) => <div data-testid="review-row">{review.id}</div> }));
vi.mock('../ReviewFilters', () => ({ default: ({ onSortChange }: any) => <button onClick={() => onSortChange('mostHelpful')}>Most Helpful</button> }));
import ProfileReviews from '@/components/profile/ProfileReviews';
import { reviewChangeRevision } from '@/services/review/reviewChangeEvents';
const root = (id: string, likes: number, extra = {}) => ({ id, user_id: 'owner', status: 'published', visibility: 'public', category: 'place', rating: 4, created_at: '2026-01-01', likes, ...extra });
const privateRoot = (count?: number) => root('private', 0, { visibility: 'private', ownerHelpful: count === undefined ? undefined : { viewerId: 'owner', count, revision: reviewChangeRevision() } });
const ids = () => screen.queryAllByTestId('review-row').map(n => n.textContent);
beforeEach(() => { state.viewer = 'owner'; state.reviews = [root('public', 12), privateRoot(28)]; state.isLoading = false; state.isFetching = false; state.error = null; state.retry.mockReset(); });
describe('Phase 11.4A owner Profile combined ranking', () => {
  it('ranks historical Private 28 ahead of Public 12 and preserves voting positions', () => {
    const view = render(<ProfileReviews profileUserId="owner" isOwnProfile />);
    fireEvent.click(screen.getByRole('button', { name: 'Most Helpful' }));
    expect(ids()).toEqual(['private', 'public']);
    state.reviews = [root('public', 40), privateRoot(28)];
    view.rerender(<ProfileReviews profileUserId="owner" isOwnProfile />);
    expect(ids()).toEqual(['private', 'public']);
    state.reviews = [root('public', 40)];
    view.rerender(<ProfileReviews profileUserId="owner" isOwnProfile />);
    expect(ids()).toEqual(['public']);
  });
  it('confirmed private zero participates normally', () => {
    state.reviews = [privateRoot(0), root('public', 12)];
    render(<ProfileReviews profileUserId="owner" isOwnProfile />);
    fireEvent.click(screen.getByRole('button', { name: 'Most Helpful' }));
    expect(ids()).toEqual(['public', 'private']);
  });
  it('does not freeze a premature ranking while private counts are missing/delayed', () => {
    state.reviews = [root('public', 12), privateRoot()]; state.isFetching = true;
    const view = render(<ProfileReviews profileUserId="owner" isOwnProfile />);
    fireEvent.click(screen.getByRole('button', { name: 'Most Helpful' }));
    expect(ids()).toEqual([]);
    state.isFetching = false; state.reviews = [root('public', 12), privateRoot(28)];
    view.rerender(<ProfileReviews profileUserId="owner" isOwnProfile />);
    expect(ids()).toEqual(['private', 'public']);
  });
  it('failed counts offer retry rather than inaccurate ranking', () => {
    state.error = new Error('offline');
    render(<ProfileReviews profileUserId="owner" isOwnProfile />);
    expect(ids()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.retry).toHaveBeenCalledOnce();
  });
  it('non-owners never include a private row in Most Helpful even if stale data is supplied', () => {
    state.viewer = 'other';
    render(<ProfileReviews profileUserId="owner" isOwnProfile={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Most Helpful' }));
    expect(ids()).toEqual(['public']);
  });
});