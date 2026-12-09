import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TOPPI_PIN as P,ACTIVE_STATUSES,parsePinerProviderRequest,verifyWorkflowFence,verifyRetiredProvider,verifyRetiredDenial,readRetiredToppiAuthority,createTrustedToppiIO} from './assert-piner-retired-toppi-authority.mjs';
const body=['CORE_AUTHORITY_MODE: GREENFIELD_OPEN_20261208','CORE_RELEASE_ISSUE: 2412','CORE_RELEASE_RUN_ID: 48017446480','TOPPI_AUTHORITY_MODE: '+P.mode,'TOPPI_RETIRED_VERSION: '+P.version,'TOPPI_RETIRED_DEPLOYMENT: '+P.deployment].join('\n');
const workflow=()=>({id:P.workflow,path:P.path,name:'Deploy TOPPI',state:'disabled_manually'});
const active=()=>ACTIVE_STATUSES.map(status=>({status,result:{total_count:0,workflow_runs:[]}}));
const provider=()=>({deployments:{deployments:[{id:P.deployment,versions:[{version_id:P.version,percentage:100}],annotations:{'workers/message':P.marker}}]},version:{id:P.version,annotations:{'workers/tag':P.tag,'workers/message':P.message},resources:{bindings:[]}}});
const denial=()=>({status:410,cache:'no-store',contentType:'application/json',body:JSON.stringify({error:{code:'TOPPI_RETIRED',message:'Toppi is retired'}})});
const request=()=>({mode:P.mode,version:P.version,deployment:P.deployment});
test('PAP-2616 exact explicit Greenfield + retired TOPPI request only',()=>{
  assert.deepEqual(parsePinerProviderRequest(body),{coreMode:'GREENFIELD_OPEN_20261208',coreIssue:'2412',coreRun:'48017446480',...request()});
  for(const bad of [body.replace('CORE_AUTHORITY_MODE: GREENFIELD_OPEN_20261208\n',''),body.replace('2412','2413'),body.replace(P.version,'other'),body.replace(P.mode,'LEGACY'),body+'\nTOPPI_SHA: '+'a'.repeat(40),body+'\nTOPPI_DEPLOY_RUN_ID:',body+'\n TOPPI_RETIRED_VERSION: '+P.version,body+'\nCORE_RELEASE_ISSUE: invalid'])assert.throws(()=>parsePinerProviderRequest(bad));
});
test('PAP-2616 exact disabled workflow and complete no-active proof',()=>{
  verifyWorkflowFence(workflow(),active());
  for(const s of ['active','disabled_inactivity'])assert.throws(()=>verifyWorkflowFence({...workflow(),state:s},active()));
  assert.throws(()=>verifyWorkflowFence({...workflow(),id:1},active()));
  assert.throws(()=>verifyWorkflowFence(workflow(),active().slice(1)));
  const a=active();a[2].result.total_count=1;assert.throws(()=>verifyWorkflowFence(workflow(),a));
  const b=active();delete b[0].result.workflow_runs;assert.throws(()=>verifyWorkflowFence(workflow(),b));
});
test('PAP-2616 exact sole retired deployment/tag/message and explicitly empty binding inventory',()=>{
  verifyRetiredProvider(provider());
  for(const change of [p=>p.deployments.deployments[0].id='other',p=>p.deployments.deployments[0].versions.push({version_id:'other',percentage:0}),p=>p.deployments.deployments[0].versions[0].percentage=99,p=>p.deployments.deployments[0].annotations['workers/message']='other',p=>p.version.id='other',p=>p.version.annotations['workers/tag']='other',p=>p.version.resources.bindings.push({name:'DB',type:'d1'}),p=>delete p.version.resources.bindings]){
    const p=provider();change(p);assert.throws(()=>verifyRetiredProvider(p));
  }
});
test('PAP-2616 direct and consumer retirement proof is exact, not generic denial',()=>{
  verifyRetiredDenial(denial());
  for(const change of [p=>p.status=401,p=>p.status=302,p=>p.cache='public',p=>p.contentType='text/html',p=>p.body='{}',p=>p.body='{"error":{"code":"TOPPI_RETIRED","message":"Toppi is retired"},"data":[]}',p=>p.body='not json']){const p=denial();change(p);assert.throws(()=>verifyRetiredDenial(p));}
});
test('PAP-2616 HOSTED cannot imply LIVE; LIVE brackets direct denial with provider and workflow fences',async()=>{
  const calls=[];const io={workflow:()=>{calls.push('workflow');return workflow()},active:()=>{calls.push('active');return active()},provider:()=>{calls.push('provider');return provider()},denial:()=>{calls.push('denial');return denial()}};
  assert.deepEqual(await readRetiredToppiAuthority({...request(),phase:'HOSTED',io}),request());assert.deepEqual(calls,['workflow','active']);calls.length=0;
  await readRetiredToppiAuthority({...request(),phase:'LIVE',io});assert.deepEqual(calls,['workflow','active','provider','denial','provider','workflow','active']);
  let n=0;await assert.rejects(readRetiredToppiAuthority({...request(),phase:'LIVE',io:{...io,provider:()=>{const p=provider();if(++n===2)p.deployments.deployments[0].id='drift';return p;}}}));
  n=0;await assert.rejects(readRetiredToppiAuthority({...request(),phase:'LIVE',io:{...io,workflow:()=>({...workflow(),state:++n===2?'active':'disabled_manually'})}}));
});
test('PAP-2616 trusted IO uses fixed read-only paths and isolates tokens',async()=>{
  const calls=[];
  const io=createTrustedToppiIO({env:{TOPPI_RELEASE_GH_TOKEN:'gh-probe',CORE_RELEASE_GH_TOKEN:'core-probe',CLOUDFLARE_API_TOKEN:'cf-probe',CF_ACCOUNT_ID:P.account},spawn:(cmd,args,opt)=>{assert.equal(cmd,'gh');assert.deepEqual(args.slice(0,3),['api','-X','GET']);assert.equal(opt.env.GH_TOKEN,'gh-probe');assert.equal(opt.env.CORE_RELEASE_GH_TOKEN,undefined);assert.equal(opt.env.CLOUDFLARE_API_TOKEN,undefined);assert.ok(args[3].startsWith('/repos/vmtct/toppi/actions/workflows/341165633'));return JSON.stringify(args[3].includes('/runs?')?{total_count:0,workflow_runs:[]}:workflow())},fetchImpl:async(url,opt)=>{calls.push(url);assert.equal(opt.method,'GET');if(url.startsWith('https://api.cloudflare.com/')){assert.equal(opt.headers.Authorization,'Bearer cf-probe');assert.equal(opt.redirect,'error');return new Response(JSON.stringify({success:true,result:url.endsWith('/deployments')?provider().deployments:provider().version}));}assert.equal(url,'https://toppi.pinohouse.art/build-info.json');assert.equal(opt.redirect,'manual');assert.equal(opt.headers.Authorization,undefined);return new Response(denial().body,{status:410,headers:{'cache-control':'no-store','content-type':'application/json'}});}});
  await readRetiredToppiAuthority({...request(),phase:'LIVE',io});assert.equal(calls.length,5);
});
test('PAP-2616 governed Piner workflow reuses canonical Core, exact retired authority, and both denial checks',()=>{
  const flow=readFileSync(new URL('../.github/workflows/piner-production-release.yml',import.meta.url),'utf8');
  const ci=readFileSync(new URL('../.github/workflows/ci.yml',import.meta.url),'utf8');
  assert.match(flow,/assert-web-core-release-authority\.mjs "\$core_mode" HOSTED/);
  assert.match(flow,/assert-web-core-release-authority\.mjs "\$CORE_AUTHORITY_MODE" LIVE/);
  assert.match(flow,/assert-piner-retired-toppi-authority\.mjs "\$toppi_mode" HOSTED/);
  assert.match(flow,/assert-piner-retired-toppi-authority\.mjs "\$TOPPI_AUTHORITY_MODE" LIVE/);
  assert.doesNotMatch(flow,/assert-toppi-provider-authority\.sh|TOPPI_SHA=|TOPPI_DEPLOY_RUN_ID=/);
  const deploy=flow.indexOf('versions deploy "${candidate_id}@100%"'.replace('\\$','$'));
  const arm=flow.indexOf('PINO_PINER_PRODUCTION_RELEASE: **RECOVERY_ARMED**');
  assert.ok(deploy>arm&&arm>flow.indexOf('Core authority drifted immediately before Piner promotion.'));
  assert.ok(arm>flow.indexOf('Toppi authority drifted immediately before Piner promotion.'));
  assert.match(flow,/PINER_AUTH_REQUIRED/);assert.match(flow,/TOPPI_RETIRED/);assert.match(flow,/PARENT_AUTH_SESSION_INVALID/);
  assert.match(flow,/Piner candidate binding inventory differs from serving baseline/);
  assert.match(ci,/scripts\/assert-piner-retired-toppi-authority\.test\.mjs/);
});
