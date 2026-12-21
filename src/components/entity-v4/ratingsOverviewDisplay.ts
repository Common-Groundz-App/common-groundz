import type { EntityDecisionSignals } from '@/services/decisionSignalService';

export interface OverallRatingDisplay { rating: number; reviewCount: number; countLabel: string }
export interface AttributeRatingRow { id: string; label: string; average: number; respondents: number; countLabel: string }

const plural = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'review' : 'reviews'}`;

/**
 * Overall score for the Ratings Overview card: the same live entity stats the page header shows.
 * Never derived from attribute averages. Null (card hidden) until there is at least one rated review.
 */
export function overallRatingDisplay(
  stats: { averageRating: number | null; reviewCount: number } | null | undefined,
): OverallRatingDisplay | null {
  const reviewCount = stats?.reviewCount ?? 0;
  const rating = stats?.averageRating ?? 0;
  if (!(reviewCount > 0) || !(rating > 0)) return null;
  return { rating, reviewCount, countLabel: plural(reviewCount) };
}

/**
 * Community attribute averages, shown from the first respondent.
 * Each row keeps its own respondent count; rows nobody rated are dropped.
 *
 * `display` is the entity's resolved detail list (`getEntityProfileAttributes`): when given, only
 * those details are shown, in that order. It is presentation only — the averages are untouched and
 * details outside the list stay in the data and in individual reviews. Without it: server order.
 */
export function attributeRatingRows(
  data: EntityDecisionSignals | undefined,
  display?: readonly { id: string }[] | null,
): AttributeRatingRow[] {
  if (!data?.entity_eligible) return [];
  const seen = new Set<string>();
  const order = display ? display.map(d => d.id) : null;
  const source = order
    ? [...data.community.attributes]
        .filter(attribute => order.includes(attribute?.id))
        .sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id))
    : data.community.attributes;
  return source.flatMap(attribute => {
    const { id, label, respondents, average } = attribute;
    if (typeof id !== 'string' || typeof label !== 'string' || seen.has(id)) return [];
    if (!Number.isInteger(respondents) || respondents < 1) return [];
    if (typeof average !== 'number' || !Number.isFinite(average) || average < 1 || average > 5) return [];
    seen.add(id);
    return [{ id, label, average, respondents, countLabel: plural(respondents) }];
  });
}
