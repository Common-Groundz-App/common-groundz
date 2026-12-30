/**
 * Step 3B/3C/3D — /review/:reviewId/edit, /review/:reviewId/timeline/new,
 * /review/:reviewId/timeline/:updateId/edit.
 *
 * Review Experience Step 1 — /review is the Review Hub (find what to review),
 * /review/write/:slug and /review/write/:parentSlug/:childSlug are the writing
 * page, and the legacy /review?entityId=<id> replaces itself with the writing
 * address.
 *
 * Review Experience Step 2 — the Hub and the main review form (new / edit) sit
 * inside ReviewShell; Timeline Updates keep their bare page.
 *
 * Step 3D gate: the page follows the rollout switch only. A route session is
 * latched once the switch is confirmed on, so a later switch-off never
 * replaces an open draft; a new route visit checks the switch again.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import SEOHead from '@/components/seo/SEOHead';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useReviewComposerImplementation } from '@/hooks/useReviewComposerImplementation';
import { isWithinEditWindow } from '@/utils/reviewEditPolicy';
import { findOwnReviewForEntity } from '@/services/review/ownReview';
import { REVIEW_HUB_PATH, parseWriteRoute, safeOrigin } from '@/services/review/composerRoutes';
import { ReviewComposerScreen, ComposerSkeleton } from '@/components/review-composer/screen/ReviewComposerScreen';
import { ReviewHubScreen } from '@/components/review-composer/screen/ReviewHubScreen';
import { ReviewShell, type ReviewShellVariant } from '@/components/review-composer/screen/ReviewShell';
import {
  loadReviewForEdit,
  loadSubjectForWrite,
  resolveWritePathForEntity,
  type LoadedReview,
  type ReviewLoad,
  type WritePathLookup,
  type WriteSubjectLoad,
} from '@/components/review-composer/screen/loaders';
import { TimelineComposerScreen, type LoadedTimelineContext } from '@/components/review-composer/screen/TimelineComposerScreen';
import { loadUpdateForEdit, type UpdateLoad } from '@/components/review-composer/screen/timelineLoaders';
import {
  isRetryableOpenResult,
  type OpenTimelineResult,
} from '@/components/review-composer/screen/openExistingReviewTimelineUpdate';

export { safeOrigin };

export type PageGate = 'loading' | 'open' | 'unavailable';

/**
 * Step 3D gate (no admin bypass). `latched` is true only when this route
 * session previously saw the switch confirmed on.
 */
export function resolvePageGate(input: { implementation: 'legacy' | 'page'; isResolved: boolean; latched: boolean }): PageGate {
  if (input.latched) return 'open';
  if (!input.isResolved) return 'loading';
  return input.implementation === 'page' ? 'open' : 'unavailable';
}

export default function ReviewComposerPage() {
  const { user } = useAuth();
  const { isAdmin, isLoading: adminLoading } = useIsAdmin();
  const { implementation, isResolved } = useReviewComposerImplementation();
  const { reviewId, updateId } = useParams();
  const { pathname, search } = useLocation();
  // Decided from the address itself, so a slug such as `edit` or `timeline`
  // can never be mistaken for the edit or timeline pages.
  const write = parseWriteRoute(pathname);
  const isTimeline = !write && reviewId !== undefined && pathname.includes('/timeline/');
  const isEdit = !write && reviewId !== undefined && !isTimeline;

  const routeKey = `${pathname}${search}`;
  const [latchedKey, setLatchedKey] = useState<string | null>(null);
  const confirmedOn = isResolved && implementation === 'page';
  useEffect(() => {
    if (confirmedOn) setLatchedKey(routeKey);
  }, [confirmedOn, routeKey]);
  const gate = resolvePageGate({ implementation, isResolved, latched: latchedKey === routeKey });

  let body: React.ReactNode;
  if (!user || gate === 'loading' || (isEdit && adminLoading)) body = <ComposerSkeleton />;
  else if (gate === 'unavailable') body = <NotAvailable />;
  else if (isTimeline) body = <TimelineRoute reviewId={reviewId!} updateId={updateId ?? null} userId={user.id} />;
  else if (write) body = <WriteRoute slug={write.slug} userId={user.id} />;
  else body = isEdit ? <EditRoute reviewId={reviewId!} userId={user.id} isAdmin={isAdmin} /> : <HubRoute userId={user.id} isAdmin={isAdmin} />;

  const seo = <SEOHead noindex={true} title={`${isTimeline ? 'Timeline update' : isEdit ? 'Edit review' : 'Write a review'} — Common Groundz`} />;
  // Timeline Updates keep their own bare page. The legacy `?entityId=` address
  // is on its way to the writing page, so it already uses that layout.
  const shell: ReviewShellVariant | null = isTimeline
    ? null
    : write || isEdit || new URLSearchParams(search).has('entityId')
      ? 'composer'
      : 'hub';
  if (!shell) {
    return (
      <div className="min-h-screen bg-background">
        {seo}
        {body}
      </div>
    );
  }
  return (
    <ReviewShell variant={shell}>
      {seo}
      {body}
    </ReviewShell>
  );
}

/** Return destination plus whether it came from a known in-app origin. */
function useCancelTo(fallback: string) {
  const location = useLocation();
  const from = safeOrigin((location.state as { from?: unknown } | null)?.from);
  return { cancelTo: from ?? fallback, fromKnown: from !== null };
}

/* ---------------------------------- hub ----------------------------------- */

function HubRoute({ userId, isAdmin }: { userId: string; isAdmin: boolean }) {
  const [params] = useSearchParams();
  const entityId = params.get('entityId');
  const { cancelTo, fromKnown } = useCancelTo('/home');
  if (entityId !== null) return <LegacyEntityRedirect entityId={entityId} />;
  // The Hub is a destination of its own: Back shows only for a known in-app origin.
  return <ReviewHubScreen initialQuery={params.get('q') ?? ''} backTo={fromKnown ? cancelTo : null} userId={userId} isAdmin={isAdmin} />;
}

/** `/review?entityId=<id>` → the readable writing address, without a new history entry. */
function LegacyEntityRedirect({ entityId }: { entityId: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const from = safeOrigin((location.state as { from?: unknown } | null)?.from);
  const [failed, setFailed] = useState<Exclude<WritePathLookup['status'], 'ok'> | null>(null);

  const run = useCallback(() => {
    let cancelled = false;
    setFailed(null);
    resolveWritePathForEntity(entityId).then((r) => {
      if (cancelled) return;
      if (r.status === 'ok') navigate(r.path, { replace: true, state: from ? { from } : {} });
      else setFailed(r.status);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId, from]);
  useEffect(() => run(), [run]);

  if (failed === 'not_found') return <SubjectNotFound />;
  if (failed === 'error') {
    return (
      <StatePanel title="Couldn't load this" body="Check your connection and try again.">
        <Button onClick={() => run()}>Retry</Button>
      </StatePanel>
    );
  }
  return <ComposerSkeleton />;
}

function SubjectNotFound() {
  const navigate = useNavigate();
  return (
    <StatePanel title="Subject not found" body="We couldn't find what you wanted to review. It may have been removed or renamed.">
      <Button onClick={() => navigate(REVIEW_HUB_PATH, { replace: true })}>Pick another</Button>
    </StatePanel>
  );
}

/* ---------------------------------- write --------------------------------- */

function WriteRoute({ slug, userId }: { slug: string; userId: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { cancelTo, fromKnown } = useCancelTo(REVIEW_HUB_PATH);
  const [load, setLoad] = useState<(WriteSubjectLoad & { slug: string }) | null>(null);

  const loaded = useRef(load);
  loaded.current = load;

  const run = useCallback((force = false) => {
    let cancelled = false;
    // After a redirect to the canonical address the subject is already loaded.
    const prev = loaded.current;
    if (!force && prev?.status === 'ok' && prev.canonicalPath === pathOf(location.pathname)) {
      setLoad({ ...prev, slug });
      return;
    }
    setLoad(null);
    loadSubjectForWrite(slug).then((r) => !cancelled && setLoad({ ...r, slug }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);
  useEffect(() => run(), [run]);

  const current = load?.slug === slug ? load : null;
  // A renamed entity, a wrong or missing parent, or an id in the address: move
  // to the canonical address in place, keeping where the person came from.
  const redirectTo =
    current?.status === 'ok' && current.canonicalPath && current.canonicalPath !== pathOf(location.pathname) ? current.canonicalPath : null;
  useEffect(() => {
    if (redirectTo) navigate(redirectTo, { replace: true, state: location.state });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [redirectTo]);

  if (!current || redirectTo) return <ComposerSkeleton />;
  if (current.status === 'not_found') return <SubjectNotFound />;
  if (current.status === 'error') {
    return (
      <StatePanel title="Couldn't load this" body="Check your connection and try again.">
        <Button onClick={() => run(true)}>Retry</Button>
        <Button variant="ghost" onClick={() => navigate(REVIEW_HUB_PATH, { replace: true })}>
          Pick another
        </Button>
      </StatePanel>
    );
  }
  const fromHub = fromKnown && cancelTo.startsWith(REVIEW_HUB_PATH);
  // Keyed by subject: another entity is always a genuinely fresh session.
  return (
    <ReviewComposerScreen
      key={current.value.subject.id}
      mode="create-review"
      userId={userId}
      preselected={current.value}
      cancelTo={cancelTo}
      fromKnown={fromKnown}
      changeSubjectTo={fromHub ? cancelTo : REVIEW_HUB_PATH}
      subjectStepLogged={fromHub}
    />
  );
}

function pathOf(pathname: string): string {
  try {
    return decodeURIComponent(pathname).replace(/\/+$/, '');
  } catch {
    return pathname;
  }
}

/* ---------------------------------- edit ---------------------------------- */

function EditRoute({ reviewId, userId, isAdmin }: { reviewId: string; userId: string; isAdmin: boolean }) {
  const [load, setLoad] = useState<ReviewLoad | 'loading'>('loading');
  const [cancelFallback, setCancelFallback] = useState('/home');

  const run = useCallback(() => {
    let cancelled = false;
    setLoad('loading');
    loadReviewForEdit(reviewId, userId).then(async (r) => {
      if (cancelled) return;
      if (r.status === 'ok' && r.value.record.entity_id) {
        const found = await findOwnReviewForEntity(r.value.record.entity_id);
        if (!cancelled && found.status === 'found' && found.canonicalPath) setCancelFallback(found.canonicalPath);
      }
      if (!cancelled) setLoad(r);
    });
    return () => {
      cancelled = true;
    };
  }, [reviewId, userId]);
  useEffect(() => run(), [run]);
  const { cancelTo, fromKnown } = useCancelTo(cancelFallback);

  if (load === 'loading') return <ComposerSkeleton />;
  if (load.status === 'not_found') return <StatePanel title="Review not found" body="This review doesn't exist or was deleted." home />;
  if (load.status === 'unauthorized') return <StatePanel title="You can only edit your own review" body="Moderation tools are separate." home />;
  if (load.status === 'error') {
    return (
      <StatePanel title="Couldn't load this review" body="Check your connection and try again.">
        <Button onClick={() => run()}>Retry</Button>
      </StatePanel>
    );
  }
  // Admins keep the existing bypass only on their own review (ownership checked above).
  if (!isAdmin && !isWithinEditWindow(load.value.createdAt)) return <ExpiredEdit loaded={load.value} cancelTo={cancelTo} />;
  return <ReviewComposerScreen mode="edit-review" userId={userId} loaded={load.value} cancelTo={cancelTo} fromKnown={fromKnown} />;
}

/* -------------------------------- timeline -------------------------------- */

type TimelineLoad =
  | { status: 'ok'; ctx: LoadedTimelineContext; update: UpdateLoad | null }
  | { status: 'not_found' | 'unauthorized' | 'error' };

function TimelineRoute({ reviewId, updateId, userId }: { reviewId: string; updateId: string | null; userId: string }) {
  const navigate = useNavigate();
  const [load, setLoad] = useState<TimelineLoad | 'loading'>('loading');
  const run = useCallback(() => {
    let cancelled = false;
    setLoad('loading');
    (async () => {
      const r = await loadReviewForEdit(reviewId, userId);
      if (cancelled) return;
      if (r.status !== 'ok') return setLoad({ status: r.status });
      let destination: string | null = null;
      if (r.value.record.entity_id) {
        const found = await findOwnReviewForEntity(r.value.record.entity_id);
        if (found.status === 'error') return !cancelled && setLoad({ status: 'error' });
        if (found.status === 'found' && found.review.id === reviewId) destination = found.canonicalPath ?? null;
      }
      const update = updateId ? await loadUpdateForEdit(reviewId, updateId, userId) : null;
      if (cancelled) return;
      setLoad({ status: 'ok', ctx: { review: r.value.record, display: r.value.display, contextLine: r.value.contextLine, destination }, update });
    })();
    return () => {
      cancelled = true;
    };
  }, [reviewId, updateId, userId]);
  useEffect(() => run(), [run]);
  const fallback = load !== 'loading' && load.status === 'ok' ? load.ctx.destination ?? '/home' : '/home';
  const { cancelTo, fromKnown } = useCancelTo(fallback);

  if (load === 'loading') return <ComposerSkeleton />;
  const retry = (
    <StatePanel title="Couldn't load this" body="Check your connection and try again.">
      <Button onClick={() => run()}>Retry</Button>
    </StatePanel>
  );
  if (load.status === 'error') return retry;
  if (load.status === 'not_found') return <StatePanel title="Review not found" body="This review doesn't exist or was deleted." home />;
  if (load.status === 'unauthorized') return <StatePanel title="You can only add updates to your own review" body="Moderation tools are separate." home />;
  if (load.status !== 'ok') return retry;
  const u = load.update;
  if (!updateId || !u) {
    return <TimelineComposerScreen mode="create-timeline-update" userId={userId} loaded={load.ctx} cancelTo={cancelTo} fromKnown={fromKnown} />;
  }
  if (u.status === 'error') return retry;
  if (u.status === 'not_found') return <StatePanel title="Update not found" body="This timeline update doesn't exist or was deleted." home />;
  if (u.status === 'wrong_review') return <StatePanel title="Update not found" body="This update belongs to a different review." home />;
  if (u.status === 'unauthorized') return <StatePanel title="You can only edit your own update" body="Moderation tools are separate." home />;
  if (u.status === 'not_latest') {
    return (
      <StatePanel title="Cannot edit — A newer update exists." body="Only your latest timeline update can be edited.">
        <Button onClick={() => navigate(`/review/${reviewId}/timeline/new`, { replace: true, state: { from: cancelTo } })}>Add a new update</Button>
      </StatePanel>
    );
  }
  return (
    <TimelineComposerScreen
      mode="edit-timeline-update"
      userId={userId}
      loaded={load.ctx}
      update={u.value}
      mayBeExpired={u.mayBeExpired}
      cancelTo={cancelTo}
      fromKnown={fromKnown}
    />
  );
}

function ExpiredEdit({ loaded, cancelTo }: { loaded: LoadedReview; cancelTo: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<OpenTimelineResult | null>(null);
  const entityId = loaded.record.entity_id;
  // Step 3C — inside the gated page, the hand-off opens the timeline page.
  const open = async () => {
    navigate(`/review/${loaded.record.id}/timeline/new`, { replace: true, state: { from: cancelTo } });
  };
  return (
    <StatePanel
      title="Edit window closed (1 hour limit)"
      body="You can edit for 1 hour after publishing. Share how it's going now with a timeline update."
    >
      <div className="flex flex-wrap justify-center gap-2">
        {(
          <Button onClick={open} disabled={busy}>
            {busy ? 'Opening…' : 'Add timeline update'}
          </Button>
        )}
        <Button variant="ghost" onClick={() => navigate(cancelTo)}>
          Cancel
        </Button>
      </div>
      {result && result.status !== 'opened' && (
        <p role="status" className="text-sm text-destructive">
          {isRetryableOpenResult(result) ? "We couldn't open your timeline. Please try again." : "We couldn't find your review anymore."}
        </p>
      )}
    </StatePanel>
  );
}

/* --------------------------------- states --------------------------------- */

function NotAvailable() {
  return <StatePanel title="Not available yet" body="This page is still being prepared. You can write reviews from any entity page." home />;
}

function StatePanel({ title, body, home, children }: { title: string; body: string; home?: boolean; children?: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 pt-24 text-center" role="alert">
      <h1 className="text-xl font-semibold text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">{body}</p>
      {children}
      {home && (
        <Button asChild variant="outline">
          <Link to="/home">Back to home</Link>
        </Button>
      )}
    </div>
  );
}
