import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function nextReviewBatchSize(remaining: number, step: number): number {
  return Math.max(0, Math.min(remaining, step));
}

export function ShowMoreReviews({ remaining, step, onShowMore }: {
  remaining: number;
  step: number;
  onShowMore: () => void;
}) {
  const next = nextReviewBatchSize(remaining, step);
  if (!next) return null;
  return (
    <div className="flex justify-center">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 max-w-full rounded-full border-border bg-muted/40 px-5 text-foreground hover:bg-muted motion-safe:transition-colors"
        onClick={onShowMore}
      >
        Show {next} more {next === 1 ? 'review' : 'reviews'}
        <ChevronDown className="ml-2 h-4 w-4 shrink-0" aria-hidden="true" />
      </Button>
    </div>
  );
}