import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readBuilds } from './builds.js';
import { checkVersion, parseVersion } from './checkVersion.js';

const post = (type, region, version, date) => ({ id: 1, type, region, version, date });
const mukul = (stage, region, version, date) => ({ stage, region, version, date });
const server = (region, version, at, current) => ({ region, version, current, firstSeen: `${at}T00:00:00Z`, lastSeen: `${at}T00:00:00Z` });
const site = readBuilds({
  telegram: [
    post('release', 'Global', 'OS3.0.9.0.WNLMIXM', '2026-05-01'), post('release', 'Global', 'OS3.0.305.0.WNLMIXM', '2026-12-21'),
    post('internal', 'Global', 'OS4.0.261114.1.XNLMIXM.PRE', '2026-11-14'),
    post('internal', 'EEA', 'OS4.0.261110.1.XNLEUXM.PRE', '2026-11-10'),
  ],
  mukul: [
    mukul('ready', 'Global', 'OS4.0.1.0.XNLMIXM', '2026-12-25'),
    mukul('ready', 'EEA', 'OS4.0.1.0.XNLEUXM', '2026-12-10'), mukul('public', 'EEA', 'OS4.0.1.0.XNLEUXM', '2026-12-21'),
    mukul('pilot', 'India', 'OS4.0.1.0.XNLINXM', '2026-12-26'),
  ],
  server: [server('Global', 'OS3.0.9.0.WNLMIXM', '2026-12-01', true), server('EEA', 'OS4.0.1.0.XNLEUXM', '2026-12-21', true)],
});
const region = name => site.regions.find(r => r.name === name);
const status = (v, name) => checkVersion(v, region(name)).status;

test('compares against the selected region', () => {
  assert.equal(status(' os4.0.1.0.xnleuxm ', 'EEA'), 'current');
  assert.equal(status('OS3.0.9.0.WNLMIXM', 'Global'), 'outdated'); // 9 < 305, not a text comparison
  assert.match(checkVersion('OS3.0.9.0.WNLMIXM', region('Global')).detail, /1 release behind.*stages/);
  assert.equal(status('OS4.0.1.0.XNLMIXM', 'Global'), 'newer');
  assert.equal(status('OS4.0.261114.1.XNLMIXM.PRE', 'Global'), 'newer'); // HyperOS 3 release is no update for a HyperOS 4 test build
  assert.equal(status('OS4.0.261110.1.XNLEUXM.PRE', 'EEA'), 'outdated'); // older by date, though its number is higher
});

test('does not guess', () => {
  assert.equal(status('OS4.0.261201.1.XNLEUXM.PRE', 'EEA'), 'unknown');
  assert.equal(status('OS4.0.1.0.XNLINXM', 'India'), 'unknown'); // only a Mi Pilot build exists
  assert.equal(status('OS4.0.1.0.XNLEUXM', 'Global'), 'invalid');
  assert.equal(status('OS3.0.1.0.WMRMIXM', 'Global'), 'invalid');
  assert.equal(status('', 'EEA'), 'invalid');
});

test('stages: ready until shipped, pilot is not public', () => {
  assert.equal(region('Global').ready.version, 'OS4.0.1.0.XNLMIXM');
  assert.equal(region('EEA').ready, null);
  assert.equal(region('EEA').release.date, '2026-12-21');
  assert.equal(region('India').release, null);
  assert.equal(region('India').pilot.version, 'OS4.0.1.0.XNLINXM');
  assert.deepEqual(site.outIn, ['EEA']);
});

test('the real data file: every build parses, every latest release checks as current', () => {
  const real = readBuilds(JSON.parse(readFileSync(new URL('../../../data/builds.json', import.meta.url))));
  assert.ok(real.regions.length >= 7);
  for (const r of real.regions) {
    for (const b of r.builds) assert.equal(parseVersion(b.version)?.region, r.name, b.version);
    if (r.release) assert.equal(checkVersion(r.release.version, r).status, 'current', r.release.version);
  }
});
