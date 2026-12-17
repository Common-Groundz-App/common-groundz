import React from 'react';
import { BarChart3 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ConnectedRingsRating } from '@/components/ui/connected-rings';
import { RatingRingIcon } from '@/components/ui/rating-ring-icon';
import { useTrustMetrics } from '@/hooks/useTrustMetrics';
import { getSentimentColor, getSentimentLabel } from '@/utils/ratingColorUtils';
import { cn } from '@/lib/utils';
import type { DecisionSignalsState } from './curatedHighlightsDisplay';
import { attributeRatingRows, overallRatingDisplay } from './ratingsOverviewDisplay';

interface RatingsOverviewCardProps {
  entityId: string;
  userId?: string | null;
  /** Live entity stats — the same overall score and review count as the page header. */
  stats: { averageRating: number | null; reviewCount: number } | null | undefined;
  decisionSignals: DecisionSignalsState;
}

/**
 * Prototype (Phase 13 Step 4A): overall score, rating spread and detailed ratings in one card.
 * Reads existing sources only — header stats, the Trust Summary breakdown and community attribute
 * averages — and is hidden until the entity has a rated review.
 */
export const RatingsOverviewCard: React.FC<RatingsOverviewCardProps> = ({ entityId, userId, stats, decisionSignals }) => {
  const { data: trustMetrics, isLoading: breakdownLoading } = useTrustMetrics(entityId, userId ?? null);
  const overall = overallRatingDisplay(stats);
  if (!overall) return null;

  const attributes = attributeRatingRows(decisionSignals.data);
  const hasAttributes = attributes.length > 0;
  const overallColor = getSentimentColor(overall.rating, true);
  const breakdown = trustMetrics?.ratingBreakdown ?? {};

  return (
    <Card className="mb-8" data-testid="ratings-overview-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          Ratings Overview
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div
          data-layout={hasAttributes ? 'three' : 'two'}
          className={cn(
            'grid grid-cols-1 gap-6',
            'sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]',
            hasAttributes && 'xl:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,1fr)]',
          )}
        >
          <div
            className="flex flex-col items-center justify-center gap-1 rounded-lg bg-muted/50 px-4 py-5 text-center"
            data-testid="ratings-overview-overall"
          >
            <span className="text-4xl font-bold leading-none tabular-nums" style={{ color: overallColor }}>
              {overall.rating.toFixed(1)}
            </span>
            <span className="text-sm font-semibold" style={{ color: overallColor }}>
              {getSentimentLabel(overall.rating, true)}
            </span>
            <div className="mx-auto w-fit">
              <ConnectedRingsRating value={overall.rating} variant="badge" showValue={false} size="sm" minimal />
            </div>
            <span className="text-xs text-muted-foreground">{overall.countLabel}</span>
          </div>

          <div className="flex min-w-0 flex-col justify-center gap-2" data-testid="ratings-overview-distribution">
            {[5, 4, 3, 2, 1].map(level => {
              const percentage = breakdown[level] || 0;
              return (
                <div key={level} className="flex items-center gap-3">
                  <div className="flex w-8 shrink-0 items-center gap-1">
                    <RatingRingIcon rating={level} size={14} />
                    <span className="text-sm">{level}</span>
                  </div>
                  {breakdownLoading ? (
                    <Skeleton className="h-2 flex-1" />
                  ) : (
                    <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full transition-all duration-300 ease-in-out"
                        style={{ width: `${percentage}%`, backgroundColor: getSentimentColor(level, true) }}
                      />
                    </div>
                  )}
                  <span className="w-9 shrink-0 text-right text-sm tabular-nums text-muted-foreground">
                    {breakdownLoading ? '' : `${percentage}%`}
                  </span>
                </div>
              );
            })}
          </div>

          {hasAttributes && (
            <ul
              className="grid min-w-0 grid-cols-1 content-center gap-x-8 gap-y-3 border-t border-border pt-5 sm:col-span-2 sm:grid-cols-2 xl:col-span-1 xl:grid-cols-1 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0"
              data-testid="ratings-overview-attributes"
            >
              {attributes.map(attribute => (
                <li key={attribute.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1" data-testid="ratings-overview-attribute">
                  <span className="min-w-0 text-sm font-medium">{attribute.label}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span role="img" aria-label={`${attribute.label}: ${attribute.average.toFixed(1)} of 5`}>
                      <ConnectedRingsRating value={attribute.average} variant="badge" showValue={false} minimal />
                    </span>
                    <span className="w-7 text-right text-sm font-semibold tabular-nums" style={{ color: getSentimentColor(attribute.average, true) }}>
                      {attribute.average.toFixed(1)}
                    </span>
                    <span className="text-xs text-muted-foreground">({attribute.countLabel})</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
