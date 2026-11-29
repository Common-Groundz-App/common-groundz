import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ auth: { user: { id: 'owner', email: null } as { id: string; email: null } | null, isLoading: false }, rpc: vi.fn(), summary: vi.fn(), read: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('@/contexts/AuthPromptContext', () => ({ useAuthPrompt: () => ({ requireAuth: vi.fn() }) }));
vi.mock('@/hooks/useEmailVerification', () => ({ useEmailVerification: () => ({ canPerformAction: () => true, showVerificationRequired: vi.fn() }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/hooks/useReviewComposerNavigate', () => ({ useReviewComposerNavigate: () => ({ open: vi.fn() }) }));
vi.mock('@/components/reviews/ReviewOwnerMenu', () => ({ ReviewOwnerMenu: () => null }));
vi.mock('@/components/feed/PostMediaDisplay', () => ({ PostMediaDisplay: () => null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => mocks.rpc(...a) } }));
vi.mock('@/services/review/interactions', () => ({ toggleReviewLike: vi.fn(), fetchReviewHelpfulState: (...a: unknown[]) => mocks.read(...a) }));
vi.mock('@/services/reviewService', () => ({ fetchReviewWithSummary: (...a: unknown[]) => mocks.summary(...a), updateReviewStatus: vi.fn() }));
vi.mock('@/services/review/timeline', () => ({ fetchReviewUpdates: vi.fn(async () => []), fetchLatestRecommendationIntent: vi.fn(async () => ({ status: 'none' })), toTimelineRecommendationValue: vi.fn() }));
import { HelpfulControl } from '../HelpfulControl';
import { ReviewHelpfulProvider } from '../ReviewHelpfulContext';
import ProfileCard from '@/components/profile/reviews/ReviewCard';
import EntityCard from '@/components/ReviewCard';
import { TimelineReviewCard } from '@/components/entity-v4/TimelineReviewCard';
import { ReviewTimelineViewer } from '@/components/profile/reviews/ReviewTimelineViewer';
import { notifyReviewsChanged, reviewChangeRevision } from '@/services/review/reviewChangeEvents';
const root = (extra = {}) => ({ id: 'root', user_id: 'owner', title: 'Private experience', category: 'place', visibility: 'private', status: 'published', rating: 4, created_at: '2026-01-01', description: 'My review', has_timeline: false, timeline_count: 0, likes: 0, media: [], user: { username: 'owner', displayName: 'Owner' }, ...extra }) as any;
const deferred = () => { let resolve: (value: any) => void = () => {}; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
function setup(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrap = (node: React.ReactNode) => <MemoryRouter><QueryClientProvider client={client}><ReviewHelpfulProvider>{node}</ReviewHelpfulProvider></QueryClientProvider></MemoryRouter>;
  const result = render(wrap(node));
  return { ...result, client, redraw: (node: React.ReactNode) => result.rerender(wrap(node)) };
}
beforeEach(() => {
  mocks.auth.user = { id: 'owner', email: null }; mocks.auth.isLoading = false;
  mocks.rpc.mockReset().mockResolvedValue({ data: [{ review_id: 'root', like_count: 12 }], error: null });
  mocks.summary.mockReset().mockResolvedValue(root());
  mocks.read.mockReset().mockResolvedValue(new Map([['root', { count: 12, isLiked: false }]]));
});
describe('Phase 11.4A historical Helpful presentation and privacy', () => {
  it.each(['profile', 'compact', 'entity', 'timeline', 'details'])('hydrates author-only historical counts on %s without public Helpful reads', async surface => {
    const review = root();
    const node = surface === 'profile' || surface === 'compact' ? <ProfileCard review={review} compact={surface === 'compact'} refreshReviews={vi.fn()} />
      : surface === 'entity' ? <EntityCard review={review} isPrivateReview />
      : surface === 'timeline' ? <TimelineReviewCard review={review} isPrivateReview onTimelineClick={vi.fn()} />
      : <ReviewTimelineViewer isOpen onClose={vi.fn()} reviewId="root" reviewOwnerId="owner" reviewTitle="Private experience" initialRating={4} />;
    setup(node);
    expect(await screen.findByText('12 people found this helpful while public')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark as Helpful/ })).toBeNull();
    expect(mocks.read).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith('get_owner_review_likes_batch', { p_review_ids: ['root'] });
  });
  it('omits confirmed zero without a public cache entry', async () => {
    mocks.rpc.mockResolvedValue({ data: [{ review_id: 'root', like_count: 0 }], error: null });
    const result = setup(<HelpfulControl review={root()} />);
    await waitFor(() => expect(screen.queryByLabelText('Loading historical Helpful')).toBeNull());
    expect(screen.queryByText(/found this helpful/)).toBeNull();
    expect(result.client.getQueriesData({ queryKey: ['review-helpful'] })).toHaveLength(0);
  });
  it('does not expose an old response after logout/account switch (including A → B → A)', async () => {
    const old = deferred(); mocks.rpc.mockImplementationOnce(() => old.promise);
    const result = setup(<HelpfulControl review={root()} />);
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(1));
    mocks.auth.user = null; result.redraw(<HelpfulControl review={root()} />);
    mocks.auth.user = { id: 'other', email: null }; result.redraw(<HelpfulControl review={root()} />);
    await act(async () => old.resolve({ data: [{ review_id: 'root', like_count: 99 }], error: null }));
    expect(screen.queryByText(/found this helpful/)).toBeNull();
    expect(result.client.getQueriesData({ queryKey: ['owner-review-helpful'] })).toHaveLength(0);
    mocks.auth.user = { id: 'owner', email: null }; result.redraw(<HelpfulControl review={root()} />);
    expect(await screen.findByText('12 people found this helpful while public')).toBeInTheDocument();
    expect(screen.queryByText(/99 people/)).toBeNull();
  });
  it('blocks reads before auth resolves and for guests/non-owners', () => {
    mocks.auth.isLoading = true;
    const result = setup(<HelpfulControl review={root()} />);
    mocks.auth.isLoading = false; mocks.auth.user = null; result.redraw(<HelpfulControl review={root()} />);
    mocks.auth.user = { id: 'other', email: null }; result.redraw(<HelpfulControl review={root()} />);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(screen.queryByText(/Helpful/)).toBeNull();
  });
  it('shows failure/retry rather than zero when hydration fails', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('offline') });
    setup(<HelpfulControl review={root()} />);
    expect(await screen.findByRole('status')).toHaveTextContent('Helpful unavailable');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText(/0 people/)).toBeNull();
  });
  it('ignores in-flight private counts after Public → Private → Public transitions', async () => {
    const old = deferred(); mocks.rpc.mockImplementationOnce(() => old.promise);
    const result = setup(<HelpfulControl review={root()} />);
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(1));
    await act(async () => { notifyReviewsChanged(); result.redraw(<HelpfulControl review={root({ visibility: 'public', likes: 12 })} />); });
    await act(async () => old.resolve({ data: [{ review_id: 'root', like_count: 99 }], error: null }));
    expect(screen.getByText('12 found this helpful')).toBeInTheDocument();
    expect(screen.queryByText(/while public/)).toBeNull();
    await act(async () => { notifyReviewsChanged(); result.redraw(<HelpfulControl review={root()} />); });
    expect(await screen.findByText('12 people found this helpful while public')).toBeInTheDocument();
    await act(async () => { notifyReviewsChanged(); result.redraw(<HelpfulControl review={root({ visibility: 'public', likes: 12 })} />); });
    expect(screen.getByText('12 found this helpful')).toBeInTheDocument();
  });
  it('accepts viewer-scoped singular count without exposing it to a public query', () => {
    const result = setup(<HelpfulControl review={root({ ownerHelpful: { viewerId: 'owner', count: 1, revision: reviewChangeRevision() } })} />);
    expect(screen.getByText('1 person found this helpful while public')).toBeInTheDocument();
    expect(result.client.getQueriesData({ queryKey: ['review-helpful'] })).toHaveLength(0);
  });
});