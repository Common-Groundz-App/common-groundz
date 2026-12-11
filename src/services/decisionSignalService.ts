import { supabase } from '@/integrations/supabase/client';

/**
 * Phase 12B decision-signal contract (RPC `get_entity_decision_signals`, version 1).
 * Data layer only: no presentation thresholds live here beyond the server's
 * `display_eligible` flags, and rates are null below the server's gates.
 */
export interface RecommendationSignal {
  yes: number; maybe: number; no: number;
  explicit_respondents: number;
  display_eligible: boolean;
  yes_rate: number | null;
  inferred_yes: number; inferred_no: number; unknown: number;
}
export interface RepeatIntentSignal {
  applicable: boolean;
  yes: number; maybe: number; no: number;
  respondents: number;
  display_eligible: boolean;
  yes_rate: number | null;
}
export interface RatingSignal {
  respondents: number;
  average: number | null;
  distribution: Record<'1' | '2' | '3' | '4' | '5', number>;
}
export interface CuratedTagSignal {
  id: string; label: string; sentiment: string | null; emoji: string | null;
  reviewers: number; display_eligible: boolean;
  /** Step 3B: 'custom' = a recurring reviewer-typed phrase. Internal only; never shown as a badge. */
  source?: 'canonical' | 'custom';
}
export interface CuratedFieldSignal { respondents: number; display_eligible: boolean; tags: CuratedTagSignal[] }
export interface AttributeSignal { id: string; label: string; respondents: number; average: number }
export interface ScopeSignals {
  total_reviews: number;
  recommendation: RecommendationSignal;
  repeat_intent: RepeatIntentSignal;
  rating: RatingSignal;
  timeline: { reviews_with_updates: number; total_updates: number };
  curated: Record<string, CuratedFieldSignal>;
  attributes: AttributeSignal[];
}
export interface EntityDecisionSignals {
  version: 1;
  entity_id: string;
  entity_eligible: boolean;
  community: ScopeSignals;
  /** null for guests; an (possibly empty) scope for signed-in viewers. */
  circle: ScopeSignals | null;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isCount = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isRate = (v: unknown) => v === null || (typeof v === 'number' && v >= 0 && v <= 100);

function isScope(v: unknown): v is ScopeSignals {
  if (!isObj(v) || !isCount(v.total_reviews)) return false;
  const r = v.recommendation, p = v.repeat_intent, g = v.rating, t = v.timeline;
  if (!isObj(r) || !['yes', 'maybe', 'no', 'explicit_respondents', 'inferred_yes', 'inferred_no', 'unknown'].every(k => isCount(r[k]))) return false;
  if (!isRate(r.yes_rate) || typeof r.display_eligible !== 'boolean') return false;
  if (!isObj(p) || !['yes', 'maybe', 'no', 'respondents'].every(k => isCount(p[k])) || !isRate(p.yes_rate) || typeof p.applicable !== 'boolean') return false;
  if (!isObj(g) || !isCount(g.respondents) || !(g.average === null || typeof g.average === 'number')) return false;
  if (!isObj(g.distribution) || !['1', '2', '3', '4', '5'].every(k => isCount((g.distribution as Record<string, unknown>)[k]))) return false;
  if (!isObj(t) || !isCount(t.reviews_with_updates) || !isCount(t.total_updates)) return false;
  if (!isObj(v.curated) || !Array.isArray(v.attributes)) return false;
  return Object.values(v.curated).every(f => isObj(f) && isCount(f.respondents) && Array.isArray(f.tags));
}

/** Fail-closed parser: an unexpected shape throws instead of rendering partial signals. */
export function parseEntityDecisionSignals(raw: unknown, expectGuest: boolean): EntityDecisionSignals {
  if (!isObj(raw) || raw.version !== 1 || typeof raw.entity_id !== 'string' || typeof raw.entity_eligible !== 'boolean' || !isScope(raw.community)) {
    throw new Error('Unexpected decision-signal payload');
  }
  if (expectGuest ? raw.circle !== null : !isScope(raw.circle)) {
    throw new Error('Decision-signal Circle scope does not match the viewer');
  }
  return raw as unknown as EntityDecisionSignals;
}

export async function fetchEntityDecisionSignals(
  entityId: string, viewerId: string | null, signal?: AbortSignal,
): Promise<EntityDecisionSignals> {
  let q = supabase.rpc('get_entity_decision_signals' as never, { p_entity_id: entityId } as never);
  if (signal) q = (q as any).abortSignal(signal);
  const { data, error } = await q;
  if (error) throw error;
  return parseEntityDecisionSignals(data, viewerId === null);
}