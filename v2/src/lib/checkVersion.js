import { DEVICE, REGION_CODES, compare, osOf } from './builds.js';

// OS4.0.1.0.XNLEUXM(.PRE): numbers, Android letter, device code, region code, XM
const PATTERN = /^OS\d+\.\d+\.\d+\.\d+\.[A-Z]([A-Z]{2})([A-Z]{2})XM(\.[A-Z]+)?$/;

export function parseVersion(raw) {
  const version = raw.trim().toUpperCase();
  const m = PATTERN.exec(version);
  return m && { version, device: m[1], region: REGION_CODES[m[2]], pre: !!m[3] };
}

// status: current | outdated | newer | unknown (cannot compare) | invalid (fix the input)
export function checkVersion(raw, region) {
  const v = parseVersion(raw);
  if (!v) return { status: 'invalid', title: 'That is not a full HyperOS version', detail: 'Copy the whole code, for example OS3.0.305.0.WNLMIXM.' };
  if (v.device !== DEVICE.code) return { status: 'invalid', title: 'This build is for another phone', detail: `${DEVICE.name} builds have ${DEVICE.code} in the last part, as in WNLMIXM.` };
  if (v.region !== region.name) return { status: 'invalid', title: `This is not a ${region.name} build`, detail: v.region ? `The code belongs to ${v.region}. Select ${v.region} to check it.` : 'Its region is not one this site tracks.' };
  if (!region.release) return { status: 'unknown', title: 'Nothing to compare with yet', detail: `No public release is recorded for ${region.name}.` };

  const latest = region.release.version;
  const releases = region.builds.filter(b => b.type === 'release');
  const isRelease = releases.some(b => b.version === v.version);
  const internal = !isRelease && region.builds.find(b => b.type === 'internal' && b.version === v.version);
  // Internal builds are often numbered by date, so they are ordered by the day they were seen, not by number.
  if (v.pre && !internal && osOf(v.version) === osOf(latest)) return { status: 'unknown', title: 'This is an internal test build', detail: 'It is not in the tracked history, so it cannot be ranked against the public release:', latest };
  const newer = releases.filter(b => internal ? b.date > internal.date && osOf(b.version) >= osOf(v.version) : compare(b.version, v.version) > 0).length;

  if (newer) {
    const staged = region.offered && region.offered !== latest ? ' It is still rolling out in stages, so your phone may not see it yet.' : '';
    return { status: 'outdated', title: 'An update is available', detail: `You are ${newer} release${newer > 1 ? 's' : ''} behind.${staged} Latest public release for ${region.name}:`, latest };
  }
  if (v.version === latest) {
    const next = region.pilot ? ` ${region.pilot.version} is with Mi Pilot beta testers.` : region.ready ? ` ${region.ready.version} is ready, but not rolling out yet.` : '';
    return { status: 'current', title: 'Your phone is up to date', detail: `This is the latest public release for ${region.name}.${next}` };
  }
  const why = v.version === region.pilot?.version ? 'It is a Mi Pilot build for beta testers.' : v.version === region.ready?.version ? 'It is ready, but not rolling out to everyone yet.' : internal || v.pre ? 'It is an internal test build.' : 'It is not in the tracked history.';
  return { status: 'newer', title: 'Newer than the public release', detail: `${why} Latest public release for ${region.name}:`, latest };
}
