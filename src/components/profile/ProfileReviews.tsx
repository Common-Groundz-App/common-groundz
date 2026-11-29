
import { ReviewHelpfulProvider } from '@/components/reviews/helpful/ReviewHelpfulContext';
import React, { useState, useCallback, useEffect } from 'react';
import EmptyReviews from './reviews/EmptyReviews';
import { useReviews } from '@/hooks/use-reviews';
import ReviewCard from './reviews/ReviewCard';
import ReviewForm from './reviews/ReviewForm';
import ReviewFilters from './reviews/ReviewFilters';
import { useAuth } from '@/contexts/AuthContext';
import { useReviewComposerNavigate } from '@/hooks/useReviewComposerNavigate';
import { resolveReviewDisplayType, displayTypeValue } from './reviews/reviewDisplayType';
import { sortReviews } from '@/utils/reviewDataUtils';
import { useStableReviewOrder } from '@/hooks/reviews/use-stable-review-order';
import { isOwnerHelpfulEligible } from '@/services/review/ownerHelpful';
import { reviewChangeRevision } from '@/services/review/reviewChangeEvents';
import { Button } from '@/components/ui/button';

interface ProfileReviewsProps {
  profileUserId: string;
  isOwnProfile: boolean;
}

const ProfileReviews = ({ profileUserId, isOwnProfile }: ProfileReviewsProps) => {
  const { user, isLoading: authLoading } = useAuth();
  const [isFormOpen, setIsFormOpen] = useState(false);
  // Step 3D — write-review goes through the one routing decision.
  const composer = useReviewComposerNavigate();
  const openWrite = () => composer.open({ kind: 'write' }, () => setIsFormOpen(true));
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'latest' | 'highestRated' | 'mostHelpful'>('latest');
  
  const {
    reviews,
    isLoading,
    isFetching,
    error,
    refreshReviews,
  } = useReviews({ profileUserId });

  // Create a wrapped version of refreshReviews that returns void
  const handleRefreshReviews = useCallback(async () => {
    await refreshReviews();
  }, [refreshReviews]);

  // Phase 2.5A — one resolved display type per row, shared by the filter chips
  // and the card badges. Verified canonical/legacy types only; rows with a
  // failed or unattempted subject lookup keep their stored category. Never
  // invents a type for rows that have none.
  const resolvedReviews = React.useMemo(() => {
    if (!reviews) return [];
    return reviews.filter(r => r.visibility === 'public' || (!authLoading && isOwnProfile && user?.id === r.user_id)).map((review) => ({
      review,
      resolvedType: displayTypeValue(
        resolveReviewDisplayType({
          entityId: review.entity_id,
          category: review.category,
          subjectRelation: review.subjectRelation,
        })
      ),
    }));
  }, [reviews, authLoading, isOwnProfile, user?.id]);

  // Private counts are viewer-owned data, never public Helpful snapshots.
  const incompleteOwnerCounts = isOwnProfile && user?.id === profileUserId && reviews?.some(r =>
    isOwnerHelpfulEligible(r, user.id) && (!r.ownerHelpful || r.ownerHelpful.viewerId !== user.id || r.ownerHelpful.revision !== reviewChangeRevision()));
  const sortedReviews = React.useMemo(() => {
    if (sortBy === 'mostHelpful' && incompleteOwnerCounts) return [];
    const rows = resolvedReviews
      .filter(({ resolvedType }) => !activeFilter || resolvedType === activeFilter)
      .map(({ review }) => review);
    if (sortBy === 'mostHelpful') {
      const owner = isOwnProfile && user?.id === profileUserId;
      return sortReviews(rows.filter(r => r.visibility === 'public' || (owner && isOwnerHelpfulEligible(r, user?.id ?? null)))
        .map(r => r.visibility === 'private' ? { ...r, likes: r.ownerHelpful?.count } : r), 'mostHelpful');
    }
    return sortReviews(rows, sortBy === 'latest' ? 'mostRecent' : 'highestRated');
  }, [resolvedReviews, activeFilter, sortBy, isOwnProfile, user?.id, profileUserId, incompleteOwnerCounts]);
  // Positions stay stable while voting; re-ranked on sort/filter change.
  const filteredReviews = useStableReviewOrder(
    sortedReviews,
    JSON.stringify([profileUserId, user?.id, sortBy, activeFilter]),
    sortBy === 'mostHelpful',
  );

  // Extract unique resolved types for the filter chips
  const categories = React.useMemo(() => {
    return [...new Set(resolvedReviews.map(({ resolvedType }) => resolvedType).filter((t) => !!t))] as string[];
  }, [resolvedReviews]);

  // Reset a stale selection after the resolved set changes (e.g. the review
  // powering a chip was deleted or its subject was unlinked).
  useEffect(() => {
    if (activeFilter && !categories.includes(activeFilter)) {
      setActiveFilter(null);
    }
  }, [categories, activeFilter]);

  const clearFilters = () => {
    setActiveFilter(null);
    setSortBy('latest');
  };

  if (isLoading || (isFetching && sortBy === 'mostHelpful' && incompleteOwnerCounts)) {
    return (
      <div className="space-y-6">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between">
          <div className="h-7 w-32 bg-gray-100 dark:bg-gray-800 animate-pulse rounded"></div>
          <div className="h-10 w-28 bg-gray-100 dark:bg-gray-800 animate-pulse rounded"></div>
        </div>
        
        {/* Content Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div 
              key={i} 
              className="w-full h-60 bg-gradient-to-r from-gray-100 to-gray-50 dark:from-gray-800/50 dark:to-gray-800/30 animate-pulse rounded-xl shadow-sm"
            ></div>
          ))}
        </div>
      </div>
    );
  }

  if (error || (sortBy === 'mostHelpful' && incompleteOwnerCounts)) {
    return (
      <div className="text-center py-8 rounded-xl bg-destructive/5 p-6">
        <p className="text-destructive">Error loading reviews. Please try again.</p>
        <Button variant="outline" onClick={handleRefreshReviews} className="mt-3">Retry</Button>
      </div>
    );
  }

  if (!reviews || reviews.length === 0) {
    return (
      <div className="max-w-3xl mx-auto">
        <EmptyReviews 
          isOwnProfile={isOwnProfile} 
          onCreateReview={openWrite} 
        />
        {isFormOpen && isOwnProfile && (
          <ReviewForm 
            isOpen={isFormOpen} 
            onClose={() => setIsFormOpen(false)} 
            onSubmit={handleRefreshReviews}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 mx-0 my-0">
      <ReviewFilters 
        isOwnProfile={isOwnProfile}
        activeFilter={activeFilter}
        sortBy={sortBy}
        categories={categories}
        onFilterChange={setActiveFilter}
        onSortChange={setSortBy}
        onClearFilters={clearFilters}
        onAddNew={openWrite}
      />
      
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredReviews.map(review => (
          <ReviewCard 
            key={review.id}
            review={review}
            refreshReviews={handleRefreshReviews}
            showTimelineFeatures={isOwnProfile && user?.id === review.user_id}
          />
        ))}
      </div>
      
      {isFormOpen && isOwnProfile && (
        <ReviewForm 
          isOpen={isFormOpen} 
          onClose={() => setIsFormOpen(false)} 
          onSubmit={handleRefreshReviews}
        />
      )}
    </div>
  );
};

const HelpfulProfileReviews = (props: ProfileReviewsProps) => (
  <ReviewHelpfulProvider><ProfileReviews {...props} /></ReviewHelpfulProvider>
);
export default HelpfulProfileReviews;
