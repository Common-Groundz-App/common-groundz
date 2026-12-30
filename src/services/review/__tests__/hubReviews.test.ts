/** Review Experience Step 3 — "Your reviews" read for the Review Hub. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  session: { user: { id: 'me' } } as any,
  reviews: { data: [] as any[], error: null as any },
  parents: { data: [] as any[], error: null as any },
  calls: [] as any[][],
}));

vi.mock('@/integrations/supabase/client', () => {
  const builder = (table: string) => {
    const b: any = {
      select: (c: string) => (state.calls.push([table, 'select', c]), b),
      eq: (k: string, v: unknown) => (state.calls.push([table, 'eq', k, v]), b),
      order: () => b,
      limit: (n: number) => (state.calls.push([table, 'limit', n]), b),
      in: (k: string, v: unknown) => (state.calls.push([table, 'in', k, v]), b),
      then: (ok: any, fail: any) => Promise.resolve(table === 'reviews' ? state.reviews : state.parents).then(ok, fail),
    };
    return b;
  };
  return {
    supabase: {
      auth: { getSession: async () => ({ data: { session: state.session }, error: null }) },
      from: (t: string) => builder(t),
    },
  };
});

import { fetchHubReviews, hubReviewsQueryKey, HUB_REVIEW_LIMIT } from '../hubReviews';

const row = (over: Record<string, any> = {}) => ({
  id: 'r1', entity_id: 'e1', user_id: 'me', title: 'Sony', rating: 3, latest_rating: null, visibility: 'public',
  created_at: '2026-12-01T00:00:00Z',
  entities: { id: 'e1', name: 'Sony', type: 'product', image_url: null, slug: 'sony', parent_id: null, is_deleted: false, metadata: null },
  ...over,
});

describe('fetchHubReviews', () => {
  beforeEach(() => {
    state.session = { user: { id: 'me' } };
    state.reviews = { data: [], error: null };
    state.parents = { data: [], error: null };
    state.calls = [];
  });

  it('reads only the signed-in owner, published, five rows, with no visibility filter', async () => {
    await fetchHubReviews('me');
    const eqs = state.calls.filter((c) => c[0] === 'reviews' && c[1] === 'eq');
    expect(eqs).toEqual([['reviews', 'eq', 'user_id', 'me'], ['reviews', 'eq', 'status', 'published']]);
    expect(state.calls).toContainEqual(['reviews', 'limit', HUB_REVIEW_LIMIT]);
    expect(HUB_REVIEW_LIMIT).toBe(5);
  });

  it('refuses a viewer who is not the signed-in person, and a missing session', async () => {
    await expect(fetchHubReviews('someone-else')).rejects.toThrow();
    state.session = null;
    await expect(fetchHubReviews('me')).rejects.toThrow();
    expect(state.calls).toEqual([]);
  });

  it('a failed read throws instead of looking like an empty history', async () => {
    state.reviews = { data: null, error: { message: 'network' } };
    await expect(fetchHubReviews('me')).rejects.toBeTruthy();
  });

  it('keeps Private reviews, uses the current rating and builds entity page addresses', async () => {
    state.reviews = {
      data: [
        row({ id: 'a', visibility: 'private', latest_rating: 5 }),
        row({ id: 'b', entities: { id: 'e2', name: 'Latte', type: 'food', image_url: null, slug: 'latte', parent_id: 'p1', is_deleted: false } }),
        row({ id: 'c', entities: { id: 'e3', name: 'Gone', type: 'product', slug: 'gone', parent_id: null, is_deleted: true } }),
      ],
      error: null,
    };
    state.parents = { data: [{ id: 'p1', slug: 'kapoors-cafe' }], error: null };
    const out = await fetchHubReviews('me');
    expect(out.map((r) => [r.id, r.visibility, r.rating, r.entityPath])).toEqual([
      ['a', 'private', 5, '/entity/sony'],
      ['b', 'public', 3, '/entity/kapoors-cafe/latte'],
      ['c', 'public', 3, null],
    ]);
    expect(out[2].entity).toBeNull();
  });

  it('caches per viewer under the reviews prefix', () => {
    expect(hubReviewsQueryKey('me')).toEqual(['reviews', 'hub', 'me']);
    expect(hubReviewsQueryKey('me')).not.toEqual(hubReviewsQueryKey('other'));
  });
});
