import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn(() => { throw new Error('Unexpected competing Timeline query'); }) } }));
vi.mock('@/services/enhancedUnifiedProfileService', () => ({ attachProfilesToEntities: async (rows: unknown[]) => rows }));
vi.mock('@/services/entityRedirectService', () => ({ resolveSlugWithHistory: vi.fn() }));
vi.mock('@/services/review/ownerHelpful', () => ({ fetchReviewHelpfulEnrichment: async () => ({ publicState: new Map(), ownerState: new Map() }) }));
vi.mock('@/services/review/activity', () => ({ fetchReviewActivity: async () => new Map() }));
import { enrichEntityReviewRows } from '@/services/entityService';
import { filterReviews, sortReviews } from '@/utils/reviewDataUtils';

const root = (id: string, rating: number, latest_rating: number | null) => ({ id, rating, latest_rating,
  user_id: 'owner', user: { username: id }, title: '', status: 'published', visibility: 'public',
  created_at: '2026-01-01', has_timeline: true, timeline_count: 2 });
describe('canonical effective Timeline rating', () => {
  it('retains the server-carried previous rating after an unrated latest update without a second capped query', async () => {
    const rows = await enrichEntityReviewRows([root('previous-rated', 2, 4)], null);
    expect(rows[0].latest_rating).toBe(4);
    expect(filterReviews(rows, { rating: 4, starFilter: 'exact' }).map(r => r.id)).toEqual(['previous-rated']);
  });
  it('falls back to the root when no rated Timeline update survives', async () => {
    const rows = await enrichEntityReviewRows([root('fallback', 5, null), root('latest', 5, 2)], null);
    expect(sortReviews(rows, 'highestRated').map(r => r.id)).toEqual(['fallback', 'latest']);
    expect(sortReviews(rows, 'lowestRated').map(r => r.id)).toEqual(['latest', 'fallback']);
  });
  it('My Circle with no followed authors matches no reviews', () => {
    expect(filterReviews([root('outside', 5, null) as any], { networkOnly: true }, [])).toEqual([]);
  });
});