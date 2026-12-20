import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import type { useEntityDecisionSignals } from '@/hooks/useEntityDecisionSignals';
import { InfoTooltip } from '@/components/ui/info-tooltip';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { trackGuestEvent } from '@/utils/guestConversionTracker';
import { recommendationDisplay } from './recommendationDisplay';

const metrics = [
  { scope: 'circle', label: 'Your Circle Recommends', explanation: 'People you follow who explicitly recommend this, based on direct responses.' },
  { scope: 'community', label: 'Community Recommends', explanation: 'Reviewers who explicitly recommend this, based on direct responses.' },
] as const;

export function RecommendationMetrics({ entityId, decisionSignals, layout = 'classic' }: {
  entityId: string;
  /** Opt-in presentation for the unified card; Classic consumers are unchanged. */
  layout?: 'classic' | 'compact';
  decisionSignals: Pick<ReturnType<typeof useEntityDecisionSignals>, 'data' | 'isPending' | 'isError'>;
}) {
  // Read the same AuthContext as the existing hook; never derive a second cache identity.
  const { user, isLoading: authLoading } = useAuth();
  const { data, isPending, isError } = decisionSignals;
  const location = useLocation();
  const ready = !authLoading && !!data && data.entity_eligible;
  const circle = ready && data.circle ? recommendationDisplay(data.circle) : null;
  const community = ready ? recommendationDisplay(data.community) : null;

  return (
    <div className={layout === 'compact' ? 'contents' : 'space-y-4 mb-4'}>
      {metrics.map(metric => {
        const locked = metric.scope === 'circle' && !authLoading && !user;
        const display = metric.scope === 'circle' ? circle : community;
        return (
          <div key={metric.scope} className={layout === 'compact' ? 'ratings-trust-metric' : undefined}>
            <div className={layout === 'compact' ? 'ratings-trust-metric-heading' : 'flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2'}>
              <div className="flex items-center gap-2 min-w-0" role="group" aria-label={metric.label}>
                <span className="text-sm font-medium">{metric.label}</span>
                <InfoTooltip content={metric.explanation} />
              </div>
              {locked ? (
                <Link
                  to={`/auth?tab=signup&returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`}
                  className="flex items-center gap-1 text-xs text-brand-orange hover:text-brand-orange/80 font-medium hover:underline transition-colors"
                  onClick={() => trackGuestEvent('guest_clicked_signup_from_entity', { entityId, surface: 'trust_summary_teaser' })}
                >
                  <Lock className="w-3 h-3" />Sign up to unlock
                </Link>
              ) : display?.kind === 'eligible' ? (
                <span className="text-sm font-semibold text-primary">{display.rate}%</span>
              ) : ready ? (
                <span className="text-sm text-muted-foreground">—</span>
              ) : null}
            </div>
            {locked ? (layout === 'compact' ? <p className="text-xs text-muted-foreground mt-1.5">See recommendations from people you follow.</p> : <Progress value={0} className="opacity-50" />) : display?.kind === 'eligible' ? (
              <>
                <Progress value={display.rate} aria-label={metric.label} aria-valuenow={display.rate} />
                <p className="text-xs text-muted-foreground mt-1.5">{display.yes} of {display.respondents} recommend</p>
              </>
            ) : authLoading || (isPending && !data) ? (
              <Skeleton className="h-2 w-full" />
            ) : ready ? (
              <>
                {layout === 'classic' && <Progress value={0} className="opacity-50" role="presentation" aria-hidden="true" />}
                <p className="text-xs text-muted-foreground mt-1.5">
                  {metric.scope === 'circle' && display?.kind === 'empty'
                    ? 'No reviews from your Circle yet.'
                    : 'Not enough responses yet'}
                </p>
              </>
            ) : null}
          </div>
        );
      })}
      {!data && isError && <p className="text-xs text-muted-foreground">Recommendations are temporarily unavailable.</p>}
      {data && !data.entity_eligible && <p className="text-xs text-muted-foreground">Recommendations are unavailable.</p>}
    </div>
  );
}