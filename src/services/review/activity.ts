import { supabase } from '@/integrations/supabase/client';
import { chunkIds, fetchAllRowsPaged } from './pagedFetch';

type ActivityRoot = {
  id: string;
  user_id: string;
  created_at: string;
  has_timeline?: boolean | null;
  status: string;
  visibility: string;
};

type ActivityUpdate = { id: string; review_id: string; user_id: string; created_at: string };

/** Persisted updates are published on insert and hard-deleted on undo/removal.
 * There is no update draft/status/deleted column: eligibility inherits the
 * published Public parent via RLS and the explicit parent filters below.
 * Never use updated_at, experience dates, local drafts or cached update counts.
 */
export async function fetchReviewActivity(roots: ActivityRoot[], ownerViewer: string | null = null): Promise<Map<string, string>> {
  const ownedPrivate = roots.filter(r => r.has_timeline && r.status === 'published' && r.visibility === 'private' && r.user_id === ownerViewer);
  const privateActivity = new Map<string, string>();
  for (const ids of chunkIds(ownedPrivate.map(r => r.id))) {
    const updates = await fetchAllRowsPaged<ActivityUpdate>((from, to) =>
      supabase.from('review_updates')
        .select('id, review_id, user_id, created_at, reviews!inner(status, visibility, user_id)', { count: 'exact' })
        .in('review_id', ids).eq('reviews.status', 'published').eq('reviews.visibility', 'private')
        .eq('reviews.user_id', ownerViewer)
        .order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, to));
    for (const update of updates) {
      const root = ownedPrivate.find(r => r.id === update.review_id);
      if (!root || update.user_id !== ownerViewer) continue;
      const previous = privateActivity.get(root.id) ?? root.created_at;
      if (Date.parse(update.created_at) > Date.parse(previous)) privateActivity.set(root.id, update.created_at);
    }
  }
  const eligible = roots.filter(r => r.has_timeline && r.status === 'published' && r.visibility === 'public');
  const byId = new Map(eligible.map(r => [r.id, r]));
  const activity = new Map(roots.map(r => [r.id, r.created_at]));
  for (const [id, timestamp] of privateActivity) activity.set(id, timestamp);
  for (const ids of chunkIds(eligible.map(r => r.id))) {
    const updates = await fetchAllRowsPaged<ActivityUpdate>((from, to) =>
      supabase.from('review_updates')
        .select('id, review_id, user_id, created_at, reviews!inner(status, visibility)', { count: 'exact' })
        .in('review_id', ids)
        .eq('reviews.status', 'published')
        .eq('reviews.visibility', 'public')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to),
    );
    for (const update of updates) {
      const root = byId.get(update.review_id);
      const previous = activity.get(update.review_id);
      if (!root || root.user_id !== update.user_id || !previous) continue;
      if (Date.parse(update.created_at) > Date.parse(previous)) {
        activity.set(update.review_id, update.created_at);
      }
    }
  }
  return activity;
}