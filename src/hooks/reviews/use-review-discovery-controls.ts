import { useEffect, useRef, useState } from 'react';
import { useAuthPrompt } from '@/hooks/useAuthPrompt';
import type { ReviewSortKey } from '@/utils/reviewDataUtils';
import { readReviewDiscoveryIntent, REVIEW_DISCOVERY_INTENT_KEY, type ReviewDiscoveryIntent } from '@/utils/reviewDiscoveryAuthIntent';

/** Local discovery choices plus a one-time, non-sensitive auth continuation. */
export function useReviewDiscoveryControls(
  entityId: string, path: string, viewerId: string | null, authLoading: boolean,
  onViewerChange: () => void,
) {
  const { requireAuth } = useAuthPrompt();
  const [choice, setChoice] = useState<{ viewerId: string | null; sort: ReviewSortKey; explicit: boolean; circle: boolean }>(
    { viewerId, sort: viewerId && !authLoading ? 'forYou' : 'mostRecent', explicit: false, circle: false },
  );
  const pending = useRef<ReviewDiscoveryIntent | null>(readReviewDiscoveryIntent());
  const lastViewer = useRef(viewerId);
  const lastScope = useRef(`${entityId}:${path}`);
  const clearIntent = () => {
    pending.current = null;
    try { sessionStorage.removeItem(REVIEW_DISCOVERY_INTENT_KEY); } catch { /* optional */ }
  };
  const persistIntent = () => {
    if (!pending.current) return;
    try { sessionStorage.setItem(REVIEW_DISCOVERY_INTENT_KEY, JSON.stringify(pending.current)); } catch { /* optional */ }
  };

  useEffect(() => {
    if (lastScope.current !== `${entityId}:${path}`) {
      clearIntent();
      lastScope.current = `${entityId}:${path}`;
    }
    if (authLoading) return;
    const previous = lastViewer.current;
    const changed = previous !== viewerId;
    lastViewer.current = viewerId;
    if (changed) onViewerChange();
    // Logout/account switch cannot retain the previous viewer's choices.
    if (changed && previous) {
      clearIntent();
      setChoice({ viewerId, sort: viewerId ? 'forYou' : 'mostRecent', explicit: false, circle: false });
      return;
    }
    const intent = pending.current;
    if (viewerId && intent?.entityId === entityId && intent.path === path) {
      setChoice({ viewerId, sort: intent.kind === 'forYou' ? 'forYou' : intent.sort, explicit: true, circle: intent.kind === 'circle' });
      clearIntent();
      return;
    }
    setChoice(current => ({ ...current, viewerId,
      sort: current.explicit ? current.sort : viewerId ? 'forYou' : 'mostRecent',
      circle: viewerId ? current.circle : false,
    }));
  }, [viewerId, authLoading, entityId, path]);

  const sortBy = choice.viewerId && choice.viewerId !== viewerId
    ? viewerId ? 'forYou' : 'mostRecent' : choice.sort;
  const networkOnly = !!viewerId && choice.viewerId === viewerId && choice.circle;

  const selectForYou = () => {
    if (!requireAuth({ action: 'review_for_you', surface: 'entity_reviews_sort', entityId,
      onDismiss: clearIntent, onAuthStart: persistIntent, returnPath: path })) {
      pending.current = { kind: 'forYou', sort: sortBy, entityId, path };
      return;
    }
    if (authLoading) return;
    clearIntent();
    setChoice({ ...choice, viewerId, sort: 'forYou', explicit: true });
  };
  const selectSort = (sort: ReviewSortKey) => {
    if (sort === 'forYou') { selectForYou(); return; }
    clearIntent();
    setChoice({ ...choice, viewerId, sort, explicit: true });
  };
  const toggleCircle = () => {
    if (!requireAuth({ action: 'review_circle', surface: 'entity_reviews_filter', entityId,
      onDismiss: clearIntent, onAuthStart: persistIntent, returnPath: path })) {
      pending.current = { kind: 'circle', sort: sortBy, entityId, path };
      return;
    }
    if (authLoading) return;
    clearIntent();
    setChoice({ ...choice, viewerId, circle: !networkOnly });
  };
  const clearCircle = () => {
    clearIntent();
    setChoice(current => ({ ...current, circle: false }));
  };
  return { sortBy, networkOnly, selectSort, toggleCircle, clearCircle, isInitializing: authLoading && !choice.explicit };
}