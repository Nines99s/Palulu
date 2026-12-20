import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSnapshot, output, validate, verifyMap, lock, reference } from './lib/snapshot.mjs';

import { digest } from './lib/data-review.mjs';
import { archivePath, json } from './lib/release-store.mjs';

const data = JSON.parse(readFileSync(output));
validate(data);
verifyMap();
assert.deepEqual(data, buildSnapshot(), 'Snapshot drift detected. Review inputs and run npm run generate-data.');
const { manifest, report, source, approval } = json(archivePath('.', lock.dataVersion));
assert.deepEqual(manifest, lock);
assert.equal(digest(source), digest(reference), 'Source differs from archive');
assert.equal(report.snapshotSha256, digest(data), 'Output differs from archive');
if (lock.dataVersion !== '1.0-r2') {
  assert.equal(approval.target, digest({ manifest, source, report }));
  assert.equal(approval.previous, digest(json(archivePath('.', approval.previousVersion))));
}
console.log('Validated', data.meta.dataVersion, data.pals.length, 'species,',
  data.uniqueBreeds.length, 'conditional/cross rules,', data.meta.formulaEligibleCount, 'formula children');
