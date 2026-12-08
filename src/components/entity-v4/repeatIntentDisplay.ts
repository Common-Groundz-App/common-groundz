import type { RepeatIntentSignal } from '@/services/decisionSignalService';
import { repeatIntentStatement } from '@/components/profile/reviews/questionnaire/repeatIntentStatement';

export type RepeatIntentDisplay =
  | { kind: 'hidden' | 'sparse' }
  | { kind: 'eligible'; rate: number; yes: number; respondents: number };

/** Presentation only: the server owns applicability, eligibility, the rate and the respondent population. */
export function repeatIntentDisplay(signal: RepeatIntentSignal): RepeatIntentDisplay {
  if (!signal.applicable) return { kind: 'hidden' };
  if (signal.display_eligible && signal.yes_rate !== null) {
    return { kind: 'eligible', rate: signal.yes_rate, yes: signal.yes, respondents: signal.respondents };
  }
  return { kind: 'sparse' };
}

export interface RepeatIntentCopy { label: string; phrase: string }

/**
 * Wording from the canonical reader repeat-intent phrases ("Would visit again").
 * Returns null for types with no repeat intent (course) and for unknown types,
 * which are never treated as `others`.
 */
export function repeatIntentCopy(entityType: string | null | undefined): RepeatIntentCopy | null {
  const statement = repeatIntentStatement(entityType, 'yes');
  if (!statement) return null;
  return {
    label: statement.replace(/\b[a-z]/g, c => c.toUpperCase()),
    phrase: statement.charAt(0).toLowerCase() + statement.slice(1),
  };
}
