/** Review Experience Step 3 — the Review Hub: look, already-reviewed, Your reviews. */
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  fetchHub: vi.fn(),
  findOwn: vi.fn(),
  writePath: vi.fn(),
  toast: vi.fn(),
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mock.toast }) }));
vi.mock('@/hooks/useSearchFunnel', () => ({ useSearchFunnel: () => ({ log: vi.fn() }) }));
vi.mock('@/hooks/useCanonicalProfileUrl', () => ({ useCanonicalProfileUrl: () => ({ profileUrl: '/u/me', isLoading: false }) }));
vi.mock('@/hooks/useEntityImageFallback', () => ({ useEntityImageFallback: () => ({ imageUrl: null, showFallback: true, markImageFailed: vi.fn() }) }));
vi.mock('@/components/ui/connected-rings', () => ({ ConnectedRingsRating: (p: any) => <span data-testid="rings">{p.value}</span> }));
vi.mock('@/services/review/hubReviews', async (original) => ({ ...(await original<any>()), fetchHubReviews: mock.fetchHub }));
vi.mock('@/services/review/ownReview', async (original) => ({ ...(await original<any>()), findOwnReviewForEntity: mock.findOwn }));
vi.mock('../screen/loaders', () => ({ resolveWritePathForEntity: mock.writePath }));
vi.mock('@/components/profile/reviews/steps/SubjectSelectStep', () => ({
  SubjectThumbnail: () => <span />,
  default: (p: any) => (
    <div>
      <input aria-label="search" placeholder={p.searchPlaceholder} defaultValue={p.initialQuery} onChange={(e) => p.onQueryChange(e.target.value)} />
      <button onClick={() => p.onSubjectChange({ id: 'e1', name: 'Sony WH-1000XM5', type: 'product' })}>Pick Sony</button>
    </div>
  ),
}));

import { ReviewHubScreen } from '../screen/ReviewHubScreen';

const HOUR = 60 * 60 * 1000;
const hubRow = (over: Record<string, any> = {}) => ({
  id: 'r1', entity_id: 'e1', user_id: 'me', title: 'Sony', rating: 4, visibility: 'public',
  created_at: new Date(Date.now() - 3 * HOUR).toISOString(),
  entity: { id: 'e1', name: 'Sony WH-1000XM5', type: 'product', image_url: null }, entityPath: '/entity/sony',
  ...over,
});
const own = (over: Record<string, any> = {}) => ({
  status: 'found',
  canonicalPath: '/entity/sony',
  review: { id: 'r1', entity_id: 'e1', user_id: 'me', title: 'Sony', rating: 3, latest_rating: 5, visibility: 'public', has_timeline: true, timeline_count: 1, created_at: new Date(Date.now() - 3 * HOUR).toISOString(), ...over },
});

let where = '';
let from: unknown;
function Probe() {
  const l = useLocation();
  where = l.pathname + l.search;
  from = (l.state as any)?.from;
  return null;
}
function open(props: Partial<React.ComponentProps<typeof ReviewHubScreen>> = {}, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/review']}>
        <Probe />
        <Routes>
          <Route path="/review" element={<ReviewHubScreen initialQuery="" backTo={null} userId="me" isAdmin={false} {...props} />} />
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mock.fetchHub.mockReset().mockResolvedValue([]);
  mock.findOwn.mockReset().mockResolvedValue({ status: 'none' });
  mock.writePath.mockReset().mockResolvedValue({ status: 'ok', path: '/review/write/sony' });
  mock.toast.mockReset();
});
afterEach(cleanup);

describe('Review Hub — page', () => {
  it('has its own heading and search wording, and no "Write a review" bar', async () => {
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Your experience matters.' })).toBeInTheDocument();
    expect(screen.getByText("Share what you've experienced and help others make better choices.")).toBeInTheDocument();
    expect(screen.getByPlaceholderText('What would you like to review?')).toBeInTheDocument();
    expect(screen.queryByText('Write a review')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    await screen.findByText(/haven't reviewed anything yet/);
  });

  it('shows Back only for a known in-app origin', async () => {
    open({ backTo: '/entity/sony' });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => expect(where).toBe('/entity/sony'));
  });
});

describe('Review Hub — Your reviews', () => {
  it('lists own reviews with rating, date, Private mark and Add update', async () => {
    mock.fetchHub.mockResolvedValue([hubRow(), hubRow({ id: 'r2', visibility: 'private', entity: { id: 'e2', name: 'Dune', type: 'movie', image_url: null }, entityPath: '/entity/dune' })]);
    open();
    expect(screen.getByTestId('hub-reviews-loading')).toBeInTheDocument();
    const rows = await screen.findAllByTestId('hub-review-row');
    expect(rows).toHaveLength(2);
    expect(mock.fetchHub).toHaveBeenCalledWith('me');
    expect(within(rows[0]).getByText('Sony WH-1000XM5')).toBeInTheDocument();
    expect(within(rows[0]).getByTestId('rings')).toHaveTextContent('4');
    expect(within(rows[0]).getByText(/Reviewed (today|yesterday)/)).toBeInTheDocument();
    expect(within(rows[0]).queryByText('Private')).toBeNull();
    expect(within(rows[1]).getByText('Private')).toBeInTheDocument();
    expect(within(rows[0]).getByRole('link', { name: 'Add update' })).toHaveAttribute('href', '/review/r1/timeline/new');
    expect(screen.getByRole('link', { name: 'View all' })).toHaveAttribute('href', '/u/me?tab=reviews');
  });

  it('hides while searching and comes back without loading again', async () => {
    mock.fetchHub.mockResolvedValue([hubRow()]);
    open();
    await screen.findByTestId('hub-review-row');
    fireEvent.change(screen.getByLabelText('search'), { target: { value: 'sony' } });
    expect(screen.queryByText('Your reviews')).toBeNull();
    fireEvent.change(screen.getByLabelText('search'), { target: { value: '' } });
    expect(screen.getByTestId('hub-review-row')).toBeInTheDocument();
    expect(mock.fetchHub).toHaveBeenCalledTimes(1);
  });

  it('a failed load is an error with Try again, never "no reviews", and search still works', async () => {
    // The list retries once on its own before showing the error.
    mock.fetchHub.mockRejectedValueOnce(new Error('network')).mockRejectedValueOnce(new Error('network')).mockResolvedValue([hubRow()]);
    open();
    expect(await screen.findByText(/couldn't load your reviews|You're offline/, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText(/haven't reviewed anything yet/)).toBeNull();
    expect(screen.getByLabelText('search')).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('hub-review-row')).toBeInTheDocument();
  });

  it("never shows another account's list", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mock.fetchHub.mockImplementation(async (viewer: string) => (viewer === 'me' ? [hubRow()] : []));
    const first = open({}, client);
    await screen.findByTestId('hub-review-row');
    first.unmount();
    open({ userId: 'other' }, client);
    expect(screen.queryByTestId('hub-review-row')).toBeNull();
    await screen.findByText(/haven't reviewed anything yet/);
    expect(mock.fetchHub).toHaveBeenLastCalledWith('other');
  });
});

describe('Review Hub — picking something', () => {
  it('opens the writing page when it was never reviewed, keeping the search text for Back', async () => {
    open();
    fireEvent.change(screen.getByLabelText('search'), { target: { value: 'sony' } });
    fireEvent.click(screen.getByText('Pick Sony'));
    await waitFor(() => expect(where).toBe('/review/write/sony'));
    expect(from).toBe('/review?q=sony');
    expect(mock.findOwn).toHaveBeenCalledWith('e1');
  });

  it('offers Add an update and View entity in place when already reviewed', async () => {
    mock.findOwn.mockResolvedValue(own());
    open();
    fireEvent.click(screen.getByText('Pick Sony'));
    const card = await screen.findByTestId('hub-already-reviewed');
    expect(where).toBe('/review');
    expect(within(card).getByText(/You've already reviewed this/)).toBeInTheDocument();
    expect(within(card).getByTestId('rings')).toHaveTextContent('5');
    expect(within(card).getByRole('link', { name: 'Add an update' })).toHaveAttribute('href', '/review/r1/timeline/new');
    expect(within(card).getByRole('link', { name: 'View entity' })).toHaveAttribute('href', '/entity/sony');
    expect(within(card).queryByRole('link', { name: 'Edit review' })).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Choose something else' }));
    expect(screen.getByLabelText('search')).toBeInTheDocument();
  });

  it('offers Edit review only inside the one-hour window', async () => {
    mock.findOwn.mockResolvedValue(own({ created_at: new Date(Date.now() - 10 * 60 * 1000).toISOString() }));
    open();
    fireEvent.click(screen.getByText('Pick Sony'));
    const card = await screen.findByTestId('hub-already-reviewed');
    expect(within(card).getByRole('link', { name: 'Edit review' })).toHaveAttribute('href', '/review/r1/edit');
  });

  it('a failed check asks to try again and never opens a new review', async () => {
    mock.findOwn.mockResolvedValueOnce({ status: 'error' }).mockResolvedValue(own());
    open();
    fireEvent.click(screen.getByText('Pick Sony'));
    expect(await screen.findByText("We couldn't check Sony WH-1000XM5")).toBeInTheDocument();
    expect(where).toBe('/review');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('hub-already-reviewed')).toBeInTheDocument();
    expect(where).toBe('/review');
  });

  it('drops a late answer for a pick the person walked away from', async () => {
    let finish!: (v: unknown) => void;
    mock.findOwn.mockResolvedValueOnce({ status: 'error' }).mockReturnValueOnce(new Promise((r) => (finish = r)));
    open();
    fireEvent.click(screen.getByText('Pick Sony'));
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    // Leave the check by unmounting the stage: a fresh pick supersedes it.
    await act(async () => {
      finish({ status: 'none' });
    });
    await waitFor(() => expect(where).toBe('/review/write/sony'));
    expect(mock.findOwn).toHaveBeenCalledTimes(2);
  });
});
