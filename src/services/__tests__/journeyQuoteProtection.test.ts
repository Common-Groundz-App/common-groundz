/**
 * A4 closeout rules (owner, 2026-12-31):
 * - A Journey quote copied from a review is shared only while that review is
 *   published and Public, for every reader including backend services.
 * - A late extraction job can never save a Journey from a review that was
 *   edited, made Private, unpublished or deleted since the job read it.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const functionsDir = join(process.cwd(), 'supabase/functions');
const source = (fn: string) => readFileSync(join(functionsDir, fn, 'index.ts'), 'utf8');

const migration = () => {
  const dir = join(process.cwd(), 'supabase/migrations');
  const file = readdirSync(dir)
    .sort()
    .reverse()
    .find((f) => readFileSync(join(dir, f), 'utf8').includes('FUNCTION public.add_journey_from_review'));
  expect(file).toBeTruthy();
  return readFileSync(join(dir, file as string), 'utf8');
};

describe('Journey quote protection', () => {
  it('no backend function reads or writes the raw journeys table', () => {
    const offenders = readdirSync(functionsDir).filter((fn) => {
      const file = join(functionsDir, fn, 'index.ts');
      return existsSync(file) && readFileSync(file, 'utf8').includes(".from('user_entity_journeys')");
    });
    expect(offenders).toEqual([]);
  });

  it.each([
    'send-weekly-digest',
    'generate-smart-notifications',
    'get-personalized-transitions',
    'calculate-lifestyle-similarity',
  ])('%s reads journeys through the Public-source filter', (fn) => {
    expect(source(fn)).toContain(".from('eligible_user_entity_journeys')");
  });

  it('the weekly digest does not read the copied quote', () => {
    const src = source('send-weekly-digest');
    const read = src.slice(src.indexOf(".from('eligible_user_entity_journeys')"));
    expect(read.slice(0, read.indexOf('.limit('))).not.toContain('evidence_text');
  });

  it('extraction saves journeys only through the version-checked routine', () => {
    const src = source('extract-product-relationships');
    const call = src.slice(src.indexOf("rpc('add_journey_from_review'"));
    expect(call).not.toBe('');
    expect(call.slice(0, 600)).toContain('p_review_updated_at: review.updated_at');
    expect(src).not.toContain(".from('user_entity_journeys')");
  });

  it('the save routine refuses a review that is not Public, published and unchanged', () => {
    const sql = migration();
    const fn = sql.slice(sql.indexOf('FUNCTION public.add_journey_from_review'));
    const check = fn.slice(0, fn.indexOf("RETURN 'stale'"));
    expect(check).toContain("r.status = 'published'");
    expect(check).toContain("r.visibility = 'public'");
    expect(check).toContain('r.updated_at = p_review_updated_at');
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.add_journey_from_review\([^)]*\) FROM PUBLIC, anon, authenticated/);
  });

  it('other people see a journey only with a Public source, and deletion unlinks it', () => {
    const sql = migration();
    expect(sql).toContain('DROP POLICY IF EXISTS "Authenticated users can view all journeys for recommendations"');
    expect(sql).toContain('ON DELETE SET NULL');
    expect(sql).toContain('REVOKE ALL ON public.eligible_user_entity_journeys FROM PUBLIC, anon, authenticated');
    const guard = sql.slice(sql.indexOf('FUNCTION public.user_entity_journeys_source_guard'));
    expect(guard.slice(0, guard.indexOf('$function$;'))).toContain('NEW.evidence_text := NULL');
  });
});
