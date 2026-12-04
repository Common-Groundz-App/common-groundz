import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { RefreshCw, LogOut, LogIn, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useEntityDecisionSignals, entityDecisionSignalsQueryKey, ENTITY_DECISION_SIGNALS_KEY } from '@/hooks/useEntityDecisionSignals';
import { REVIEWS_CHANGED_EVENT } from '@/services/review/reviewChangeEvents';
import { FOLLOW_STATUS_CHANGED_EVENT, parseFollowStatusChanged } from '@/utils/followEvents';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { ScopeSignals } from '@/services/decisionSignalService';

const DEFAULT_SLUG = 'isha-foundation-chikkaballapura';
const timestamp = (ms: number) => ms ? new Date(ms).toLocaleTimeString() : 'Not fetched';

function ScopeSummary({ title, scope }: { title: string; scope: ScopeSignals }) {
  return <section className="min-w-0 border-t border-border py-6">
    <h2 className="mb-4 text-lg font-semibold">{title}</h2>
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
      <div><dt className="text-muted-foreground">Public reviews</dt><dd className="text-2xl font-semibold">{scope.total_reviews}</dd></div>
      <div><dt className="text-muted-foreground">Rating average</dt><dd className="text-2xl font-semibold">{scope.rating.respondents && scope.rating.average !== null ? scope.rating.average.toFixed(1) : 'No ratings'}</dd></div>
      <div><dt className="text-muted-foreground">Rating respondents</dt><dd>{scope.rating.respondents}</dd></div>
      <div><dt className="text-muted-foreground">Timeline updates</dt><dd>{scope.timeline.total_updates}</dd></div>
      <div className="col-span-2"><dt className="text-muted-foreground">Explicit recommending answers</dt><dd>Yes {scope.recommendation.yes} · Maybe {scope.recommendation.maybe} · No {scope.recommendation.no} ({scope.recommendation.explicit_respondents} respondents)</dd></div>
      <div className="col-span-2"><dt className="text-muted-foreground">Rating-inferred answers</dt><dd>Yes {scope.recommendation.inferred_yes} · No {scope.recommendation.inferred_no} · Unknown {scope.recommendation.unknown}</dd></div>
      <div className="col-span-2"><dt className="text-muted-foreground">Explicit Yes rate</dt><dd>{scope.recommendation.yes_rate === null ? 'Below sample-size gate' : `${scope.recommendation.yes_rate}%`}</dd></div>
    </dl>
  </section>;
}

export default function DecisionSignalsDiagnostics() {
  const [params] = useSearchParams();
  const slug = params.get('slug')?.trim() || DEFAULT_SLUG;
  const { user, isLoading: authLoading, signOut } = useAuth();
  const viewerId = user?.id ?? null;
  const qc = useQueryClient();
  const [cacheRevision, setCacheRevision] = useState(0);
  const [events, setEvents] = useState<string[]>([]);
  const [logoutError, setLogoutError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const entity = useQuery({
    queryKey: ['dev-decision-signals-entity', slug],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase.from('entities').select('id,name,slug').eq('slug', slug).eq('is_deleted', false).abortSignal(signal).maybeSingle();
      if (error) throw new Error('Entity lookup failed');
      if (!data) throw new Error('Entity not found');
      return data;
    },
  });
  const identity = useQuery({
    queryKey: ['dev-decision-signals-viewer', viewerId],
    enabled: !!viewerId && !authLoading,
    queryFn: async ({ signal }) => {
      if (!viewerId) return null;
      const { data, error } = await supabase.from('profiles').select('first_name,last_name').eq('id', viewerId).abortSignal(signal).maybeSingle();
      if (error) throw new Error('Viewer name unavailable');
      return [data?.first_name, data?.last_name].filter(Boolean).join(' ') || 'Signed-in viewer';
    },
  });
  const signals = useEntityDecisionSignals(entity.data?.id);
  const key = entityDecisionSignalsQueryKey(entity.data?.id ?? '', viewerId);
  const state = qc.getQueryState(key);
  const currentQuery = qc.getQueryCache().find({ queryKey: key });
  const stalePartitions = qc.getQueryCache().findAll({ queryKey: [ENTITY_DECISION_SIGNALS_KEY] })
    .filter(q => q.queryKey[2] !== (viewerId ?? 'guest')).length;

  useEffect(() => qc.getQueryCache().subscribe(event => {
    // Observer option notifications happen during render; counting them creates a render loop.
    if (event.query.queryKey[0] === ENTITY_DECISION_SIGNALS_KEY &&
      (event.type === 'added' || event.type === 'removed' || event.type === 'updated')) setCacheRevision(n => n + 1);
  }), [qc]);

  useEffect(() => {
    const record = (message: string) => setEvents(old => [`${new Date().toLocaleTimeString()} — ${message}`, ...old].slice(0, 12));
    // Store event names only, never former viewers' identities, keys or aggregate values.
    record(authLoading ? 'Session resolving; results withheld' : viewerId ? 'Signed-in viewer active' : 'Guest active');
    const review = () => record('Review / Timeline / visibility invalidation received');
    const follow = (event: Event) => {
      const detail = parseFollowStatusChanged(event);
      if (detail?.follower === viewerId) record(`${detail.action} invalidation received for current viewer`);
    };
    window.addEventListener(REVIEWS_CHANGED_EVENT, review);
    window.addEventListener(FOLLOW_STATUS_CHANGED_EVENT, follow);
    return () => {
      window.removeEventListener(REVIEWS_CHANGED_EVENT, review);
      window.removeEventListener(FOLLOW_STATUS_CHANGED_EVENT, follow);
    };
  }, [viewerId, authLoading]);

  const logout = async () => {
    setLoggingOut(true);
    setLogoutError(false);
    try { await signOut(); } catch { setLogoutError(true); }
    finally { setLoggingOut(false); }
  };
  // Never render results while the real auth provider is still resolving its identity.
  const data = authLoading ? undefined : signals.data;
  const error = entity.isError || signals.isError;

  return <main className="min-h-screen bg-background text-foreground">
    <Helmet><title>Decision Signals Diagnostics | Common Groundz</title><meta name="robots" content="noindex,nofollow" /></Helmet>
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4 pb-6">
        <div><p className="text-sm text-muted-foreground">Phase 12C · Development only · Read-only</p><h1 className="mt-2 text-2xl font-semibold">Decision Signals Diagnostics</h1></div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link to={`/entity/${slug}`}><ArrowLeft />Entity</Link></Button>
          {user ? <Button variant="outline" onClick={logout} disabled={loggingOut || authLoading}><LogOut />Log out</Button> : <Button asChild variant="outline"><Link to="/auth"><LogIn />Sign in</Link></Button>}
        </div>
      </header>
      <section className="border-t border-border py-5 text-sm">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Current viewer</dt><dd data-testid="diagnostic-viewer">{authLoading ? 'Resolving session' : user ? identity.data ?? 'Signed-in viewer (name loading or unavailable)' : 'Guest'}</dd></div>
          <div><dt className="text-muted-foreground">Environment</dt><dd>Vite development server (DEV=true, PROD=false)</dd></div>
          <div><dt className="text-muted-foreground">Entity</dt><dd>{entity.data?.name ?? (entity.isError ? 'Lookup failed' : 'Resolving entity')}</dd></div>
          <div><dt className="text-muted-foreground">Canonical slug</dt><dd className="break-all">{entity.data?.slug ?? slug}</dd></div>
          <div className="sm:col-span-2"><dt className="text-muted-foreground">Resolved entity ID</dt><dd className="break-all" data-testid="diagnostic-entity-id">{entity.data?.id ?? 'Pending'}</dd></div>
          <div className="sm:col-span-2"><dt className="text-muted-foreground">Data source</dt><dd className="break-all">get_entity_decision_signals(p_entity_id) · useEntityDecisionSignals</dd></div>
        </dl>
      </section>
      <div role="status" className="border-t border-border py-4 text-sm" data-testid="diagnostic-status">{authLoading ? 'Resolving session' : entity.isPending ? 'Resolving entity' : error ? 'Error — results unavailable or last successful results retained' : signals.isPending ? 'Loading RPC' : signals.isFetching ? 'Background refresh' : 'RPC success'}{data && !data.entity_eligible ? ' · Entity ineligible' : ''}</div>
      {error && <p role="alert" className="pb-4 text-sm text-destructive">{entity.isError ? 'Entity lookup failed or entity not found.' : 'Decision Signals request failed or returned an invalid viewer scope.'}</p>}
      {logoutError && <p role="alert" className="text-sm text-destructive">Logout failed. Please retry.</p>}
      {!data && !error && <div className="grid gap-4 py-6 sm:grid-cols-2"><Skeleton className="h-32 w-full" /><Skeleton className="h-32 w-full" /></div>}
      {data && <div className="grid gap-x-8 sm:grid-cols-2">
        <ScopeSummary title="Community" scope={data.community} />
        {data.circle === null ? <section className="border-t border-border py-6"><h2 className="text-lg font-semibold">Circle</h2><p className="mt-4 text-sm" data-testid="diagnostic-circle">Guest · circle: null</p></section> : <div data-testid="diagnostic-circle"><ScopeSummary title={data.circle.total_reviews === 0 ? 'Circle · Empty population' : 'Circle'} scope={data.circle} /></div>}
      </div>}
      <section className="border-t border-border py-6">
        <h2 className="mb-4 text-lg font-semibold">Cache diagnostics</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="sm:col-span-2"><dt className="text-muted-foreground">Active query key</dt><dd className="break-all font-mono text-xs">{JSON.stringify(key)}</dd></div>
          <div><dt className="text-muted-foreground">Query / fetch status</dt><dd>{state?.status ?? 'Not started'} / {state?.fetchStatus ?? 'idle'}</dd></div>
          <div><dt className="text-muted-foreground">Freshness</dt><dd>{currentQuery?.isStale() ? 'Stale' : 'Fresh'} · 60-second stale window</dd></div>
          <div><dt className="text-muted-foreground">Invalidated</dt><dd>{state?.isInvalidated ? 'Yes' : 'No'}</dd></div>
          <div><dt className="text-muted-foreground">Last successful response</dt><dd data-testid="diagnostic-updated">{timestamp(signals.dataUpdatedAt)}</dd></div>
          <div><dt className="text-muted-foreground">Other-viewer partitions remaining</dt><dd>{authLoading ? 'Session resolving' : stalePartitions}</dd></div>
          <div><dt className="text-muted-foreground">Observed cache changes</dt><dd>{cacheRevision}</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void signals.refetch()} disabled={!entity.data || authLoading || signals.isFetching}><RefreshCw />Refresh</Button>
          <Button variant="outline" onClick={() => void qc.invalidateQueries({ queryKey: key, exact: true })} disabled={!entity.data || authLoading || signals.isFetching}><RefreshCw />Invalidate current query</Button>
        </div>
      </section>
      <section className="border-t border-border py-6"><h2 className="mb-3 text-lg font-semibold">Observed transitions</h2><ul className="space-y-2 text-sm text-muted-foreground">{events.map((event, i) => <li key={`${i}-${event}`}>{event}</li>)}</ul></section>
    </div>
  </main>;
}