import { parseContentVisibility } from '@/utils/contentVisibility';
import { supabase } from '@/integrations/supabase/client';
import { notifyReviewsChanged } from './review/reviewChangeEvents';
import { fetchReviewHelpfulState } from './review/interactions';
import { fetchReviewHelpfulEnrichment, type OwnerHelpfulCount } from './review/ownerHelpful';
import { fetchAllRowsPaged } from './review/pagedFetch';
import { fetchReviewActivity } from './review/activity';
import { attachProfilesToEntities } from '@/services/enhancedUnifiedProfileService';
import { resolveSubjectRelation, type SubjectLookupOutcome, type SubjectRelation } from '@/services/reviewSubjectRelation';

export interface Review {
  id: string;
  user_id: string;
  title: string;
  venue?: string;
  description?: string;
  rating: number;
  image_url?: string;
  category: string;
  created_at: string;
  updated_at: string;
  entity_id?: string;
  visibility: 'public' | 'private';
  status: string;
  experience_date?: string;
  media?: any;
  metadata?: any;
  subtitle?: string;
  // New Dynamic Reviews fields
  trust_score?: number;
  is_recommended?: boolean;
  timeline_count?: number;
  has_timeline?: boolean;
  is_verified?: boolean;
  // Enhanced timeline-aware fields
  latest_rating?: number;
  latest_activity_at?: string;
  // AI summary fields for individual reviews
  ai_summary?: string;
  ai_summary_last_generated_at?: string;
  ai_summary_model_used?: string;
  // Interaction states
  isLiked?: boolean;
  likes?: number;
  ownerHelpful?: OwnerHelpfulCount;
  // Additional fields for ReviewCard compatibility
  user?: {
    username?: string;
    avatar_url?: string;
    displayName?: string;
  };
  entity?: {
    id: string;
    name: string;
    type: string;
    image_url?: string;
    /** Canonical route slug, when the loader selected it. */
    slug?: string | null;
    is_deleted?: boolean | null;
  };
  /**
   * Phase 2.5A — how the subject relation was resolved. A `failed` or
   * `not-loaded` relation is NOT evidence of a missing subject; display code
   * must fall back to the stored `category` for those.
   */
  subjectRelation?: SubjectRelation;
  comment_count?: number;
}

/**
 * Batch-load the entities referenced by a set of reviews, keeping the outcome
 * explicit so a failed query can never masquerade as "subject missing".
 */
async function loadReviewSubjectEntities(reviews: { entity_id?: string }[]): Promise<SubjectLookupOutcome> {
  const entityIds = reviews.filter((r) => r.entity_id).map((r) => r.entity_id) as string[];
  if (entityIds.length === 0) return { attempted: false };

  const { data, error } = await supabase
    .from('entities')
    .select('id, name, type, image_url, is_deleted, slug')
    .in('id', entityIds);

  if (error) {
    console.error('Error fetching review subject entities:', error);
    return { attempted: true, failed: true };
  }

  return { attempted: true, failed: false, rows: data || [] };
}

export interface ReviewUpdate {
  id: string;
  review_id: string;
  user_id: string;
  rating?: number;
  comment: string;
  created_at: string;
  updated_at: string;
  profiles?: {
    username?: string;
    avatar_url?: string;
  };
}

// Create a new review
export const createReview = async (reviewData: {
  title: string;
  subtitle?: string;
  venue?: string;
  description?: string;
  rating: number;
  image_url?: string;
  media?: any;
  category: string;
  visibility: 'public' | 'private';
  entity_id?: string;
  experience_date?: string;
  metadata?: any;
  user_id: string;
}): Promise<Review> => {
  try {
    // Phase 2.4 — client-side guard before DB trigger rejects it.
    if (!reviewData.entity_id) {
      throw new Error('A review must be linked to a subject.');
    }
    if (!reviewData.category) {
      throw new Error('Category is required when a subject is linked.');
    }

    const { data, error } = await supabase
      .from('reviews')
      .insert(reviewData)
      .select()
      .single();

    if (error) {
      console.error('Error creating review:', error);
      throw error;
    }

    notifyReviewsChanged();
    return { ...data, visibility: parseContentVisibility(data.visibility) };
  } catch (error) {
    console.error('Error in createReview:', error);
    throw error;
  }
};

// Fetch complete review data including AI summary fields and latest rating
export const fetchReviewWithSummary = async (reviewId: string): Promise<Review | null> => {
  try {
    console.log('📊 fetchReviewWithSummary called for reviewId:', reviewId);
    
    // First get the review data with explicit AI summary fields and latest_rating
    const { data: reviewData, error: reviewError } = await supabase
      .from('reviews')
      .select(`
        *,
        ai_summary,
        ai_summary_last_generated_at,
        ai_summary_model_used,
        timeline_count,
        has_timeline,
        latest_rating
      `)
      .eq('id', reviewId)
      .maybeSingle();

    if (reviewError) {
      console.error('❌ Error fetching review:', reviewError);
      return null;
    }

    if (!reviewData) {
      console.log('❌ No review data found for ID:', reviewId);
      return null;
    }

    // Attach profile using enhanced unified service
    const reviewsWithProfiles = await attachProfilesToEntities([reviewData]);
    const reviewWithProfile = reviewsWithProfiles[0];

    // Combine the data
    const combinedData = {
      ...reviewWithProfile,
      visibility: parseContentVisibility(reviewWithProfile.visibility),
      user: {
        username: reviewWithProfile.user.username,
        avatar_url: reviewWithProfile.user.avatar_url,
        displayName: reviewWithProfile.user.displayName
      }
    };

    console.log('🔄 Combined review data for timeline:', {
      id: combinedData.id,
      hasAiSummary: !!combinedData.ai_summary,
      aiSummaryLength: combinedData.ai_summary?.length || 0,
      timelineCount: combinedData.timeline_count,
      hasTimeline: combinedData.has_timeline,
      initialRating: combinedData.rating,
      latestRating: combinedData.latest_rating
    });

    return combinedData;
  } catch (error) {
    console.error('❌ Error in fetchReviewWithSummary:', error);
    return null;
  }
};

// Update an existing review
export const updateReview = async (reviewId: string, updates: {
  title?: string;
  subtitle?: string;
  venue?: string;
  description?: string;
  rating?: number;
  image_url?: string;
  media?: any;
  category?: string;
  visibility?: 'public' | 'private';
  entity_id?: string;
  experience_date?: string;
  metadata?: any;
}): Promise<Review> => {
  try {
    // Phase 2.4 — client-side guard for linked updates.
    if (updates.entity_id === '') {
      throw new Error('A review may not be unlinked from its subject.');
    }
    if (updates.entity_id && !updates.category) {
      throw new Error('Category is required when a subject is linked.');
    }

    const { data, error } = await supabase
      .from('reviews')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', reviewId)
      .select()
      .single();

    if (error) {
      console.error('Error updating review:', error);
      throw error;
    }

    notifyReviewsChanged();
    return { ...data, visibility: parseContentVisibility(data.visibility) };
  } catch (error) {
    console.error('Error in updateReview:', error);
    throw error;
  }
};

// Delete a review
export const deleteReview = async (reviewId: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', reviewId);

    if (error) {
      console.error('Error deleting review:', error);
      return false;
    }

    notifyReviewsChanged();
    return true;
  } catch (error) {
    console.error('Error in deleteReview:', error);
    return false;
  }
};

// Update review status (for admin actions)
export const updateReviewStatus = async (reviewId: string, status: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('reviews')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', reviewId);

    if (error) {
      console.error('Error updating review status:', error);
      return false;
    }

    notifyReviewsChanged();
    return true;
  } catch (error) {
    console.error('Error in updateReviewStatus:', error);
    return false;
  }
};

// Fetch user reviews with enhanced unified profile service
export const fetchUserReviews = async (currentUserId: string | null, profileUserId: string): Promise<Review[]> => {
  try {
    // Phase 11.4: complete paged retrieval; incompleteness throws below.
    const reviews = await fetchAllRowsPaged<any>((from, to) =>
      supabase
        .from('reviews')
        .select('*, latest_rating', { count: 'exact' })
        .eq('user_id', profileUserId)
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to) as any
    );

    if (!reviews?.length) return [];

    // Attach profiles using enhanced unified service
    const reviewsWithProfiles = await attachProfilesToEntities(reviews);

    const reviewIds = reviews.map(r => r.id);
    const subjectOutcome = await loadReviewSubjectEntities(reviews);
    const entities = subjectOutcome.attempted && !subjectOutcome.failed && 'rows' in subjectOutcome ? subjectOutcome.rows : [];

    // Public aggregates are readable for guests; viewer selection is auth-only.
    const [{ publicState: helpful, ownerState }, activity] = await Promise.all([
      fetchReviewHelpfulEnrichment(reviews, currentUserId),
      fetchReviewActivity(reviews, currentUserId === profileUserId ? currentUserId : null),
    ]);

    // Map reviews with interaction data and proper typing
    return reviewsWithProfiles.map(review => {
      const entity = entities.find(e => e.id === review.entity_id);

      return {
        ...review,
        visibility: parseContentVisibility(review.visibility),
        latest_activity_at: activity.get(review.id) || review.created_at,
        ownerHelpful: ownerState.get(review.id),
        user: {
          username: review.user.username,
          avatar_url: review.user.avatar_url,
          displayName: review.user.displayName
        },
        entity: entity ? {
          id: entity.id,
          name: entity.name,
          type: entity.type,
          image_url: entity.image_url
        } : undefined,
        subjectRelation: resolveSubjectRelation(review.entity_id, subjectOutcome),
        comment_count: 0,
        isLiked: !!helpful.get(review.id)?.isLiked,
        likes: helpful.get(review.id)?.count ?? 0
      };
    });

  } catch (error) {
    console.error('Error in fetchUserReviews:', error);
    // Phase 11.4: surface failures; an empty list would misstate completeness.
    throw error;
  }
};

// Fetch reviews that are marked as recommendations (4+ stars) - Using enhanced unified service
export const fetchUserRecommendations = async (currentUserId: string | null, profileUserId: string): Promise<Review[]> => {
  try {
    // First, get the reviews with latest_rating
    const { data: reviews, error: reviewsError } = await supabase
      .from('reviews')
      .select('*, latest_rating')
      .eq('user_id', profileUserId)
      .eq('status', 'published')
      .eq('is_recommended', true)
      .order('created_at', { ascending: false });

    if (reviewsError) {
      console.error('Error fetching recommendations:', reviewsError);
      return [];
    }

    if (!reviews?.length) return [];

    // Attach profiles using enhanced unified service
    const reviewsWithProfiles = await attachProfilesToEntities(reviews);

    const reviewIds = reviews.map(r => r.id);
    const subjectOutcome = await loadReviewSubjectEntities(reviews);
    const entities = subjectOutcome.attempted && !subjectOutcome.failed && 'rows' in subjectOutcome ? subjectOutcome.rows : [];

    // Get interaction data if user is logged in
    let likeData = [];
    let likeCounts = [];

    if (currentUserId) {
      const [likesResponse, likeCountsResponse] = await Promise.all([
        supabase.rpc('get_user_review_likes', { 
          p_review_ids: reviewIds, 
          p_user_id: currentUserId 
        }),
        supabase.rpc('get_review_likes_batch', { 
          p_review_ids: reviewIds 
        })
      ]);

      likeData = likesResponse.data || [];
      likeCounts = likeCountsResponse.data || [];
    }

    // Map reviews with interaction data and proper typing
    return reviewsWithProfiles.map(review => {
      const entity = entities.find(e => e.id === review.entity_id);

      return {
        ...review,
        visibility: parseContentVisibility(review.visibility),
        user: {
          username: review.user.username,
          avatar_url: review.user.avatar_url,
          displayName: review.user.displayName
        },
        entity: entity ? {
          id: entity.id,
          name: entity.name,
          type: entity.type,
          image_url: entity.image_url,
          slug: entity.slug ?? null,
          is_deleted: entity.is_deleted ?? false
        } : undefined,
        subjectRelation: resolveSubjectRelation(review.entity_id, subjectOutcome),
        comment_count: 0,
        isLiked: likeData.some(like => like.review_id === review.id),
        likes: likeCounts.find(count => count.review_id === review.id)?.like_count || 0
      };
    });

  } catch (error) {
    console.error('Error in fetchUserRecommendations:', error);
    return [];
  }
};

// Fetch review timeline updates
export const fetchReviewUpdates = async (reviewId: string): Promise<ReviewUpdate[]> => {
  try {
    // First get the review updates
    const { data: updates, error: updatesError } = await supabase
      .from('review_updates')
      .select('*')
      .eq('review_id', reviewId)
      .order('created_at', { ascending: false });

    if (updatesError) {
      console.error('Error fetching review updates:', updatesError);
      return [];
    }

    if (!updates?.length) return [];

    // Attach profiles using enhanced unified service
    const updatesWithProfiles = await attachProfilesToEntities(updates);

    // Map updates with their corresponding profiles
    return updatesWithProfiles.map(update => ({
      ...update,
      profiles: {
        username: update.user.displayName,
        avatar_url: update.user.avatar_url
      }
    }));

  } catch (error) {
    console.error('Error in fetchReviewUpdates:', error);
    return [];
  }
};

export const addReviewUpdate = async (reviewId: string, userId: string, rating: number | null, comment: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('review_updates')
      .insert({
        review_id: reviewId,
        user_id: userId,
        rating: rating,
        comment: comment
      });

    if (error) {
      console.error('Error adding review update:', error);
      return false;
    }

    notifyReviewsChanged();
    return true;
  } catch (error) {
    console.error('Error in addReviewUpdate:', error);
    return false;
  }
};

export { toggleReviewLike, fetchReviewHelpfulState } from './review/interactions';
export type { ToggleReviewLikeResult, ReviewHelpfulState } from './review/interactions';


