import type { CuratedTagSignal, EntityDecisionSignals } from '@/services/decisionSignalService';
import type { useEntityDecisionSignals } from '@/hooks/useEntityDecisionSignals';

export type DecisionSignalsState = Pick<ReturnType<typeof useEntityDecisionSignals>, 'data' | 'isPending' | 'isError'>;
export type MentionField = 'liked' | 'could_be_better' | 'best_for' | 'food_tags';
export interface MentionGroup { field: MentionField; label: string; tags: CuratedTagSignal[] }
export const MENTION_LIMITS: Record<MentionField, number> = { liked: 3, could_be_better: 2, best_for: 3, food_tags: 3 };
const GROUPS: Array<{ field: MentionField; label: string }> = [
  { field: 'liked', label: 'Highlights' },
  { field: 'could_be_better', label: 'Watch-outs' },
  { field: 'best_for', label: 'Best For' },
  { field: 'food_tags', label: 'Food descriptors' },
];

/** Server flags and array order are authoritative; never merge free text or recount reviewers. */
export function curatedHighlightsDisplay(data: EntityDecisionSignals | undefined, entityType?: string | null): MentionGroup[] {
  if (!data?.entity_eligible) return [];
  return GROUPS.flatMap(({ field, label }) => {
    if (field === 'food_tags' && entityType !== 'food') return [];
    const signal = data.community.curated[field];
    if (signal?.display_eligible !== true) return [];
    const seen = new Set<string>();
    const tags = signal.tags.filter(tag => {
      if (tag.display_eligible !== true || seen.has(tag.id)) return false;
      seen.add(tag.id);
      return true;
    });
    return tags.length ? [{ field, label, tags }] : [];
  });
}

/** Preserve a prefix of each server-ordered group, reserving one mobile slot per group. */
export function visibleMentions(groups: MentionGroup[], mobile: boolean, expanded: boolean) {
  const counts = groups.map(group => expanded ? group.tags.length : Math.min(group.tags.length, MENTION_LIMITS[group.field]));
  if (mobile && !expanded) {
    counts.fill(1);
    let used = counts.length;
    while (used < 6) {
      let next = -1;
      groups.forEach((group, index) => {
        const tag = group.tags[counts[index]];
        if (!tag || counts[index] >= MENTION_LIMITS[group.field]) return;
        const best = next < 0 ? undefined : groups[next].tags[counts[next]];
        if (!best || tag.reviewers > best.reviewers) next = index;
      });
      if (next < 0) break;
      counts[next] += 1;
      used += 1;
    }
  }
  const visible = groups.map((group, index) => ({ ...group, tags: group.tags.slice(0, counts[index]) }));
  const hidden = groups.reduce((sum, group, index) => sum + group.tags.length - counts[index], 0);
  return { groups: visible, hidden };
}