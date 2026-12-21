import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, TrendingUp, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { InfoTooltip } from '@/components/ui/info-tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import { ConnectedRingsRating } from '@/components/ui/connected-rings';
import { RatingRingIcon } from '@/components/ui/rating-ring-icon';
import { useTrustMetrics } from '@/hooks/useTrustMetrics';
import { trackGuestEvent } from '@/utils/guestConversionTracker';
import { formatRelativeDate } from '@/utils/dateUtils';
import { getSentimentColor, getSentimentLabel } from '@/utils/ratingColorUtils';
import { cn } from '@/lib/utils';
import { RecommendationMetrics } from './RecommendationMetrics';
import { RepeatIntentMetric } from './RepeatIntentMetric';
import type { DecisionSignalsState } from './curatedHighlightsDisplay';
import { attributeRatingRows, overallRatingDisplay } from './ratingsOverviewDisplay';
import './ratingsAndTrustCard.css';

interface RatingsAndTrustCardProps {
  entityId: string;
  userId?: string | null;
  /** Canonical entity type, used only to word the repeat-intent row. */
  entityType?: string | null;
  /** Live entity stats — the same overall score and review count as the page header. */
  stats: { averageRating: number | null; reviewCount: number } | null | undefined;
  decisionSignals: DecisionSignalsState;
  /** Resolved detail list for this entity (which details to show, in order); omitted = all, server order. */
  displayAttributes?: readonly { id: string }[] | null;
}

/**
 * The Overview's only ratings/trust summary: overall score, spread, detailed ratings, community trust
 * and Rating Evolution. Every number comes from its existing source; nothing is recalculated here.
 * Always rendered: with no reviews it shows the informational empty state.
 */
export const RatingsAndTrustCard: React.FC<RatingsAndTrustCardProps> = ({ entityId, userId, entityType, stats, decisionSignals, displayAttributes }) => {
  const { data: trustMetrics, isLoading, error } = useTrustMetrics(entityId, userId ?? null);
  const hasTrackedTrustTeaser = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentWidth, setContentWidth] = useState<'narrow' | 'medium' | 'wide'>('narrow');

  // Measure available space without CSS containment, which traps non-portaled tooltips.
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(([entry]) => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const width = entry.contentRect.width / rem;
      setContentWidth(width >= 44 ? 'wide' : width >= 28 ? 'medium' : 'narrow');
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  // Guest teaser impression, once per mount.
  useEffect(() => {
    if (!userId && !hasTrackedTrustTeaser.current) {
      trackGuestEvent('guest_saw_trust_summary_teaser', { entityId, surface: 'trust_summary_teaser' });
      hasTrackedTrustTeaser.current = true;
    }
  }, [userId, entityId]);

  const overall = overallRatingDisplay(stats);
  const attributes = attributeRatingRows(decisionSignals.data, displayAttributes);
  const hasAttributes = attributes.length > 0;
  const overallColor = overall ? getSentimentColor(overall.rating, true) : undefined;
  const hasRatingData = Object.keys(trustMetrics?.ratingBreakdown || {}).length > 0;
  const noReviews = stats?.reviewCount === 0;

  const ratingEvolution = !trustMetrics?.ratingEvolution || trustMetrics.ratingEvolution.length === 0
    ? 'Not enough data'
    : trustMetrics.ratingEvolution.join(' → ');
  const lastUpdated = !trustMetrics?.lastUpdated ? 'No recent activity' : formatRelativeDate(trustMetrics.lastUpdated);

  return (
    <Card className="mb-8" data-testid="ratings-trust-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          Ratings &amp; Trust
        </CardTitle>
      </CardHeader>
      <CardContent ref={contentRef} className="ratings-trust-content" data-width={contentWidth}>
        <section
          aria-label="Ratings overview"
          data-layout={noReviews ? 'empty' : hasAttributes ? 'three' : 'two'}
          className={cn(
            'ratings-trust-overview',
            hasAttributes && !noReviews && 'ratings-trust-overview-detailed',
            noReviews && 'ratings-trust-overview-empty',
          )}
        >
          <div
            className={cn('flex flex-col items-center justify-center gap-1.5 text-center', noReviews ? 'px-4 py-4' : 'rounded-lg bg-muted/50 px-4 py-5')}
            data-testid="ratings-trust-overall"
          >
            {overall ? (
              <>
                <span className="text-5xl font-bold leading-none tabular-nums" style={{ color: overallColor }}>
                  {overall.rating.toFixed(1)}
                </span>
                <span className="text-sm font-semibold" style={{ color: overallColor }}>
                  {getSentimentLabel(overall.rating, true)}
                </span>
                <div className="mx-auto w-fit">
                  <ConnectedRingsRating value={overall.rating} variant="badge" showValue={false} size="sm" minimal />
                </div>
                <span className="text-xs text-muted-foreground">{overall.countLabel}</span>
              </>
            ) : (
              <>
                {!noReviews && <div className="mx-auto w-fit opacity-60">
                  <ConnectedRingsRating value={0} variant="badge" showValue={false} size="sm" minimal />
                </div>}
                <span className="text-sm font-medium text-muted-foreground">No ratings yet</span>
                {noReviews && <p className="text-xs text-muted-foreground">Be among the first to share your experience.</p>}
              </>
            )}
          </div>

          {!noReviews && <div className="min-w-0" data-testid="ratings-trust-distribution">
            <h4 className="mb-3 font-medium">Rating Breakdown</h4>
            {error ? (
              <p className="text-sm text-muted-foreground">Unable to load trust metrics</p>
            ) : (
              <>
                {!isLoading && !hasRatingData && (
                  <p className="mb-3 text-sm text-muted-foreground">No rating data available</p>
                )}
                {[5, 4, 3, 2, 1].map(level => {
                  const percentage = hasRatingData ? (trustMetrics?.ratingBreakdown?.[level] || 0) : 0;
                  return (
                    <div key={level} className="mb-2 flex items-center gap-3">
                      <div className="flex w-8 shrink-0 items-center gap-1">
                        <RatingRingIcon rating={level} size={14} />
                        <span className="text-sm">{level}</span>
                      </div>
                      {isLoading ? (
                        <Skeleton className="h-2 flex-1" />
                      ) : (
                        <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full transition-all duration-300 ease-in-out"
                            style={{ width: `${percentage}%`, backgroundColor: getSentimentColor(level, true) }}
                          />
                        </div>
                      )}
                      <span className="w-9 shrink-0 text-right text-sm tabular-nums">
                        {isLoading ? '' : hasRatingData ? `${percentage}%` : '—'}
                      </span>
                    </div>
                  );
                })}
              </>
            )}
          </div>}

          {hasAttributes && (
            <div
              className="ratings-trust-attributes min-w-0"
              data-testid="ratings-trust-attributes"
            >
              <h4 className="mb-3 font-medium">Detailed Ratings</h4>
              <ul className="ratings-trust-attribute-list">
                {attributes.map(attribute => (
                  <li
                    key={attribute.id}
                    className="flex items-center justify-between gap-2"
                    data-testid="ratings-trust-attribute"
                  >
                    <span className="min-w-0 text-sm font-medium">{attribute.label}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span role="img" aria-label={`${attribute.label}: ${attribute.average.toFixed(1)} of 5`}>
                        <ConnectedRingsRating value={attribute.average} variant="badge" showValue={false} size="sm" minimal />
                      </span>
                      <span
                        className="w-7 text-right text-sm font-semibold tabular-nums"
                        style={{ color: getSentimentColor(attribute.average, true) }}
                      >
                        {attribute.average.toFixed(1)}
                      </span>
                      <span className="whitespace-nowrap text-xs text-muted-foreground">({attribute.countLabel})</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section aria-label="Community trust" className="mt-5 border-t border-border pt-4" data-testid="ratings-trust-community">
          <h4 className="mb-3 flex items-center gap-2 font-medium">
            <Users className="h-4 w-4 text-primary" />
            Community Trust
          </h4>
          <div className="ratings-trust-metrics">
            <RecommendationMetrics entityId={entityId} decisionSignals={decisionSignals} layout="compact" />
            <RepeatIntentMetric entityType={entityType} decisionSignals={decisionSignals} layout="compact" />
          </div>
        </section>

        {!error && (
          <div
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-4"
            data-testid="ratings-trust-evolution"
          >
            <div className="flex items-center gap-2 text-green-600">
              <TrendingUp className="w-4 h-4" />
              <div className="flex items-center gap-2">
                {isLoading ? (
                  <Skeleton className="h-4 w-40" />
                ) : (
                  <span className="text-sm">Rating Evolution: {ratingEvolution}</span>
                )}
                <InfoTooltip content="Average rating trend over the last 4 quarters." />
              </div>
            </div>
            {!isLoading && <span className="text-xs text-gray-500">Last Updated: {lastUpdated}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
