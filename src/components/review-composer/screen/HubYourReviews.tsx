/**
 * Review Experience Step 3 — "Your reviews" on the Review Hub: the signed-in
 * person's most recent reviews as compact rows. Presentation only; the edit
 * window comes from `canEditReview` and the destination pages keep their own
 * checks.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, MoreHorizontal, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ConnectedRingsRating } from '@/components/ui/connected-rings';
import { useEntityImageFallback } from '@/hooks/useEntityImageFallback';
import { getEntityFallbackIcon } from '@/utils/entityImageFallback';
import { getEntityTypeLabel } from '@/services/entityTypeHelpers';
import { formatRelativeDate } from '@/utils/dateUtils';
import { canEditReview } from '@/utils/reviewEditPolicy';
import { networkStatusService } from '@/services/networkStatusService';
import { composerPath } from '@/services/review/composerRoutes';
import type { HubReview } from '@/services/review/hubReviews';

interface Props {
  status: 'loading' | 'error' | 'ready';
  reviews: HubReview[];
  onRetry: () => void;
  userId: string;
  isAdmin: boolean;
  /** Where the review pages return to. */
  returnTo: string;
  viewAllTo: string;
}

export function reviewedLabel(createdAt: string): string {
  const d = formatRelativeDate(createdAt);
  if (d === 'Today' || d === 'Yesterday') return `Reviewed ${d.toLowerCase()}`;
  return /ago$/.test(d) ? `Reviewed ${d}` : `Reviewed on ${d}`;
}

export function HubYourReviews({ status, reviews, onRetry, userId, isAdmin, returnTo, viewAllTo }: Props) {
  return (
    <section aria-labelledby="hub-your-reviews" className="mt-10">
      <div className="flex items-center justify-between gap-3">
        <h2 id="hub-your-reviews" className="text-xl font-semibold text-foreground">
          Your reviews
        </h2>
        {status === 'ready' && reviews.length > 0 && (
          <Button asChild variant="ghost" className="min-h-11 text-primary hover:bg-primary/10 hover:text-primary">
            <Link to={viewAllTo}>View all</Link>
          </Button>
        )}
      </div>

      {status === 'loading' && (
        <ul className="divide-y divide-border" aria-busy="true" data-testid="hub-reviews-loading">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-4 py-4">
              <Skeleton className="h-16 w-16 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-3 w-24" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {status === 'error' && (
        <div className="mt-4 flex flex-col items-start gap-2 border-t border-border py-6" role="alert">
          <p className="font-medium text-foreground">
            {networkStatusService.getSnapshot().isOnline ? "We couldn't load your reviews" : "You're offline"}
          </p>
          <p className="text-sm text-muted-foreground">
            You can still search above and write a review. Your reviews will show here once they load.
          </p>
          <Button type="button" variant="outline" className="min-h-11" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}

      {status === 'ready' && reviews.length === 0 && (
        <p className="mt-4 border-t border-border py-6 text-sm text-muted-foreground">
          You haven't reviewed anything yet. Search above to share your first experience.
        </p>
      )}

      {status === 'ready' && reviews.length > 0 && (
        <ul className="mt-2 divide-y divide-border">
          {reviews.map((review) => (
            <HubReviewRow key={review.id} review={review} userId={userId} isAdmin={isAdmin} returnTo={returnTo} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Read-only rings with the number beside them, as on review cards. */
export function HubRating({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <ConnectedRingsRating value={value} size="xs" variant="badge" showValue={false} minimal />
      <span className="text-sm font-medium tabular-nums text-foreground">{value.toFixed(1)}</span>
    </span>
  );
}

function Thumb({ review }: { review: HubReview }) {
  const { imageUrl, showFallback, markImageFailed } = useEntityImageFallback(review.entity as any);
  const FallbackIcon = getEntityFallbackIcon(review.entity?.type);
  return (
    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted">
      {showFallback ? (
        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
          <FallbackIcon className="h-1/2 w-1/2" aria-hidden="true" />
        </div>
      ) : (
        <img src={imageUrl ?? undefined} alt="" className="h-full w-full object-cover" loading="lazy" onError={markImageFailed} />
      )}
    </div>
  );
}

function HubReviewRow({ review, userId, isAdmin, returnTo }: { review: HubReview; userId: string; isAdmin: boolean; returnTo: string }) {
  const name = review.entity?.name ?? review.title ?? 'Unavailable item';
  const canEdit = canEditReview(review, userId, isAdmin);
  const state = { from: returnTo };
  const hasMenu = canEdit || !!review.entityPath;
  return (
    <li className="flex items-center gap-3 py-4 sm:gap-4" data-testid="hub-review-row">
      <Thumb review={review} />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate font-medium text-foreground">{name}</p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
          {review.entity && <span>{getEntityTypeLabel(review.entity.type)} ·</span>}
          <span>{reviewedLabel(review.created_at)}</span>
          {review.visibility === 'private' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs">
              <Lock className="h-3 w-3" aria-hidden="true" /> Private
            </span>
          )}
          {review.visibility === 'circle_only' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs">
              <UsersRound className="h-3 w-3" aria-hidden="true" /> Circle only
            </span>
          )}
        </p>
        <HubRating value={review.rating} />
      </div>
      <div className="flex shrink-0 flex-col-reverse items-end sm:flex-row sm:items-center sm:gap-1">
        <Button asChild variant="ghost" className="min-h-11 px-3 text-primary hover:bg-primary/10 hover:text-primary">
          <Link to={composerPath({ kind: 'addUpdate', reviewId: review.id })} state={state}>
            Add update
          </Link>
        </Button>
        {hasMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11" aria-label={`More actions for ${name}`}>
                <MoreHorizontal className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {review.entityPath && (
                <DropdownMenuItem asChild>
                  <Link to={review.entityPath}>View entity</Link>
                </DropdownMenuItem>
              )}
              {canEdit && (
                <DropdownMenuItem asChild>
                  <Link to={composerPath({ kind: 'editReview', reviewId: review.id })} state={state}>
                    Edit review
                  </Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  );
}
