import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ReviewCard from '@/components/ReviewCard';
import { ReviewWithUser } from '@/types/entities';
import { TimelineReviewCard } from './TimelineReviewCard';
import {
  PrivateReviewBanner, OwnerPublicBanner, reviewCardSurfaceClasses,
} from './PrivateReviewBanner';

interface OwnerReviewSlotProps {
  review: ReviewWithUser;
  isPrivate: boolean;
  onHelpfulClick?: (reviewId: string) => void;
  onTimelineClick: (review: ReviewWithUser) => void;
  onDeleted: (reviewId: string) => void;
}

/**
 * The signed-in author's own review, pinned above the community list.
 * The card stays mounted while collapsed (hidden + inert) so loaded Timeline
 * data survives and expanding is instant; only its media players unmount
 * (mediaSuspended) so playback stops. The parent keys this slot by
 * entity + viewer to reset on navigation/account change.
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

  // inert is applied as an attribute so React versions without the typed prop still pass it through.
  const inertProps = collapsed ? ({ inert: '' } as Record<string, string>) : {};

  return (
    <div data-testid="pinned-owner-review" data-collapsed={collapsed ? 'true' : 'false'}>
      {collapsed && (
        <div className={`${reviewCardSurfaceClasses({ hasTimeline: !!review.has_timeline, isPrivateReview: isPrivate, isOwnerPublicReview: !isPrivate })} rounded-lg px-4 py-2`}>
          {isPrivate
            ? <PrivateReviewBanner action={toggle} className="" />
            : <OwnerPublicBanner action={toggle} className="" />}
        </div>
      )}
      <div
        id={contentId}
        hidden={collapsed}
        {...inertProps}
        className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150"
      >
        {review.has_timeline ? (
          <TimelineReviewCard
            review={review}
            onTimelineClick={onTimelineClick}
            onDeleted={() => onDeleted(review.id)}
            isCircleReview={false}
            isPrivateReview={isPrivate}
            isOwnerPublicReview={!isPrivate}
            bannerAction={collapsed ? undefined : toggle}
            mediaSuspended={collapsed}
          />
        ) : (
          <ReviewCard
            review={review}
            isPrivateReview={isPrivate}
            isOwnerPublicReview={!isPrivate}
            bannerAction={collapsed ? undefined : toggle}
            onHelpfulClick={onHelpfulClick}
            onTimelineClick={onTimelineClick}
            onDeleted={onDeleted}
            mediaSuspended={collapsed}
          />
        )}
      </div>
    </div>
  );
};
