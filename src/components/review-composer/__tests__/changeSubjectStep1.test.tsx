/**
 * Review Experience Step 1 — "Choose something else" on a new review leaves
 * through the form's one leave path: straight away when nothing was entered,
 * after the existing discard question when anything was (not only text).
 */
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ release: vi.fn(async () => true), flush: vi.fn(async () => undefined) }));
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

const subject = { id: 'subject', name: 'Subject', type: 'product', metadata: null, providerName: null };
const display = { ...subject };
const record: any = { id: 'r1', user_id: 'owner', entity_id: 'subject', entity: subject, category: 'product', title: 'Subject', description: 'Old', rating: 3, visibility: 'public', media: [], metadata: {} };

let path = '';
function Probe() {
  const l = useLocation();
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
const create: any = { mode: 'create-review', preselected: { subject, display, contextLine: null }, userId: 'owner', cancelTo: '/entity/subject', changeSubjectTo: '/review?q=sub' };

beforeEach(() => { mock.release.mockClear(); mock.flush.mockClear(); });
afterEach(cleanup);

describe('Choose something else', () => {
  it('nothing entered → goes to the Hub at once, through the leave path', async () => {
    open(create);
    fireEvent.click(screen.getByRole('button', { name: 'Choose something else' }));
    await waitFor(() => expect(path).toBe('/review?q=sub'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mock.release).toHaveBeenCalledTimes(1);
    expect(mock.flush).toHaveBeenCalledTimes(1);
  });

  it('a rating alone (no text) asks before discarding; Keep editing stays', async () => {
    open(create);
    fireEvent.click(screen.getByText('Rate 4'));
    fireEvent.click(screen.getByRole('button', { name: 'Choose something else' }));
    expect(await screen.findByText('Discard your draft?')).toBeInTheDocument();
    expect(path).toBe('/review/write/subject');
    fireEvent.click(screen.getByText('Keep editing'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(path).toBe('/review/write/subject');
    expect(mock.release).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Choose something else' }));
    fireEvent.click(await screen.findByText('Discard'));
    await waitFor(() => expect(path).toBe('/review?q=sub'));
    expect(mock.flush).toHaveBeenCalledTimes(1);
  });

  it('is not offered without a Hub destination or when editing a saved review', () => {
    const a = open({ ...create, changeSubjectTo: undefined });
    expect(screen.queryByRole('button', { name: 'Choose something else' })).toBeNull();
    a.unmount();
    open({ mode: 'edit-review', userId: 'owner', cancelTo: '/entity/subject', changeSubjectTo: '/review', loaded: { record, createdAt: new Date().toISOString(), display, contextLine: null } });
    expect(screen.queryByRole('button', { name: 'Choose something else' })).toBeNull();
  });
});
