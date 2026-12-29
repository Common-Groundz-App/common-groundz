import path from 'path';
import react from '@vitejs/plugin-react-swc';
import { defineConfig } from 'vitest/config';

/**
 * Kept in a dedicated file (not merged into vite.config.ts) so the `test` key
 * can never be silently dropped by Vite's own config typing — a missing runner
 * config is exactly how the notification suites previously "passed" without
 * executing a single assertion.
 *
 * Two projects, deliberately:
 *
 * - `node`  — the original pure-TypeScript suites. Same environment and same
 *             explicit allowlist as before; nothing about them changed. The
 *             include list is explicit rather than a broad glob because `src`
 *             still holds non-executable scratch/spec files.
 * - `dom`   — React/DOM suites (`*.test.tsx`) rendered under jsdom with
 *             Testing Library. Needed for focus, capture events and
 *             requestAnimationFrame behaviour.
 */
const alias = {
  '@': path.resolve(__dirname, './src'),
  '@shared': path.resolve(__dirname, './shared'),
};

const nodeIncludes = [
  'src/dev/decisionSignalsGate.test.ts',
  'src/utils/notificationGrouping.test.ts',
  'src/utils/notificationDestination.test.ts',
  'src/utils/notificationRealtime.test.ts',
  'src/utils/notificationPreferences.test.ts',
  'src/utils/notificationSections.test.ts',
  'src/utils/notificationThumbnail.test.ts',
  'src/utils/notificationFollowBack.test.ts',
  'src/utils/followEvents.test.ts',
  'src/utils/notificationBadge.test.ts',

  'src/utils/brandTextHelpers.test.ts',
  'src/utils/renderBranching.test.ts',
  'src/utils/__tests__/mediaIdentity.test.ts',
  'src/utils/__tests__/postDisplayMedia.test.ts',
  'src/utils/__tests__/lightboxHandoffSeek.test.ts',
  'src/utils/__tests__/placeholderMerge.test.ts',
  'src/utils/__tests__/composerUploadRegistry.test.ts',
  'src/utils/viewportKeyboard.test.ts',
  'src/hooks/useMuxStatus.test.ts',
  'src/components/comments/useMentionAutocomplete.test.ts',
  'src/components/comments/composerDocking.test.ts',
  'src/utils/dockCorrection.test.ts',
  'src/utils/entityImageFallback.test.ts',
  'src/services/__tests__/entityImageWritePaths.test.ts',

  'src/services/__tests__/entityType.test.ts',
  'src/services/__tests__/entitySlug.test.ts',
  'src/services/__tests__/entityTaxonomyCompatibility.test.ts',
  'src/services/__tests__/entityRelationshipRegistry.test.ts',
  'src/services/__tests__/reviewCategoryBuckets.test.ts',
  'src/services/__tests__/postRating.test.ts',
  'src/services/__tests__/phase10_2Visibility.test.ts',
  'src/services/__tests__/phase11_5EffectiveRating.test.ts',
  'src/services/review/__tests__/phase11_2HelpfulToggle.test.ts',
  'src/services/review/__tests__/phase11_3HelpfulCache.test.ts',
  'src/services/review/__tests__/phase11_4HelpfulBatches.test.ts',
  'src/utils/__tests__/phase11_4MostHelpful.test.ts',
  'src/services/review/__tests__/phase11_4Activity.test.ts',
  'src/services/review/__tests__/phase11_4AOwnerHelpful.test.ts',
  'src/components/review-composer/__tests__/phase10_3Visibility.test.tsx',
  'src/components/profile/reviews/__tests__/phase3dCompatibility.test.ts',
  'src/components/profile/reviews/__tests__/reviewSubjectPolicy.test.ts',
  'src/components/profile/reviews/__tests__/questionnaireResolution.test.ts',
  'src/components/profile/reviews/__tests__/phase13Step3cClassification.test.ts',

  'src/services/__tests__/offeringPairParity.test.ts',
  'src/services/review/__tests__/recommendationResolver.test.ts',
  'src/services/review/__tests__/timelineRecommendation.test.ts',
  'src/services/review/__tests__/ownReview.test.ts',
  'src/services/review/__tests__/reviewHubRoutes.test.ts',
  'src/services/review/__tests__/reviewChangeEvents.test.ts',
  'src/services/__tests__/externalEntityImport.test.ts',
  'src/components/profile/reviews/__tests__/questionnaireVocabularyLint.test.ts',
  'src/components/profile/reviews/__tests__/questionnaireMatrix.test.ts',
  'src/components/profile/reviews/__tests__/curatedTagInput.test.ts',
  'src/components/profile/reviews/__tests__/questionnaireEnvelope.test.ts',
  'src/components/profile/reviews/__tests__/phase4b2Observations.test.ts',
  'src/components/profile/reviews/__tests__/phase4b3aFoodObservations.test.ts',
  'src/components/profile/reviews/__tests__/phase4b3cFoodDescriptors.test.ts',
  'src/components/profile/reviews/__tests__/phase6ExperienceContext.test.ts',
  'src/components/profile/reviews/__tests__/phase7AttributeRatings.test.ts',
  'src/components/review-composer/__tests__/phase7AttributeReset.test.ts',
  'src/components/review-composer/__tests__/phase8Spoilers.test.ts', 'src/services/__tests__/photoServiceSpoilers.test.ts',
  'src/components/profile/reviews/__tests__/phase5bBestFor.test.ts',
  'src/components/review-composer/__tests__/composerFoundation.test.ts',
  'src/components/review-composer/__tests__/requiredRecommendation.test.ts',
  'src/services/__tests__/decisionSignals.test.ts',
  'src/services/__tests__/decisionSignalService.test.ts',
  'src/components/review-composer/__tests__/subjectCategory.test.ts',
  'src/components/review-composer/__tests__/phase2Prompts.test.ts',
  'src/components/review-composer/__tests__/composerPage3b.test.ts',
  'src/components/review-composer/__tests__/composer3bCloseout.test.ts',
  'src/components/review-composer/__tests__/composer3cTimeline.test.ts',
  'src/components/review-composer/__tests__/reviewVideoPhase2.test.ts',
  'src/services/__tests__/reviewVideoDuration.phase4.test.ts',
  'src/hooks/__tests__/feedVideoLoadBudget.test.ts',
  'src/hooks/__tests__/feedVideoActiveSelection.test.ts',
];



export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'node',
          globals: true,
          environment: 'node',
          include: nodeIncludes,
        },
      },
      {
        plugins: [react()],
        resolve: { alias },
        test: {
          name: 'dom',
          globals: true,
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
          // Explicit, like the node list: `src` still holds scratch spec files
          // (e.g. LightboxPreview.handoff.test.tsx) with no executable tests.
          include: [
            'src/components/auth/__tests__/reviewDiscoveryPrompt.test.tsx',
            'src/hooks/__tests__/phase11_5CircleIsolation.test.tsx',
            'src/hooks/__tests__/phase12cDecisionSignalsCache.test.tsx',
            'src/components/reviews/helpful/__tests__/phase11_4AHistoricalHelpful.test.tsx',
            'src/components/profile/reviews/__tests__/phase11_4AOwnerRanking.test.tsx',
            'src/components/reviews/__tests__/phase11_4ShowMore.test.tsx',
            'src/components/entity-v4/__tests__/ownerReviewPin.test.tsx',
            'src/components/entity-v4/__tests__/recommendationMetrics.test.tsx',
            'src/components/entity-v4/__tests__/repeatIntentMetric.test.tsx',
            'src/components/entity-v4/__tests__/curatedHighlights.test.tsx',
            'src/components/entity-v4/__tests__/ratingsOverviewDisplay.test.ts',
            'src/components/entity-v4/__tests__/ratingsAndTrustCard.test.tsx',
            'src/components/entity-v4/__tests__/ownerTimelinePersistence.test.tsx',
            'src/utils/__tests__/muxVideoUnavailable.test.tsx',
            'src/components/review-composer/__tests__/unavailableVideoRecovery.test.tsx',
            'src/components/feed/unavailableVideoRecovery.test.tsx',
            'src/contexts/ComposerFocusContext.test.tsx',
            'src/components/review-composer/__tests__/composerHooks.test.tsx',
            'src/components/review-composer/__tests__/historyGuardRouter.test.tsx',
            'src/components/review-composer/__tests__/composer3bAudit.test.tsx',
            'src/pages/__tests__/reviewComposerPageStep1.test.tsx',
            'src/services/review/__tests__/composerRoutes3d.test.tsx',
            'src/components/review-composer/__tests__/reviewWriteLoaders.test.ts',
            'src/components/review-composer/__tests__/changeSubjectStep1.test.tsx',
            'src/hooks/__tests__/useTimelineReviews.test.ts',
            'src/hooks/__tests__/phase10_4Visibility.test.tsx',
            'src/components/reviews/helpful/__tests__/phase11_2HelpfulControl.test.tsx',
            'src/components/reviews/helpful/__tests__/phase11_3SharedHelpful.test.tsx',
            'src/components/profile/reviews/__tests__/SubjectSelectStepLocked.test.tsx',
            'src/hooks/useSoftwareKeyboardOpen.test.tsx',
            'src/hooks/useMuxStatus.readiness.test.tsx',
            'src/components/review-composer/__tests__/readyBeforePublish.test.tsx',
        'src/components/review-composer/__tests__/singlePageComposer.test.tsx', 'src/components/profile/reviews/__tests__/haircareTagSelector.test.tsx', 'src/components/profile/reviews/__tests__/lodgingTagSelector.test.tsx', 'src/components/profile/reviews/__tests__/skincareTagSelector.test.tsx', 'src/components/profile/reviews/__tests__/parksTagSelector.test.tsx',
  'src/components/profile/reviews/__tests__/phase13Step4bAttributes.test.tsx',
            'src/components/review-composer/__tests__/composerVideoFixes.test.tsx',
            'src/hooks/useBlurComposerOnKeyboardDismiss.test.tsx',
            'src/hooks/useDockCorrection.test.tsx',
            'src/hooks/useEntityImageFallback.test.tsx',
            'src/hooks/useEntitySearchWritePaths.test.tsx',
            'src/components/feed/SelectedEntityChipProof.test.tsx',
            'src/components/search/group2aEntityThumbnails.test.tsx',
            'src/components/review-composer/__tests__/subjectCategoryPassthrough.test.tsx',
            'src/components/profile/reviews/__tests__/phase7CompactRings.test.tsx',
            'src/components/profile/reviews/__tests__/phase10ReaderDetails.test.tsx',
            'src/components/reviews/__tests__/phase8SpoilerBarrier.test.tsx',
            'src/components/entity/group2bEntityThumbnails.test.tsx',
            'src/components/mystuff/saved/group3aCardThumbnails.test.tsx',
            'src/components/profile/reviews/group3bLargeFallback.test.tsx',
            'src/components/explore/group4GridCarouselImages.test.tsx',
            'src/components/entity-v4/group5HeaderImage.test.tsx',
            'src/components/search/group6LivePickers.test.tsx',
            'src/pages/group6bEntityDoorway.test.tsx',
            'src/pages/group6cRetiredRoutes.test.tsx',
            'src/components/admin/group6dAdminImages.test.tsx',
            'src/components/entity-v4/group6eTabCards.test.tsx',
            'src/components/common/imageWithFallbackStep2.test.tsx',
            'src/components/media/MuxOwnerHint.test.tsx',
            'src/components/content/StructuredFieldsDisplay.test.tsx',
            'src/components/common/EntityImage.test.tsx', 'src/components/common/__tests__/EntityPreviewCard.test.tsx',
            'src/components/feed/PostedEntityPill.test.tsx',
            'src/components/profile/reviews/__tests__/ReviewTimelineViewer.test.tsx',
            'src/components/profile/reviews/__tests__/phase10bViewerDetails.test.tsx',
            'src/components/profile/reviews/__tests__/phase10bCardSignals.test.tsx',
            'src/components/profile/reviews/__tests__/phase10bProfileCard.test.tsx',
            'src/components/profile/reviews/__tests__/phase10bRepeatStatement.test.ts',
            'src/components/reviews/ReviewOwnerMenu.test.tsx',
            'src/components/profile/reviews/__tests__/ReviewFormSubjectReset.test.tsx',
  'src/components/profile/reviews/__tests__/ReviewFormExistingReview.test.tsx',
  'src/components/media/__tests__/reviewVideoPhase3.test.tsx',
  'src/hooks/__tests__/useVideoViewTracker.phase3.test.tsx',
  'src/hooks/__tests__/useVideoViewTracker.phase5.test.tsx',
  'src/hooks/__tests__/entityVideoManager.phase4.test.tsx',
  'src/hooks/__tests__/feedVideoLoadProvider.test.tsx', 'src/services/__tests__/postVideoUploadFix3.test.ts',
          ],
        },
      },
    ],
  },
});
