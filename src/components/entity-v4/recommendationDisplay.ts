import type { ScopeSignals } from '@/services/decisionSignalService';

export type RecommendationDisplay =
  | { kind: 'empty' | 'sparse' }
  | { kind: 'eligible'; rate: number; yes: number; respondents: number };

/** Presentation only: the server owns eligibility, rates, and explicit populations. */
export function recommendationDisplay(scope: ScopeSignals): RecommendationDisplay {
  const signal = scope.recommendation;
  if (signal.display_eligible && signal.yes_rate !== null) {
    return { kind: 'eligible', rate: signal.yes_rate, yes: signal.yes, respondents: signal.explicit_respondents };
  }
  return { kind: scope.total_reviews === 0 ? 'empty' : 'sparse' };
}