import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGE_ORIGIN, verifyStagingSmoke } from './verify-web-staging-smoke.mjs';
const SHA = 'a'.repeat(40), OLD = 'b'.repeat(40);
const json = (obj, status=200) => new Response(JSON.stringify(obj), {status,headers:{'content-type':'application/json'}});
const id = sha => json({commit:sha});
const bridge = source => new Response('[]',{headers:{'x-pino-schedule-source':source}});
function harness(queue, options={}) {
  let now = 0;
  const calls=[], logs=[], waits=[], requests=[];
  const run = () => verifyStagingSmoke({
    sha:SHA, origin:STAGE_ORIGIN, maxAttempts:3, timeoutMs:50, intervalMs:5,
    clock:()=>now, pause:async ms=>{waits.push(ms);now+=ms;},report:x=>logs.push(x),
    fetcher:async (url,opt)=>{
      calls.push(url);requests.push(opt);
      if (!queue.length) throw Error('unexpected read');
      const result=queue.shift(); if(result instanceof Error)throw result;
      return result;
    },...options
  });
  return {run,calls,logs,waits,requests};
}
test('PAP-2613 stale HTTP 200 does not pass; exact SHA plus bridge plus exact SHA passes',async()=>{
  const h=harness([id(OLD),id(SHA),bridge('core'),id(SHA)]);
  assert.deepEqual(await h.run(),{sha:SHA,attempt:2});
  assert.deepEqual(h.calls.map(x=>new URL(x).pathname),['/build-info.json','/build-info.json','/api/pino-core/open-studio/sessions','/build-info.json']);
  for(const [i,o] of h.requests.entries()){
    assert.ok(h.calls[i].startsWith(STAGE_ORIGIN+'/'));assert.equal(o.method,'GET');assert.equal(o.redirect,'manual');assert.equal(o.cache,'no-store');assert.equal(o.headers['Cache-Control'],'no-cache');assert.equal(Object.hasOwn(o.headers,'Authorization'),false);
  }
  assert.equal(h.waits.length,1);assert.ok(h.logs[0].includes('identity_not_exact'));
});
test('PAP-2613 persistent stale SHA fails closed',async()=>{
  const h=harness([id(OLD),id(OLD),id(OLD)]);
  await assert.rejects(h.run(),/WEB_STAGING_SMOKE_TIMEOUT/);
  assert.equal(h.calls.length,3);assert.equal(h.waits.length,2);
  assert.ok(h.logs.every(x=>!x.includes('=PASS')));
});
test('PAP-2613 conflicting SHA aliases cannot pass',async()=>{
  const h=harness([json({commit:SHA,sha:OLD}),json({sha:SHA,sourceSha:OLD}),id(OLD)]);
  await assert.rejects(h.run(),/TIMEOUT/);
});
test('PAP-2613 missing Core bridge must converge, then recheck exact SHA',async()=>{
  const h=harness([id(SHA),bridge('fallback'),id(SHA),bridge('core'),id(SHA)]);
  assert.equal((await h.run()).attempt,2);assert.ok(h.logs[0].includes('bridge_not_core'));
});
test('PAP-2613 post-bridge identity drift prevents premature success',async()=>{
  const h=harness([id(SHA),bridge('core'),id(OLD),id(SHA),bridge('core'),id(SHA)]);
  assert.equal((await h.run()).attempt,2);assert.ok(h.logs[0].includes('identity_after'));
});
test('PAP-2613 transient network and HTTP failure can converge without leaking response',async()=>{
  const h=harness([new Error('private details'),json({secret:'do-not-log'},503),id(SHA),bridge('core'),id(SHA)]);
  assert.equal((await h.run()).attempt,3);assert.ok(h.logs.every(x=>!x.includes('private details')&&!x.includes('do-not-log')));
});
for(const status of [302,401,403,429])test('PAP-2613 terminal denial '+status+' is not followed or retried',async()=>{
  const h=harness([new Response(null,{status,headers:{location:'https://example.test/private'}}),id(SHA)]);
  await assert.rejects(h.run(),/WEB_STAGING_SMOKE_DENIED/);assert.equal(h.calls.length,1);assert.equal(h.waits.length,0);
});
test('PAP-2613 noncanonical origin and invalid SHA fail before a network request',async()=>{
  for(const options of [{origin:'https://pinohouse.art'},{sha:'wrong'}]){
    const h=harness([],options);await assert.rejects(h.run(),/Invalid exact Staging smoke target/);assert.equal(h.calls.length,0);
  }
});
test('PAP-2613 hard time budget stops even when attempts remain',async()=>{
  const h=harness([id(OLD),id(SHA)],{timeoutMs:4});await assert.rejects(h.run(),/TIMEOUT/);assert.deepEqual(h.waits,[4]);assert.equal(h.calls.length,1);
});
test('PAP-2613 governed Stage smoke stays after deployment, uses exact Stage origin, and CI runs its regressions',()=>{
  const workflow=readFileSync(new URL('../.github/workflows/web-staging-deploy.yml',import.meta.url),'utf8');
  const ci=readFileSync(new URL('../.github/workflows/ci.yml',import.meta.url),'utf8');
  assert.match(workflow,/STAGING_URL: https:\/\/pino-web-staging\.minhtri-van42\.workers\.dev/);
  assert.ok(workflow.indexOf('npx --yes wrangler@4.134.0 deploy -c wrangler.staging.toml')<workflow.indexOf('node scripts/verify-web-staging-smoke.mjs'));
  assert.match(workflow,/node --test --experimental-strip-types test\/staging-governance\.test\.ts scripts\/verify-web-staging-smoke\.test\.mjs/);
  assert.match(ci,/scripts\/verify-web-staging-smoke\.test\.mjs/);
});
