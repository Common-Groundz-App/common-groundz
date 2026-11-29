import React, { useEffect, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchOwnerReviewHelpfulCounts, isOwnerHelpfulEligible, ownerHelpfulQueryKey } from '@/services/review/ownerHelpful';
import { reviewChangeRevision, subscribeReviewChanges } from '@/services/review/reviewChangeEvents';
import { helpfulSession } from '@/services/review/helpfulCache';
import { ThumbsUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { HelpfulReview } from '@/services/review/helpfulCache';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useReviewHelpful, useHelpfulSnapshot, ReviewHelpfulProvider } from './ReviewHelpfulContext';

interface HelpfulControlProps {
  review: HelpfulReview;
  reconcile?: boolean;
  surface?: string;
  isPrivateReview?: boolean;
  className?: string;
}

/** Public action or strictly owner-only passive historical private feedback. */
export const HelpfulControl: React.FC<HelpfulControlProps> = (props) => {
  const ctx = useReviewHelpful();
  if (props.review.visibility !== 'public' && (props.review.visibility !== 'private' || props.review.status !== 'published')) return null;
  if (!ctx) return <ReviewHelpfulProvider><HelpfulControl {...props} /></ReviewHelpfulProvider>;
  if (props.review.visibility === 'private') return !ctx.authLoading && isOwnerHelpfulEligible(props.review, ctx.viewerId) ? <OwnerHistoricalHelpful {...props} /> : null;
  if (props.isPrivateReview || props.review.visibility !== 'public') return null;
  return <HelpfulStateControl {...props} />;
};

const OwnerHistoricalHelpful: React.FC<HelpfulControlProps> = ({ review, className, reconcile }) => {
  const { user, isLoading: authLoading } = useAuth();
  const viewer = user?.id ?? null;
  const client = useQueryClient();
  const session = helpfulSession(client);
  const revision = useSyncExternalStore(subscribeReviewChanges, reviewChangeRevision);
  const eligible = !authLoading && isOwnerHelpfulEligible(review, viewer);
  const key = ownerHelpfulQueryKey(review.id, viewer, revision);
  const query = useQuery({
    queryKey: key,
    initialData: () => eligible && review.ownerHelpful?.viewerId === viewer && review.ownerHelpful.revision === revision ? review.ownerHelpful : undefined,
    queryFn: async ({ signal }) => {
      const epoch = session.epoch;
      const result = (await fetchOwnerReviewHelpfulCounts([review], viewer, signal)).get(review.id);
      if (signal.aborted || epoch !== session.epoch || session.viewer !== viewer) throw new Error('Historical Helpful read cancelled');
      if (!result) throw new Error('Historical Helpful unavailable');
      return result;
    },
    enabled: eligible,
    retry: false,
    staleTime: reconcile ? 0 : 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });
  useEffect(() => () => { void client.cancelQueries({ queryKey: key, exact: true }); }, [client, review.id, viewer, revision]);
  if (!eligible) return null;
  if (query.error) return <span role="status" className="text-sm text-muted-foreground">Helpful unavailable <Button variant="ghost" size="sm" onClick={e => { e.stopPropagation(); void query.refetch(); }}>Retry</Button></span>;
  if (!query.data) return <Skeleton aria-label="Loading historical Helpful" className="h-5 w-32" />;
  if (query.data.viewerId !== viewer || query.data.revision !== revision || query.data.count === 0) return null;
  return <span data-no-timeline-click="" onClick={e => e.stopPropagation()} className={cn('inline-flex cursor-default items-center gap-1.5 text-sm text-muted-foreground', className)}>
    <ThumbsUp className="h-4 w-4 shrink-0" aria-hidden="true" />
    <span>{query.data.count} {query.data.count === 1 ? 'person' : 'people'} found this helpful while public</span>
  </span>;
};

const HelpfulStateControl: React.FC<HelpfulControlProps> = ({ review, className, reconcile, surface }) => {
  const ctx = useReviewHelpful();
  const { data, error } = useHelpfulSnapshot(review, reconcile);
  if (!ctx) return null;
  if (!data) return error
    ? <span role="status" className="text-sm text-muted-foreground">Helpful unavailable</span>
    : <Skeleton aria-label="Loading Helpful" className="h-5 w-32" />;
  const count = data.likes;
  const isAuthor = !!ctx.viewerId && ctx.viewerId === review.user_id;

  if (isAuthor) {
    return (
      <span
        data-testid="helpful-passive"
        data-no-timeline-click=""
        onClick={(e) => e.stopPropagation()}
        className={cn('inline-flex cursor-default select-none items-center gap-1.5 text-sm text-muted-foreground', className)}
      >
        <ThumbsUp className="h-4 w-4" aria-hidden="true" />
        <span>{count} found this helpful</span>
      </span>
    );
  }

  const selected = !!ctx.viewerId && data.isLiked;
  const pending = ctx.isPending(review.id);
  const label = selected
    ? `Remove Helpful vote (${count} found this helpful)`
    : `Mark as Helpful (${count} found this helpful)`;

  return (
    <Button
      variant="ghost"
      type="button"
      aria-pressed={selected}
      aria-label={label}
      aria-busy={pending || undefined}
      disabled={pending}
      onClick={(e) => {
        e.stopPropagation();
        ctx.toggle(review, surface);
      }}
      className={cn(
        '-my-2 -ml-2 inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded-md px-2 text-sm transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60',
        selected
          ? 'font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50/60 dark:hover:bg-blue-950/30'
          : 'text-muted-foreground hover:bg-muted/60 hover:text-blue-600 dark:hover:text-blue-400',
        className
      )}
    >
      <ThumbsUp className={cn('h-4 w-4', selected && 'fill-current')} aria-hidden="true" />
      <span>Helpful{count > 0 ? ` · ${count}` : ''}</span>
    </Button>
  );
};
