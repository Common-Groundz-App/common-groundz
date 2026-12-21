import { CANONICAL_ENTITY_TYPES } from '../../src/services/entityType';
import { QUESTIONNAIRE_REGISTRY } from '../../src/components/profile/reviews/questionnaire/registry';
import { getCuratedVocabulary } from '../../src/components/profile/reviews/questionnaire/vocabularies';
import { NEW_ATTRIBUTES_ACTIVE, getAttributeCatalog } from '../../src/components/profile/reviews/questionnaire/attributeProfiles';
import { FOOD_DESCRIPTOR_TAGS } from '../../src/components/profile/reviews/FoodTagSelector';

export interface Definition {
  entity_type: string; field: string; id: string; kind: 'tag' | 'attribute' | 'choice';
  label: string; sentiment: string | null; emoji: string | null; ordinal: number;
}
/** `newAttributesActive` previews the vocabulary with the gated Step 4B attributes switched on. */
export function canonicalDefinitions(newAttributesActive: boolean = NEW_ATTRIBUTES_ACTIVE): Definition[] {
  const rows: Definition[] = [];
  for (const type of CANONICAL_ENTITY_TYPES) {
    for (const field of QUESTIONNAIRE_REGISTRY[type].sections.flatMap(s => s.fields)) {
      if (field.id === 'repeat_intent') field.options?.forEach((o, ordinal) => rows.push({entity_type:type, field:field.id, id:o.value, kind:'choice', label:o.label, sentiment:null, emoji:null, ordinal}));
      if (field.kind === 'attribute-ratings') getAttributeCatalog(type, newAttributesActive).forEach((a, ordinal) => rows.push({entity_type:type, field:field.id, id:a.id, kind:'attribute', label:a.label, sentiment:null, emoji:null, ordinal}));
      if (field.kind !== 'tags' || !field.tagSet) continue;
      if (field.tagSet === 'food') FOOD_DESCRIPTOR_TAGS.forEach((t, ordinal) => rows.push({entity_type:type, field:'food_tags', id:t.name, kind:'tag', label:t.name, sentiment:null, emoji:t.emoji, ordinal}));
      else getCuratedVocabulary(field.tagSet).forEach((t, ordinal) => rows.push({entity_type:type, field:field.id, id:t.value, kind:'tag', label:t.label, sentiment:t.sentiment, emoji:t.emoji, ordinal}));
    }
  }
  return rows.sort((a,b) => `${a.entity_type}/${a.field}/${a.id}`.localeCompare(`${b.entity_type}/${b.field}/${b.id}`, 'en'));
}
export function normalizeDefinitions(rows: Definition[]): Definition[] {
  return rows.map(r => ({entity_type:r.entity_type, field:r.field, id:r.id, kind:r.kind, label:r.label, sentiment:r.sentiment ?? null, emoji:r.emoji ?? null, ordinal:r.ordinal}))
    .sort((a,b) => `${a.entity_type}/${a.field}/${a.id}`.localeCompare(`${b.entity_type}/${b.field}/${b.id}`, 'en'));
}
