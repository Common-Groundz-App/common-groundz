import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { REVIEWS_CHANGED_EVENT } from '@/services/review/reviewChangeEvents';

/**
 * The one listener for REVIEWS_CHANGED_EVENT. Every successful review or
 * timeline write emits that event; this bridge only invalidates the queries
 * that show reviews (verified keys):
 *   - ['entity-detail', slug]  entity page reviews + live stats
 *   - ['reviews', ...]         profile review lists (useReviewsFetch)
 *   - ['entity-stats', id]     sidebar stats on post detail
 *   - ['trust-metrics', ...]   Trust Summary breakdown / Circle Certified
 *   (Circle rating, Circle reviews and timeline summary are effect hooks that
 *   listen to the same event themselves.)
 * No polling, cache warming, visibility listeners, re-emits or reloads.
 */
const ReviewChangeInvalidationBridge = () => {
  const queryClient = useQueryClient();
  useEffect(() => {
    const handle = () => {
      for (const prefix of ['review-helpful', 'owner-review-helpful', 'reviews', 'user-entity-review', 'entity-detail']) {
        void queryClient.cancelQueries({ queryKey: [prefix] });
      }
      queryClient.removeQueries({ queryKey: ['owner-review-helpful'] });
      queryClient.removeQueries({ queryKey: ['review-helpful'] });
      queryClient.invalidateQueries({ queryKey: ['entity-detail'] });
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['entity-stats'] });
      queryClient.invalidateQueries({ queryKey: ['user-entity-review'] });
      queryClient.invalidateQueries({ queryKey: ['trust-metrics'] });
    };
    window.addEventListener(REVIEWS_CHANGED_EVENT, handle);
    // Owner-private reviews never outlive the session: cancel in-flight
    // requests first so a late response cannot repopulate the cache.
    let previousViewer: string | null | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const viewer = session?.user.id ?? null;
      if (previousViewer === viewer) return;
      previousViewer = viewer;
      const stale = (q: { queryKey: readonly unknown[] }) =>
        ['user-entity-review', 'owner-review-helpful', 'review-helpful', 'reviews', 'entity-detail'].includes(String(q.queryKey[0])) &&
        q.queryKey[2] !== (q.queryKey[0] === 'user-entity-review' ? viewer : viewer ?? 'guest');
      void queryClient.cancelQueries({ predicate: stale });
      queryClient.removeQueries({ predicate: stale });
    });
    return () => {
      window.removeEventListener(REVIEWS_CHANGED_EVENT, handle);
      subscription.unsubscribe();
    };
  }, [queryClient]);
  return null;
};

export default ReviewChangeInvalidationBridge;
