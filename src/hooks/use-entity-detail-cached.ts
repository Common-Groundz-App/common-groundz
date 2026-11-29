import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useEffect } from 'react';
import { fetchEntityBySlug, fetchEntityReviews, getEntityStats } from '@/services/entityService';
import { Entity } from '@/services/recommendation/types';
import { RecommendationWithUser, ReviewWithUser } from '@/types/entities';
import { useAuth } from '@/contexts/AuthContext';
import { subjectRelationFromKnownEntity } from '@/services/reviewSubjectRelation';
import { reviewChangeRevision } from '@/services/review/reviewChangeEvents';

/**
 * Phase 2.5A — reviews rendered on an entity page are by definition about the
 * entity the page already resolved, so their display type comes from that
 * entity rather than a stale stored category.
 */
const attachPageEntityRelation = (reviews: ReviewWithUser[], entity: Entity): ReviewWithUser[] =>
  reviews.map((review) => ({
    ...review,
    subjectRelation: subjectRelationFromKnownEntity(entity.type as unknown as string),
  }));

export interface EntityStats {
  recommendationCount: number;
  reviewCount: number;
  averageRating: number | null;
  circleRecommendationCount: number;
}

export interface EntityDetailData {
  entity: Entity | null;
  recommendations: RecommendationWithUser[];
  reviews: ReviewWithUser[];
  stats: EntityStats | null;
  redirectToSlug: string | null;
  isLoading: boolean;          // Initial load only (no cached data)
  isFetching: boolean;          // Any fetch (initial + background)
  isRefetching: boolean;        // Background refetch only (has cached data)
  error: string | null;
}

/** Viewer-scoped key: reviews carry the viewer's own Helpful selection. */
export const entityDetailQueryKey = (slug: string, viewerId: string | null) =>
  ['entity-detail', slug, viewerId ?? 'guest'] as const;

export const useEntityDetailCached = (slug: string): EntityDetailData => {
  const { user, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  
  // GUARDRAIL #2: Seed with undefined sentinel to skip initial invalidation
  const previousUserIdRef = useRef<string | null | undefined>(undefined);
  
  const {
    data,
    isLoading,
    isFetching,
    error
  } = useQuery({
    queryKey: entityDetailQueryKey(slug, user?.id ?? null),
    queryFn: async ({ signal }) => {
      const revision = reviewChangeRevision();
      console.log('🔍 Fetching entity detail for slug:', slug);
      
      // Fetch entity first using typed result
      const fetchResult = await fetchEntityBySlug(slug);
      if (!fetchResult.entity) {
        throw new Error('Entity not found');
      }
      
      const entity = fetchResult.entity;
      const redirectToSlug = fetchResult.matchedVia === 'history' ? fetchResult.canonicalSlug : null;
      
      const lastRefreshed = entity.metadata?.last_refreshed_at;
      if (lastRefreshed) {
        const daysSinceRefresh = Math.round((Date.now() - new Date(lastRefreshed as string).getTime()) / (24 * 60 * 60 * 1000));
        console.log(`✅ Entity loaded. Last refreshed: ${daysSinceRefresh} days ago (auto-refresh disabled)`);
      } else {
        console.log(`✅ Entity loaded. Never refreshed (auto-refresh disabled)`);
      }
      
      // Fetch related data in parallel
      // (the legacy recommendations layer is frozen — Phase 4.3)
      const [reviews, stats] = await Promise.all([
        fetchEntityReviews(entity.id, user?.id || null),
        getEntityStats(entity.id, user?.id || null)
      ]);
      if (signal.aborted || revision !== reviewChangeRevision()) throw new Error('Entity reviews read cancelled');

      return {
        entity,
        recommendations: [],
        reviews: attachPageEntityRelation(reviews, entity),
        stats,
        redirectToSlug
      };
    },
    enabled: !!slug && !authLoading,
    staleTime: 1000 * 60 * 2, // 2 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes
    refetchOnWindowFocus: false,
  });

  // Invalidate cache when user actually changes (sign in/out)
  useEffect(() => {
    const currentUserId = user?.id || null;
    const previousUserId = previousUserIdRef.current;
    
    if (previousUserId === undefined) {
      console.log('🔧 Initial mount, recording user ID:', currentUserId);
      previousUserIdRef.current = currentUserId;
      return;
    }
    
    if (previousUserId !== currentUserId) {
      console.log('🔄 User changed, invalidating entity cache:', { 
        from: previousUserId, 
        to: currentUserId,
        slug 
      });
      // Drop the previous viewer's partition (it holds their Helpful selection).
      queryClient.removeQueries({ queryKey: entityDetailQueryKey(slug, previousUserId) });
      previousUserIdRef.current = currentUserId;
    }
  }, [user?.id, slug, queryClient]);

  return {
    entity: data?.entity || null,
    recommendations: data?.recommendations || [],
    reviews: data?.reviews || [],
    stats: data?.stats || null,
    redirectToSlug: data?.redirectToSlug || null,
    isLoading: isLoading || (authLoading && !data),
    isFetching,
    isRefetching: isFetching && !!data,
    error: error?.message || null
  };
};
