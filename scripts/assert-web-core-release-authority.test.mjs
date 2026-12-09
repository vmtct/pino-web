import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PIN} from './assert-greenfield-core-production-authority.mjs';
import {GREENFIELD,parseWebCoreAuthorityMode,readWebCoreAuthority,createTrustedWebCoreIO} from './assert-web-core-release-authority.mjs';
const input={mode:GREENFIELD,phase:'HOSTED',issue:String(PIN.issue),run:String(PIN.run)};
const expected={sha:PIN.core,version:PIN.version,deployment:PIN.deployment,issue:input.issue,run:input.run};
test('explicit Greenfield mode and unchanged historical legacy format',()=>{
 assert.equal(parseWebCoreAuthorityMode('WEB_SHA: abc\nCONFIRM: RELEASE_PRODUCTION'),'LEGACY');
 assert.equal(parseWebCoreAuthorityMode('CORE_AUTHORITY_MODE: LEGACY'),'LEGACY');
 assert.equal(parseWebCoreAuthorityMode('CORE_AUTHORITY_MODE: '+GREENFIELD+'\r\nCONFIRM: RELEASE_PRODUCTION'),GREENFIELD);
 for(const bad of ['CORE_AUTHORITY_MODE: unknown','CORE_AUTHORITY_MODE',' CORE_AUTHORITY_MODE: '+GREENFIELD,'CORE_AUTHORITY_MODE: '+GREENFIELD+'\nCORE_AUTHORITY_MODE: LEGACY','CORE_AUTHORITY_MODE : '+GREENFIELD])assert.throws(()=>parseWebCoreAuthorityMode(bad));
});
test('HOSTED checks trusted receipt; LIVE also checks provider',async()=>{
 for(const phase of ['HOSTED','LIVE']){
  const calls=[];const io={legacy:()=>assert.fail('legacy fallback'),hosted:()=>calls.push('hosted'),live:()=>calls.push('live')};
  assert.deepEqual(await readWebCoreAuthority({...input,phase,io}),expected);
  assert.deepEqual(calls,phase==='LIVE'?['hosted','live']:['hosted']);
 }
});
test('reject unknown mode/phase, wrong pins and implicit Greenfield without IO',async()=>{
 const io={legacy:()=>assert.fail('legacy called'),hosted:()=>assert.fail('hosted called'),live:()=>assert.fail('live called')};
 for(const change of [{mode:'OTHER'},{phase:'UNKNOWN'},{issue:'1'},{run:'1'},{mode:'LEGACY'}])await assert.rejects(readWebCoreAuthority({...input,...change,io}));
});
test('receipt/provider failure terminal; never fallback',async()=>{
 for(const phase of ['HOSTED','LIVE']){
  const calls=[];const io={legacy:()=>assert.fail('fallback'),hosted:()=>{calls.push('hosted');if(phase==='HOSTED')throw Error('receipt drift')},live:()=>{calls.push('live');throw Error('provider drift')}};
  await assert.rejects(readWebCoreAuthority({...input,phase,io}));
  assert.deepEqual(calls,phase==='HOSTED'?['hosted']:['hosted','live']);
 }
});
test('legacy uses existing verifier and rejects tuple identity drift',async()=>{
 const legacy={sha:'a'.repeat(40),version:PIN.version,deployment:PIN.deployment,issue:'12',run:'34'};
 const io={legacy:(i,r)=>{assert.equal(i,'12');return legacy},hosted:()=>assert.fail('hosted fallback'),live:()=>assert.fail('greenfield provider')};
 assert.deepEqual(await readWebCoreAuthority({mode:'LEGACY',phase:'HOSTED',issue:'12',run:'34',io}),legacy);
 await assert.rejects(readWebCoreAuthority({mode:'LEGACY',phase:'LIVE',issue:'12',run:'35',io}));
});
test('trusted provider reads use existing Web custody and GET only',async()=>{
 const calls=[];const env={CORE_RELEASE_GH_TOKEN:'fixture-core',CF_ACCOUNT_ID:PIN.account,CLOUDFLARE_API_TOKEN:'fixture-web',GH_TOKEN:'fixture-team'};
 const io=createTrustedWebCoreIO({env,fetchImpl:async(url,opts)=>{calls.push({url,opts});return {ok:false}}});
 await assert.rejects(io.live());assert.equal(calls.length,1);assert.equal(calls[0].opts.method,'GET');
 assert.equal(calls[0].opts.headers.Authorization,'Bearer fixture-web');
 assert.ok(calls[0].url.endsWith('/workers/scripts/pino-core/deployments'));
 await assert.rejects(createTrustedWebCoreIO({env:{...env,CLOUDFLARE_API_TOKEN:''},fetchImpl:()=>assert.fail('missing credential')}).live());
});
test('canonical proof byte exact and Web live check fences promotion and terminal',()=>{
 const bytes=readFileSync('scripts/assert-greenfield-core-production-authority.mjs');
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 assert.equal(blob,'d9eb4200e964087806fd5cb349660dff1243a058');
 const y=readFileSync('.github/workflows/production-release.yml','utf8');
 const gate=y.indexOf('scripts/assert-web-core-release-authority.mjs "$core_mode" HOSTED');
 const live=y.indexOf('assert_current_core_authority || fail "Core provider authority drifted before release boundary."');
 const deploy=y.indexOf('WRANGLER_OUTPUT_FILE_PATH="$deploy_output" npx wrangler versions deploy');
 const terminal=y.indexOf('assert_current_core_authority || fail "Core provider authority drifted before terminal PASS."');
 assert.ok(gate>0&&live>gate&&deploy>live&&terminal>deploy);
 assert.match(y,/CORE_AUTHORITY_MODE=\$core_mode/);
 assert.match(y,/scripts\/assert-web-core-release-authority\.mjs "\$CORE_AUTHORITY_MODE" LIVE/);
 assert.match(y,/CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CLOUDFLARE_API_TOKEN \}\}/);
 const beforePromotion=y.slice(0,y.indexOf('name: Promote exact tagged candidate'));
 assert.doesNotMatch(beforePromotion,/CLOUDFLARE_API_TOKEN:|CF_API_TOKEN:/);
});
