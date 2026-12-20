import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'vite';
import { buildSnapshot, lock, output, reference, verifyMap } from './lib/snapshot.mjs';
import { compare, digest, encode, inspectSource } from './lib/data-review.mjs';
import { archivePath, checkApproval, currentRelease, json, prepare, switchRelease, verifyArchive } from './lib/release-store.mjs';

const [action, expected, reviewer, reason, raw] = process.argv.slice(2);
const root = process.cwd();
const save = (name, value) => writeFileSync('.tmp/' + name + '.json', encode(value));
const run = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });
const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
});
try {
  const { createBreedingContext } = await server.ssrLoadModule('/src/lib/breeding.ts');
  main(createBreedingContext);
} finally {
  await server.close();
}

function main(createContext) {
  mkdirSync('.tmp', { recursive: true });
  verifyMap();
  const current = currentRelease(createContext);
  assert.equal(digest(json(output)), digest(current.data), 'Application snapshot drift');
  const version = lock.dataVersion;
  if (action === 'audit') {
    save('current-release', current.bundle);
    const { eligibility, overrides, samples } = current.bundle.report;
    console.log(version, 'eligibility:', eligibility.length, 'overrides:', overrides.length, 'samples:', samples);
    return;
  }
  const archive = json(archivePath(root, version));
  const { approval: priorApproval, ...base } = archive;
  assert.equal(digest(base), digest(current.bundle), 'Active archive mismatch');
  function regress() {
    run('scripts/validate-breeding-data.mjs');
    run('--test', 'tests/breeding.test.mjs');
  }
  if (action === 'rollback') {
    assert(priorApproval?.previousVersion, 'No previous compatible release');
    const previous = json(archivePath(root, priorApproval.previousVersion));
    const target = verifyArchive(previous, createContext);
    target.bundle = previous;
    switchRelease(root, current, target, regress, true);
    console.log('Restored', previous.manifest.dataVersion);
    return;
  }

  save('data-diff', { blockers: ['Review incomplete. Check the command output.'] });
  const candidate = json('.tmp/paldb-candidate.json');
  const review = inspectSource(reference, candidate);
  let revision = Number(version.split('-r')[1]) + 1;
  while (existsSync(archivePath(root, '1.0-r' + revision))) revision++;
  const next = '1.0-r' + revision;
  const diff = { from: version, to: next, base: digest(archive), candidate: digest(candidate), ...review };
  let target;
  try {
    const preview = buildSnapshot(candidate, next);
    diff.impact = compare(current.data, preview, current.ctx, createContext(preview));
    target = prepare(candidate, next, createContext);
    diff.target = digest(target.bundle);
  } catch (error) {
    diff.blockers.push(error.message.slice(0, 500));
  }
  save('data-diff', diff);
  console.log('.tmp/data-diff.json', digest(diff), 'records:', diff.delta.length,
    'pairs:', diff.impact?.checked, 'changed:', diff.impact?.pairs.length);
  if (diff.blockers.length) throw new Error(diff.blockers.join('\n'));
  if (action === 'diff' || action === 'validate') return;
  if (action === 'approve') {
    const approval = { digest: expected, reviewer, reason, approvedAt: new Date().toISOString(),
      previousVersion: version, previous: diff.base, target: diff.target };
    checkApproval(approval, diff);
    assert(raw, 'Raw response directory required for replay');
    run('scripts/fetch-work-suitability.mjs', raw, '--verify');
    assert.equal(digest(json('.tmp/paldb-candidate.json')), diff.candidate);
    save('approval', approval);
    console.log('Recorded .tmp/approval.json');
    return;
  }
  assert.equal(action, 'publish');
  const approval = json('.tmp/approval.json');
  checkApproval(approval, diff);
  assert.equal(approval.previousVersion, version);
  target.bundle.approval = approval;
  switchRelease(root, current, target, regress);
  console.log('Published', next);
}
