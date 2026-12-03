import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchEntityDecisionSignals } from '@/services/decisionSignalService';

export const ENTITY_DECISION_SIGNALS_KEY = 'entity-decision-signals';

/** Viewer-partitioned so Circle results never leak across accounts or after logout. */
export const entityDecisionSignalsQueryKey = (entityId: string, viewerId: string | null) =>
  [ENTITY_DECISION_SIGNALS_KEY, entityId, viewerId ?? 'guest'] as const;

export function useEntityDecisionSignals(entityId: string | null | undefined) {
  const { user, isLoading } = useAuth();
  const viewerId = user?.id ?? null;
  return useQuery({
    queryKey: entityDecisionSignalsQueryKey(entityId ?? '', viewerId),
    queryFn: ({ signal }) => fetchEntityDecisionSignals(entityId as string, viewerId, signal),
    enabled: !!entityId && !isLoading,
    staleTime: 60_000,
  });
}