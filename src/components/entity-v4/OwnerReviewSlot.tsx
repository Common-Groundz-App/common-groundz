import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ReviewCard from '@/components/ReviewCard';
import { ReviewWithUser } from '@/types/entities';
import { TimelineReviewCard } from './TimelineReviewCard';
import { PrivateReviewBanner, OwnerPublicBanner, PRIVATE_CARD_CLASSES } from './PrivateReviewBanner';

interface OwnerReviewSlotProps {
  review: ReviewWithUser;
  isPrivate: boolean;
  onHelpfulClick?: (reviewId: string) => void;
  onTimelineClick: (review: ReviewWithUser) => void;
  onDeleted: (reviewId: string) => void;
}

/**
 * The signed-in author's own review, pinned above the community list.
 * Collapsed state shows only the identity/privacy banner; the card (and any
 * media inside it) is unmounted so playback stops. State lives here, so the
 * parent keys this slot by entity + viewer to reset on navigation/account change.
 */
export const OwnerReviewSlot: React.FC<OwnerReviewSlotProps> = ({
  review, isPrivate, onHelpfulClick, onTimelineClick, onDeleted,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const contentId = `owner-review-${review.id}`;

  const toggle = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-8 w-8 p-0"
      aria-expanded={!collapsed}
      aria-controls={contentId}
      aria-label={collapsed ? 'Expand your review' : 'Collapse your review'}
      onClick={(e) => { e.stopPropagation(); setCollapsed(c => !c); }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {collapsed ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronUp className="h-4 w-4" aria-hidden="true" />}
    </Button>
  );

  if (collapsed) {
    return (
      <div
        data-testid="pinned-owner-review"
        data-collapsed="true"
        className={`${isPrivate ? PRIVATE_CARD_CLASSES : 'bg-white border'} rounded-lg px-4 py-2`}
      >
        {isPrivate
          ? <PrivateReviewBanner action={toggle} className="" />
          : <OwnerPublicBanner action={toggle} className="" />}
      </div>
    );
  }

  return (
    <div data-testid="pinned-owner-review" data-collapsed="false" id={contentId} className="space-y-2">
      {review.has_timeline ? (
        <TimelineReviewCard
          review={review}
          onTimelineClick={onTimelineClick}
          onDeleted={() => onDeleted(review.id)}
          isCircleReview={false}
          isPrivateReview={isPrivate}
          isOwnerPublicReview={!isPrivate}
          bannerAction={toggle}
        />
      ) : (
        <ReviewCard
          review={review}
          isPrivateReview={isPrivate}
          isOwnerPublicReview={!isPrivate}
          bannerAction={toggle}
          onHelpfulClick={onHelpfulClick}
          onTimelineClick={onTimelineClick}
          onDeleted={onDeleted}
        />
      )}
    </div>
  );
};
