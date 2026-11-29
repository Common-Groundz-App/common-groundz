
/**
 * Unified entity types with proper profile integration
 */

import { WithUserProfile, InteractionData, EntityReference, CommentMetadata, Timestamps, Visibility, MediaItem } from './common';
import { Entity, RecommendationCategory } from '@/services/recommendation/types';
import type { SubjectRelation } from '@/services/reviewSubjectRelation';

// Base recommendation with user profile
export interface RecommendationWithUser extends WithUserProfile, InteractionData, Timestamps {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  image_url?: string;
  category: RecommendationCategory;
  rating: number;
  venue?: string;
  entity_id?: string;
  entity?: Entity;
  visibility: Visibility;
  is_certified: boolean;
  view_count: number;
  comment_count: number;
  media?: MediaItem[];
}

// Base review with user profile
export interface ReviewWithUser extends WithUserProfile, InteractionData, Timestamps {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  image_url?: string;
  /** Raw review metadata (e.g. `contains_spoilers`). */
  metadata?: unknown;
  category: string;
  rating: number;
  venue?: string;
  entity_id?: string;
  entity?: Entity;
  visibility: Visibility;
  status: 'published' | 'draft' | 'deleted';
  experience_date?: string;
  has_timeline: boolean;
  timeline_count: number;
  trust_score: number;
  is_recommended: boolean;
  is_verified?: boolean;
  latest_rating?: number;
  /** Latest eligible published activity, loaded before Most Helpful sorting. */
  latest_activity_at?: string;
  ownerHelpful?: import('@/services/review/ownerHelpful').OwnerHelpfulCount;
  media?: MediaItem[];
  ai_summary?: string;
  /** Phase 2.5A — how the subject relation was resolved (see reviewSubjectRelation). */
  subjectRelation?: SubjectRelation;
}

// Base comment with user profile
export interface CommentWithUser extends WithUserProfile, CommentMetadata {
  // Specific fields for different comment types
  post_id?: string;
  review_id?: string;
}

// Base post with user profile  
export interface PostWithUser extends WithUserProfile, InteractionData, Timestamps {
  id: string;
  title?: string;
  content?: string;
  post_type: 'experience' | 'review' | 'recommendation' | 'comparison' | 'question' | 'tip';
  visibility: Visibility;
  view_count: number;
  comment_count: number;
  tagged_entities?: EntityReference[];
  media?: MediaItem[];
  status: 'draft' | 'published' | 'failed';
  tags?: string[];
  is_post: boolean; // Helper flag for feed differentiation
}

// Feed item union type
export type FeedItemWithUser = RecommendationWithUser | PostWithUser;

// Profile-specific entity lists
export interface UserEntitiesWithProfile {
  recommendations: RecommendationWithUser[];
  reviews: ReviewWithUser[];
  posts: PostWithUser[];
}

// Entity detail page data
export interface EntityDetailData {
  entity: Entity;
  recommendations: RecommendationWithUser[];
  reviews: ReviewWithUser[];
  stats: {
    recommendationCount: number;
    reviewCount: number;
    averageRating: number | null;
  };
}
