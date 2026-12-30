/**
 * Review Experience Steps 1 + 3 — the Review Hub: find what to review, and
 * come back to what you already reviewed.
 *
 * The search, outside-result saving and "add something new" are the existing
 * picker (`SubjectSelectStep`). A pick first asks the one owner-scoped lookup
 * whether this person already reviewed the entity: if so the Hub offers Add an
 * update / Edit / View entity in place; if not it opens the entity's writing
 * address; a failed lookup offers Try again and is never read as "not
 * reviewed". The writing page and the database keep the authoritative
 * one-review-per-person check, so a direct link is just as safe.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useSearchFunnel } from '@/hooks/useSearchFunnel';
import { useHubReviews } from '@/hooks/useHubReviews';
import { useCanonicalProfileUrl } from '@/hooks/useCanonicalProfileUrl';
import SubjectSelectStep, { SubjectThumbnail } from '@/components/profile/reviews/steps/SubjectSelectStep';
import type { EntityAdapter } from '@/components/profile/circles/types';
import { parseEntityTypeAtBoundary } from '@/services/entityType';
import { getEntityTypeLabel } from '@/services/entityTypeHelpers';
import { composerPath, hubReturnPath } from '@/services/review/composerRoutes';
import { findOwnReviewForEntity, type OwnReviewSummary } from '@/services/review/ownReview';
import { canEditReview } from '@/utils/reviewEditPolicy';
import { resolveWritePathForEntity } from './loaders';
import { HubRating, HubYourReviews } from './HubYourReviews';

interface Props {
  /** Search text to restore (from `?q=`). */
  initialQuery: string;
  /** Where Back goes, when the person came from another page in the app. */
  backTo: string | null;
  userId: string;
  isAdmin: boolean;
}

type Stage =
  | { kind: 'search' }
  | { kind: 'checking'; subject: EntityAdapter }
  | { kind: 'check_failed'; subject: EntityAdapter }
  | { kind: 'existing'; subject: EntityAdapter; review: OwnReviewSummary; entityPath: string | null };

export function ReviewHubScreen({ initialQuery, backTo, userId, isAdmin }: Props) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { log: logFunnel } = useSearchFunnel();
  const [query, setQuery] = useState(initialQuery);
  const [startQuery, setStartQuery] = useState(initialQuery);
  const [pickerKey, setPickerKey] = useState(0);
  const [stage, setStage] = useState<Stage>({ kind: 'search' });
  const [isAdding, setIsAdding] = useState(false);
  const request = useRef(0);
  const busy = useRef(false);
  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  useEffect(() => {
    logFunnel({ event: 'review_subject_step_shown', source: 'review_form' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reviews = useHubReviews(userId);
  const { profileUrl, isLoading: profileLoading } = useCanonicalProfileUrl();

  const resetPicker = () => {
    request.current += 1;
    busy.current = false;
    setStage({ kind: 'search' });
    setStartQuery(query);
    setPickerKey((k) => k + 1);
  };

  /** One check per pick; a late answer for an abandoned pick is dropped. */
  const check = async (subject: EntityAdapter) => {
    const id = ++request.current;
    busy.current = true;
    setStage({ kind: 'checking', subject });
    const [own, write] = await Promise.all([findOwnReviewForEntity(subject.id), resolveWritePathForEntity(subject.id)]);
    if (id !== request.current) return;
    busy.current = false;
    if (own.status === 'found') {
      setStage({ kind: 'existing', subject, review: own.review, entityPath: own.canonicalPath });
      return;
    }
    // Not knowing is not the same as "never reviewed".
    if (own.status === 'error') {
      setStage({ kind: 'check_failed', subject });
      return;
    }
    if (write.status === 'ok') {
      navigate(write.path, { state: { from: hubReturnPath(query) } });
      return;
    }
    toast({
      title: write.status === 'not_found' ? "This one isn't available anymore" : "Couldn't open this",
      description: write.status === 'not_found' ? 'Pick something else to review.' : 'Check your connection and try again.',
      variant: 'destructive',
    });
    resetPicker();
  };

  const handlePick = (adapter: EntityAdapter | null) => {
    if (!adapter || busy.current || stage.kind !== 'search') return;
    if (!parseEntityTypeAtBoundary(adapter.type)) {
      toast({ title: "We can't use this one yet", description: 'Pick something else to review for now.', variant: 'destructive' });
      return resetPicker();
    }
    logFunnel({ event: 'review_subject_selected', source: 'review_form', entityType: adapter.type as never });
    void check(adapter);
  };

  const returnTo = hubReturnPath(query);
  const searching = query.trim().length > 0;
  const showYourReviews = stage.kind === 'search' && !searching;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-4 sm:pt-6">
      {backTo && (
        <Button type="button" variant="ghost" className="mb-2 min-h-11 px-2 text-muted-foreground" onClick={() => navigate(backTo, { replace: true })}>
          <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Back
        </Button>
      )}

      <section className="rounded-3xl bg-primary/5 px-4 py-8 dark:bg-primary/10 sm:px-10 sm:py-10">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Your experience matters.</h1>
          <p className="text-sm text-muted-foreground sm:text-base">Share what you've experienced and help others make better choices.</p>
        </div>

        <div className="mx-auto mt-6 w-full max-w-xl">
          {stage.kind === 'search' && (
            <SubjectSelectStep
              key={pickerKey}
              subject={null}
              onSubjectChange={handlePick}
              requirement="required"
              onAddingChange={setIsAdding}
              isAdding={isAdding}
              initialQuery={startQuery}
              onQueryChange={setQuery}
              appearance="hub"
              searchPlaceholder="What would you like to review?"
            />
          )}

          {stage.kind === 'checking' && (
            <div className="flex items-center gap-3 rounded-2xl border bg-background p-4" role="status" aria-busy="true">
              <span className="sr-only">Opening {stage.subject.name}</span>
              <Skeleton className="h-12 w-12 rounded-lg" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            </div>
          )}

          {stage.kind === 'check_failed' && (
            <div className="space-y-3 rounded-2xl border bg-background p-4 text-center" role="alert">
              <p className="font-medium text-foreground">We couldn't check {stage.subject.name}</p>
              <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" className="min-h-11" onClick={() => void check(stage.subject)}>
                  Try again
                </Button>
                <Button type="button" variant="ghost" className="min-h-11" onClick={resetPicker}>
                  Choose something else
                </Button>
              </div>
            </div>
          )}

          {stage.kind === 'existing' && (
            <div className="space-y-4 rounded-2xl border bg-background p-4 sm:p-5" data-testid="hub-already-reviewed">
              <div className="flex items-center gap-3">
                <SubjectThumbnail subject={stage.subject} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{stage.subject.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {getEntityTypeLabel(stage.subject.type)} · You've already reviewed this
                  </p>
                </div>
                <HubRating value={Number(stage.review.latest_rating ?? stage.review.rating ?? 0)} />
              </div>
              <p className="text-sm text-muted-foreground">Has your experience changed? Share an update to your existing review.</p>
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild className="min-h-11">
                  <Link to={composerPath({ kind: 'addUpdate', reviewId: stage.review.id })} state={{ from: returnTo }}>
                    Add an update
                  </Link>
                </Button>
                {canEditReview(stage.review, userId, isAdmin) && (
                  <Button asChild variant="outline" className="min-h-11">
                    <Link to={composerPath({ kind: 'editReview', reviewId: stage.review.id })} state={{ from: returnTo }}>
                      Edit review
                    </Link>
                  </Button>
                )}
                {stage.entityPath && (
                  <Button asChild variant="outline" className="min-h-11">
                    <Link to={stage.entityPath}>View entity</Link>
                  </Button>
                )}
                <Button type="button" variant="ghost" className="min-h-11" onClick={resetPicker}>
                  Choose something else
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {showYourReviews && (
        <HubYourReviews
          status={reviews.isError ? 'error' : reviews.data ? 'ready' : 'loading'}
          reviews={reviews.data ?? []}
          onRetry={() => void reviews.refetch()}
          userId={userId}
          isAdmin={isAdmin}
          returnTo={returnTo}
          viewAllTo={profileLoading ? '/profile' : `${profileUrl}?tab=reviews`}
        />
      )}
    </div>
  );
}
