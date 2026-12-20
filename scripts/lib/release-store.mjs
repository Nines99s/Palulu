import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { buildSnapshot, hash, lock, reference } from './snapshot.mjs';
import { digest, encode, evidence } from './data-review.mjs';

const reviewed = 'paldb-reviewed.json';
const paths = ['scripts/sources/' + reviewed, 'src/data/breeding-data.json', 'scripts/sources/data-lock.json'];
export const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
export const archivePath = (root, version) => {
  assert.match(version, /^1\.0-r[1-9]\d*$/);
  return join(root, 'data-releases', version + '.json');
};

export function prepare(source, version, createContext) {
  const data = buildSnapshot(source, version);
  const ctx = createContext(data);
  const manifest = { ...lock, dataVersion: version, hashes: { ...lock.hashes, [reviewed]: digest(source) } };
  const report = evidence(data, source, ctx);
  return { data, ctx, bundle: { manifest, source, report } };
}

export function verifyArchive(archive, createContext) {
  const { manifest, source, report } = archive;
  const prepared = prepare(source, manifest.dataVersion, createContext);
  assert(digest(prepared.bundle) === digest({ manifest, source, report }), 'Archive evidence mismatch');
  return prepared;
}

export function checkApproval(approval, diff) {
  assert(diff.delta.length > 0, 'No record changes to release');
  assert.equal(diff.blockers.length, 0, 'Resolve blockers first');
  assert.equal(approval.digest, digest(diff), 'Review digest mismatch');
  assert(approval.reviewer?.trim() && approval.reason?.trim(), 'Reviewer and reason required');
}

function replace(file, content) {
  const temp = file + '.' + randomUUID() + '.tmp';
  writeFileSync(temp, content, { flag: 'wx' });
  renameSync(temp, file);
}

// All paths are fixed. The lock is written last. A failed post-switch regression restores all three files.
export function switchRelease(root, current, target, afterSwitch, rollback = false) {
  const active = current.bundle.manifest.dataVersion;
  const next = target.bundle.manifest.dataVersion;
  const files = paths.map((name) => join(root, name));
  const serialized = ({ bundle, data }) => [bundle.source, data, bundle.manifest].map(encode);
  const guard = join(root, '.tmp', 'publishing.lock');
  mkdirSync(join(root, '.tmp'), { recursive: true });
  writeFileSync(guard, String(process.pid), { flag: 'wx' });
  let recover = false;
  try {
    const original = files.map((file) => readFileSync(file, 'utf8'));
    serialized(current).forEach((content, i) => assert.equal(hash(original[i]), hash(content), 'Live file changed: ' + paths[i]));
    const before = json(archivePath(root, active));
    const { approval, ...archived } = before;
    assert.equal(digest(archived), digest(current.bundle), 'Active archive mismatch');
    const path = archivePath(root, next);
    const { approval: nextApproval, ...bundle } = target.bundle;
    if (rollback) {
      assert.equal(approval?.previous, digest(json(path)), 'Not the previous release');
      assert.equal(digest(json(path)), digest(target.bundle), 'Rollback archive changed');
    } else {
      assert.equal(nextApproval?.previous, digest(before), 'Stale base release');
      assert.equal(nextApproval?.target, digest(bundle), 'Unapproved target');
      if (existsSync(path)) assert.equal(digest(json(path)), digest(target.bundle), 'Version already used');
      else writeFileSync(path, encode(target.bundle), { flag: 'wx' });
    }
    const incoming = serialized(target);
    try {
      incoming.forEach((content, i) => replace(files[i], content));
      afterSwitch();
    } catch (error) {
      recover = true;
      original.forEach((content, i) => replace(files[i], content));
      recover = false;
      throw error;
    }
  } finally {
    if (!recover) unlinkSync(guard);
  }
}

export function currentRelease(createContext) {
  const result = prepare(reference, lock.dataVersion, createContext);
  assert.deepEqual(result.bundle.manifest, lock);
  return result;
}
