/**
 * Privacy rule (owner, 2026-12-30): global search returns Public reviews only.
 * Both search services read with the service role, so the query filter is the
 * only gate — this fails if either review read loses it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const reviewReads = (fn: string) => {
  const src = readFileSync(join(process.cwd(), 'supabase/functions', fn, 'index.ts'), 'utf8');
  return [...src.matchAll(/\.from\('reviews'\)[\s\S]*?\.limit\(limit\)/g)].map((m) => m[0]);
};

describe('global search review privacy', () => {
  it.each(['search-all', 'unified-search-v2'])('%s reads only published, Public reviews', (fn) => {
    const reads = reviewReads(fn);
    expect(reads.length).toBeGreaterThan(0);
    for (const read of reads) {
      expect(read).toContain(".eq('status', 'published')");
      expect(read).toContain(".eq('visibility', 'public')");
    }
  });
});
