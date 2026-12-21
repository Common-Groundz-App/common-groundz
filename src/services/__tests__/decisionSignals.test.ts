import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalDefinitions, normalizeDefinitions, type Definition } from '../../../scripts/phase12b/registry';
import { CANONICAL_ENTITY_TYPES } from '../entityType';

const sql = readFileSync('docs/phase12b/decision-signals.sql','utf8');
const match = sql.match(/\$canonical_seed\$\s*([\s\S]*?)\s*\$canonical_seed\$::jsonb/);
if (!match) throw new Error('Complete canonical seed not found in approval migration');
// Phase 13 Step 3C.1 adds five place rows on top of the Phase 12B seed (additive migration).
// Phase 13 Step 3C.2 Checkpoint 1 adds seven product rows the same way; Checkpoint 2 adds four place rows.
// Phase 13 Step 3C.3 Checkpoint 1 adds four product rows for skincare; Checkpoint 2 adds four place rows for parks & gardens.
const additions: Definition[] = ['docs/phase13/step3c1-migration.sql', 'docs/phase13/step3c2-haircare-migration.sql', 'docs/phase13/step3c2-lodging-migration.sql', 'docs/phase13/step3c3-skincare-migration.sql', 'docs/phase13/step3c3-parks-migration.sql'].flatMap((file) => {
  const text = readFileSync(file,'utf8');
  return JSON.parse(text.slice(text.indexOf("jsonb := '") + 10, text.indexOf("]';") + 1)) as Definition[];
});
const seed: Definition[] = [...JSON.parse(match[1]), ...additions];
const expected = normalizeDefinitions(canonicalDefinitions());

describe('Phase 12B complete canonical vocabulary parity', () => {
  it('compares every type, field/group, ID and relevant metadata with the app registry', () => {
    expect(normalizeDefinitions(seed)).toEqual(expected);
  });
  it('Step 4B.2 draft: its two rows are exactly what the app registers once the new attributes are switched on', () => {
    const text = readFileSync('docs/phase13/step4b2-migration.sql','utf8');
    const draft = JSON.parse(text.slice(text.indexOf("jsonb := '") + 10, text.indexOf("]';") + 1)) as Definition[];
    expect(draft.map(d=>d.id)).toEqual(['food_quality','room_comfort']);
    const activated = normalizeDefinitions(canonicalDefinitions(true));
    const combined = normalizeDefinitions([...seed, ...draft]);
    // Until the gate is switched on the live registry equals the seed alone (first test above).
    expect(activated.length === expected.length ? normalizeDefinitions(seed) : combined).toEqual(activated);
    expect(combined).toEqual(normalizeDefinitions(canonicalDefinitions(true)));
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
