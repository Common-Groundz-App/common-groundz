import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
const auth = vi.hoisted(() => ({ user: { id: 'first' } as { id: string } | null }));
const from = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));
import { useCircleReviews } from '@/hooks/useCircleReviews';
const emptyReviews = () => {
  const query: any = { select: () => query, eq: () => query, in: () => query, order: async () => ({ data: [], error: null }) };
  return query;
};
const follows = (result: Promise<any>) => ({ select: () => ({ eq: () => result }) });
afterEach(() => { cleanup(); auth.user = { id: 'first' }; from.mockReset(); });

describe('Circle readiness and viewer isolation', () => {
  it('drops old viewer IDs immediately and ignores their delayed response after switching accounts', async () => {
    let resolveFirst: (value: any) => void = () => {};
    const first = new Promise(resolve => { resolveFirst = resolve; });
    from.mockImplementation(table => table === 'follows' ? follows(auth.user?.id === 'first' ? first : Promise.resolve({ data: [{ following_id: 'new-circle' }], error: null })) : emptyReviews());
    const hook = renderHook(() => useCircleReviews('entity'));
    expect(hook.result.current.isLoading).toBe(true);
    auth.user = { id: 'second' }; hook.rerender();
    expect(hook.result.current.circleUserIds).toEqual([]);
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    expect(hook.result.current.circleUserIds).toEqual(['new-circle']);
    await act(async () => { resolveFirst({ data: [{ following_id: 'old-circle' }], error: null }); await first; });
    expect(hook.result.current.circleUserIds).toEqual(['new-circle']);
  });
  it('does not turn a retrieval failure into a successful empty Circle', async () => {
    from.mockReturnValue(follows(Promise.resolve({ data: null, error: new Error('offline') })));
    const hook = renderHook(() => useCircleReviews('entity'));
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    expect(hook.result.current.error).toBe('Failed to fetch following data');
    expect(hook.result.current.circleUserIds).toEqual([]);
  });
  it('clears loaded Circle IDs and errors immediately on logout', async () => {
    from.mockImplementation(table => table === 'follows' ? follows(Promise.resolve({ data: [{ following_id: 'friend' }], error: null })) : emptyReviews());
    const hook = renderHook(() => useCircleReviews('entity'));
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    expect(hook.result.current.circleUserIds).toEqual(['friend']);
    auth.user = null; hook.rerender();
    expect(hook.result.current.circleUserIds).toEqual([]);
    expect(hook.result.current.circleReviews).toEqual([]);
    expect(hook.result.current.error).toBeNull();
  });
});
