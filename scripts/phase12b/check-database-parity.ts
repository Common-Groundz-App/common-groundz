import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { canonicalDefinitions, normalizeDefinitions } from './registry';
const path = process.argv[2];
if (!path) throw new Error('Provide an exported database vocabulary JSON file.');
const actual = normalizeDefinitions(JSON.parse(readFileSync(path,'utf8')));
// `--activated`: compare with the gated Step 4B attributes switched on (after Step 4B.2 is applied).
const activated = process.argv.includes('--activated');
const expected = normalizeDefinitions(activated ? canonicalDefinitions(true) : canonicalDefinitions());
if (!isDeepStrictEqual(actual,expected)) throw new Error('Database vocabulary differs: compare missing/extra IDs, types, fields and metadata.');
console.log(`Database vocabulary parity PASS: ${actual.length} normalized definitions across 15 types.`);
