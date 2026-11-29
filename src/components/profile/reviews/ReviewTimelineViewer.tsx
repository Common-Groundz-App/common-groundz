/**
 * NOTE: the legacy inline timeline add/edit form in this file is FROZEN —
 * rollback only, do not extend. While the `reviews.composer_page_enabled`
 * switch is ON (the normal state since 3D) the viewer is read-only and
 * Add/Edit open the new page composer. Removal of the inline form is 3E.
 */
import { HelpfulControl } from '@/components/reviews/helpful/HelpfulControl';
import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { useReviewComposerNavigate } from '@/hooks/useReviewComposerNavigate';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Calendar, User, Sparkles, AlertCircle, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ReviewEditTooltipContent } from '@/components/reviews/ReviewEditTooltipContent';
import { DeleteConfirmationDialog } from '@/components/common/ConfirmationDialog';
import {
  canEditTimelineUpdate,
  canEditReview,
  UPDATE_DELETE_DESCRIPTION,
  UPDATE_DELETE_TITLE,
} from '@/utils/reviewEditPolicy';
import { ConnectedRingsRating } from '@/components/ui/connected-rings';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { fetchReviewWithSummary, type Review } from '@/services/reviewService';
import { checkReviewExists } from '@/services/review/core';
import { notifyReviewsChanged, subscribeReviewChanges, reviewChangeRevision } from '@/services/review/reviewChangeEvents';
import {
  addReviewUpdate,
  deleteLatestReviewUpdate,
  editLatestReviewUpdate,
  toTimelineRecommendationValue,
  fetchLatestRecommendationIntent,
  fetchReviewUpdates,
  type WouldRecommendValue,
} from '@/services/review/timeline';
import { ReviewUpdate } from '@/services/review/types';
import { formatRelativeDate } from '@/utils/dateUtils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { AISummaryCard } from '@/components/ui/ai-summary-card';
import { getSentimentColor } from '@/utils/ratingColorUtils';
import { getInitialsFromName } from '@/utils/profileUtils';
import { YelpStyleMediaPreview } from '@/components/media/YelpStyleMediaPreview';
import { SpoilerBarrier } from '@/components/reviews/SpoilerBarrier';
import { hasSpoilerFlag } from '@/utils/spoilers';
import { ReviewMediaBlock } from '@/components/media/ReviewMediaBlock';
import { LightboxPreview } from '@/components/media/LightboxPreview';
import { MediaUploader } from '@/components/media/MediaUploader';
import { CompactMediaGrid } from '@/components/media/CompactMediaGrid';
import { MediaItem } from '@/types/media';
import UsernameLink from '@/components/common/UsernameLink';
import ChoiceChips from './questionnaire/ChoiceChips';
import ReviewQuestionnaireDetails from './questionnaire/ReviewQuestionnaireDetails';
import { resolveReviewReaderDetails } from './questionnaire/readerDetails';
import {
  BASED_ON_RATING_EVENT_LABEL,
  BASE_ON_RATING_ACTION_LABEL,
  getRecommendationSourceCopy,
  getTimelineEntryRecommendationCopy,
  RECOMMENDATION_INTENT_OPTIONS,
  resolveRecommendationForReview,
  type RecommendationIntent,
} from '@/services/review/recommendationResolver';

interface ReviewTimelineViewerProps {
  isOpen: boolean;
  onClose: () => void;
  reviewId: string;
  reviewOwnerId: string;
  reviewTitle: string;
  initialRating: number;
  onTimelineUpdate?: () => void;
  /** Called when the review is confirmed deleted (window closes itself). */
  onReviewGone?: () => void;
}

export const ReviewTimelineViewer = ({
  isOpen,
  onClose,
  reviewId,
  reviewOwnerId,
  reviewTitle,
  initialRating,
  onTimelineUpdate,
  onReviewGone
}: ReviewTimelineViewerProps) => {
  const { user, isLoading: authLoading } = useAuth();
  const reviewRevision = useSyncExternalStore(subscribeReviewChanges, reviewChangeRevision);
  const { toast } = useToast();
  const [timelineUpdates, setTimelineUpdates] = useState<ReviewUpdate[]>([]);
  const [reviewData, setReviewData] = useState<Review | null>(null);
  const [loadedScope, setLoadedScope] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isAddingUpdate, setIsAddingUpdate] = useState(false);
  const [newRating, setNewRating] = useState<number | null>(null);
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem[]>([]);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
  const [lightboxMedia, setLightboxMedia] = useState<MediaItem[]>([]);
  // Phase 3C — recommendation intent captured with the timeline update
  const [wouldRecommend, setWouldRecommend] = useState<RecommendationIntent | null>(null);
  const [baseOnRating, setBaseOnRating] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);
  const [editingUpdateId, setEditingUpdateId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // Guards the initial review + AI summary only; Timeline Updates are not flagged yet.
  const [spoilerRevealed, setSpoilerRevealed] = useState(false);
  useEffect(() => { setSpoilerRevealed(false); }, [reviewId]);
  const initialSpoilerHidden = hasSpoilerFlag(reviewData?.metadata) && !spoilerRevealed;

  const MAX_MEDIA_COUNT = 4;

  const isOwner = user?.id === reviewOwnerId;
  // Reader requests belong to one opening/review/session, never a later modal.
  const readerScope = `${isOpen}:${reviewId}:${user?.id ?? 'guest'}:${authLoading}:${reviewRevision}`;
  const readerEpoch = useRef({ scope: readerScope, generation: 0 });
  if (readerEpoch.current.scope !== readerScope) {
    readerEpoch.current = { scope: readerScope, generation: readerEpoch.current.generation + 1 };
  }
  // Step 3D — with the switch on, Add/Edit open the page (viewer is read-only);
  // switch off keeps the inline form exactly as before.
  const composer = useReviewComposerNavigate();

  useEffect(() => {
    if (isOpen && !authLoading) {
      loadTimelineData();
      loadLatestIntent();
    }
  }, [isOpen, reviewId, user?.id, authLoading, reviewRevision]);

  const loadTimelineData = async () => {
    const generation = readerEpoch.current.generation;
    const isCurrent = () => generation === readerEpoch.current.generation;
    setIsLoading(true);
    setLoadFailed(false);
    try {
      const [updates, review] = await Promise.all([
        fetchReviewUpdates(reviewId),
        fetchReviewWithSummary(reviewId)
      ]);
      if (!isCurrent()) return;

      if (!review) {
        // Distinguish "confirmed gone" from "request failed".
        const existence = await checkReviewExists(reviewId);
        if (!isCurrent()) return;
        if (existence === 'gone') {
          setTimelineUpdates([]);
          setReviewData(null);
          toast({ title: 'This review was deleted' });
          notifyReviewsChanged();
          onReviewGone?.();
          onClose();
          return;
        }
        // Keep whatever was already shown; offer retry.
        setLoadFailed(true);
        return;
      }

      setTimelineUpdates(updates);
      setReviewData(review);
      setLoadedScope(readerScope);
    } catch (error) {
      if (!isCurrent()) return;
      console.error('❌ Error loading timeline data:', error);
      setLoadFailed(true);
    } finally {
      if (isCurrent()) setIsLoading(false);
    }
  };

  const loadParentReview = async () => {
    const generation = readerEpoch.current.generation;
    try {
      const review = await fetchReviewWithSummary(reviewId);
      if (generation !== readerEpoch.current.generation) return;
      setReviewData(review);
    } catch (error) {
      console.error('Error reloading parent review:', error);
    }
  };

  /**
   * Latest intent state is tracked separately from the visible timeline list.
   * The list is complete today, but if it ever paginates we must not claim
   * provenance from a partial view.
   */
  const [latestIntentStatus, setLatestIntentStatus] = useState<
    'loading' | 'complete' | 'error'
  >('loading');
  const [latestIntentEvent, setLatestIntentEvent] = useState<ReviewUpdate | null>(null);

  const loadLatestIntent = async () => {
    const generation = readerEpoch.current.generation;
    setLatestIntentStatus('loading');
    const result = await fetchLatestRecommendationIntent(reviewId);
    if (generation !== readerEpoch.current.generation) return;
    if (result.status === 'found') {
      setLatestIntentStatus('complete');
      setLatestIntentEvent(result.event);
    } else if (result.status === 'none') {
      setLatestIntentStatus('complete');
      setLatestIntentEvent(null);
    } else {
      setLatestIntentStatus('error');
      setLatestIntentEvent(null);
    }
  };

  const handleIntentChange = (value: string | null) => {
    if (value === 'yes' || value === 'maybe' || value === 'no') {
      setWouldRecommend(value);
      setBaseOnRating(false);
    } else {
      setWouldRecommend(null);
    }
  };

  const handleResetToRating = () => {
    setBaseOnRating(prev => {
      const next = !prev;
      if (next) setWouldRecommend(null);
      return next;
    });
  };

  const handleUndo = async (updateId: string) => {
    if (!user) return;
    setIsUndoing(true);
    try {
      const result = await deleteLatestReviewUpdate(reviewId, updateId);
      if (result === 'deleted') {
        setConfirmDeleteId(null);
        toast({ title: 'Timeline update deleted', description: 'Your review and earlier updates remain.' });
        await Promise.all([loadTimelineData(), loadLatestIntent(), loadParentReview()]);
        if (onTimelineUpdate) onTimelineUpdate();
      } else if (result === 'conflict') {
        toast({
          title: 'Cannot undo',
          description: 'A newer update exists, so this one can no longer be undone.',
          variant: 'destructive',
        });
        await Promise.all([loadTimelineData(), loadLatestIntent(), loadParentReview()]);
      } else if (result === 'not_found') {
        // Already gone: reconcile instead of erroring.
        setConfirmDeleteId(null);
        toast({ title: 'This timeline update was already deleted' });
        notifyReviewsChanged();
        await Promise.all([loadTimelineData(), loadLatestIntent()]);
        if (onTimelineUpdate) onTimelineUpdate();
      } else {
        throw new Error(result);
      }
    } catch (error) {
      console.error('Error undoing timeline update:', error);
      toast({ title: 'Error', description: 'Failed to undo update', variant: 'destructive' });
    } finally {
      setIsUndoing(false);
    }
  };

  const resetUpdateForm = () => {
    setNewRating(null);
    setNewComment('');
    setSelectedMedia([]);
    setWouldRecommend(null);
    setBaseOnRating(false);
    setIsAddingUpdate(false);
    setEditingUpdateId(null);
  };

  const startEditUpdate = (update: ReviewUpdate) => {
    setEditingUpdateId(update.id);
    setNewRating(update.rating ?? null);
    setNewComment(update.comment || '');
    setSelectedMedia(update.media || []);
    const wr = update.would_recommend;
    if (wr === 'yes' || wr === 'maybe' || wr === 'no') {
      setWouldRecommend(wr);
      setBaseOnRating(false);
    } else {
      setWouldRecommend(null);
      setBaseOnRating(wr === 'auto');
    }
    setIsAddingUpdate(true);
  };

  const handleSaveEdit = async () => {
    if (!editingUpdateId || !newComment.trim()) return;
    setIsSubmitting(true);
    try {
      const result = await editLatestReviewUpdate(
        reviewId,
        editingUpdateId,
        newRating,
        newComment.trim(),
        selectedMedia,
        toTimelineRecommendationValue(baseOnRating, wouldRecommend),
      );
      if (result === 'ok') {
        toast({ title: 'Timeline update saved' });
        resetUpdateForm();
        await Promise.all([loadTimelineData(), loadLatestIntent(), loadParentReview()]);
        onTimelineUpdate?.();
      } else if (result === 'expired') {
        // Keep everything typed; offer to add it as a new timeline update.
        setEditingUpdateId(null);
        toast({
          title: 'Edit window closed',
          description: 'More than an hour has passed. You can add this as a new timeline update instead.',
        });
      } else if (result === 'not_latest') {
        toast({ title: 'Cannot edit', description: 'A newer update exists.', variant: 'destructive' });
        resetUpdateForm();
        await loadTimelineData();
      } else {
        toast({ title: 'Error', description: 'Failed to save your edit', variant: 'destructive' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddUpdate = async () => {
    if (!user) return;
    if (editingUpdateId) return handleSaveEdit();
    if (!newComment.trim()) {
      toast({
        title: 'Error',
        description: 'Please add a comment for your update',
        variant: 'destructive'
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Translate the UI state into the exact column value:
      // - untouched / chip cleared -> undefined (column omitted)
      // - explicit yes/maybe/no -> that value
      // - "Base recommendation on rating" -> 'auto'
      let wouldRecommendValue: WouldRecommendValue | undefined;
      if (baseOnRating) {
        wouldRecommendValue = 'auto';
      } else if (wouldRecommend !== null) {
        wouldRecommendValue = wouldRecommend;
      }

      const success = await addReviewUpdate(
        reviewId,
        user.id,
        newRating,
        newComment.trim(),
        selectedMedia,
        wouldRecommendValue,
      );
      
      if (success) {
        toast({
          title: 'Update added',
          description: 'Your timeline update has been added successfully'
        });
        
        // Reset form
        setNewRating(null);
        setNewComment('');
        setSelectedMedia([]);
        setWouldRecommend(null);
        setBaseOnRating(false);
        setIsAddingUpdate(false);
        
        // Phase 3C: reload timeline, latest intent, AND parent review so the
        // materialized recommendation state stays consistent.
        await Promise.all([
          loadTimelineData(),
          loadLatestIntent(),
          loadParentReview(),
        ]);
        
        // Notify parent component to refresh data
        if (onTimelineUpdate) {
          onTimelineUpdate();
        }
      } else {
        throw new Error('Failed to add update');
      }
    } catch (error) {
      console.error('Error adding timeline update:', error);
      toast({
        title: 'Error',
        description: 'Failed to add timeline update',
        variant: 'destructive'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMediaUploaded = (media: MediaItem) => {
    setSelectedMedia(prev => [...prev, media]);
  };

  const handleMediaRemove = (media: MediaItem) => {
    setSelectedMedia(prev => prev.filter(m => m.id !== media.id));
  };

  const handleInitialReviewMediaClick = (index: number) => {
    // Get initial review media (from reviewData.media or legacy image_url)
    const initialMedia = getInitialReviewMedia();
    setLightboxMedia(initialMedia);
    setSelectedMediaIndex(index);
    setIsLightboxOpen(true);
  };

  const handleTimelineUpdateMediaClick = (updateMedia: MediaItem[], index: number) => {
    setLightboxMedia(updateMedia);
    setSelectedMediaIndex(index);
    setIsLightboxOpen(true);
  };

  // Helper function to detect if an image is user-uploaded vs entity fallback
  const isUserUploadedMedia = (imageUrl: string): boolean => {
    // Entity images are stored in paths containing '/entities/entity_'
    // User media is stored in different paths like profile_images/ or review-media/
    return !imageUrl.includes('/entities/entity_');
  };

  // Helper function to get initial review media
  const getInitialReviewMedia = (): MediaItem[] => {
    if (!reviewData) return [];
    
    // Check for new media array first (preferred)
    if (reviewData.media && Array.isArray(reviewData.media) && reviewData.media.length > 0) {
      return reviewData.media.filter(item => !item.is_deleted);
    }
    
    // Only use image_url if it's actually user-uploaded media (not entity fallback)
    if (reviewData.image_url && isUserUploadedMedia(reviewData.image_url)) {
      return [{
        url: reviewData.image_url,
        type: 'image' as const,
        order: 0,
        alt: reviewData.title || 'Review image'
      }];
    }
    
    return []; // No user media to display
  };

  // Using shared getInitialsFromName from profileUtils

  // Enhanced conditional check with detailed logging
  const shouldShowAISummary = () => {
    const hasReviewData = !!reviewData;
    const hasAiSummary = !!(reviewData?.ai_summary && reviewData.ai_summary.trim().length > 0);
    const hasValidTimelineCount = typeof reviewData?.timeline_count === 'number' && reviewData.timeline_count >= 1;
    const hasTimeline = !!reviewData?.has_timeline;

    console.log('🤔 AI Summary Display Check:', {
      hasReviewData,
      hasAiSummary,
      aiSummaryLength: reviewData?.ai_summary?.length || 0,
      hasValidTimelineCount,
      timelineCount: reviewData?.timeline_count,
      hasTimeline,
      shouldShow: hasReviewData && hasAiSummary && hasValidTimelineCount
    });

    return hasReviewData && hasAiSummary && hasValidTimelineCount;
  };

  const showAISummary = shouldShowAISummary();
  // Phase 10B — standalone = no loaded Timeline Updates (runtime truth, not the cached count).
  const isStandalone = timelineUpdates.length === 0;
  const readerDetails = resolveReviewReaderDetails(reviewData?.metadata, reviewData?.category);
  const initialReviewName = reviewData?.user?.displayName || reviewData?.user?.username || 'User';

  /**
   * Source copy is only shown when we have authoritative knowledge of the
   * latest timeline intent. `fetchLatestRecommendationIntent` is a LIMIT 1
   * query, so `complete` means the whole timeline was consulted server-side.
   */
  const resolvedRecommendation = resolveRecommendationForReview(reviewData, timelineUpdates);
  const sourceCopy =
    latestIntentStatus === 'complete'
      ? getRecommendationSourceCopy(resolvedRecommendation)
      : { statement: resolvedRecommendation.isRecommended ? 'Recommended' : 'Not recommended', provenance: '' };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-6 rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">
            {isStandalone ? 'Review for' : 'Timeline for'} "{reviewTitle}"
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {loadFailed && loadedScope !== readerScope ? (
            <div role="status" className="text-sm text-muted-foreground">
              Couldn't load this review. <Button variant="outline" size="sm" onClick={() => loadTimelineData()}>Try again</Button>
            </div>
          ) : isLoading || loadedScope !== readerScope ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="animate-pulse">
                  <div className="flex items-start gap-3 p-4 border rounded-lg">
                    <div className="w-10 h-10 bg-gray-200 rounded-full"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                      <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* AI Summary Section - Now using reusable component */}
              {showAISummary && !initialSpoilerHidden && (
                <AISummaryCard summary={reviewData.ai_summary} />
              )}

              {/* Phase 3C — materialized recommendation with provenance */}
              {reviewData && !isStandalone && (
                <Card className="bg-muted/30 border-muted">
                  <CardContent className="pt-4">
                    <div className="text-sm">
                      <span className="font-medium">{sourceCopy.statement}</span>
                      {sourceCopy.provenance && (
                        <span className="text-muted-foreground"> — {sourceCopy.provenance}</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Show message when AI summary should appear but doesn't */}
              {!isStandalone && !showAISummary && reviewData && reviewData.timeline_count && reviewData.timeline_count >= 1 && (
                <Card className="bg-gray-50 border-gray-200">
                  <CardContent className="pt-4">
                    <div className="text-sm text-gray-600 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4" />
                      AI summary is being generated for this timeline...
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Initial Review Entry - Enhanced with user info */}
              <div className="p-4 border-2 border-blue-200 rounded-lg bg-blue-50/30">
                <div className="flex items-start gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={reviewData?.user?.avatar_url || undefined} />
                    <AvatarFallback className="text-xs bg-brand-orange text-white">
                      {getInitialsFromName(initialReviewName)}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <UsernameLink
                        userId={reviewData?.user_id}
                        username={reviewData?.user?.username}
                        displayName={reviewData?.user?.displayName || null}
                        showHandle={false}
                        className="text-sm"
                      />
                      <Badge variant="outline" className="bg-blue-100 text-blue-700 text-xs border-blue-300">
                        {isStandalone ? 'Review' : 'Initial Review'}
                      </Badge>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        {reviewData && formatRelativeDate(reviewData.created_at)}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 mb-2">
                      <ConnectedRingsRating
                        value={initialRating}
                        variant="badge"
                        showValue={false}
                        size="sm"
                        minimal={true}
                      />
                      <span 
                        className="font-medium"
                        style={{ color: getSentimentColor(initialRating) }}
                      >
                        {initialRating.toFixed(1)}
                      </span>
                    </div>
                    
                    {initialSpoilerHidden ? (
                      <SpoilerBarrier onReveal={() => setSpoilerRevealed(true)} />
                    ) : (<>
                    {reviewData?.subtitle && (
                      <p className="text-sm font-medium text-foreground mb-1">
                        {reviewData.subtitle}
                      </p>
                    )}
                    {reviewData?.description && (
                      <p className="text-sm text-muted-foreground">
                        {reviewData.description}
                      </p>
                    )}
                    
                    {/* Display initial review media */}
                    {(() => {
                      const initialMedia = getInitialReviewMedia();
                      return initialMedia.length > 0 && (
                        <div className="mt-3">
                          <ReviewMediaBlock
                            media={initialMedia}
                            kind="review"
                            ownerId={reviewId}
                            isOwner={isOwner}
                            canEdit={canEditReview(reviewData as any, user?.id)}
                            gridClassName="max-w-md"
                          />
                        </div>
                      );
                    })()}
                    {!readerDetails.isEmpty && (
                      <div className="mt-4 pt-4 border-t border-border">
                        <ReviewQuestionnaireDetails details={readerDetails} />
                      </div>
                    )}
                    </>)}
                  </div>
                </div>
              </div>

              {isOpen && !authLoading && reviewData?.id === reviewId && (reviewData.visibility === 'public' || (reviewData.visibility === 'private' && reviewData.user_id === user?.id)) && (
                <div className="flex items-center">
                  <HelpfulControl review={reviewData} reconcile surface="review_details" />
                </div>
              )}

              {/* Timeline Updates */}
              {timelineUpdates.map((update, index) => {
                const updateName = update.user?.displayName || update.profiles?.username || 'User';
                const isNewest = index === 0;
                const recommendationCopy = getTimelineEntryRecommendationCopy(update.would_recommend);
                const showUndo = isOwner && isNewest;
                const canEditThis = canEditTimelineUpdate(update, user?.id, isNewest);
                return (
                <div key={update.id} className="p-4 border rounded-lg bg-card">
                  <div className="flex items-start gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={update.user?.avatar_url || update.profiles?.avatar_url || undefined} />
                      <AvatarFallback className="text-xs bg-brand-orange text-white">
                        {getInitialsFromName(updateName)}
                      </AvatarFallback>
                    </Avatar>
                    
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <UsernameLink
                          userId={update.user_id || reviewData?.user_id}
                          username={update.profiles?.username || reviewData?.user?.username}
                          displayName={update.user?.displayName || null}
                          showHandle={false}
                          className="text-sm"
                        />
                        <Badge variant="outline" className="text-xs">
                          Update #{timelineUpdates.length - index}
                        </Badge>
                        {recommendationCopy && (
                          <Badge variant="secondary" className="text-xs">
                            {recommendationCopy}
                          </Badge>
                        )}
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {formatRelativeDate(update.created_at)}
                        </div>
                        {showUndo && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0 ml-auto rounded-full"
                                aria-label="Timeline update options"
                                disabled={isUndoing}
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {canEditThis ? (
                                <TooltipProvider delayDuration={150}>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <DropdownMenuItem disabled={composer.isPending} onClick={() => composer.open({ kind: 'editUpdate', reviewId, updateId: update.id }, () => startEditUpdate(update))} className="flex items-center gap-2">
                                        <Pencil className="h-4 w-4" /> Edit
                                      </DropdownMenuItem>
                                    </TooltipTrigger>
                                    <ReviewEditTooltipContent>
                                      You can edit for 1 hour after publishing.
                                    </ReviewEditTooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              ) : (
                                <TooltipProvider delayDuration={150}>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <DropdownMenuItem
                                        onClick={(event) => event.preventDefault()}
                                        onSelect={(event) => event.preventDefault()}
                                        className="flex items-center gap-2 opacity-50 cursor-not-allowed"
                                      >
                                        <Pencil className="h-4 w-4" /> Edit
                                      </DropdownMenuItem>
                                    </TooltipTrigger>
                                    <ReviewEditTooltipContent>
                                      Edit window closed (1 hour limit)
                                    </ReviewEditTooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                              <DropdownMenuItem
                                onClick={() => setConfirmDeleteId(update.id)}
                                className="text-destructive focus:text-destructive flex items-center gap-2"
                              >
                                <Trash2 className="h-4 w-4" /> Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                      
                      {update.rating && (
                        <div className="flex items-center gap-2 mb-2">
                          <ConnectedRingsRating
                            value={update.rating}
                            variant="badge"
                            showValue={false}
                            size="sm"
                            minimal={true}
                          />
                          <span 
                            className="font-medium"
                            style={{ color: getSentimentColor(update.rating) }}
                          >
                            {update.rating.toFixed(1)}
                          </span>
                        </div>
                      )}
                      
                      <p className="text-sm text-muted-foreground">
                        {update.comment}
                      </p>
                      
                      {/* Display media if present */}
                      {update.media && update.media.length > 0 && (
                        <div className="mt-3">
                          <ReviewMediaBlock
                            media={update.media}
                            kind="review_update"
                            ownerId={update.id}
                            isOwner={isOwner}
                            canEdit={canEditThis}
                            gridClassName="max-w-md"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                );
              })}

              {loadFailed && (
                <div className="text-center py-4 text-sm text-muted-foreground" role="status">
                  <p>Couldn't load this timeline.</p>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => loadTimelineData()}>
                    Try again
                  </Button>
                </div>
              )}

              {/* Add Update Section for Review Owner - Now inside scrollable area */}
              {isOwner && (
                <div className="border-t pt-4 mt-6">
                  {!isAddingUpdate ? (
                    <Button
                      disabled={composer.isPending}
                      onClick={() => composer.open({ kind: 'addUpdate', reviewId }, () => setIsAddingUpdate(true))}
                      className="w-full gap-2"
                      variant="outline"
                    >
                      <Plus className="h-4 w-4" />
                      Add Timeline Update
                    </Button>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">New Rating (optional)</label>
                        <div className="flex items-center gap-3">
                          <ConnectedRingsRating
                            value={newRating || 0}
                            onChange={setNewRating}
                            variant="default"
                            size="md"
                            showValue={false}
                            isInteractive={true}
                          />
                          {newRating && (
                            <span 
                              className="font-medium"
                              style={{ color: getSentimentColor(newRating) }}
                            >
                              {newRating.toFixed(1)}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <ChoiceChips
                          fieldId="timeline_would_recommend"
                          label="Would you still recommend it?"
                          helperText="Tap again to clear your answer."
                          options={RECOMMENDATION_INTENT_OPTIONS as readonly { value: string; label: string }[]}
                          value={baseOnRating ? undefined : (wouldRecommend ?? undefined)}
                          onChange={handleIntentChange}
                        />
                        <Button
                          type="button"
                          variant={baseOnRating ? 'default' : 'outline'}
                          size="sm"
                          onClick={handleResetToRating}
                        >
                          {BASE_ON_RATING_ACTION_LABEL}
                        </Button>
                      </div>
                      
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Update Comment *</label>
                        <Textarea
                          value={newComment}
                          onChange={(e) => setNewComment(e.target.value)}
                          placeholder="Share what's changed in your experience..."
                          rows={3}
                        />
                      </div>
                      
                      {/* Media Preview Section - Show above uploader when media exists */}
                      {selectedMedia.length > 0 && (
                        <div className="space-y-2">
                          <label className="flex items-center gap-2 text-sm font-medium">
                            <span className="text-lg">🖼️</span>
                            <span>Your media ({selectedMedia.length}/{MAX_MEDIA_COUNT})</span>
                          </label>
                          <CompactMediaGrid
                canRemove={(m) => m.type !== 'video'}
                            media={selectedMedia}
                            onRemove={handleMediaRemove}
                            maxVisible={MAX_MEDIA_COUNT}
                            className="group"
                          />
                        </div>
                      )}
                      
                      {/* Media Upload Section */}
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-sm font-medium mb-1">
                          <span className="text-lg">📸</span>
                          <span>Add photos</span>
                        </label>
                        <MediaUploader
                allowVideo={false}
                          sessionId={`review-update-${Date.now()}`}
                          onMediaUploaded={handleMediaUploaded}
                          initialMedia={selectedMedia}
                          className="w-full"
                          maxMediaCount={MAX_MEDIA_COUNT}
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          {selectedMedia.length > 0 
                            ? `${selectedMedia.length}/${MAX_MEDIA_COUNT} media items added - Add photos to make your update stand out`
                            : "Add photos to make your update stand out"
                          }
                        </p>
                      </div>
                      
                      <div className="flex gap-2 pb-4">
                        <Button
                          onClick={handleAddUpdate}
                          disabled={isSubmitting || !newComment.trim()}
                          className="flex-1"
                        >
                          {editingUpdateId
                            ? (isSubmitting ? 'Saving...' : 'Save changes')
                            : (isSubmitting ? 'Adding...' : 'Add Update')}
                        </Button>
                        <Button
                          onClick={resetUpdateForm}
                          variant="outline"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
        
        <DeleteConfirmationDialog
          isOpen={!!confirmDeleteId}
          onClose={() => setConfirmDeleteId(null)}
          onConfirm={() => confirmDeleteId && handleUndo(confirmDeleteId)}
          title={UPDATE_DELETE_TITLE}
          description={UPDATE_DELETE_DESCRIPTION}
          isLoading={isUndoing}
        />

        {/* Lightbox for viewing media */}
        {isLightboxOpen && lightboxMedia.length > 0 && (
          <LightboxPreview
            media={lightboxMedia}
            onClose={() => setIsLightboxOpen(false)}
            initialIndex={selectedMediaIndex}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
