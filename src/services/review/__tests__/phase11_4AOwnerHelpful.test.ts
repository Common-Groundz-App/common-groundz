import { beforeEach, describe, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { fetchOwnerReviewHelpfulCounts, fetchReviewHelpfulEnrichment } from '../ownerHelpful';
import { notifyReviewsChanged } from '../reviewChangeEvents';
import { sortReviews } from '@/utils/reviewDataUtils';
const root = (id: string, extra = {}) => ({ id, user_id: 'owner', status: 'published', visibility: 'private', ...extra });
beforeEach(() => { rpc.mockReset(); });
describe('Phase 11.4A authoritative owner historical counts', () => {
  it('batches 450 roots at 200 and accepts explicit confirmed zero', async () => {
    rpc.mockImplementation(async (_, args) => ({ data: args.p_review_ids.map((id: string) => ({ review_id: id, like_count: id === 'r0' ? 0 : 12 })), error: null }));
    const counts = await fetchOwnerReviewHelpfulCounts(Array.from({ length: 450 }, (_, i) => root(`r${i}`)), 'owner');
    expect(rpc.mock.calls.map(c => c[1].p_review_ids.length)).toEqual([200, 200, 50]);
    expect(counts.size).toBe(450);
    expect(counts.get('r0')?.count).toBe(0);
    expect(counts.get('r449')?.count).toBe(12);
    expect(rpc.mock.calls.every(c => Object.keys(c[1]).join() === 'p_review_ids')).toBe(true);
  });
  it('never sends non-owned, public, draft, deleted, or guest roots', async () => {
    const rows = [root('x', { user_id: 'other' }), root('p', { visibility: 'public' }), root('d', { status: 'draft' }), root('gone', { status: 'deleted' })];
    expect((await fetchOwnerReviewHelpfulCounts(rows, 'owner')).size).toBe(0);
    expect((await fetchOwnerReviewHelpfulCounts([root('r')], null)).size).toBe(0);
    expect(rpc).not.toHaveBeenCalled();
  });
  it.each([null, [], [{ review_id: 'other', like_count: 12 }], [{ review_id: 'r', like_count: -1 }], [{ review_id: 'r', like_count: 1 }, { review_id: 'r', like_count: 1 }]])('rejects incomplete or invalid results %j rather than inventing zero', async data => {
    rpc.mockResolvedValue({ data, error: null });
    await expect(fetchOwnerReviewHelpfulCounts([root('r')], 'owner')).rejects.toThrow();
  });
  it('fails the whole read if an intermediate batch fails', async () => {
    rpc.mockImplementationOnce(async (_, args) => ({ data: args.p_review_ids.map((id: string) => ({ review_id: id, like_count: 12 })), error: null }))
      .mockResolvedValueOnce({ data: null, error: new Error('offline') });
    await expect(fetchOwnerReviewHelpfulCounts(Array.from({ length: 201 }, (_, i) => root(`r${i}`)), 'owner')).rejects.toThrow('offline');
  });
  it.each(['abort', 'visibility'])('rejects late responses after %s transition', async change => {
    const controller = new AbortController();
    rpc.mockImplementation(async () => {
      if (change === 'abort') controller.abort(); else notifyReviewsChanged();
      return { data: [{ review_id: 'r', like_count: 12 }], error: null };
    });
    await expect(fetchOwnerReviewHelpfulCounts([root('r')], 'owner', controller.signal)).rejects.toThrow('cancelled');
  });
  it('waits for private enrichment and keeps historical counts outside public snapshots', async () => {
    let resolve: (value: any) => void = () => {};
    const pending = new Promise(r => { resolve = r; });
    rpc.mockImplementation((name: string) => name === 'get_owner_review_likes_batch' ? pending : Promise.resolve({ data: [], error: null }));
    let complete = false;
    const result = fetchReviewHelpfulEnrichment([root('r'), root('p', { visibility: 'public' })], 'owner').then(r => { complete = true; return r; });
    await Promise.resolve(); expect(complete).toBe(false);
    resolve({ data: [{ review_id: 'r', like_count: 28 }], error: null });
    const data = await result;
    expect(data.publicState.has('r')).toBe(false);
    expect(data.ownerState.get('r')?.count).toBe(28);
  });
  it('ranks private 28 above public 12, then activity/root time/id, with zero participating normally', () => {
    const r = (id: string, likes: number, activity = '2026-01-01') => ({ id, rating: 4, likes, created_at: '2025-01-01', has_timeline: true, latest_activity_at: activity });
    expect(sortReviews([r('public', 12), r('private', 28), r('a', 0), r('b', 0), r('recent', 0, '2026-02-01')], 'mostHelpful').map(r => r.id))
      .toEqual(['private', 'public', 'recent', 'b', 'a']);
  });
});