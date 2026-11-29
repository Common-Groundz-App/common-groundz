import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner' } }) }));
vi.mock('@/services/review/timeline', () => ({ fetchReviewUpdates: mocks.fetch }));
vi.mock('@/components/reviews/ReviewOwnerMenu', () => ({ ReviewOwnerMenu: () => null }));
vi.mock('@/components/reviews/helpful/HelpfulControl', () => ({ HelpfulControl: () => null }));
vi.mock('@/components/media/ReviewMediaBlock', () => ({ ReviewMediaBlock: () => <video data-testid="saved-media" /> }));
import { OwnerReviewSlot } from '../OwnerReviewSlot';
import type { ReviewWithUser } from '@/types/entities';

const review = {
  id: 'root', user_id: 'owner', title: 'Experience', description: 'Original review',
  category: 'place', rating: 4, visibility: 'public', status: 'published',
  has_timeline: true, timeline_count: 1, likes: 0, created_at: '2026-01-01',
  media: [{ id: 'photo', type: 'image', url: 'https://example.com/photo.jpg' }],
  user: { username: 'owner', displayName: 'Owner' },
} as unknown as ReviewWithUser;
const view = (isPrivate = false) => <MemoryRouter><OwnerReviewSlot
  review={{ ...review, visibility: isPrivate ? 'private' : 'public' }}
  isPrivate={isPrivate} onTimelineClick={vi.fn()} onDeleted={vi.fn()}
/></MemoryRouter>;

beforeEach(() => mocks.fetch.mockReset().mockResolvedValue([
  { id: 'update', user_id: 'owner', created_at: '2026-02-01', comment: 'Saved update', rating: 5, media: [] },
]));
afterEach(cleanup);

describe('owner Timeline hydration regression', () => {
  it.each([false, true])('keeps hydrated history and stops media across repeated collapse (private=%s)', async isPrivate => {
    render(view(isPrivate));
    await screen.findByText('Saved update');
    for (let i = 0; i < 3; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Collapse your review' }));
      expect(screen.queryByTestId('saved-media')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Expand your review' }));
      expect(screen.getByTestId('saved-media')).toBeTruthy();
    }
    expect(mocks.fetch).toHaveBeenCalledExactlyOnceWith('root');
  });

  it('preserves collapse and hydrated data through Public → Private → Public presentation changes', async () => {
    const result = render(view());
    await waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(1));
    await screen.findByText('Saved update');
    fireEvent.click(screen.getByRole('button', { name: 'Collapse your review' }));
    for (const isPrivate of [true, false]) {
      result.rerender(view(isPrivate));
      expect(screen.getByRole('button', { name: 'Expand your review' }).getAttribute('aria-expanded')).toBe('false');
    }
    fireEvent.click(screen.getByRole('button', { name: 'Expand your review' }));
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('saved-media')).toBeTruthy();
  });
});