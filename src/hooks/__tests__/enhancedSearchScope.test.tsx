/**
 * Milestone B rule (owner, 2026-12-31): choosing what to review is an entity
 * search only. The picker asks the search service for entities and nothing
 * else; every other search screen keeps the full search, and cached results
 * are never shared between the two.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
const searchHashtags = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } },
}));
vi.mock('@/services/hashtagService', () => ({
  searchHashtags: (...args: unknown[]) => searchHashtags(...args),
}));

import { useEnhancedRealtimeSearch } from '@/hooks/use-enhanced-realtime-search';

const PERSIST_KEY = 'cg_search_cache_v1';
const fullResponse = {
  entities: [{ id: 'e1', name: 'Cafe One' }],
  users: [{ id: 'u1', username: 'someone' }],
  reviews: [{ id: 'r1', title: 'A review' }],
  recommendations: [],
  products: [{ id: 'p1' }],
  categorized: { books: [], movies: [], places: [{ id: 'pl1' }] },
};

const settle = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1200);
  });
};
const bodies = () => invoke.mock.calls.map((c) => c[1].body);

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  invoke.mockReset().mockResolvedValue({ data: fullResponse, error: null });
  searchHashtags.mockReset().mockResolvedValue([{ id: 'h1', name: 'cafe' }]);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('search scope', () => {
  it('default search still asks for everything, hashtags included', async () => {
    const { result } = renderHook(() => useEnhancedRealtimeSearch('cafe one'));
    await settle();
    expect(bodies().map((b) => b.type)).toEqual(['all', 'all']);
    expect(searchHashtags).toHaveBeenCalled();
    expect(result.current.results.users).toHaveLength(1);
    expect(result.current.results.reviews).toHaveLength(1);
    expect(result.current.results.hashtags).toHaveLength(1);
    expect(result.current.results.entities).toHaveLength(1);
  });

  it('entities scope asks for entities only and keeps nothing else', async () => {
    const { result } = renderHook(() =>
      useEnhancedRealtimeSearch('cafe one', { scope: 'entities' }),
    );
    await settle();
    expect(bodies().map((b) => `${b.type}/${b.mode}`)).toEqual([
      'entities/local-only',
      'entities/quick',
    ]);
    expect(searchHashtags).not.toHaveBeenCalled();
    // Even if a response carried people or reviews, they are dropped.
    expect(result.current.results.users).toEqual([]);
    expect(result.current.results.reviews).toEqual([]);
    expect(result.current.results.hashtags).toEqual([]);
    // Entities and external results are kept.
    expect(result.current.results.entities).toHaveLength(1);
    expect(result.current.results.categorized.places).toHaveLength(1);
  });

  it('never serves an entry cached by the full search to an entities-only search', async () => {
    window.localStorage.setItem(
      PERSIST_KEY,
      JSON.stringify({
        'persisted q': {
          data: { products: [{ id: 'old' }], categorized: { books: [], movies: [], places: [] } },
          timestamp: Date.now(),
        },
      }),
    );
    renderHook(() => useEnhancedRealtimeSearch('persisted q', { scope: 'entities' }));
    await settle();
    expect(bodies().some((b) => b.mode === 'quick')).toBe(true);
    const saved = JSON.parse(window.localStorage.getItem(PERSIST_KEY) || '{}');
    expect(Object.keys(saved)).toContain('scope:entities|persisted q');
  });

  it('the full search keeps using its existing cache entries', async () => {
    window.localStorage.setItem(
      PERSIST_KEY,
      JSON.stringify({
        'persisted full': {
          data: { products: [{ id: 'old' }], categorized: { books: [], movies: [], places: [] } },
          timestamp: Date.now(),
        },
      }),
    );
    const { result } = renderHook(() => useEnhancedRealtimeSearch('persisted full'));
    await settle();
    expect(bodies().some((b) => b.mode === 'quick')).toBe(false);
    expect(result.current.results.products).toEqual([{ id: 'old' }]);
  });
});

describe('who uses the entities scope', () => {
  const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

  it('only the review subject picker opts in', () => {
    expect(read('src/components/feed/UnifiedEntitySelector.tsx')).toContain(
      "scope: isSubjectMode ? 'entities' : 'all'",
    );
    for (const file of [
      'src/pages/Search.tsx',
      'src/pages/Explore.tsx',
      'src/components/SearchDialog.tsx',
      'src/components/search/EnhancedSearchInput.tsx',
    ]) {
      expect(read(file)).not.toMatch(/scope:\s*['"]entities['"]/);
    }
  });

  it('the search service skips people and reviews only when asked for entities', () => {
    const src = read('supabase/functions/unified-search-v2/index.ts');
    expect(src).toContain("const entitiesOnly = type === 'entities'");
    const guard = src.indexOf('= entitiesOnly');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(src.indexOf("supabase.from('profiles')"));
    expect(guard).toBeLessThan(src.indexOf("supabase.from('reviews')"));
  });
});
