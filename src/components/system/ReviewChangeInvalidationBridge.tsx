import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { REVIEWS_CHANGED_EVENT } from '@/services/review/reviewChangeEvents';
import { FOLLOW_STATUS_CHANGED_EVENT, parseFollowStatusChanged } from '@/utils/followEvents';
import { ENTITY_DECISION_SIGNALS_KEY } from '@/hooks/useEntityDecisionSignals';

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
      for (const prefix of ['review-helpful', 'owner-review-helpful', 'reviews', 'user-entity-review', 'entity-detail', ENTITY_DECISION_SIGNALS_KEY]) {
        void queryClient.cancelQueries({ queryKey: [prefix] });
      }
      queryClient.removeQueries({ queryKey: ['owner-review-helpful'] });
      queryClient.removeQueries({ queryKey: ['review-helpful'] });
      queryClient.invalidateQueries({ queryKey: ['entity-detail'] });
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['entity-stats'] });
      queryClient.invalidateQueries({ queryKey: ['user-entity-review'] });
      queryClient.invalidateQueries({ queryKey: ['trust-metrics'] });
      queryClient.invalidateQueries({ queryKey: [ENTITY_DECISION_SIGNALS_KEY] });
    };
    window.addEventListener(REVIEWS_CHANGED_EVENT, handle);
    // Follow/unfollow changes only the follower's Circle scope.
    const handleFollow = (event: Event) => {
      const detail = parseFollowStatusChanged(event);
      if (!detail) return;
      const mine = (q: { queryKey: readonly unknown[] }) =>
        q.queryKey[0] === ENTITY_DECISION_SIGNALS_KEY && q.queryKey[2] === detail.follower;
      void queryClient.cancelQueries({ predicate: mine });
      queryClient.invalidateQueries({ predicate: mine });
    };
    window.addEventListener(FOLLOW_STATUS_CHANGED_EVENT, handleFollow);
    // Owner-private reviews never outlive the session: cancel in-flight
    // requests first so a late response cannot repopulate the cache.
    let previousViewer: string | null | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const viewer = session?.user.id ?? null;
      if (previousViewer === viewer) return;
      previousViewer = viewer;
      const stale = (q: { queryKey: readonly unknown[] }) =>
        ['user-entity-review', 'owner-review-helpful', 'review-helpful', 'reviews', 'entity-detail', ENTITY_DECISION_SIGNALS_KEY].includes(String(q.queryKey[0])) &&
        q.queryKey[2] !== (q.queryKey[0] === 'user-entity-review' ? viewer : viewer ?? 'guest');
      void queryClient.cancelQueries({ predicate: stale });
      queryClient.removeQueries({ predicate: stale });
    });
    return () => {
      window.removeEventListener(REVIEWS_CHANGED_EVENT, handle);
      window.removeEventListener(FOLLOW_STATUS_CHANGED_EVENT, handleFollow);
      subscription.unsubscribe();
    };
  }, [queryClient]);
  return null;
};

export default ReviewChangeInvalidationBridge;
