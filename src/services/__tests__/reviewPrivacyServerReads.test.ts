/**
 * Privacy rule (owner, 2026-12-31): backend services that read reviews with the
 * service role bypass row-level security, so each read of other people's
 * reviews must itself require published + Public, and the services that send
 * review text to an AI provider must check the caller first.
 * Media cleanup is deliberately absent: it must keep seeing Private reviews so
 * their media is never treated as orphaned.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = (fn: string) =>
  readFileSync(join(process.cwd(), 'supabase/functions', fn, 'index.ts'), 'utf8');

/** Each `.from('reviews')` chain up to the end of its statement, writes excluded. */
const reviewReads = (src: string) =>
  [...src.matchAll(/\.from\('reviews'\)[\s\S]*?;/g)]
    .map((m) => m[0])
    .filter((chain) => !chain.includes('.update('));

const PUBLISHED = ".eq('status', 'published')";
const PUBLIC = ".eq('visibility', 'public')";

describe('service-role review reads stay Public-only', () => {
  it.each([
    'generate-ai-summary',
    'generate-entity-ai-summary',
    'extract-product-relationships',
    'backfill-review-embeddings',
    'generate-embeddings',
  ])('%s filters every review read', (fn) => {
    const reads = reviewReads(source(fn));
    expect(reads.length).toBeGreaterThan(0);
    for (const read of reads) {
      expect(read).toContain(PUBLISHED);
      expect(read).toContain(PUBLIC);
    }
  });

  it('calculate-lifestyle-similarity never counts Private reviews', () => {
    const lines = source('calculate-lifestyle-similarity')
      .split('\n')
      .filter((line) => line.includes(".from('reviews')"));
    expect(lines).toHaveLength(5);
    for (const line of lines) {
      expect(line).toContain(PUBLISHED);
      expect(line).toContain(PUBLIC);
    }
  });

  it("smart-assistant filters other people's reviews and keeps the caller's own", () => {
    const reads = reviewReads(source('smart-assistant'));
    const unfiltered = reads.filter((r) => !(r.includes(PUBLISHED) && r.includes(PUBLIC)));
    // The only unfiltered reads are the signed-in caller's own reviews.
    expect(unfiltered).toHaveLength(3);
    for (const read of unfiltered) expect(read).toContain(".eq('user_id', userId)");
    expect(reads.length - unfiltered.length).toBe(4);
  });

  it.each([
    'generate-ai-summary',
    'generate-entity-ai-summary',
    'extract-product-relationships',
    'backfill-review-embeddings',
  ])('%s checks the caller before reading anything', (fn) => {
    const src = source(fn);
    const gate = src.indexOf('await requireAdminOrService(req)');
    expect(gate).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(src.indexOf('req.json()'));
    expect(gate).toBeLessThan(src.indexOf(".from('"));
  });

  it('the embedding worker checks eligibility before the text leaves', () => {
    const src = source('generate-embeddings');
    expect(src.indexOf('eligibleReviewIds')).toBeLessThan(src.indexOf('api.openai.com'));
  });

  it.each(['cleanup-orphan-media', 'cleanup-orphan-media-execute'])(
    '%s still sees every review, Private included',
    (fn) => {
      for (const read of reviewReads(source(fn))) expect(read).not.toContain('visibility');
    },
  );
});
