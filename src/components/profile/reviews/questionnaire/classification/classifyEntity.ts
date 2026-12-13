/**
 * Phase 13 Step 3C.1 (Checkpoint A) — provider-neutral entity classification.
 *
 *   raw entity facts → profile family → (activation gate) → questionnaire profile
 *
 * Pure and deterministic: no React, no network, never mutates its input, and
 * the result does not depend on the order of provider types.
 *
 * Precedence:
 *  1. Verified admin override (caller-supplied; never read from entity metadata,
 *     which is not an admin-only store).
 *  2. Explicit category mapping and provider primary type. If both exist and
 *     disagree, fall back.
 *  3. Provider type list, only when every non-neutral type is recognised and
 *     they all agree on one family.
 *  4. Canonical questionnaire fallback.
 *
 * Any doubt (conflict, unknown type, wrong canonical type, malformed data)
 * resolves to `general`, i.e. today's canonical questionnaire.
 */
import { parseEntityTypeAtBoundary, type CanonicalEntityType } from '@/services/entityType';
import {
  CATEGORY_PROFILE_FAMILIES,
  GENERAL_FAMILY,
  PROFILE_FAMILIES,
  familyAppliesTo,
  isSpecificProfileFamily,
  type ProfileFamilyId,
  type SpecificProfileFamilyId,
} from './profileFamilies';
import { lookupProviderType, type ProviderTypeEntry } from './providerTypeInventory';

export type ClassificationSource =
  | 'admin_override'
  | 'category_mapping'
  | 'provider_primary'
  | 'provider_types'
  | 'canonical_fallback';

export type ClassificationFallbackReason =
  | 'invalid_canonical_type'
  | 'no_evidence'
  | 'conflicting_families'
  | 'conflicting_evidence'
  | 'unknown_provider_type';

export interface ClassifyEntityInput {
  /** Raw entity type as stored/returned. */
  type: unknown;
  /** Raw `entities.metadata`; only `types` and `primaryType`/`primary_type` are read. */
  metadata?: unknown;
  /** `entities.category_id`. */
  categoryId?: string | null;
  /** A profile family confirmed by an admin through a verified path. */
  verifiedProfileOverride?: string | null;
}

export interface EntityClassification {
  /** Null only when the raw type does not parse to one of the 15 canonical types. */
  canonicalType: CanonicalEntityType | null;
  profileFamily: ProfileFamilyId;
  /** Provider subtype that named the family (e.g. `restaurant`), when provider-derived. */
  resolvedSubtype: string | null;
  source: ClassificationSource;
  /** Set exactly when `source` is `canonical_fallback`. */
  fallbackReason: ClassificationFallbackReason | null;
  /** Whether the resolved family currently has a specialised profile switched on. */
  isActiveProfile: boolean;
  /** Profile the questionnaire must use: the family when active, else `canonical`. */
  questionnaireProfile: SpecificProfileFamilyId | 'canonical';
  /** Explainability only. Sorted, de-duplicated. */
  evidence: {
    families: SpecificProfileFamilyId[];
    unknownProviderTypes: string[];
  };
}

function fallback(
  canonicalType: CanonicalEntityType | null,
  reason: ClassificationFallbackReason,
  evidence: EntityClassification['evidence'] = { families: [], unknownProviderTypes: [] },
): EntityClassification {
  return {
    canonicalType,
    profileFamily: GENERAL_FAMILY,
    resolvedSubtype: null,
    source: 'canonical_fallback',
    fallbackReason: reason,
    isActiveProfile: false,
    questionnaireProfile: 'canonical',
    evidence,
  };
}

function resolved(
  canonicalType: CanonicalEntityType,
  family: SpecificProfileFamilyId,
  source: Exclude<ClassificationSource, 'canonical_fallback'>,
  resolvedSubtype: string | null,
  evidence: EntityClassification['evidence'],
): EntityClassification {
  const active = PROFILE_FAMILIES[family].active;
  return {
    canonicalType,
    profileFamily: family,
    resolvedSubtype,
    source,
    fallbackReason: null,
    isActiveProfile: active,
    questionnaireProfile: active ? family : 'canonical',
    evidence,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : null;
}

export function classifyEntity(input: ClassifyEntityInput): EntityClassification {
  const canonicalType = parseEntityTypeAtBoundary(input.type);
  if (!canonicalType) return fallback(null, 'invalid_canonical_type');

  const applies = (family: SpecificProfileFamilyId) => familyAppliesTo(family, canonicalType);

  // 1. Verified admin override.
  const override = readString(input.verifiedProfileOverride);
  if (override && isSpecificProfileFamily(override) && applies(override)) {
    return resolved(canonicalType, override, 'admin_override', null, { families: [override], unknownProviderTypes: [] });
  }

  const metadata = isPlainObject(input.metadata) ? input.metadata : {};
  const rawTypes = Array.isArray(metadata.types) ? metadata.types : [];

  // Provider type list, order-independent.
  const domain = new Map<string, ProviderTypeEntry>();
  const unknown = new Set<string>();
  for (const raw of rawTypes) {
    const value = readString(raw);
    if (!value) continue;
    const found = lookupProviderType(value);
    if (found.kind === 'unknown') unknown.add(found.type);
    else if (found.kind === 'domain' && applies(found.entry.family)) domain.set(found.type, found.entry);
  }

  // 2. Explicit category mapping + provider primary type.
  const categoryId = typeof input.categoryId === 'string' ? input.categoryId : null;
  const mapped = categoryId ? CATEGORY_PROFILE_FAMILIES[categoryId] : undefined;
  const categoryFamily = mapped && applies(mapped) ? mapped : null;

  const primaryRaw = readString(metadata.primaryType) ?? readString(metadata.primary_type);
  const primary = primaryRaw ? lookupProviderType(primaryRaw) : null;
  if (primary?.kind === 'unknown') unknown.add(primary.type);
  const primaryEntry = primary?.kind === 'domain' && applies(primary.entry.family) ? primary : null;
  if (primaryEntry) domain.set(primaryEntry.type, primaryEntry.entry);

  const families = [...new Set([...domain.values()].map((e) => e.family))].sort();
  const evidence = {
    families: [...new Set([...families, ...(categoryFamily ? [categoryFamily] : [])])].sort(),
    unknownProviderTypes: [...unknown].sort(),
  };

  if (categoryFamily && primaryEntry && primaryEntry.entry.family !== categoryFamily) {
    return fallback(canonicalType, 'conflicting_evidence', evidence);
  }
  if (categoryFamily) return resolved(canonicalType, categoryFamily, 'category_mapping', null, evidence);
  if (primaryEntry) {
    return resolved(canonicalType, primaryEntry.entry.family, 'provider_primary', primaryEntry.type, evidence);
  }

  // 3. Provider type list: every non-neutral type recognised, one family only.
  if (unknown.size > 0) return fallback(canonicalType, 'unknown_provider_type', evidence);
  if (families.length === 0) return fallback(canonicalType, 'no_evidence', evidence);
  if (families.length > 1) return fallback(canonicalType, 'conflicting_families', evidence);

  const family = families[0];
  const subtype = [...domain.entries()]
    .filter(([, e]) => e.family === family)
    .sort((a, b) => a[1].rank - b[1].rank || a[0].localeCompare(b[0]))[0][0];
  return resolved(canonicalType, family, 'provider_types', subtype, evidence);
}
