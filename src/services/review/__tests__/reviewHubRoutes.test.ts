/**
 * Review Experience Step 1 — address rules for the Review Hub and writing
 * page, checked against the same path list App.tsx registers.
 */
import { describe, expect, it } from 'vitest';
import { matchRoutes } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  REVIEW_PAGE_PATHS,
  composerPath,
  hubReturnPath,
  parseWriteRoute,
  safeOrigin,
  writePathFromEntityUrl,
} from '../composerRoutes';
import { getEntityUrl, getHierarchicalEntityUrl } from '@/utils/entityUrlUtils';

const R = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const U = '11111111-2222-4333-8444-555555555555';
// The review paths in App.tsx order, then the app's catch-all.
const routes = [...REVIEW_PAGE_PATHS.map((path) => ({ path })), { path: '*' }];
const matched = (url: string) => {
  const m = matchRoutes(routes, url);
  return m ? { path: m[m.length - 1].route.path, params: m[m.length - 1].params } : null;
};

describe('route matching with the registered paths', () => {
  it('App.tsx registers exactly this list', () => {
    const app = readFileSync(join(__dirname, '../../../App.tsx'), 'utf8');
    expect(app).toMatch(/REVIEW_PAGE_PATHS\.map\(\(path\) => \(/);
    expect(app).not.toMatch(/path="\/review/);
  });

  it.each([
    ['/review', '/review'],
    ['/review/write/kapoors-cafe', '/review/write/:slug'],
    ['/review/write/sony/wh-1000xm5', '/review/write/:parentSlug/:childSlug'],
    [`/review/${R}/edit`, '/review/:reviewId/edit'],
    [`/review/${R}/timeline/new`, '/review/:reviewId/timeline/new'],
    [`/review/${R}/timeline/${U}/edit`, '/review/:reviewId/timeline/:updateId/edit'],
  ])('%s → %s', (url, path) => {
    expect(matched(url)?.path).toBe(path);
  });

  it('a slug named "edit" opens the writing page, not Edit review', () => {
    expect(matched('/review/write/edit')).toEqual({ path: '/review/write/:slug', params: { slug: 'edit' } });
    expect(parseWriteRoute('/review/write/edit')).toEqual({ slug: 'edit', parentSlug: null });
  });

  it('every review address lands on the review page, never the catch-all', () => {
    for (const url of ['/review/write/timeline/new', '/review/write/new/edit', '/review/write/a/edit', '/review/write/timeline/edit']) {
      expect(matched(url)?.path).not.toBe('*');
    }
  });

  it('the page decides from the address, whichever pattern matched', () => {
    // The timeline pattern outranks the hierarchical one here; the page still writes.
    expect(matched('/review/write/timeline/new')?.path).toBe('/review/:reviewId/timeline/new');
    expect(parseWriteRoute('/review/write/timeline/new')).toEqual({ slug: 'new', parentSlug: 'timeline' });
    expect(parseWriteRoute('/review/write/sony/edit')).toEqual({ slug: 'edit', parentSlug: 'sony' });
  });

  it('existing edit and timeline addresses are never writing addresses', () => {
    for (const url of ['/review', `/review/${R}/edit`, `/review/${R}/timeline/new`, `/review/${R}/timeline/${U}/edit`, '/review/write', '/review/write/a/b/c', '/reviews/write/a', '/entity/write/a']) {
      expect(parseWriteRoute(url)).toBeNull();
    }
  });

  it('edit and timeline addresses are unchanged', () => {
    expect(composerPath({ kind: 'editReview', reviewId: R })).toBe(`/review/${R}/edit`);
    expect(composerPath({ kind: 'addUpdate', reviewId: R })).toBe(`/review/${R}/timeline/new`);
    expect(composerPath({ kind: 'editUpdate', reviewId: R, updateId: U })).toBe(`/review/${R}/timeline/${U}/edit`);
    expect(composerPath({ kind: 'write', entityId: R })).toBe(`/review?entityId=${R}`);
  });
});

describe('writing address mirrors the entity page address', () => {
  it('reuses the entity URL helpers', () => {
    expect(writePathFromEntityUrl(getEntityUrl({ id: 'x', slug: 'dune-part-two' }))).toBe('/review/write/dune-part-two');
    expect(writePathFromEntityUrl(getHierarchicalEntityUrl({ id: 'p', slug: 'sony' }, { id: 'c', slug: 'wh-1000xm5' }))).toBe('/review/write/sony/wh-1000xm5');
    expect(writePathFromEntityUrl(getEntityUrl({ id: R }))).toBe(`/review/write/${R}`);
  });
  it('refuses anything that is not an entity page address', () => {
    for (const bad of ['/entity/', '/entity/a/b/c', '/home', 'https://evil.com/entity/a', '/entity/a?v=4']) {
      expect(writePathFromEntityUrl(bad)).toBeNull();
    }
  });
});

describe('return destinations', () => {
  it('allows the Hub, with or without its search text', () => {
    expect(safeOrigin('/review')).toBe('/review');
    expect(safeOrigin('/review?q=head%20phones')).toBe('/review?q=head%20phones');
    expect(hubReturnPath('  head phones ')).toBe('/review?q=head%20phones');
    expect(hubReturnPath('')).toBe('/review');
    expect(safeOrigin(hubReturnPath('a&b#c'))).toBe('/review?q=a%26b%23c');
  });
  it('still refuses other review addresses and outside links', () => {
    for (const bad of [
      '/review/', '/review/write/sony', `/review/${R}/edit`, `/review/${R}/timeline/new`,
      `/review?entityId=${R}`, `/review?q=a&entityId=${R}`, '/review#x', '/reviews', '/review-hub',
      'https://evil.com', '//evil.com', 'entity/x', 42, null,
    ]) {
      expect(safeOrigin(bad)).toBeNull();
    }
    expect(safeOrigin('/entity/toit')).toBe('/entity/toit');
  });
});
