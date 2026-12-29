/**
 * Review Experience Step 1 — turning an entity into its writing address, and
 * a writing address into its entity, with the entity page's own resolution.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const E = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const P = '11111111-2222-4333-8444-555555555555';

const db = vi.hoisted(() => ({ rows: {} as Record<string, any>, fail: new Set<string>(), reads: [] as string[] }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => {
      const f: Record<string, unknown> = {};
      const q: any = {
        select: () => q,
        eq: (col: string, val: unknown) => ((f[col] = val), q),
        maybeSingle: async () => {
          const id = f.id as string;
          db.reads.push(id);
          if (db.fail.has(id)) return { data: null, error: { code: 'XX' } };
          const row = db.rows[id];
          if (!row || (f.is_deleted === false && row.is_deleted)) return { data: null, error: null };
          return { data: row, error: null };
        },
      };
      return q;
    },
  },
}));
const fetchEntityBySlug = vi.hoisted(() => vi.fn());
vi.mock('@/services/entityService', () => ({ fetchEntityBySlug }));
vi.mock('@/services/entityHierarchyService', () => ({ getParentEntity: vi.fn(async () => null) }));
const net = vi.hoisted(() => ({ isOnline: true }));
vi.mock('@/services/networkStatusService', () => ({ networkStatusService: { getSnapshot: () => net } }));

import { loadSubjectForWrite, resolveWritePathForEntity } from '../screen/loaders';

const child = { id: E, slug: 'wh-1000xm5', parent_id: P, name: 'WH-1000XM5', type: 'product', is_deleted: false };
const parent = { id: P, slug: 'sony', parent_id: null, name: 'Sony', type: 'brand', is_deleted: false };

beforeEach(() => {
  db.rows = { [E]: { ...child }, [P]: { ...parent } };
  db.fail.clear();
  db.reads = [];
  net.isOnline = true;
  fetchEntityBySlug.mockReset();
});

describe('resolveWritePathForEntity', () => {
  it('child of a parent → hierarchical address', async () => {
    expect(await resolveWritePathForEntity(E)).toEqual({ status: 'ok', path: '/review/write/sony/wh-1000xm5' });
  });
  it('top-level entity → single address', async () => {
    expect(await resolveWritePathForEntity(P)).toEqual({ status: 'ok', path: '/review/write/sony' });
  });
  it('a removed parent falls back to the single address, like the entity page', async () => {
    db.rows[P].is_deleted = true;
    expect(await resolveWritePathForEntity(E)).toEqual({ status: 'ok', path: '/review/write/wh-1000xm5' });
  });
  it('an entity without a slug is addressed by its id', async () => {
    db.rows[P].slug = null;
    expect(await resolveWritePathForEntity(P)).toEqual({ status: 'ok', path: `/review/write/${P}` });
  });
  it('malformed id is refused before any read; unknown and removed are not found', async () => {
    expect(await resolveWritePathForEntity('nope')).toEqual({ status: 'not_found' });
    expect(db.reads).toEqual([]);
    expect(await resolveWritePathForEntity('99999999-2222-4333-8444-555555555555')).toEqual({ status: 'not_found' });
    db.rows[E].is_deleted = true;
    expect(await resolveWritePathForEntity(E)).toEqual({ status: 'not_found' });
  });
  it('a failed read is an error, never a guessed address', async () => {
    db.fail.add(E);
    expect(await resolveWritePathForEntity(E)).toEqual({ status: 'error' });
    db.fail.clear();
    db.fail.add(P);
    expect(await resolveWritePathForEntity(E)).toEqual({ status: 'error' });
  });
});

describe('loadSubjectForWrite', () => {
  it('current slug → subject plus canonical address', async () => {
    fetchEntityBySlug.mockResolvedValue({ entity: child, matchedVia: 'current', canonicalSlug: child.slug });
    const r = await loadSubjectForWrite('wh-1000xm5');
    expect(fetchEntityBySlug).toHaveBeenCalledWith('wh-1000xm5');
    expect(r).toMatchObject({ status: 'ok', canonicalPath: '/review/write/sony/wh-1000xm5', value: { subject: { id: E, type: 'product' } } });
  });
  it('an old slug resolves through history to the new canonical address', async () => {
    fetchEntityBySlug.mockResolvedValue({ entity: parent, matchedVia: 'history', canonicalSlug: 'sony' });
    expect(await loadSubjectForWrite('sony-old')).toMatchObject({ status: 'ok', canonicalPath: '/review/write/sony' });
  });
  it('no canonical address when the parent could not be read', async () => {
    fetchEntityBySlug.mockResolvedValue({ entity: child, matchedVia: 'current', canonicalSlug: child.slug });
    db.fail.add(P);
    expect(await loadSubjectForWrite('wh-1000xm5')).toMatchObject({ status: 'ok', canonicalPath: null });
  });
  it('unknown → not found; offline or a thrown read → error with Retry', async () => {
    fetchEntityBySlug.mockResolvedValue({ entity: null, matchedVia: 'current', canonicalSlug: null });
    expect(await loadSubjectForWrite('gone')).toEqual({ status: 'not_found' });
    net.isOnline = false;
    expect(await loadSubjectForWrite('gone')).toEqual({ status: 'error' });
    net.isOnline = true;
    fetchEntityBySlug.mockRejectedValue(new Error('x'));
    expect(await loadSubjectForWrite('gone')).toEqual({ status: 'error' });
  });
});
