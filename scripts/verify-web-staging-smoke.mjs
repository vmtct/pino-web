import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

export const STAGE_ORIGIN = 'https://pino-web-staging.minhtri-van42.workers.dev';
const BUILD = '/build-info.json';
const BRIDGE = '/api/pino-core/open-studio/sessions';
const isSha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const denied = status => status === 401 || status === 403 || status === 429 || (status >= 300 && status < 400);

export async function verifyStagingSmoke({
  sha, origin = STAGE_ORIGIN, fetcher = fetch, pause = sleep,
  clock = () => performance.now(), timeoutMs = 360000, intervalMs = 5000,
  maxAttempts = 72, report = console.log
}) {
  if (!isSha(sha) || origin !== STAGE_ORIGIN) throw Error('Invalid exact Staging smoke target');
  const deadline = clock() + timeoutMs;
  async function probe(path) {
    const remaining = deadline - clock();
    if (remaining <= 0) return { reason: 'deadline' };
    let r;
    try {
      r = await fetcher(origin + path, {
        method: 'GET', redirect: 'manual', cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
        signal: AbortSignal.timeout(Math.max(1, Math.min(10000, Math.floor(remaining))))
      });
    } catch { return { reason: 'network' }; }
    try {
      if (denied(r.status)) throw Error('WEB_STAGING_SMOKE_DENIED ' + path + ' HTTP ' + r.status);
      if (r.status !== 200) return { reason: 'HTTP_' + r.status };
      if (path === BRIDGE) {
        return r.headers.get('x-pino-schedule-source')?.trim().toLowerCase() === 'core'
          ? { pass: true } : { reason: 'bridge_not_core' };
      }
      let j;
      try { j = await r.json(); } catch { return { reason: 'invalid_build_info' }; }
      const values = ['commit', 'sha', 'sourceSha'].filter(k => j && Object.hasOwn(j,k)).map(k => j[k]);
      return values.length > 0 && values.every(v => isSha(v) && v === sha)
        ? { pass: true } : { reason: 'identity_not_exact' };
    } finally {
      try { await r.body?.cancel(); } catch {}
    }
  }
  for (let n = 1; n <= maxAttempts && clock() < deadline; n++) {
    const before = await probe(BUILD);
    let phase = 'identity_before', result = before;
    if (before.pass) {
      phase = 'core_bridge';
      result = await probe(BRIDGE);
      if (result.pass) {
        phase = 'identity_after';
        result = await probe(BUILD);
        if (result.pass && clock() < deadline) {
          report('WEB_STAGING_SMOKE=PASS exact_sha=' + sha + ' attempt=' + n);
          return { sha, attempt: n };
        }
      }
    }
    report('WEB_STAGING_SMOKE_WAIT attempt=' + n + ' phase=' + phase + ' reason=' + (result.reason ?? 'deadline'));
    if (n < maxAttempts && clock() < deadline) await pause(Math.min(intervalMs, Math.max(0, deadline - clock())));
  }
  throw Error('WEB_STAGING_SMOKE_TIMEOUT exact identity and Core bridge did not converge');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await verifyStagingSmoke({ sha: process.env.WEB_SHA, origin: process.env.STAGING_URL });
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
