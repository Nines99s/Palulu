// Inspect the locked special table without changing the source used for the next build.
import { buildSnapshot } from './lib/snapshot.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';

const { meta, uniqueBreeds } = buildSnapshot();
mkdirSync('.tmp', { recursive: true });
writeFileSync('.tmp/unique-review.json', JSON.stringify({
  rules: uniqueBreeds,
  excluded: meta.excludedRules,
  children: [...new Set(uniqueBreeds.map((r) => r.child))].sort(),
}, null, 2));
console.log('Review .tmp/unique-review.json');
