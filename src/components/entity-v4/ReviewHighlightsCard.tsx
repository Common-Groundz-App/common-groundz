import React, { useId, useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, TriangleAlert, Target, Utensils } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { curatedHighlightsDisplay, showMoreLabel, visibleMentions, type DecisionSignalsState, type MentionField } from './curatedHighlightsDisplay';

interface Props { entityId: string; entityType?: string | null; decisionSignals: DecisionSignalsState }
const icons = { liked: Sparkles, could_be_better: TriangleAlert, best_for: Target, food_tags: Utensils };
const chipStyles: Record<MentionField, string> = {
  liked: 'bg-success/10 border-success/20',
  could_be_better: 'bg-warning/10 border-warning/20',
  best_for: 'bg-primary/10 border-primary/20',
  food_tags: 'bg-muted border-border',
};

export function ReviewHighlightsCard(props: Props) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  // Keying the inner state resets expansion synchronously, before entity/account renders.
  return <HighlightsContent key={JSON.stringify([props.entityId, user?.id ?? 'guest'])} {...props} />;
}

function HighlightsContent({ entityId, entityType, decisionSignals }: Props) {
  const [expanded, setExpanded] = useState(false);
  const mobile = useIsMobile();
  const contentId = useId();
  const titleId = useId();
  const data = decisionSignals.data;
  // Same-partition cached data survives background refresh errors; never accept another entity.
  if (!data || data.entity_id !== entityId) return null;
  const allGroups = curatedHighlightsDisplay(data, entityType);
  if (!allGroups.length) return null;
  const shown = visibleMentions(allGroups, mobile, expanded);
  const collapsed = visibleMentions(allGroups, mobile, false);

  return (
    <Card role="region" aria-labelledby={titleId}>
      <CardHeader className="pb-4">
        <CardTitle id={titleId} className="text-lg">What Reviewers Mention</CardTitle>
        <p className="text-xs text-muted-foreground">From community reviews</p>
      </CardHeader>
      <CardContent>
        <div id={contentId} className="space-y-4">
          {shown.groups.map(group => {
            const Icon = icons[group.field];
            return (
              <div key={group.field}>
                <h4 className="mb-2 flex items-center gap-2 text-sm font-medium">
                  <Icon aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />
                  {group.label}
                </h4>
                <ul aria-label={group.label} className="flex flex-wrap gap-2">
                  {group.tags.map(tag => (
                    <li key={tag.id} className={`inline-flex max-w-full items-start gap-1.5 rounded-md border px-2.5 py-1.5 text-xs leading-5 text-foreground ${chipStyles[group.field]}`}>
                      {tag.emoji && <span aria-hidden="true" className="shrink-0">{tag.emoji}</span>}
                      <span className="min-w-0 break-words">{tag.label}<span aria-hidden="true"> · <strong className="font-semibold">{tag.reviewers}</strong></span><span className="sr-only">, {tag.reviewers} reviewers</span></span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        {collapsed.hidden > 0 && (
          <Button type="button" variant="ghost" size="sm" className="mt-3 min-h-11 text-muted-foreground" aria-expanded={expanded} aria-controls={contentId} onClick={() => setExpanded(value => !value)}>
            {expanded ? 'Show fewer' : showMoreLabel(collapsed.hidden)}
            {expanded ? <ChevronUp aria-hidden="true" className="ml-1 h-4 w-4" /> : <ChevronDown aria-hidden="true" className="ml-1 h-4 w-4" />}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}