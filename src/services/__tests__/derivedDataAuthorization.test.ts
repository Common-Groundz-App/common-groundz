/**
 * A4 rules (owner, 2026-12-31):
 * - The embedding worker is backend-only and refuses everyone else before any
 *   text leaves or anything is stored.
 * - Similarity scores are calculated only for the caller's own account, by an
 *   admin, or by another backend function.
 * - Summaries, review embeddings and relationship contributions are saved only
 *   through the version-checked database routines, so a slow job cannot bring
 *   back content from a review that was edited, made Private or deleted.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isUuid,
  reviewEmbeddingText,
  sha256Hex,
} from '../../../supabase/functions/_shared/embeddingRequest';

const source = (fn: string) =>
  readFileSync(join(process.cwd(), 'supabase/functions', fn, 'index.ts'), 'utf8');

describe('embedding worker is backend-only', () => {
  const src = source('generate-embeddings');

  it('refuses unauthorized callers before the text leaves or anything is stored', () => {
    const refusal = src.indexOf("JSON.stringify({ error: 'Not authorized' })");
    expect(refusal).toBeGreaterThan(-1);
    expect(src.slice(refusal, refusal + 120)).toContain('status: 401');
    expect(refusal).toBeLessThan(src.indexOf('api.openai.com'));
    expect(refusal).toBeLessThan(src.indexOf(".from('reviews')"));
    expect(refusal).toBeLessThan(src.indexOf('.update('));
  });

  it('accepts only the service key or a database-verified signature', () => {
    expect(src).toContain('isServiceCaller(req)');
    expect(src).toContain("rpc(\n          'is_valid_embedding_request'");
    // No signed-in-user path: the worker never resolves a user from a token.
    expect(src).not.toContain('auth.getUser');
    expect(src).not.toContain('getClaims');
  });

  it('never logs the request headers or the signature', () => {
    const logs = [...src.matchAll(/console\.(log|error|warn)\([^;]*;/g)].map((m) => m[0]);
    for (const line of logs) {
      expect(line).not.toMatch(/signature|timestamp|headers|Authorization/i);
    }
  });

  it('stores review embeddings only through the text-checked routine', () => {
    expect(src).toContain("rpc('store_review_embedding'");
    expect(src).toContain("embedding.type === 'review'");
    // A search query (non-UUID id) is never written anywhere.
    expect(src.indexOf('!isUuid(embedding.id)')).toBeLessThan(src.indexOf('.update('));
  });

  it('requires the unsigned source fields to reproduce the signed text', () => {
    expect(src).toContain(
      'reviewEmbeddingText(item.source.title, item.source.description) !== item.content',
    );
  });

  it('every backend caller presents the service key', () => {
    const memory = source('update-user-memory');
    expect(memory).not.toContain('functions.invoke("generate-embeddings"');
    const call = memory.slice(memory.indexOf('/functions/v1/generate-embeddings'));
    expect(call.slice(0, 400)).toContain('SUPABASE_SERVICE_ROLE_KEY');

    for (const fn of ['smart-assistant', 'backfill-review-embeddings']) {
      const s = source(fn);
      const at = s.indexOf('/functions/v1/generate-embeddings');
      expect(at).toBeGreaterThan(-1);
      expect(s.slice(at, at + 400)).toMatch(/Authorization.*(SERVICE_ROLE_KEY|supabaseServiceKey)/s);
    }
  });

  it('the backfill sends the text version with each review', () => {
    expect(source('backfill-review-embeddings')).toContain(
      'source: { title: review.title ?? null, description: review.description ?? null }',
    );
  });
});

describe('embedding request helpers match the database', () => {
  it('builds the same text as the review embedding trigger', () => {
    expect(reviewEmbeddingText('Great phone', 'Battery lasts')).toBe('Great phone Battery lasts');
    expect(reviewEmbeddingText('Great phone', null)).toBe('Great phone');
    expect(reviewEmbeddingText('  Great phone', 'ok  ')).toBe('Great phone ok');
    // The database trims spaces only, so a trailing line break is kept.
    expect(reviewEmbeddingText('Title', 'line\n')).toBe('Title line\n');
  });

  it('hashes text the way the database signature does', async () => {
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('tells saved records from search queries', () => {
    expect(isUuid('88fee247-53f0-43a8-b5bc-9012870542ce')).toBe(true);
    expect(isUuid('search_query')).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
});

describe('lifestyle similarity is limited to self, admin or backend', () => {
  it('checks the caller before reading any data', () => {
    const src = source('calculate-lifestyle-similarity');
    const handler = src.slice(src.indexOf('// Main handler'));
    const gate = handler.indexOf('await requireSelfAdminOrService(req, userId)');
    expect(gate).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(handler.indexOf('classifyUserDataRichness('));
    expect(gate).toBeLessThan(handler.indexOf(".from('"));
  });

  it('refuses a signed-in user naming another account unless they are an admin', () => {
    const auth = readFileSync(
      join(process.cwd(), 'supabase/functions/_shared/callerAuth.ts'),
      'utf8',
    );
    const fn = auth.slice(auth.indexOf('export async function requireSelfAdminOrService'));
    expect(fn).toContain('if (user.id === targetUserId)');
    expect(fn).toContain("status: 403, error: 'Not allowed for another account'");
    expect(fn).toContain("status: 401, error: 'Authorization header required'");
  });
});

describe('derived data is saved only through version-checked routines', () => {
  it('review AI summary', () => {
    const src = source('generate-ai-summary');
    expect(src).toContain("rpc('store_review_ai_summary'");
    expect(src).toContain('p_review_updated_at: review.updated_at');
    expect(src).not.toContain('.update(');
  });

  it('entity AI summary', () => {
    const src = source('generate-entity-ai-summary');
    expect(src).toContain("rpc('store_entity_ai_summary'");
    expect(src).toContain('updated_at: r.updated_at');
    expect(src).not.toContain('.update(');
  });

  it('relationship contributions', () => {
    const src = source('extract-product-relationships');
    expect(src).toContain("rpc('add_relationship_source'");
    expect(src).toContain('p_review_updated_at: review.updated_at');
    const writes = [...src.matchAll(/\.from\('product_relationships'\)[\s\S]*?;/g)].map((m) => m[0]);
    for (const chain of writes) {
      expect(chain).not.toContain('.insert(');
      expect(chain).not.toContain('.update(');
    }
  });

  it('backend readers of relationships use the source-checked view', () => {
    const src = source('get-personalized-transitions');
    expect(src).toContain(".from('eligible_product_relationships')");
    expect(src).not.toContain(".from('product_relationships')");
  });
});
