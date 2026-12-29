/**
 * Review Experience Step 1 — the Review Hub: find what to review.
 *
 * The search, outside-result saving and "add something new" are the existing
 * picker (`SubjectSelectStep`), moved here unchanged. A pick opens that
 * entity's own writing address; the one-review-per-person check, validation
 * and saving stay with the writing page, so a direct link is just as safe.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { useSearchFunnel } from '@/hooks/useSearchFunnel';
import SubjectSelectStep from '@/components/profile/reviews/steps/SubjectSelectStep';
import type { EntityAdapter } from '@/components/profile/circles/types';
import { parseEntityTypeAtBoundary } from '@/services/entityType';
import { hubReturnPath } from '@/services/review/composerRoutes';
import { resolveWritePathForEntity } from './loaders';

interface Props {
  /** Search text to restore (from `?q=`). */
  initialQuery: string;
  /** Where Back goes. */
  cancelTo: string;
}

export function ReviewHubScreen({ initialQuery, cancelTo }: Props) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { log: logFunnel } = useSearchFunnel();
  const query = useRef(initialQuery);
  const [startQuery, setStartQuery] = useState(initialQuery);
  const [pickerKey, setPickerKey] = useState(0);
  const [opening, setOpening] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  useEffect(() => {
    logFunnel({ event: 'review_subject_step_shown', source: 'review_form' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetPicker = () => {
    setOpening(null);
    setStartQuery(query.current);
    setPickerKey((k) => k + 1);
  };

  const handlePick = async (adapter: EntityAdapter | null) => {
    if (!adapter || opening) return;
    if (!parseEntityTypeAtBoundary(adapter.type)) {
      toast({ title: "We can't use this one yet", description: 'Pick something else to review for now.', variant: 'destructive' });
      return resetPicker();
    }
    logFunnel({ event: 'review_subject_selected', source: 'review_form', entityType: adapter.type as never });
    const id = ++request.current;
    setOpening(adapter.name);
    const found = await resolveWritePathForEntity(adapter.id);
    if (id !== request.current) return;
    if (found.status === 'ok') {
      navigate(found.path, { state: { from: hubReturnPath(query.current) } });
      return;
    }
    toast({
      title: found.status === 'not_found' ? "This one isn't available anymore" : "Couldn't open this",
      description: found.status === 'not_found' ? 'Pick something else to review.' : 'Check your connection and try again.',
      variant: 'destructive',
    });
    resetPicker();
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-4">
      <header className="flex items-center justify-between gap-3 py-2">
        <Button type="button" variant="ghost" onClick={() => navigate(cancelTo, { replace: true })}>
          Back
        </Button>
        <h1 className="text-base font-semibold text-foreground">Write a review</h1>
        <span className="w-16" aria-hidden="true" />
      </header>
      <div className="mb-6 h-px w-full bg-border" aria-hidden="true" />

      {opening ? (
        <div className="space-y-3 px-2 py-6 sm:px-4" role="status" aria-busy="true">
          <span className="sr-only">Opening {opening}</span>
          <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
            <Skeleton className="h-12 w-12 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          </div>
        </div>
      ) : (
        <SubjectSelectStep
          key={pickerKey}
          subject={null}
          onSubjectChange={handlePick}
          requirement="required"
          onAddingChange={setIsAdding}
          isAdding={isAdding}
          initialQuery={startQuery}
          onQueryChange={(q) => {
            query.current = q;
          }}
        />
      )}
    </div>
  );
}
