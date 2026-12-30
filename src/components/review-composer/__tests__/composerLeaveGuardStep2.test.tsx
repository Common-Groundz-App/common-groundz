/**
 * Review Experience Step 2 — the main review form offers its one leave path
 * to the shared navigation for exactly as long as it is open.
 */
import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useNavigate, type NavigateFunction } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  release: vi.fn(async () => true),
  flush: vi.fn(async () => undefined),
  order: [] as string[],
}));
vi.mock('@/hooks/useMuxStatus', () => ({ useMuxStatus: () => ({}) }));
vi.mock('@/hooks/useAppConfig', () => ({ useReviewVideoFlags: () => ({ settingOn: true, muxUploadsOn: true }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/hooks/useSearchFunnel', () => ({ useSearchFunnel: () => ({ log: vi.fn() }) }));
vi.mock('@/contexts/LocationContext', () => ({ useLocation: () => ({ locationEnabled: true, permissionStatus: 'granted' }) }));
vi.mock('../screen/useHistoryGuard', () => ({ useHistoryGuard: () => ({ release: mock.release }) }));
vi.mock('@/components/common/ConfirmationDialog', () => ({
  ConfirmationDialog: (p: any) => (p.isOpen ? <div role="dialog"><p>{p.title}</p><button onClick={p.onConfirm}>{p.confirmLabel}</button><button onClick={p.onClose}>{p.cancelLabel}</button></div> : null),
}));
vi.mock('@/services/mediaService', () => ({ deleteMedia: vi.fn() }));
vi.mock('@/services/muxAbandonment', () => ({ abandonMuxUploads: vi.fn(), flushMuxAbandonments: mock.flush, sessionNewMuxIds: () => [] }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: [] }) }) }) } }));
vi.mock('@/components/profile/reviews/steps/StepOne', () => ({ default: (p: any) => <button onClick={() => p.onChange(4)}>Rate 4</button> }));
vi.mock('@/components/profile/reviews/steps/SubjectSelectStep', () => ({ default: () => <p>Subject section</p> }));
vi.mock('@/components/profile/reviews/steps/StepFour', () => ({ default: () => null }));
vi.mock('@/components/media/MediaUploader', () => ({ MediaUploader: () => null }));
vi.mock('@/services/review/ownReview', async (original) => ({ ...(await original<any>()), findOwnReviewForEntity: async () => ({ status: 'none' }) }));
vi.mock('@/services/review/core', () => ({ createReview: vi.fn(), updateReview: vi.fn() }));
import { ReviewComposerScreen } from '../screen/ReviewComposerScreen';
import { hasLeaveGuard, runWithLeaveGuard } from '@/services/review/navigationLeaveGuard';

const subject = { id: 'subject', name: 'Subject', type: 'product', metadata: null, providerName: null };
const record: any = { id: 'r1', user_id: 'owner', entity_id: 'subject', entity: subject, category: 'product', title: 'Subject', description: 'Old', rating: 3, visibility: 'public', media: [], metadata: {} };
const create: any = { mode: 'create-review', preselected: { subject, display: { ...subject }, contextLine: null }, userId: 'owner', cancelTo: '/entity/subject' };
const edit: any = { mode: 'edit-review', userId: 'owner', cancelTo: '/entity/subject', loaded: { record, createdAt: new Date().toISOString(), display: { ...subject }, contextLine: null } };

let path = '';
let nav!: NavigateFunction;
function Probe() {
  const l = useLocation();
  nav = useNavigate();
  path = l.pathname + l.search;
  return null;
}
function open(props: any) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/review/write/subject']}>
        <Probe />
        <Routes>
          <Route path="/review/write/:slug" element={<ReviewComposerScreen {...props} />} />
          <Route path="*" element={<p>left</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
/** What the sidebar / notifications do: ask to go somewhere. */
const sidebarGoes = (to: string) => act(() => runWithLeaveGuard(() => nav(to)));

beforeEach(() => {
  mock.order.length = 0;
  mock.release.mockReset().mockImplementation(async () => {
    mock.order.push('release');
    return true;
  });
  mock.flush.mockReset().mockImplementation(async () => {
    mock.order.push('cleanup');
  });
});
afterEach(cleanup);

describe('main review form and shared navigation', () => {
  it('registers while open and unregisters when it closes (new and edit)', () => {
    expect(hasLeaveGuard()).toBe(false);
    const a = open(create);
    expect(hasLeaveGuard()).toBe(true);
    a.unmount();
    expect(hasLeaveGuard()).toBe(false);
    const b = open(edit);
    expect(hasLeaveGuard()).toBe(true);
    b.unmount();
    expect(hasLeaveGuard()).toBe(false);
  });

  it('nothing entered → leaves at once, after releasing Back protection and cleanup', async () => {
    open(create);
    sidebarGoes('/explore');
    await waitFor(() => expect(path).toBe('/explore'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mock.order).toEqual(['release', 'cleanup']);
    expect(hasLeaveGuard()).toBe(false);
  });

  it('something entered → asks; Keep editing keeps the address and the content', async () => {
    open(create);
    fireEvent.click(screen.getByText('Rate 4'));
    sidebarGoes('/explore');
    expect(await screen.findByText('Discard your draft?')).toBeInTheDocument();
    expect(path).toBe('/review/write/subject');
    fireEvent.click(screen.getByText('Keep editing'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(path).toBe('/review/write/subject');
    expect(mock.release).not.toHaveBeenCalled();
    expect(mock.flush).not.toHaveBeenCalled();
    // still dirty: asking again asks again
    sidebarGoes('/home');
    expect(await screen.findByText('Discard your draft?')).toBeInTheDocument();
  });

  it('something entered → Discard runs cleanup first, then goes where the person asked', async () => {
    open(create);
    fireEvent.click(screen.getByText('Rate 4'));
    sidebarGoes('/u/asha');
    fireEvent.click(await screen.findByText('Discard'));
    await waitFor(() => expect(path).toBe('/u/asha'));
    expect(mock.order).toEqual(['release', 'cleanup']);
  });

  it('sign out: nothing happens until the person confirms, and cleanup finishes before it', async () => {
    const signOut = vi.fn(async () => {
      mock.order.push('signOut');
    });
    open(create);
    fireEvent.click(screen.getByText('Rate 4'));
    act(() => runWithLeaveGuard(signOut));
    expect(await screen.findByText('Discard your draft?')).toBeInTheDocument();
    expect(signOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Keep editing'));
    expect(signOut).not.toHaveBeenCalled();

    act(() => runWithLeaveGuard(signOut));
    fireEvent.click(await screen.findByText('Discard'));
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    expect(mock.order).toEqual(['release', 'cleanup', 'signOut']);
  });

  it('when Back protection cannot be released, nothing leaves', async () => {
    mock.release.mockImplementation(async () => false);
    open(create);
    sidebarGoes('/explore');
    await waitFor(() => expect(mock.release).toHaveBeenCalled());
    expect(path).toBe('/review/write/subject');
    expect(mock.flush).not.toHaveBeenCalled();
  });
});

describe('scope', () => {
  const read = (name: string) => readFileSync(join(process.cwd(), 'src/components/review-composer/screen', name), 'utf8');
  it('only the main review form registers; Timeline Updates are untouched', () => {
    expect(read('ReviewComposerScreen.tsx')).toMatch(/registerLeaveGuard\(/);
    expect(read('TimelineComposerScreen.tsx')).not.toMatch(/navigationLeaveGuard|ReviewShell/);
    expect(read('ReviewHubScreen.tsx')).not.toMatch(/registerLeaveGuard/);
  });
});
