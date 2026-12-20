import React, { useState } from 'react';
import { isPreviewEnvironment } from '@/lib/previewHost';
import { cn } from '@/lib/utils';
import { TrustSummaryCard } from './TrustSummaryCard';
import { RatingsOverviewCard } from './RatingsOverviewCard';
import { RatingsAndTrustCard } from './RatingsAndTrustCard';
import type { DecisionSignalsState } from './curatedHighlightsDisplay';

type Layout = 'unified' | 'classic';
const STORAGE_KEY = 'cg:ratings-trust-layout';
const OPTIONS: { value: Layout; label: string }[] = [
  { value: 'unified', label: 'Unified card' },
  { value: 'classic', label: 'Classic cards' },
];

function storedLayout(): Layout {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === 'classic' ? 'classic' : 'unified';
  } catch {
    return 'unified';
  }
}

interface RatingsTrustComparisonProps {
  entityId: string;
  userId?: string | null;
  entityType?: string | null;
  stats: { averageRating: number | null; reviewCount: number } | null | undefined;
  decisionSignals: DecisionSignalsState;
  /** Test seam; defaults to the real environment check. */
  preview?: boolean;
}

/**
 * Phase 13 Step 4A.1 comparison. Outside a preview this is exactly the two existing cards, with no
 * switch. In a preview a switch picks one layout, and only that layout is mounted.
 */
export const RatingsTrustComparison: React.FC<RatingsTrustComparisonProps> = ({ preview, ...cardProps }) => {
  const [isPreview] = useState(() => preview ?? isPreviewEnvironment());
  const [layout, setLayout] = useState<Layout>(() => (isPreview ? storedLayout() : 'classic'));
  const { entityId, userId, entityType, stats, decisionSignals } = cardProps;

  const choose = (next: Layout) => {
    setLayout(next);
    try {
      window.sessionStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice still applies for this page view.
    }
  };

  return (
    <>
      {isPreview && (
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-border px-3 py-2"
          data-testid="ratings-trust-layout-switch"
        >
          <span className="text-xs text-muted-foreground">Preview only · compare layouts</span>
          <div role="group" aria-label="Ratings layout" className="inline-flex rounded-md bg-muted p-0.5">
            {OPTIONS.map(option => (
              <button
                key={option.value}
                type="button"
                aria-pressed={layout === option.value}
                onClick={() => choose(option.value)}
                className={cn(
                  'rounded px-3 py-1 text-xs font-medium transition-colors',
                  layout === option.value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {layout === 'unified' ? (
        <RatingsAndTrustCard entityId={entityId} userId={userId} entityType={entityType} stats={stats} decisionSignals={decisionSignals} />
      ) : (
        <>
          <TrustSummaryCard entityId={entityId} userId={userId ?? null} entityType={entityType ?? null} decisionSignals={decisionSignals} />
          <RatingsOverviewCard entityId={entityId} userId={userId ?? null} stats={stats} decisionSignals={decisionSignals} />
        </>
      )}
    </>
  );
};
