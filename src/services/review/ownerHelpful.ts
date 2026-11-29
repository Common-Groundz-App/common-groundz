import { supabase } from '@/integrations/supabase/client';
import { chunkIds } from './pagedFetch';
import { fetchReviewHelpfulState, type ReviewHelpfulState } from './interactions';
import { reviewChangeRevision } from './reviewChangeEvents';

export type OwnerHelpfulRoot = { id: string; user_id: string; visibility?: string | null; status?: string };
export type OwnerHelpfulCount = { viewerId: string; count: number; revision: number };
export const ownerHelpfulQueryKey = (id: string, viewer: string | null, revision: number) =>
  ['owner-review-helpful', id, viewer ?? 'guest', revision] as const;
export const isOwnerHelpfulEligible = (r: OwnerHelpfulRoot, viewer: string | null) =>
  !!viewer && r.user_id === viewer && r.visibility === 'private' && r.status === 'published';

/** Only verified owner-private roots enter this read. SQL independently checks
 * current eligibility and returns explicit zeros, so a missing row is never
 * misinterpreted after a concurrent privacy/delete change or a truncated read.
 */
export async function fetchOwnerReviewHelpfulCounts(roots: OwnerHelpfulRoot[], viewer: string | null, signal?: AbortSignal) {
  const result = new Map<string, OwnerHelpfulCount>();
  const revision = reviewChangeRevision();
  const eligible = roots.filter(r => isOwnerHelpfulEligible(r, viewer));
  const assertCurrent = () => {
    if (signal?.aborted || revision !== reviewChangeRevision()) throw new Error('Historical Helpful read cancelled');
  };
  for (const ids of chunkIds([...new Set(eligible.map(r => r.id))])) {
    assertCurrent();
    const { data, error } = await supabase.rpc('get_owner_review_likes_batch', { p_review_ids: ids });
    assertCurrent();
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error('Historical Helpful response incomplete');
    const batch = new Map<string, number>();
    for (const row of data) {
      const count = Number(row.like_count);
      if (!ids.includes(row.review_id) || batch.has(row.review_id) || !Number.isSafeInteger(count) || count < 0) {
        throw new Error('Invalid historical Helpful response');
      }
      batch.set(row.review_id, count);
    }
    if (batch.size !== ids.length) throw new Error('Historical Helpful eligibility changed or response incomplete');
    if (!viewer) throw new Error('Historical Helpful viewer unavailable');
    for (const [id, count] of batch) result.set(id, { viewerId: viewer, count, revision });
  }
  return result;
}

/** Complete public and private reads before a list can be ranked. Private
 * counts stay separate from public likes/isLiked snapshots and public caches.
 */
export async function fetchReviewHelpfulEnrichment(roots: OwnerHelpfulRoot[], viewer: string | null) {
  const revision = reviewChangeRevision();
  const [publicState, ownerState] = await Promise.all([
    fetchReviewHelpfulState(roots.filter(r => r.visibility === 'public').map(r => r.id), viewer),
    fetchOwnerReviewHelpfulCounts(roots, viewer),
  ]);
  if (revision !== reviewChangeRevision()) throw new Error('Review eligibility changed during loading');
  return { publicState: publicState as Map<string, ReviewHelpfulState>, ownerState };
}