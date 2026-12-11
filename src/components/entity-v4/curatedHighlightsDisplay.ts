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

const MOBILE_LIMIT = 6;
const MOBILE_TYPED_SLOTS = 2;
const isTyped = (tag: CuratedTagSignal) => tag.source === 'custom';

/**
 * Phone selection, at most six mentions and never more than a group's limit:
 * 1. every group keeps its first server-ranked mention, so a reviewer-typed phrase never replaces a group's leader;
 * 2. up to two places go to the reviewer-typed phrases with the most reviewers, one per group;
 * 3. the rest go to the next server-ranked mention with the most reviewers, preferring the group showing fewest.
 * Chosen mentions keep their server order; counts and eligibility are never touched.
 */
function mobileSelection(groups: MentionGroup[]): Array<Set<number>> {
  const picked = groups.map(group => new Set<number>(group.tags.length ? [0] : []));
  const hasRoom = (index: number) => picked[index].size < MENTION_LIMITS[groups[index].field];
  let used = picked.reduce((sum, set) => sum + set.size, 0);
  let typedShown = groups.filter(group => group.tags[0] && isTyped(group.tags[0])).length;

  const typed = groups
    .flatMap((group, g) => group.tags.map((tag, t) => ({ tag, g, t })))
    .filter(({ tag, t }) => t > 0 && isTyped(tag))
    .sort((a, b) => b.tag.reviewers - a.tag.reviewers || a.g - b.g || a.t - b.t);
  const typedGroups = new Set<number>();
  for (const { g, t } of typed) {
    if (used >= MOBILE_LIMIT || typedShown >= MOBILE_TYPED_SLOTS) break;
    if (typedGroups.has(g) || !hasRoom(g)) continue;
    picked[g].add(t); typedGroups.add(g); used += 1; typedShown += 1;
  }

  while (used < MOBILE_LIMIT) {
    let next: { g: number; t: number } | undefined;
    groups.forEach((group, g) => {
      if (!hasRoom(g)) return;
      const t = group.tags.findIndex((_, index) => !picked[g].has(index));
      if (t < 0) return;
      const best = next && groups[next.g].tags[next.t];
      const reviewers = group.tags[t].reviewers;
      if (!best || reviewers > best.reviewers || (reviewers === best.reviewers && picked[g].size < picked[next!.g].size)) next = { g, t };
    });
    if (!next) break;
    picked[next.g].add(next.t); used += 1;
  }
  return picked;
}

/** Desktop and expanded views keep a prefix of each server-ordered group; phones use `mobileSelection`. */
export function visibleMentions(groups: MentionGroup[], mobile: boolean, expanded: boolean) {
  const picked = mobile && !expanded ? mobileSelection(groups) : undefined;
  const visible = groups.map((group, index) => {
    if (picked) return { ...group, tags: group.tags.filter((_, t) => picked[index].has(t)) };
    return { ...group, tags: expanded ? group.tags : group.tags.slice(0, MENTION_LIMITS[group.field]) };
  });
  const hidden = groups.reduce((sum, group, index) => sum + group.tags.length - visible[index].tags.length, 0);
  return { groups: visible, hidden };
}

export const showMoreLabel = (hidden: number) => `Show ${hidden} more ${hidden === 1 ? 'mention' : 'mentions'}`;
