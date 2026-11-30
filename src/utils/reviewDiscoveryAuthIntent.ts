import type { ReviewSortKey } from '@/utils/reviewDataUtils';

export type ReviewDiscoveryIntent = { kind: 'forYou' | 'circle'; sort: ReviewSortKey; entityId: string; path: string };
export const REVIEW_DISCOVERY_INTENT_KEY = 'review-discovery-auth-intent';
const sorts: ReviewSortKey[] = ['forYou', 'mostRecent', 'mostHelpful', 'highestRated', 'lowestRated'];

export function readReviewDiscoveryIntent(): ReviewDiscoveryIntent | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(REVIEW_DISCOVERY_INTENT_KEY) || 'null');
    if (typeof value?.entityId === 'string' && typeof value?.path === 'string' &&
      /^\/entity\/[^/\\?#]+(?:[?#].*)?$/.test(value.path) &&
      (value.kind === 'forYou' || value.kind === 'circle') && sorts.includes(value.sort)) return value;
  } catch { /* Storage is optional; in-place continuation still works. */ }
  return null;
}

/** Only this prompt's validated intent may change ordinary authentication destinations. */
export function reviewDiscoveryReturnPath(state: unknown): string | undefined {
  if (!state || typeof state !== 'object' || !('reviewDiscoveryReturnPath' in state)) return;
  const intent = readReviewDiscoveryIntent();
  if (intent?.path === state.reviewDiscoveryReturnPath) return intent.path;
}