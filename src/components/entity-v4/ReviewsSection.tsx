import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { trackGuestEvent } from '@/utils/guestConversionTracker';
import { MessageCircle, Camera, Eye, Star, Users, Search, ChevronDown, X, Lock } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { RatingRingIcon } from "@/components/ui/rating-ring-icon";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import ReviewCard from "@/components/ReviewCard";
import { ReviewWithUser } from '@/types/entities';
import { 
  filterReviews, 
  type ReviewSortKey,
  getTimelineReviews
} from '@/utils/reviewDataUtils';
import { TimelineReviewCard } from './TimelineReviewCard';
import { ReviewTimelineViewer } from '@/components/profile/reviews/ReviewTimelineViewer';
import { NetworkRecommendations } from './NetworkRecommendations';
import { useAuth } from '@/contexts/AuthContext';
import { useCircleReviews } from '@/hooks/useCircleReviews';
import { SiblingCarousel } from '@/components/entity/SiblingCarousel';
import { Entity } from '@/services/recommendation/types';
import { useStableReviewOrder } from '@/hooks/reviews/use-stable-review-order';
import { ShowMoreReviews } from '@/components/reviews/ShowMoreReviews';
import { OwnerReviewSlot } from './OwnerReviewSlot';

const DEFAULT_REGULAR_VISIBLE = 3;
const HELPFUL_INITIAL_VISIBLE = 5;
const HELPFUL_PAGE_STEP = 5;

interface ReviewsSectionProps {
  reviews: ReviewWithUser[];
  /** Signed-in author's private review; pinned first, never counted. */
  ownerPrivateReview?: ReviewWithUser | null;
  entityName: string;
  entityId: string;
  onHelpfulClick?: (reviewId: string) => void;
  onQuestionClick?: () => void;
  siblings?: Entity[];
  parentEntity?: Entity | null;
  isLoadingSiblings?: boolean;
  onViewSibling?: (sibling: Entity) => void;
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({ 
  reviews = [], 
  ownerPrivateReview = null,
  entityName = '',
  entityId = '',
  onHelpfulClick,
  onQuestionClick,
  siblings = [],
  parentEntity,
  isLoadingSiblings = false,
  onViewSibling
}) => {
  const { user, isLoading: authLoading } = useAuth();
  const { circleReviews, circleUserIds, isLoading: circleLoading } = useCircleReviews(entityId);
  const location = useLocation();
  const hasTrackedNetworkTeaser = useRef(false);

  const isAuthenticated = !!user && !authLoading;

  // Track network recommendations teaser impression for guests
  useEffect(() => {
    if (!isAuthenticated && !hasTrackedNetworkTeaser.current) {
      trackGuestEvent('guest_saw_network_reco_teaser', { entityId, surface: 'network_reco_teaser' });
      hasTrackedNetworkTeaser.current = true;
    }
  }, [isAuthenticated, entityId]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<ReviewSortKey>('mostRecent');
  const [activeFilters, setActiveFilters] = useState({
    verified: false,
    starRating: null as number | null,
    starFilter: 'range' as 'exact' | 'range',
    networkOnly: false,
    hasTimeline: false,
    hasMedia: false
  });
  const [selectedTimelineReview, setSelectedTimelineReview] = useState<ReviewWithUser | null>(null);
  const [isTimelineViewerOpen, setIsTimelineViewerOpen] = useState(false);
  // Reviews deleted in this session are hidden at once; the refetch reconciles.
  const [hiddenReviewIds, setHiddenReviewIds] = useState<Set<string>>(new Set());
  const handleReviewDeleted = (reviewId: string) => {
    setHiddenReviewIds(prev => new Set(prev).add(reviewId));
    if (selectedTimelineReview?.id === reviewId) {
      setIsTimelineViewerOpen(false);
      setSelectedTimelineReview(null);
    }
  };
  const allVisibleReviews = reviews.filter(r => !hiddenReviewIds.has(r.id));
  const pinnedPrivate =
    ownerPrivateReview && user && ownerPrivateReview.user_id === user.id && !hiddenReviewIds.has(ownerPrivateReview.id)
      ? ownerPrivateReview
      : null;
  // Switching to Public is refused for reviews carrying a video.
  // The author's own Public review is pinned too (only when no private one is
  // pinned) and removed from the community list, so filters/sorts apply to
  // others only. Aggregates elsewhere still count it.
  const pinnedPublic = !pinnedPrivate && user && !authLoading
    ? allVisibleReviews.find(r => r.user_id === user.id && r.visibility === 'public') ?? null
    : null;
  const pinnedOwner = pinnedPrivate ?? pinnedPublic;
  const visibleReviews = pinnedPublic
    ? allVisibleReviews.filter(r => r.id !== pinnedPublic.id)
    : allVisibleReviews;
  const pinnedCanGoPublic = !!pinnedPrivate && !(pinnedPrivate.media || []).some(m => m?.type === 'video');

  const hasCircleData = isAuthenticated && !circleLoading && circleUserIds.length > 0;

  const filteredReviews = filterReviews(visibleReviews, {
    search: searchQuery || undefined,
    verified: activeFilters.verified || undefined,
    rating: activeFilters.starRating || undefined,
    starFilter: activeFilters.starFilter,
    networkOnly: activeFilters.networkOnly || undefined,
    hasTimeline: activeFilters.hasTimeline || undefined,
    hasMedia: activeFilters.hasMedia || undefined,
    sortBy: sortBy
  }, circleUserIds);

  // Phase 11.4 — Most Helpful: positions stay stable while voting; the
  // ranking is recomputed on sort/filter/search change or fresh navigation.
  const isMostHelpful = sortBy === 'mostHelpful';
  const orderResetKey = JSON.stringify([entityId, sortBy, activeFilters, searchQuery, hasCircleData]);
  const stableReviews = useStableReviewOrder(filteredReviews, orderResetKey, isMostHelpful);
  const helpfulCircleGroup = isMostHelpful && hasCircleData
    ? stableReviews.filter(r => circleUserIds.includes(r.user_id)) : [];
  const helpfulCommunityGroup = isMostHelpful
    ? stableReviews.filter(r => !(hasCircleData && circleUserIds.includes(r.user_id))) : [];
  const [expanded, setExpanded] = useState({ key: orderResetKey, circle: 0, community: 0 });
  useEffect(() => {
    setExpanded({ key: orderResetKey, circle: 0, community: 0 });
  }, [orderResetKey]);
  const expansion = expanded.key === orderResetKey ? expanded : { key: orderResetKey, circle: 0, community: 0 };
  const showMore = (group: 'circle' | 'community') =>
    setExpanded({ ...expansion, [group]: expansion[group] + 1 });
  const circleLimit = HELPFUL_INITIAL_VISIBLE + expansion.circle * HELPFUL_PAGE_STEP;
  const communityLimit = HELPFUL_INITIAL_VISIBLE + expansion.community * HELPFUL_PAGE_STEP;

  const bypassPrioritySystem = sortBy === 'highestRated' || sortBy === 'lowestRated';
  
  const timelineReviews = getTimelineReviews(filteredReviews);
  const allCircleReviews = hasCircleData ? 
    filteredReviews.filter(review => circleUserIds.includes(review.user_id)) : [];
  
  let hybridReviews: ReviewWithUser[] = [];
  let circleOnlyReviews: ReviewWithUser[] = [];
  let timelineOnlyReviews: ReviewWithUser[] = [];
  let regularReviews: ReviewWithUser[] = [];
  let displayReviews: ReviewWithUser[];
  
  if (bypassPrioritySystem) {
    displayReviews = filteredReviews;
    
    hybridReviews = timelineReviews.filter(review => 
      allCircleReviews.some(cr => cr.id === review.id)
    );
    
    circleOnlyReviews = allCircleReviews.filter(review => 
      !timelineReviews.some(tr => tr.id === review.id)
    );
    
    timelineOnlyReviews = timelineReviews.filter(review => 
      !allCircleReviews.some(cr => cr.id === review.id)
    );
    
    const hybridReviewIds = new Set(hybridReviews.map(r => r.id));
    const circleOnlyReviewIds = new Set(circleOnlyReviews.map(r => r.id));
    const timelineOnlyReviewIds = new Set(timelineOnlyReviews.map(r => r.id));
    
    regularReviews = filteredReviews.filter(review => 
      !hybridReviewIds.has(review.id) && 
      !circleOnlyReviewIds.has(review.id) && 
      !timelineOnlyReviewIds.has(review.id)
    );
  } else {
    hybridReviews = timelineReviews.filter(review => 
      allCircleReviews.some(cr => cr.id === review.id)
    );
    
    circleOnlyReviews = allCircleReviews.filter(review => 
      !timelineReviews.some(tr => tr.id === review.id)
    );
    
    timelineOnlyReviews = timelineReviews.filter(review => 
      !allCircleReviews.some(cr => cr.id === review.id)
    );
    
    const hybridReviewIds = new Set(hybridReviews.map(r => r.id));
    const circleOnlyReviewIds = new Set(circleOnlyReviews.map(r => r.id));
    const timelineOnlyReviewIds = new Set(timelineOnlyReviews.map(r => r.id));
    
    regularReviews = filteredReviews.filter(review => 
      !hybridReviewIds.has(review.id) && 
      !circleOnlyReviewIds.has(review.id) && 
      !timelineOnlyReviewIds.has(review.id)
    );
    
    displayReviews = [...hybridReviews, ...circleOnlyReviews, ...timelineOnlyReviews, ...regularReviews];
  }

  // Default layout keeps its first 3 regular cards; Show More reveals the rest.
  const regularLimit = DEFAULT_REGULAR_VISIBLE + expansion.community * HELPFUL_PAGE_STEP;
  const displayRegularReviews = regularReviews.slice(0, regularLimit);
  const hiddenRegularCount = Math.max(0, regularReviews.length - displayRegularReviews.length);

  const emptyState = (
              <div className="text-center py-8">
                {visibleReviews.length === 0 && pinnedPublic ? (
                  <>
                    <h4 className="text-base font-semibold text-foreground">No other reviews yet</h4>
                    <p className="text-sm text-muted-foreground mt-1">Yours is the first review here.</p>
                  </>
                ) : visibleReviews.length === 0 && pinnedPrivate ? (
                  <>
                    <h4 className="text-base font-semibold text-foreground">No public reviews yet</h4>
                    {pinnedCanGoPublic && (
                      <p className="text-sm text-muted-foreground mt-1">Your review is private. Only you can see it.</p>
                    )}
                  </>
                ) : visibleReviews.length === 0 ? (
                  <>
                    <h4 className="text-base font-semibold text-foreground">No reviews yet</h4>
                    <p className="text-sm text-muted-foreground mt-1">Be the first to share your experience!</p>
                  </>
                ) : (
                  <>
                    <h4 className="text-base font-semibold text-foreground">No matching reviews</h4>
                    <p className="text-sm text-muted-foreground mt-1">Try adjusting your filters to find what you're looking for.</p>
                  </>
                )}
              </div>
  );

  // Most Helpful: Standard and Timeline reviews share one ranking per group;
  // the card format follows the review, never its position.
  const renderHelpfulCard = (review: ReviewWithUser, inCircle: boolean) => {
    if (review.has_timeline && (review.timeline_count || 0) > 0) {
      return (
        <TimelineReviewCard
          key={review.id}
          review={review}
          onTimelineClick={handleTimelineClick}
          onDeleted={() => handleReviewDeleted(review.id)}
          isCircleReview={inCircle}
          circleUserName={review.user.displayName || review.user.username}
        />
      );
    }
    const card = (
      <ReviewCard
        key={inCircle ? undefined : review.id}
        review={review}
        onHelpfulClick={onHelpfulClick}
        onTimelineClick={handleTimelineClick}
        onDeleted={handleReviewDeleted}
      />
    );
    if (!inCircle) return card;
    return (
      <Card key={review.id} className="border-2 border-blue-200 bg-blue-50/30">
        <CardContent className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Badge className="bg-blue-600 text-white">
              <Users className="w-3 h-3 mr-1" />
              From Your Circle
            </Badge>
            <Eye className="w-4 h-4 text-blue-600" />
            <span className="text-sm text-blue-600 font-medium">
              {review.user.displayName || review.user.username || 'Someone'} you follow reviewed this
            </span>
          </div>
          {card}
        </CardContent>
      </Card>
    );
  };

  const toggleFilter = (filter: keyof typeof activeFilters) => {
    if (filter === 'starRating') return;
    setActiveFilters(prev => ({
      ...prev,
      [filter]: !prev[filter]
    }));
  };

  const setStarRating = (rating: number | null, filterType: 'exact' | 'range' = 'range') => {
    setActiveFilters(prev => ({
      ...prev,
      starRating: rating,
      starFilter: filterType
    }));
  };

  const handleTimelineClick = (review: ReviewWithUser) => {
    setSelectedTimelineReview(review);
    setIsTimelineViewerOpen(true);
  };

  const handleTimelineViewerClose = () => {
    setIsTimelineViewerOpen(false);
    setSelectedTimelineReview(null);
  };

  const getSortButtonText = () => {
    switch(sortBy) {
      case 'mostRecent': return 'Most Recent';
      case 'highestRated': return 'Highest Rated';
      case 'lowestRated': return 'Lowest Rated';
      case 'mostHelpful': return 'Most Helpful';
      default: return 'Sort';
    }
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (activeFilters.verified) count++;
    if (activeFilters.starRating !== null) count++;
    if (activeFilters.networkOnly) count++;
    if (activeFilters.hasTimeline) count++;
    if (activeFilters.hasMedia) count++;
    return count;
  };

  const getFilterButtonText = () => {
    const count = getActiveFiltersCount();
    if (count === 0) return 'Filter';
    return `Filter (${count})`;
  };

  const hasActiveFilters = () => {
    return getActiveFiltersCount() > 0 || searchQuery.trim() !== '';
  };

  const clearAllFilters = () => {
    setActiveFilters({
      verified: false,
      starRating: null,
      starFilter: 'range',
      networkOnly: false,
      hasTimeline: false,
      hasMedia: false
    });
    setSearchQuery('');
    setSortBy('mostRecent');
  };

  const getTotalResultsCount = () => {
    return displayReviews.length;
  };

  return (
    <>
      <Card className="mb-8 bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200">
        <CardContent className="p-6 relative">
          <Badge 
            className="absolute top-0 right-0 -mt-2 -mr-2 bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-xs font-medium px-2 py-0.5 rounded-full shadow-sm border-0 hover:from-blue-600 hover:to-cyan-600"
          >
            Coming Soon
          </Badge>
          <div className="flex items-center gap-4">
            <MessageCircle className="w-8 h-8 text-blue-600" />
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 mb-1">Ask the Community</h3>
              <p className="text-sm text-gray-600">Get answers from people who have used {entityName} products</p>
            </div>
            <Button 
              variant="outline" 
              className="border-blue-300 text-blue-700 hover:bg-blue-50"
              onClick={onQuestionClick}
            >
              Ask Question
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="mb-8" data-section="reviews">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900" id="reviews-section">Reviews & Social Proof</h2>
        </div>

        <div className="space-y-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input 
                  type="text" 
                  placeholder="Search reviews..." 
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            
            <div className="flex gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="text-sm font-medium">
                    {getSortButtonText()}
                    <ChevronDown className="w-4 h-4 ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-background border shadow-lg z-50 min-w-[160px]">
                  <DropdownMenuItem 
                    onClick={() => setSortBy('mostRecent')}
                    className={sortBy === 'mostRecent' ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {sortBy === 'mostRecent' && <span className="mr-2">✓</span>}
                    Most Recent
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => setSortBy('highestRated')}
                    className={sortBy === 'highestRated' ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {sortBy === 'highestRated' && <span className="mr-2">✓</span>}
                    Highest Rated
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => setSortBy('lowestRated')}
                    className={sortBy === 'lowestRated' ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {sortBy === 'lowestRated' && <span className="mr-2">✓</span>}
                    Lowest Rated
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => setSortBy('mostHelpful')}
                    className={sortBy === 'mostHelpful' ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {sortBy === 'mostHelpful' && <span className="mr-2">✓</span>}
                    Most Helpful
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className={`text-sm font-medium ${getActiveFiltersCount() > 0 ? 'bg-blue-50 text-blue-700 border-blue-300' : ''}`}>
                    {getFilterButtonText()}
                    <ChevronDown className="w-4 h-4 ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-background border shadow-lg z-50 min-w-[200px]">
                  <DropdownMenuItem 
                    onClick={() => toggleFilter('verified')}
                    className={activeFilters.verified ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {activeFilters.verified && <span className="mr-2">✓</span>}
                    Verified Only
                  </DropdownMenuItem>
                  
                  <DropdownMenuSeparator />
                  
                  <DropdownMenuItem 
                    onClick={() => setStarRating(5, 'exact')}
                    className={activeFilters.starRating === 5 && activeFilters.starFilter === 'exact' ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {activeFilters.starRating === 5 && activeFilters.starFilter === 'exact' && <span className="mr-2">✓</span>}
                    <RatingRingIcon rating={5} size={12} className="mr-1" />
                    5 Rings
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => setStarRating(4, 'range')}
                    className={activeFilters.starRating === 4 && activeFilters.starFilter === 'range' ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {activeFilters.starRating === 4 && activeFilters.starFilter === 'range' && <span className="mr-2">✓</span>}
                    <RatingRingIcon rating={4} size={12} className="mr-1" />
                    4+ Rings
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => setStarRating(3, 'range')}
                    className={activeFilters.starRating === 3 && activeFilters.starFilter === 'range' ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {activeFilters.starRating === 3 && activeFilters.starFilter === 'range' && <span className="mr-2">✓</span>}
                    <RatingRingIcon rating={3} size={12} className="mr-1" />
                    3+ Rings
                  </DropdownMenuItem>
                  <DropdownMenuItem 
                    onClick={() => setStarRating(1, 'exact')}
                    className={activeFilters.starRating === 1 && activeFilters.starFilter === 'exact' ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {activeFilters.starRating === 1 && activeFilters.starFilter === 'exact' && <span className="mr-2">✓</span>}
                    <RatingRingIcon rating={1} size={12} className="mr-1" />
                    1 Ring
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />

                  <DropdownMenuItem 
                    onClick={() => toggleFilter('hasTimeline')}
                    className={activeFilters.hasTimeline ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {activeFilters.hasTimeline && <span className="mr-2">✓</span>}
                    Has Timeline Updates
                  </DropdownMenuItem>
                  
                  <DropdownMenuItem 
                    onClick={() => toggleFilter('hasMedia')}
                    className={activeFilters.hasMedia ? "bg-blue-50 text-blue-700" : ""}
                  >
                    {activeFilters.hasMedia && <span className="mr-2">✓</span>}
                    <Camera className="w-3 h-3 mr-1" />
                    Photos & Videos
                  </DropdownMenuItem>

                  {hasCircleData && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem 
                        onClick={() => toggleFilter('networkOnly')}
                        className={activeFilters.networkOnly ? "bg-blue-50 text-blue-700" : ""}
                      >
                        {activeFilters.networkOnly && <span className="mr-2">✓</span>}
                        <Users className="w-3 h-3 mr-1" />
                        My Circle ({circleUserIds.length})
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              {hasActiveFilters() && (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={clearAllFilters}
                  className="text-sm text-gray-600 hover:text-gray-900"
                >
                  <X className="w-4 h-4 mr-1" />
                  Clear
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-sm text-gray-600">
            <span>
              Showing {getTotalResultsCount()} review{getTotalResultsCount() !== 1 ? 's' : ''}
              {(searchQuery || getActiveFiltersCount() > 0) && ' with current filters'}
            </span>
            
            {(searchQuery || getActiveFiltersCount() > 0) && (
              <div className="flex items-center gap-2 flex-wrap">
                {searchQuery && (
                  <Badge variant="secondary" className="text-xs">
                    Search: "{searchQuery}"
                    <button 
                      onClick={() => setSearchQuery('')}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                )}
                {activeFilters.verified && (
                  <Badge variant="secondary" className="text-xs">
                    Verified
                    <button 
                      onClick={() => toggleFilter('verified')}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                )}
                {activeFilters.starRating && (
                  <Badge variant="secondary" className="text-xs">
                    {activeFilters.starFilter === 'exact' ? `${activeFilters.starRating} Rings` : `${activeFilters.starRating}+ Rings`}
                    <button 
                      onClick={() => setStarRating(null)}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                )}
                {activeFilters.hasTimeline && (
                  <Badge variant="secondary" className="text-xs">
                    Timeline Updates
                    <button 
                      onClick={() => toggleFilter('hasTimeline')}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                )}
                {activeFilters.hasMedia && (
                  <Badge variant="secondary" className="text-xs">
                    Photos & Videos
                    <button 
                      onClick={() => toggleFilter('hasMedia')}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                )}
                {activeFilters.networkOnly && (
                  <Badge variant="secondary" className="text-xs">
                    My Circle
                    <button 
                      onClick={() => toggleFilter('networkOnly')}
                      className="ml-1 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {pinnedOwner && user && (
            <div data-testid={pinnedPrivate ? 'pinned-private-review' : 'pinned-public-review'}>
              <OwnerReviewSlot
                key={`${entityId}:${user.id}`}
                review={pinnedOwner}
                isPrivate={!!pinnedPrivate}
                onHelpfulClick={onHelpfulClick}
                onTimelineClick={handleTimelineClick}
                onDeleted={handleReviewDeleted}
              />
            </div>
          )}

          {isMostHelpful ? (
            <>
              {helpfulCircleGroup.length > 0 && (
                <section aria-label="From Your Circle" className="space-y-6">
                  <h4 className="text-sm font-semibold text-foreground">From Your Circle</h4>
                  {helpfulCircleGroup.slice(0, circleLimit).map(review => renderHelpfulCard(review, true))}
                  {helpfulCircleGroup.length > circleLimit && (
                    <ShowMoreReviews remaining={helpfulCircleGroup.length - circleLimit} step={HELPFUL_PAGE_STEP} onShowMore={() => showMore('circle')} />
                  )}
                </section>
              )}
              {helpfulCommunityGroup.length > 0 && (
                <section aria-label="Community Reviews" className="space-y-6">
                  {helpfulCircleGroup.length > 0 && (
                    <h4 className="text-sm font-semibold text-foreground">Community Reviews</h4>
                  )}
                  {helpfulCommunityGroup.slice(0, communityLimit).map(review => renderHelpfulCard(review, false))}
                  {helpfulCommunityGroup.length > communityLimit && (
                    <ShowMoreReviews remaining={helpfulCommunityGroup.length - communityLimit} step={HELPFUL_PAGE_STEP} onShowMore={() => showMore('community')} />
                  )}
                </section>
              )}
              {stableReviews.length === 0 && emptyState}
            </>
          ) : (
            <>
          {hybridReviews.map(review => (
            <TimelineReviewCard
              key={review.id}
              review={review}
              onTimelineClick={handleTimelineClick}
              onDeleted={() => handleReviewDeleted(review.id)}
              isCircleReview={true}
              circleUserName={review.user.displayName || review.user.username}
            />
          ))}

          {circleOnlyReviews.map(review => (
            <Card key={review.id} className="border-2 border-blue-200 bg-blue-50/30">
              <CardContent className="p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Badge className="bg-blue-600 text-white">
                    <Users className="w-3 h-3 mr-1" />
                    From Your Circle
                  </Badge>
                  <Eye className="w-4 h-4 text-blue-600" />
                  <span className="text-sm text-blue-600 font-medium">
                    {review.user.displayName || review.user.username || 'Someone'} you follow reviewed this
                  </span>
                </div>
                <ReviewCard 
                  review={review} 
                  onHelpfulClick={onHelpfulClick}
                  onTimelineClick={handleTimelineClick}
                  onDeleted={handleReviewDeleted}
                />
              </CardContent>
            </Card>
          ))}

          {timelineOnlyReviews.map(review => (
            <TimelineReviewCard
              key={review.id}
              review={review}
              onTimelineClick={handleTimelineClick}
              onDeleted={() => handleReviewDeleted(review.id)}
              isCircleReview={false}
              circleUserName={review.user.displayName || review.user.username}
            />
          ))}

          {displayRegularReviews.length > 0 ? (
            displayRegularReviews.map(review => (
              <ReviewCard 
                key={review.id} 
                review={review} 
                onHelpfulClick={onHelpfulClick}
                onTimelineClick={handleTimelineClick}
                onDeleted={handleReviewDeleted}
              />
            ))
          ) : (
            !hybridReviews.length && !circleOnlyReviews.length && !timelineOnlyReviews.length && emptyState
          )}
              {hiddenRegularCount > 0 && (
                <ShowMoreReviews remaining={hiddenRegularCount} step={HELPFUL_PAGE_STEP} onShowMore={() => showMore('community')} />
              )}
            </>
          )}
        </div>

        {/* Network-Based Recommendations */}
        {isAuthenticated ? (
          <div className="mt-8">
            <NetworkRecommendations 
              entityId={entityId}
              userFollowingIds={circleUserIds}
            />
          </div>
        ) : (
          <Card className="mt-8 border-dashed border-2 border-brand-orange/30 bg-brand-orange/5">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-3">
                <Lock className="w-5 h-5 text-brand-orange" />
                <h3 className="font-semibold text-foreground">Recommended by Your Circle</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                Sign up to discover what people in your circle recommend
              </p>
              <div className="space-y-3 mb-4">
                <Skeleton className="h-12 w-full rounded-lg bg-muted-foreground/10" />
                <Skeleton className="h-12 w-full rounded-lg bg-muted-foreground/10" />
              </div>
              <Link
                to={`/auth?tab=signup&returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`}
                className="inline-flex items-center justify-center rounded-md text-sm font-medium h-10 px-6 bg-brand-orange hover:bg-brand-orange/90 text-white transition-colors"
                onClick={() => trackGuestEvent('guest_clicked_signup_from_entity', { entityId, surface: 'network_reco_teaser' })}
              >
                Sign Up to Unlock
              </Link>
            </CardContent>
          </Card>
        )}

        {/* Meet the Founders */}
        <Card className="mt-8 relative">
          <Badge className="absolute top-3 right-3 bg-gradient-to-r from-blue-500 to-cyan-500 text-white text-xs font-medium rounded-full shadow-sm border-0 hover:from-blue-600 hover:to-cyan-600">
            Coming Soon
          </Badge>
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <img src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&h=80&fit=crop" alt="Founder" className="w-16 h-16 rounded-full object-cover" />
              <div>
                <h3 className="font-semibold text-gray-900">Meet the Founder</h3>
                <p className="text-blue-600 font-medium">Rohit Sharma</p>
                <p className="text-sm text-gray-600">CEO & Co-founder</p>
                <p className="text-sm text-gray-500 mt-1">15+ years in health & wellness industry</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Sibling Products Carousel - Show when entity has parent and siblings */}
        {parentEntity && siblings.length > 0 && onViewSibling && (
          <SiblingCarousel
            siblings={siblings}
            parentName={parentEntity.name}
            onViewSibling={onViewSibling}
          />
        )}
      </div>

      {/* Timeline Viewer Modal */}
      {selectedTimelineReview && (
        <ReviewTimelineViewer
          isOpen={isTimelineViewerOpen}
          onClose={handleTimelineViewerClose}
          reviewId={selectedTimelineReview.id}
          onReviewGone={() => handleReviewDeleted(selectedTimelineReview.id)}
          reviewOwnerId={selectedTimelineReview.user_id}
          reviewTitle={selectedTimelineReview.title}
          initialRating={selectedTimelineReview.rating}
          onTimelineUpdate={() => {
            // Could refresh reviews here if needed
          }}
        />
      )}
    </>
  );
};
