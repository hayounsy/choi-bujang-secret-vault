import assert from 'node:assert/strict';
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  copyFileSync,
  mkdtempSync,
  unlinkSync
} from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkDecider } from './decider-test.mjs';

const root = resolve('artifacts/stage10');
const baseline = join(root, 'baseline');
const manifestPath = join(root, 'manifest.json');

const expectedFiles = [
  'allowedRoutes.json',
  'db-policies.txt',
  'db-privileges.txt',
  'db-rls.txt',
  'decider.mjs',
  'detect.mjs',
  'notes.js',
  'resources.mjs',
  'verify-login.mjs',
  'version.txt'
];

function readJson(path) {
  return JSON.parse(
    readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
  );
}

function hash(path) {
  return createHash('sha256')
    .update(readFileSync(path))
    .digest('hex');
}

function verify(directory, manifest) {
  assert.deepEqual(
    manifest.map(item => item.file).sort(),
    [...expectedFiles].sort(),
    'Incomplete manifest'
  );

  for (const item of manifest) {
    const path = join(directory, item.file);

    assert.ok(
      existsSync(path),
      `Missing backup: ${item.file}`
    );

    assert.equal(
      hash(path),
      item.sha256.toLowerCase(),
      `Hash mismatch: ${item.file}`
    );
  }
}

const manifest = readJson(manifestPath);

verify(baseline, manifest);
console.log('PASS: baseline integrity');

const version = readFileSync(
  join(baseline, 'version.txt'), 'utf8'
).trim();

assert.ok(version.startsWith('e203a2fc2aa3'));
console.log('Restore version:', version);

const workspace = mkdtempSync(
  join(root, 'verification-')
);

function createCopy(name) {
  const directory = join(workspace, name);
  mkdirSync(directory);

  for (const item of manifest) {
    copyFileSync(
      join(baseline, item.file),
      join(directory, item.file)
    );
  }

  return directory;
}

const missing = createCopy('missing-test');
unlinkSync(join(missing, 'decider.mjs'));

assert.throws(
  () => verify(missing, manifest),
  /Missing backup/
);

console.log('PASS: missing backup rejected');

const invalid = createCopy('hash-test');

writeFileSync(
  join(invalid, 'decider.mjs'),
  '// synthetic invalid backup'
);

assert.throws(
  () => verify(invalid, manifest),
  /Hash mismatch/
);

console.log('PASS: invalid hash rejected');

const trial = createCopy('restore-test');
const target = join(trial, 'decider.mjs');

const original = readFileSync(target, 'utf8');

assert.ok(
  original.includes('request.deviceRegistered !== true')
);

const altered = original.replace(
  'request.deviceRegistered !== true',
  'request.deviceRegistered === true'
);

writeFileSync(target, altered);

const changed = manifest.filter(
  item => hash(join(trial, item.file))
    !== item.sha256.toLowerCase()
);

assert.deepEqual(
  changed.map(item => item.file),
  ['decider.mjs']
);

console.log('Restore scope: decider.mjs');
console.log('- request.deviceRegistered !== true');
console.log('+ request.deviceRegistered === true');

verify(baseline, manifest);

for (const item of changed) {
  copyFileSync(
    join(baseline, item.file),
    join(trial, item.file)
  );
}

verify(trial, manifest);

console.log('PASS: selective policy restore');

const restored = await import(
  pathToFileURL(target).href
);

const results = await checkDecider({
  decide: restored.decide,
  ruleIds: restored.RULE_IDS
});

for (const item of results) {
  assert.ok(item.passed, item.name);
  console.log('PASS: restored policy test');
}

verify(baseline, manifest);

console.log('PASS: baseline preserved');
console.log('All stage 10 policy checks passed');
