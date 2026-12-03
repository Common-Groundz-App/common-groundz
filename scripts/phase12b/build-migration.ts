import { readFileSync, writeFileSync } from 'node:fs';
import { canonicalDefinitions } from './registry';
const template = readFileSync('docs/phase12b/migration.template.sql', 'utf8');
const seed = JSON.stringify(canonicalDefinitions(), null, 2);
writeFileSync('docs/phase12b/decision-signals.sql', template.replace('__CANONICAL_SEED__', seed));
console.log(`Prepared migration with ${canonicalDefinitions().length} canonical definitions; no database contacted.`);
