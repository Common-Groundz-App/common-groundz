import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalDefinitions, normalizeDefinitions, type Definition } from '../../../scripts/phase12b/registry';
import { CANONICAL_ENTITY_TYPES } from '../entityType';

const sql = readFileSync('docs/phase12b/decision-signals.sql','utf8');
const match = sql.match(/\$canonical_seed\$\s*([\s\S]*?)\s*\$canonical_seed\$::jsonb/);
if (!match) throw new Error('Complete canonical seed not found in approval migration');
const seed: Definition[] = JSON.parse(match[1]);
const expected = normalizeDefinitions(canonicalDefinitions());

describe('Phase 12B complete canonical vocabulary parity', () => {
  it('compares every type, field/group, ID and relevant metadata with the app registry', () => {
    expect(normalizeDefinitions(seed)).toEqual(expected);
  });
  it('contains all 15 canonical entity types and no extras', () => {
    expect([...new Set(seed.map(d=>d.entity_type))].sort()).toEqual([...CANONICAL_ENTITY_TYPES].sort());
  });
  it('detects missing definitions', () => {
    expect(normalizeDefinitions(seed.slice(1))).not.toEqual(expected);
  });
  it('detects extra definitions', () => {
    expect(normalizeDefinitions([...seed,{...seed[0],id:'unexpected_extra'}])).not.toEqual(expected);
  });
  it('detects field/group drift', () => {
    expect(normalizeDefinitions(seed.map((d,i)=>i===0?{...d,field:'wrong_group'}:d))).not.toEqual(expected);
  });
  it('detects metadata drift', () => {
    expect(normalizeDefinitions(seed.map((d,i)=>i===0?{...d,label:'wrong_label'}:d))).not.toEqual(expected);
  });
  it('keeps food_tags independent with actual canonical stored labels', () => {
    expect(seed.filter(d=>d.field==='food_tags').map(d=>d.id).sort()).toEqual(['Creamy','Crunchy','Light','Rich','Savory','Spicy','Sweet','Tangy']);
    expect(seed.filter(d=>d.field==='food_tags').every(d=>d.entity_type==='food'&&d.kind==='tag')).toBe(true);
  });
  it('keeps course repeat intent nonapplicable', () => {
    expect(seed.filter(d=>d.entity_type==='course'&&d.field==='repeat_intent')).toEqual([]);
  });
  it('does not seed historical stood_out as consensus', () => {
    expect(seed.some(d=>d.field==='stood_out')).toBe(false);
  });
});
