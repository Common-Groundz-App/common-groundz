/**
 * Step 3D — the one routing decision for review authoring entry points.
 *
 * Entry points address the composer by durable database IDs. The page turns
 * `/review?entityId=<id>` into the readable `/review/write/<slug>` address
 * (Review Experience Step 1); edit and timeline addresses stay ID-based.
 */
import type { ReviewComposerImplementation } from '@/hooks/useReviewComposerImplementation';

export type ComposerAction =
  | { kind: 'write'; entityId?: string | null }
  | { kind: 'editReview'; reviewId: string }
  | { kind: 'addUpdate'; reviewId: string }
  | { kind: 'editUpdate'; reviewId: string; updateId: string };

export type ComposerTarget = { to: string; state: { from?: string } } | 'legacy';

/** The Review Hub: find what to review. */
export const REVIEW_HUB_PATH = '/review';
const WRITE_PREFIX = '/review/write';

/**
 * Every address served by the review page, in matching order. The two writing
 * addresses come first: `/review/write/edit` scores the same as
 * `/review/:reviewId/edit`, and the earlier route wins a tie. The page itself
 * decides from the address (`parseWriteRoute`), so the outcome does not depend
 * on which pattern matched.
 */
export const REVIEW_PAGE_PATHS = [
  '/review',
  '/review/write/:slug',
  '/review/write/:parentSlug/:childSlug',
  '/review/:reviewId/edit',
  '/review/:reviewId/timeline/new',
  '/review/:reviewId/timeline/:updateId/edit',
] as const;

/**
 * Only same-app paths are accepted as a return destination. Of the review
 * addresses only the Hub itself (optionally with its search text) is allowed:
 * a writing, edit or timeline address, or the legacy `?entityId=` form, would
 * send Back into another form or a redirect loop.
 */
export function safeOrigin(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  if (value.startsWith('/review')) return value === REVIEW_HUB_PATH || /^\/review\?q=[^&#]*$/.test(value) ? value : null;
  return value;
}

/** Hub address that restores the search text the person last typed. */
export function hubReturnPath(query?: string | null): string {
  const q = (query ?? '').trim();
  return q ? `${REVIEW_HUB_PATH}?q=${encodeURIComponent(q)}` : REVIEW_HUB_PATH;
}

/**
 * Writing address for an entity, derived from its existing page address
 * (`getEntityUrl` / `getHierarchicalEntityUrl`) so both always share slugs.
 */
export function writePathFromEntityUrl(entityUrl: string): string | null {
  const m = /^\/entity\/([^/?#]+)(?:\/([^/?#]+))?$/.exec(entityUrl);
  if (!m) return null;
  return m[2] ? `${WRITE_PREFIX}/${m[1]}/${m[2]}` : `${WRITE_PREFIX}/${m[1]}`;
}

export type WriteRoute = { slug: string; parentSlug: string | null };

/**
 * `write` is a reserved first segment (a review id is always a UUID), so
 * `/review/write/<slug>` and `/review/write/<parent>/<child>` are writing
 * addresses whatever the slugs are, including `edit`, `timeline` and `new`.
 */
export function parseWriteRoute(pathname: string): WriteRoute | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] !== 'review' || parts[1] !== 'write') return null;
  if (parts.length !== 3 && parts.length !== 4) return null;
  const decode = (v: string) => {
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  return parts.length === 3
    ? { slug: decode(parts[2]), parentSlug: null }
    : { slug: decode(parts[3]), parentSlug: decode(parts[2]) };
}

export function composerPath(action: ComposerAction): string {
  switch (action.kind) {
    case 'write':
      return action.entityId ? `/review?entityId=${encodeURIComponent(action.entityId)}` : '/review';
    case 'editReview':
      return `/review/${encodeURIComponent(action.reviewId)}/edit`;
    case 'addUpdate':
      return `/review/${encodeURIComponent(action.reviewId)}/timeline/new`;
    case 'editUpdate':
      return `/review/${encodeURIComponent(action.reviewId)}/timeline/${encodeURIComponent(action.updateId)}/edit`;
  }
}

/** Identity of an action, used to cancel a pending tap whose target changed. */
export function composerActionKey(action: ComposerAction): string {
  return `${action.kind}:${composerPath(action)}`;
}

export function resolveComposerTarget(
  action: ComposerAction,
  implementation: ReviewComposerImplementation,
  from?: string | null,
): ComposerTarget {
  if (implementation !== 'page') return 'legacy';
  const origin = safeOrigin(from);
  return { to: composerPath(action), state: origin ? { from: origin } : {} };
}
