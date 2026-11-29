import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ rows: [] as any[], queries: [] as any[], failAt: -1 }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  from: vi.fn(() => {
    const q = { ids: [] as string[], filters: [] as any[], orders: [] as any[], from: 0, to: 0,
      select: vi.fn().mockReturnThis(),
      in(key: string, ids: string[]) { this.ids = ids; return this; },
      eq(key: string, value: string) { this.filters.push([key, value]); return this; },
      order(key: string, options: any) { this.orders.push([key, options]); return this; },
      range(from: number, to: number) {
        this.from = from; this.to = to;
        mock.queries.push(this);
        if (mock.queries.length === mock.failAt) return Promise.resolve({ data: null, count: null, error: new Error('activity unavailable') });
        const visibility = this.filters.find(f => f[0] === 'reviews.visibility')?.[1];
        const owner = this.filters.find(f => f[0] === 'reviews.user_id')?.[1];
        const rows = mock.rows.filter(r => this.ids.includes(r.review_id) && r.parentStatus === 'published' && r.parentVisibility === visibility && (!owner || r.user_id === owner));
        return Promise.resolve({ data: rows.slice(from, to + 1), count: rows.length, error: null });
      },
    };
    return q;
  }),
} }));
import { fetchReviewActivity } from '../activity';

const root = (id: string, extra = {}) => ({ id, user_id: 'owner', created_at: '2025-01-01', has_timeline: true, status: 'published', visibility: 'public', ...extra });
const update = (id: string, review_id: string, created_at: string, extra = {}) => ({ id, review_id, user_id: 'owner', created_at, parentStatus: 'published', parentVisibility: 'public', ...extra });

beforeEach(() => { mock.rows = []; mock.queries = []; mock.failAt = -1; });
describe('published Timeline activity retrieval', () => {
  it('uses eligible private Timeline activity only for its owner, never for public ranking or a different viewer', async () => {
    const privateRoot = root('private', { visibility: 'private' });
    mock.rows = [update('live', 'private', '2026-10-17', { parentVisibility: 'private' }), update('flagged', 'private', '2099-01-01', { parentStatus: 'flagged', parentVisibility: 'private' })];
    expect((await fetchReviewActivity([privateRoot], 'owner')).get('private')).toBe('2026-10-17');
    expect(mock.queries[0].filters).toEqual([['reviews.status', 'published'], ['reviews.visibility', 'private'], ['reviews.user_id', 'owner']]);
    mock.queries = [];
    expect((await fetchReviewActivity([privateRoot], 'other')).get('private')).toBe('2025-01-01');
    expect(mock.queries).toHaveLength(0);
  });
  it('loads all update pages and root batches before returning activity', async () => {
    const roots = Array.from({ length: 201 }, (_, i) => root(`r${i}`));
    mock.rows = Array.from({ length: 501 }, (_, i) => update(`u${i}`, 'r0', i === 500 ? '2026-10-17' : '2026-01-01'));
    mock.rows.push(update('last', 'r200', '2026-10-18'));
    const activity = await fetchReviewActivity(roots);
    expect(activity.get('r0')).toBe('2026-10-17');
    expect(activity.get('r200')).toBe('2026-10-18');
    expect(mock.queries.map(q => q.ids.length)).toEqual([200, 200, 1]);
    expect(mock.queries.map(q => q.from)).toEqual([0, 500, 0]);
    for (const q of mock.queries) {
      expect(q.filters).toEqual([['reviews.status', 'published'], ['reviews.visibility', 'public']]);
      expect(q.orders).toEqual([['created_at', { ascending: false }], ['id', { ascending: false }]]);
    }
  });
  it('ignores unpublished/private parents, wrong authors, and removed updates', async () => {
    mock.rows = [update('live', 'r', '2026-10-17'),
      update('draft', 'r', '2099-01-01', { parentStatus: 'draft' }),
      update('deleted-parent', 'r', '2099-01-01', { parentStatus: 'deleted' }),
      update('private', 'r', '2099-01-01', { parentVisibility: 'private' }),
      update('other-author', 'r', '2099-01-01', { user_id: 'other' })];
    expect((await fetchReviewActivity([root('r')])).get('r')).toBe('2026-10-17');
    mock.rows = [];
    expect((await fetchReviewActivity([root('r')])).get('r')).toBe('2025-01-01');
  });
  it('uses publication only for Standard, private, draft, and deleted reviews without queries', async () => {
    const roots = [root('standard', { has_timeline: false }), root('private', { visibility: 'private' }),
      root('draft', { status: 'draft' }), root('deleted', { status: 'deleted' })];
    const activity = await fetchReviewActivity(roots);
    expect([...activity.values()]).toEqual(Array(4).fill('2025-01-01'));
    expect(mock.queries).toHaveLength(0);
  });
  it('rejects a failed intermediate activity page instead of inventing an old timestamp', async () => {
    mock.rows = Array.from({ length: 501 }, (_, i) => update(`u${i}`, 'r', '2026-10-17'));
    mock.failAt = 2;
    await expect(fetchReviewActivity([root('r')])).rejects.toThrow('activity unavailable');
  });
});