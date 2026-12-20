// Deterministic, offline. Only replace the application snapshot after validation.
import { writeFileSync, renameSync } from 'node:fs';
import { buildSnapshot, output, validate } from './lib/snapshot.mjs';

const data = buildSnapshot();
validate(data);
const temp = new URL('breeding-data.' + process.pid + '.tmp', output);
writeFileSync(temp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
renameSync(temp, output);
console.log('Generated', data.meta.dataVersion, data.meta.breedableCount, 'breeding species');
