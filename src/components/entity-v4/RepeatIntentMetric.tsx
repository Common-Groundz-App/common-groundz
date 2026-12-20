import React from 'react';
import { useAuth } from '@/contexts/AuthContext';
import type { useEntityDecisionSignals } from '@/hooks/useEntityDecisionSignals';
import { InfoTooltip } from '@/components/ui/info-tooltip';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { repeatIntentCopy, repeatIntentDisplay } from './repeatIntentDisplay';

const EXPLANATION = 'Reviewers who say they would choose this again. Stated intent, based on direct responses.';

/** Community repeat intent. Loads independently of the recommendation rows above it. */
export function RepeatIntentMetric({ entityType, decisionSignals, layout = 'classic' }: {
  /** `compact` is the Ratings & Trust card presentation. */
  layout?: 'classic' | 'compact';
  /** Canonical entity type; null/undefined while the entity is still resolving. */
  entityType?: string | null;
  decisionSignals: Pick<ReturnType<typeof useEntityDecisionSignals>, 'data' | 'isPending' | 'isError'>;
}) {
  // Same AuthContext as the hook: never show a previous viewer's partition while auth settles.
  const { isLoading: authLoading } = useAuth();
  const { data, isPending } = decisionSignals;
  const typePending = !entityType;
  const copy = typePending ? null : repeatIntentCopy(entityType);
  // Known type with no repeat intent (course) or an unrecognised type: no row, no reserved space.
  if (!typePending && !copy) return null;

  const signalsLoading = authLoading || (isPending && !data);
  // Failed or ineligible signals are already explained by the recommendation rows.
  if (!signalsLoading && (!data || !data.entity_eligible)) return null;
  const display = signalsLoading ? null : repeatIntentDisplay(data!.community.repeat_intent);
  if (display?.kind === 'hidden') return null;

  if (!copy) {
    return (
      <div className={layout === 'compact' ? 'ratings-trust-metric' : 'mb-4'} data-testid="repeat-intent-loading">
        <Skeleton className="h-4 w-36 mb-2" />
        <Skeleton className="h-2 w-full" />
      </div>
    );
  }

  return (
    <div className={layout === 'compact' ? 'ratings-trust-metric' : 'mb-4'} data-testid="repeat-intent">
      <div className={layout === 'compact' ? 'ratings-trust-metric-heading' : 'flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2'}>
        <div className="flex items-center gap-2 min-w-0" role="group" aria-label={`About ${copy.label}`}>
          <span className="text-sm font-medium">{copy.label}</span>
          <InfoTooltip content={EXPLANATION} />
        </div>
        {display?.kind === 'eligible' ? (
          <span className="text-sm font-semibold text-primary">{Math.round(display.rate)}%</span>
        ) : display ? (
          <span className="text-sm text-muted-foreground">—</span>
        ) : null}
      </div>
      {!display ? (
        <Skeleton className="h-2 w-full" />
      ) : display.kind === 'eligible' ? (
        <>
          <Progress value={display.rate} aria-label={copy.label} aria-valuenow={Math.round(display.rate)} />
          <p className="text-xs text-muted-foreground mt-1.5">{display.yes} of {display.respondents} {copy.phrase}</p>
        </>
      ) : (
        <>
          {layout === 'classic' && <Progress value={0} className="opacity-50" role="presentation" aria-hidden="true" />}
          <p className="text-xs text-muted-foreground mt-1.5">Not enough responses yet</p>
        </>
      )}
    </div>
  );
}
