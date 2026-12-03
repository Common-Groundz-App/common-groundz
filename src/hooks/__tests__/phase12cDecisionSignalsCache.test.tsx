/**
 * Phase 12C isolated harness (MOCKED API): exercises useEntityDecisionSignals with the
 * real ReviewChangeInvalidationBridge. Evidence class: mocked frontend test only.
 */
import React from 'react';
import { act, render, renderHook, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  user: null as null | { id: string },
  rpc: vi.fn(),
  authCb: null as null | ((e: string, s: any) => void),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: m.user, isLoading: false }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: (...a: unknown[]) => { const p: any = m.rpc(...a); p.abortSignal = () => p; return p; },
  auth: { onAuthStateChange: (cb: any) => { m.authCb = cb; return { data: { subscription: { unsubscribe() {} } } }; } },
} }));

import { useEntityDecisionSignals, entityDecisionSignalsQueryKey } from '@/hooks/useEntityDecisionSignals';
import ReviewChangeInvalidationBridge from '@/components/system/ReviewChangeInvalidationBridge';
import { REVIEWS_CHANGED_EVENT } from '@/services/review/reviewChangeEvents';
import { dispatchFollowStatusChanged } from '@/utils/followEvents';

const scope = (total: number) => ({
  total_reviews: total,
  recommendation: { yes: 0, maybe: 0, no: 0, explicit_respondents: 0, display_eligible: false, yes_rate: null, inferred_yes: 0, inferred_no: 0, unknown: 0 },
  repeat_intent: { applicable: false, yes: 0, maybe: 0, no: 0, respondents: 0, display_eligible: false, yes_rate: null },
  rating: { respondents: 0, average: null, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
  timeline: { reviews_with_updates: 0, total_updates: 0 }, curated: {}, attributes: [],
});
const payload = (circleTotal: number | null, total = 3) =>
  ({ version: 1, entity_id: 'e1', entity_eligible: true, community: scope(total), circle: circleTotal === null ? null : scope(circleTotal) });
const ok = (d: unknown) => Promise.resolve({ data: d, error: null });

let qc: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={qc}><ReviewChangeInvalidationBridge />{children}</QueryClientProvider>
);
beforeEach(() => { qc = new QueryClient({ defaultOptions: { queries: { retry: false } } }); m.rpc.mockReset(); m.user = null; m.authCb = null; });
afterEach(cleanup);

describe('Phase 12C decision-signal cache harness (mocked API)', () => {
  it('guest uses the guest partition and receives null Circle', async () => {
    m.rpc.mockImplementation(() => ok(payload(null)));
    const { result } = renderHook(() => useEntityDecisionSignals('e1'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data!.circle).toBeNull();
    expect(qc.getQueryData(entityDecisionSignalsQueryKey('e1', null))).toBeDefined();
  });

  it('rejects a Circle scope returned to a guest (fail closed)', async () => {
    m.rpc.mockImplementation(() => ok(payload(2)));
    const { result } = renderHook(() => useEntityDecisionSignals('e1'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('review/Timeline change event refetches signals', async () => {
    m.user = { id: 'A' };
    m.rpc.mockImplementationOnce(() => ok(payload(1))).mockImplementation(() => ok(payload(2)));
    const { result } = renderHook(() => useEntityDecisionSignals('e1'), { wrapper });
    await waitFor(() => expect(result.current.data?.circle?.total_reviews).toBe(1));
    act(() => { window.dispatchEvent(new CustomEvent(REVIEWS_CHANGED_EVENT, { detail: {} })); });
    await waitFor(() => expect(result.current.data?.circle?.total_reviews).toBe(2));
  });

  it('follow change invalidates only the follower partition', async () => {
    m.user = { id: 'A' };
    m.rpc.mockImplementation(() => ok(payload(1)));
    renderHook(() => useEntityDecisionSignals('e1'), { wrapper });
    await waitFor(() => expect(m.rpc).toHaveBeenCalledTimes(1));
    qc.setQueryData(entityDecisionSignalsQueryKey('e1', 'B'), payload(9));
    act(() => dispatchFollowStatusChanged({ follower: 'B', following: 'X', action: 'follow' }));
    expect(qc.getQueryState(entityDecisionSignalsQueryKey('e1', 'B'))!.isInvalidated).toBe(true);
    expect(qc.getQueryState(entityDecisionSignalsQueryKey('e1', 'A'))!.isInvalidated).toBe(false);
    act(() => dispatchFollowStatusChanged({ follower: 'A', following: 'X', action: 'unfollow' }));
    await waitFor(() => expect(m.rpc).toHaveBeenCalledTimes(2));
  });

  it('account switch and logout remove other viewers partitions', async () => {
    render(<div />, { wrapper });
    act(() => m.authCb!('INITIAL_SESSION', { user: { id: 'A' } }));
    qc.setQueryData(entityDecisionSignalsQueryKey('e1', 'A'), payload(4));
    act(() => m.authCb!('SIGNED_IN', { user: { id: 'B' } }));
    expect(qc.getQueryData(entityDecisionSignalsQueryKey('e1', 'A'))).toBeUndefined();
    qc.setQueryData(entityDecisionSignalsQueryKey('e1', 'B'), payload(5));
    act(() => m.authCb!('SIGNED_OUT', null));
    expect(qc.getQueryData(entityDecisionSignalsQueryKey('e1', 'B'))).toBeUndefined();
  });

  it('a late response for the previous viewer never lands after account switch', async () => {
    m.user = { id: 'A' };
    let resolveA!: (v: unknown) => void;
    m.rpc.mockImplementationOnce(() => new Promise(r => { resolveA = r; }));
    const { rerender } = renderHook(() => useEntityDecisionSignals('e1'), { wrapper });
    act(() => m.authCb!('INITIAL_SESSION', { user: { id: 'A' } }));
    await waitFor(() => expect(m.rpc).toHaveBeenCalledTimes(1));
    m.user = { id: 'B' };
    m.rpc.mockImplementation(() => ok(payload(7)));
    act(() => m.authCb!('SIGNED_IN', { user: { id: 'B' } }));
    rerender();
    await act(async () => { resolveA({ data: payload(99), error: null }); });
    expect(qc.getQueryData(entityDecisionSignalsQueryKey('e1', 'A'))).toBeUndefined();
    await waitFor(() => expect((qc.getQueryData(entityDecisionSignalsQueryKey('e1', 'B')) as any)?.circle.total_reviews).toBe(7));
  });
});
