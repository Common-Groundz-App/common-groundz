/**
 * Review Experience Step 1 — the Review Hub, the writing page and the legacy
 * address, rendered through the registered review paths.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';

const E = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const R = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false, isLoading: false }) }));
vi.mock('@/hooks/useReviewComposerImplementation', () => ({
  useReviewComposerImplementation: () => ({ implementation: 'page', isResolved: true }),
}));
vi.mock('@/components/seo/SEOHead', () => ({ default: () => null }));
const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
const logFunnel = vi.fn();
vi.mock('@/hooks/useSearchFunnel', () => ({ useSearchFunnel: () => ({ log: logFunnel }) }));
vi.mock('@/services/review/ownReview', () => ({ findOwnReviewForEntity: vi.fn(async () => ({ status: 'none' })) }));
// Step 3: the Hub's own list and profile link are covered in reviewHubStep3.
vi.mock('@/hooks/useHubReviews', () => ({ useHubReviews: () => ({ data: [], isError: false, refetch: vi.fn() }) }));
vi.mock('@/hooks/useCanonicalProfileUrl', () => ({ useCanonicalProfileUrl: () => ({ profileUrl: '/u/me', isLoading: false }) }));

const screenProps = vi.fn();
vi.mock('@/components/review-composer/screen/ReviewComposerScreen', () => ({
  ComposerSkeleton: () => <div data-testid="skeleton" />,
  ReviewComposerScreen: (p: any) => {
    screenProps(p);
    return <div data-testid="composer">{p.mode}:{p.preselected?.subject.id ?? p.loaded?.record.id}</div>;
  },
}));
vi.mock('@/components/review-composer/screen/TimelineComposerScreen', () => ({
  TimelineComposerScreen: (p: any) => <div data-testid="timeline">{p.mode}</div>,
}));
vi.mock('@/components/review-composer/screen/timelineLoaders', () => ({ loadUpdateForEdit: vi.fn() }));
vi.mock('@/components/profile/reviews/steps/SubjectSelectStep', () => ({
  default: (p: any) => (
    <div data-testid="picker" data-query={p.initialQuery ?? ''}>
      <button onClick={() => p.onQueryChange?.('head phones')}>type</button>
      <button onClick={() => p.onSubjectChange({ id: E, name: 'Sony WH', type: 'product' })}>pick</button>
      <button onClick={() => p.onSubjectChange({ id: E, name: 'Odd', type: 'spaceship' })}>pick-bad</button>
    </div>
  ),
}));

vi.mock('@/components/review-composer/screen/ReviewShell', () => ({
  ReviewShell: (p: any) => <div data-testid="shell" data-variant={p.variant}>{p.children}</div>,
}));

const loaders = vi.hoisted(() => ({
  loadSubjectForWrite: vi.fn(),
  resolveWritePathForEntity: vi.fn(),
  loadReviewForEdit: vi.fn(),
}));
vi.mock('@/components/review-composer/screen/loaders', () => loaders);

import ReviewComposerPage from '@/pages/ReviewComposerPage';
import { REVIEW_PAGE_PATHS } from '@/services/review/composerRoutes';

const subject = (id = E) => ({
  subject: { id, name: 'Sony WH', type: 'product', venue: null, metadata: null, providerName: null, categoryId: null },
  display: { id, name: 'Sony WH', type: 'product' },
  contextLine: null,
});

let probe: { path: string; state: any; type: string } = { path: '', state: null, type: '' };
function Probe() {
  const l = useLocation();
  probe = { path: l.pathname + l.search, state: l.state, type: useNavigationType() };
  return null;
}

function open(entry: string | { pathname: string; search?: string; state?: unknown }, before: string[] = ['/home']) {
  return render(
    <MemoryRouter initialEntries={[...before, entry]} initialIndex={before.length}>
      <Probe />
      <Routes>
        {REVIEW_PAGE_PATHS.map((path) => (
          <Route key={path} path={path} element={<ReviewComposerPage />} />
        ))}
        <Route path="*" element={<div data-testid="elsewhere" />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  loaders.loadSubjectForWrite.mockResolvedValue({ status: 'ok', value: subject(), canonicalPath: '/review/write/sony/wh-1000xm5' });
  loaders.resolveWritePathForEntity.mockResolvedValue({ status: 'ok', path: '/review/write/sony/wh-1000xm5' });
});

describe('Review Hub (/review)', () => {
  it('shows the search and never the review form', async () => {
    open('/review');
    expect(await screen.findByTestId('picker')).toBeInTheDocument();
    expect(screen.queryByTestId('composer')).toBeNull();
    expect(loaders.loadSubjectForWrite).not.toHaveBeenCalled();
    expect(logFunnel).toHaveBeenCalledWith({ event: 'review_subject_step_shown', source: 'review_form' });
  });

  it('a pick opens that entity\'s writing address and remembers the search', async () => {
    open('/review');
    fireEvent.click(await screen.findByText('type'));
    fireEvent.click(screen.getByText('pick'));
    await waitFor(() => expect(probe.path).toBe('/review/write/sony/wh-1000xm5'));
    expect(loaders.resolveWritePathForEntity).toHaveBeenCalledWith(E);
    expect(probe.type).toBe('PUSH');
    expect(probe.state).toEqual({ from: '/review?q=head%20phones' });
    expect(logFunnel).toHaveBeenCalledWith(expect.objectContaining({ event: 'review_subject_selected' }));
    await screen.findByTestId('composer');
    const p = screenProps.mock.calls.at(-1)![0];
    expect(p.cancelTo).toBe('/review?q=head%20phones');
    expect(p.changeSubjectTo).toBe('/review?q=head%20phones');
    expect(p.fromKnown).toBe(true);
    expect(p.subjectStepLogged).toBe(true);
  });

  it('restores the search text from the address', async () => {
    open('/review?q=head%20phones');
    expect((await screen.findByTestId('picker')).getAttribute('data-query')).toBe('head phones');
  });

  it('an unsupported type or a failed lookup stays on the Hub', async () => {
    open('/review');
    fireEvent.click(await screen.findByText('pick-bad'));
    expect(loaders.resolveWritePathForEntity).not.toHaveBeenCalled();
    loaders.resolveWritePathForEntity.mockResolvedValueOnce({ status: 'error' });
    fireEvent.click(await screen.findByText('pick'));
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(2));
    expect(probe.path).toBe('/review');
    expect(await screen.findByTestId('picker')).toBeInTheDocument();
  });
});

describe('legacy /review?entityId=<id>', () => {
  it('replaces itself with the writing address and keeps the origin', async () => {
    open({ pathname: '/review', search: `?entityId=${E}`, state: { from: '/entity/sony/wh-1000xm5' } });
    await waitFor(() => expect(probe.path).toBe('/review/write/sony/wh-1000xm5'));
    expect(probe.type).toBe('REPLACE');
    expect(probe.state).toEqual({ from: '/entity/sony/wh-1000xm5' });
    await screen.findByTestId('composer');
    const p = screenProps.mock.calls.at(-1)![0];
    expect(p.cancelTo).toBe('/entity/sony/wh-1000xm5');
    expect(p.changeSubjectTo).toBe('/review');
    expect(p.subjectStepLogged).toBe(false);
    expect(screen.queryByTestId('picker')).toBeNull();
  });

  it('an unknown or malformed id shows "not found" with a way to the Hub', async () => {
    loaders.resolveWritePathForEntity.mockResolvedValue({ status: 'not_found' });
    open('/review?entityId=nope');
    expect(await screen.findByText('Subject not found')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Pick another'));
    await waitFor(() => expect(probe.path).toBe('/review'));
    expect(await screen.findByTestId('picker')).toBeInTheDocument();
  });

  it('a failed lookup offers Retry and never opens a form', async () => {
    loaders.resolveWritePathForEntity.mockResolvedValueOnce({ status: 'error' });
    open(`/review?entityId=${E}`);
    fireEvent.click(await screen.findByText('Retry'));
    await waitFor(() => expect(probe.path).toBe('/review/write/sony/wh-1000xm5'));
  });
});

describe('writing page (/review/write/...)', () => {
  it('opens the form for the canonical address; a direct link returns to the Hub', async () => {
    open('/review/write/sony/wh-1000xm5');
    expect((await screen.findByTestId('composer')).textContent).toBe(`create-review:${E}`);
    expect(loaders.loadSubjectForWrite).toHaveBeenCalledWith('wh-1000xm5');
    const p = screenProps.mock.calls.at(-1)![0];
    expect(p.cancelTo).toBe('/review');
    expect(p.fromKnown).toBe(false);
    expect(p.changeSubjectTo).toBe('/review');
  });

  it.each([
    ['/review/write/old-name', 'old-name'],
    ['/review/write/wh-1000xm5', 'wh-1000xm5'],
    ['/review/write/wrong-parent/wh-1000xm5', 'wh-1000xm5'],
    [`/review/write/${E}`, E],
  ])('%s moves to the canonical address in place, loading once', async (url, slug) => {
    open({ pathname: url, state: { from: '/entity/sony/wh-1000xm5' } });
    await waitFor(() => expect(probe.path).toBe('/review/write/sony/wh-1000xm5'));
    expect(probe.type).toBe('REPLACE');
    expect(probe.state).toEqual({ from: '/entity/sony/wh-1000xm5' });
    await screen.findByTestId('composer');
    expect(loaders.loadSubjectForWrite.mock.calls.map((c) => c[0])).toEqual([slug]);
  });

  it('keeps the address when the canonical one could not be worked out', async () => {
    loaders.loadSubjectForWrite.mockResolvedValue({ status: 'ok', value: subject(), canonicalPath: null });
    open('/review/write/wh-1000xm5');
    await screen.findByTestId('composer');
    expect(probe.path).toBe('/review/write/wh-1000xm5');
  });

  it('a slug named "edit" or a "timeline/new" pair is still the writing page', async () => {
    loaders.loadSubjectForWrite.mockResolvedValue({ status: 'ok', value: subject(), canonicalPath: null });
    const a = open('/review/write/edit');
    await screen.findByTestId('composer');
    expect(loaders.loadSubjectForWrite).toHaveBeenLastCalledWith('edit');
    expect(loaders.loadReviewForEdit).not.toHaveBeenCalled();
    a.unmount();
    open('/review/write/timeline/new');
    await screen.findByTestId('composer');
    expect(loaders.loadSubjectForWrite).toHaveBeenLastCalledWith('new');
    expect(screen.queryByTestId('timeline')).toBeNull();
    expect(loaders.loadReviewForEdit).not.toHaveBeenCalled();
  });

  it('a removed or unknown entity never opens a form', async () => {
    loaders.loadSubjectForWrite.mockResolvedValue({ status: 'not_found' });
    open('/review/write/gone');
    expect(await screen.findByText('Subject not found')).toBeInTheDocument();
    expect(screen.queryByTestId('composer')).toBeNull();
    fireEvent.click(screen.getByText('Pick another'));
    await waitFor(() => expect(probe.path).toBe('/review'));
  });

  it('a failed load offers Retry', async () => {
    loaders.loadSubjectForWrite.mockResolvedValueOnce({ status: 'error' });
    open('/review/write/sony/wh-1000xm5');
    fireEvent.click(await screen.findByText('Retry'));
    expect(await screen.findByTestId('composer')).toBeInTheDocument();
    expect(loaders.loadSubjectForWrite).toHaveBeenCalledTimes(2);
  });
});

describe('edit address is untouched', () => {
  it('/review/:reviewId/edit still loads that review', async () => {
    loaders.loadReviewForEdit.mockResolvedValue({ status: 'not_found' });
    open(`/review/${R}/edit`);
    expect(await screen.findByText('Review not found')).toBeInTheDocument();
    expect(loaders.loadReviewForEdit).toHaveBeenCalledWith(R, 'u1');
    expect(loaders.loadSubjectForWrite).not.toHaveBeenCalled();
  });
});

describe('page layout (Step 2)', () => {
  const variant = () => screen.queryByTestId('shell')?.getAttribute('data-variant') ?? null;

  it('the Hub uses the standard page layout', async () => {
    open('/review');
    await screen.findByTestId('picker');
    expect(variant()).toBe('hub');
  });

  it('a new review, the legacy address and Edit use the writing layout', async () => {
    const a = open('/review/write/sony/wh-1000xm5');
    await screen.findByTestId('composer');
    expect(variant()).toBe('composer');
    a.unmount();

    loaders.resolveWritePathForEntity.mockReturnValue(new Promise(() => {}));
    const b = open(`/review?entityId=${E}`);
    expect(variant()).toBe('composer');
    b.unmount();

    loaders.loadReviewForEdit.mockResolvedValue({ status: 'not_found' });
    open(`/review/${R}/edit`);
    await screen.findByText('Review not found');
    expect(variant()).toBe('composer');
  });

  it('Timeline Updates keep their own bare page', async () => {
    loaders.loadReviewForEdit.mockResolvedValue({ status: 'not_found' });
    const a = open(`/review/${R}/timeline/new`);
    await screen.findByText('Review not found');
    expect(variant()).toBeNull();
    a.unmount();
    open(`/review/${R}/timeline/${E}/edit`);
    await screen.findByText('Review not found');
    expect(variant()).toBeNull();
  });
});
