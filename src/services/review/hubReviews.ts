import { parseContentVisibility, type ContentVisibility } from '@/utils/contentVisibility';
/**
 * Review Experience Step 3 — "Your reviews" on the Review Hub.
 *
 * A small read of the signed-in person's own most recent reviews, with what a
 * row needs to link to the entity page. The owner always comes from the
 * session and must match the viewer the list is cached for; RLS lets an owner
 * read all of their own reviews (Public and Private).
 *
 * Any failure throws: the Hub must show "couldn't load", never "no reviews".
 */
import { supabase } from '@/integrations/supabase/client';
import { getEntityUrlWithParent } from '@/utils/entityUrlUtils';

export const HUB_REVIEW_LIMIT = 5;
/** Under the `reviews` prefix, so every review or timeline save refreshes it. */
export const hubReviewsQueryKey = (viewerId: string | null | undefined) => ['reviews', 'hub', viewerId ?? 'guest'] as const;

export interface HubReviewEntity {
  id: string;
  name: string;
  type: string;
  image_url: string | null;
  metadata?: unknown;
}

export interface HubReview {
  id: string;
  entity_id: string | null;
  user_id: string;
  title: string | null;
  /** Current rating: the latest Timeline rating when there is one. */
  rating: number;
  visibility: ContentVisibility;
  created_at: string;
  entity: HubReviewEntity | null;
  /** Entity page address; null when the entity is gone. */
  entityPath: string | null;
}

const COLUMNS =
  'id, entity_id, user_id, title, rating, latest_rating, visibility, created_at, entities(id, name, type, image_url, slug, parent_id, is_deleted, metadata)';

export async function fetchHubReviews(viewerId: string, limit: number = HUB_REVIEW_LIMIT): Promise<HubReview[]> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const ownerId = sessionData?.session?.user?.id;
  if (sessionError || !ownerId || ownerId !== viewerId) throw new Error('hub_reviews_session');

  const { data, error } = await supabase
    .from('reviews')
    .select(COLUMNS)
    .eq('user_id', ownerId)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);
  if (error) throw error;
  const rows = (data ?? []) as any[];

  // Parent slugs are routing detail only: without one the entity page still
  // opens and corrects its own address.
  const parentSlugs = new Map<string, string>();
  const parentIds = [...new Set(rows.map((r) => r.entities?.parent_id).filter(Boolean))] as string[];
  if (parentIds.length > 0) {
    try {
      const { data: parents } = await supabase.from('entities').select('id, slug').in('id', parentIds);
      for (const p of (parents ?? []) as any[]) if (p?.slug) parentSlugs.set(p.id, p.slug);
    } catch {
      // best effort
    }
  }

  return rows.map((r) => {
    const e = r.entities && !r.entities.is_deleted ? r.entities : null;
    return {
      id: r.id,
      entity_id: r.entity_id ?? null,
      user_id: r.user_id,
      title: r.title ?? null,
      rating: Number(r.latest_rating ?? r.rating ?? 0),
      visibility: parseContentVisibility(r.visibility),
      created_at: r.created_at,
      entity: e ? { id: e.id, name: e.name, type: e.type, image_url: e.image_url ?? null, metadata: e.metadata ?? null } : null,
      entityPath: e ? getEntityUrlWithParent({ ...e, parent_slug: e.parent_id ? parentSlugs.get(e.parent_id) : undefined }) : null,
    };
  });
}
