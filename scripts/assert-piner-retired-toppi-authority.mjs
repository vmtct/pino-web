/** PAP-2616 / PAP-2585: exact read-only retired TOPPI authority.
 * No active-provider fallback, no credential mutation, no release grant.
 */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {GREENFIELD,parseWebCoreAuthorityMode} from './assert-web-core-release-authority.mjs';
import {PIN as CORE_PIN} from './assert-greenfield-core-production-authority.mjs';

export const TOPPI_PIN=Object.freeze({
  mode:'RETIRED_20261204',repo:'vmtct/toppi',workflow:341165633,
  path:'.github/workflows/deploy.yml',account:CORE_PIN.account,
  version:'23a66962-3f8d-4b33-be5b-23a2af53e68a',
  deployment:'cb001d8c-0009-48f2-b53b-34c9bc4abe1c',
  tag:'pap2585-toppi-retired-20261204',
  marker:'PAP-2585 Toppi runtime unplug - HTTP 410, zero bindings, preserve legacy data',
  message:'PAP-2585 Toppi runtime unplug - Founder directed, no resource bindings, HTTP 410, preserve history and D1/R2 data',
});
const P=TOPPI_PIN;
export const ACTIVE_STATUSES=Object.freeze(['in_progress','queued','pending','waiting','requested']);
const check=(ok,reason)=>assert.ok(ok,reason);
function exactField(body,key) {
  const candidates=body.split(/\r?\n/).filter(line=>new RegExp('^\\s*'+key+'(?:\\s|:|$)').test(line));
  check(candidates.length===1,'exact single '+key+' required');
  const match=new RegExp('^'+key+':[ \\t]*([^\\s]+)[ \\t]*$').exec(candidates[0]);
  check(match,'invalid '+key);return match[1];
}
function verifyPin(mode,version,deployment) {
  check(mode===P.mode&&version===P.version&&deployment===P.deployment,'retired TOPPI authorization pin mismatch');
}
export function parsePinerProviderRequest(body) {
  check(typeof body==='string'&&Buffer.byteLength(body)<=64000,'invalid authorization body');
  const coreMode=parseWebCoreAuthorityMode(body);
  check(coreMode===GREENFIELD,'explicit Greenfield Core authority required');
  const coreIssue=exactField(body,'CORE_RELEASE_ISSUE'),coreRun=exactField(body,'CORE_RELEASE_RUN_ID');
  check(coreIssue===String(CORE_PIN.issue)&&coreRun===String(CORE_PIN.run),'Core request pin mismatch');
  check(!body.split(/\r?\n/).some(line=>/^\s*TOPPI_(?:SHA|DEPLOY_RUN_ID|DEPLOY_RUN_ATTEMPT)(?:\s|:|$)/.test(line)),'retired provider cannot use active TOPPI authority');
  const mode=exactField(body,'TOPPI_AUTHORITY_MODE'),version=exactField(body,'TOPPI_RETIRED_VERSION'),deployment=exactField(body,'TOPPI_RETIRED_DEPLOYMENT');
  verifyPin(mode,version,deployment);
  return {coreMode,coreIssue,coreRun,mode,version,deployment};
}
export function verifyWorkflowFence(workflow,active) {
  check(workflow?.id===P.workflow&&workflow.path===P.path&&workflow.name==='Deploy TOPPI'&&workflow.state==='disabled_manually','retired TOPPI workflow is not fenced');
  check(Array.isArray(active)&&active.length===ACTIVE_STATUSES.length,'incomplete TOPPI workflow activity evidence');
  for(let i=0;i<ACTIVE_STATUSES.length;i++){
    const x=active[i];check(x?.status===ACTIVE_STATUSES[i]&&x.result?.total_count===0&&Array.isArray(x.result.workflow_runs)&&x.result.workflow_runs.length===0,'TOPPI workflow active or evidence incomplete');
  }
}
export function verifyRetiredProvider({deployments,version}={}) {
  const d=deployments?.deployments?.[0];
  check(d?.id===P.deployment&&d.annotations?.['workers/message']===P.marker,'retired TOPPI deployment drift');
  check(Array.isArray(d.versions)&&d.versions.length===1&&d.versions[0].version_id===P.version&&d.versions[0].percentage===100,'retired TOPPI not sole serving version');
  check(version?.id===P.version&&version.annotations?.['workers/tag']===P.tag&&version.annotations?.['workers/message']===P.message,'retired TOPPI artifact drift');
  check(Array.isArray(version.resources?.bindings)&&version.resources.bindings.length===0,'retired TOPPI has bindings or incomplete inventory');
}
export function verifyRetiredDenial({status,cache,contentType,body}={}) {
  check(status===410&&typeof cache==='string'&&cache.split(',').some(x=>x.trim().toLowerCase()==='no-store')&&/^application\/json(?:;|$)/i.test(contentType??''),'retired TOPPI HTTP denial mismatch');
  check(typeof body==='string'&&Buffer.byteLength(body)<=512,'retired TOPPI denial body invalid');
  assert.deepEqual(JSON.parse(body),{error:{code:'TOPPI_RETIRED',message:'Toppi is retired'}});
}
export async function readRetiredToppiAuthority({mode,phase,version,deployment,io}) {
  verifyPin(mode,version,deployment);check(['HOSTED','LIVE'].includes(phase),'invalid TOPPI authority phase');
  const hosted=async()=>verifyWorkflowFence(await io.workflow(),await io.active());
  await hosted();
  if(phase==='LIVE'){
    verifyRetiredProvider(await io.provider());
    verifyRetiredDenial(await io.denial());
    verifyRetiredProvider(await io.provider());
    await hosted();
  }
  return {mode,version,deployment};
}
export function createTrustedToppiIO({env=process.env,spawn=execFileSync,fetchImpl=fetch}={}) {
  check(env.TOPPI_RELEASE_GH_TOKEN,'existing private TOPPI evidence custody unavailable');
  const clean={...env};for(const k of Object.keys(clean))if(/(TOKEN|SECRET|PASSWORD|CREDENTIAL|API_KEY|CF_|CLOUDFLARE_)/i.test(k))delete clean[k];
  const ghEnv={...clean,GH_TOKEN:env.TOPPI_RELEASE_GH_TOKEN,GH_PROMPT_DISABLED:'1'};
  const base='/repos/'+P.repo+'/actions/workflows/'+P.workflow;
  const gh=path=>JSON.parse(spawn('gh',['api','-X','GET',path],{env:ghEnv,encoding:'utf8',timeout:30000,maxBuffer:1024*1024,stdio:['ignore','pipe','ignore']}));
  const cf=async suffix=>{
    check(env.CF_ACCOUNT_ID===P.account&&env.CLOUDFLARE_API_TOKEN,'existing protected provider custody unavailable');
    check(['deployments','versions/'+P.version].includes(suffix),'unexpected provider path');
    const r=await fetchImpl('https://api.cloudflare.com/client/v4/accounts/'+P.account+'/workers/scripts/toppi-web/'+suffix,{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+env.CLOUDFLARE_API_TOKEN},signal:AbortSignal.timeout(20000)});
    check(r.ok,'TOPPI provider read failed');const j=await r.json();check(j.success===true,'TOPPI provider API failure');return j.result;
  };
  return {
    workflow:()=>gh(base),
    active:()=>ACTIVE_STATUSES.map(status=>({status,result:gh(base+'/runs?status='+status+'&per_page=1')})),
    provider:async()=>({deployments:await cf('deployments'),version:await cf('versions/'+P.version)}),
    denial:async()=>{const r=await fetchImpl('https://toppi.pinohouse.art/build-info.json',{method:'GET',redirect:'manual',cache:'no-store',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(12000)});return {status:r.status,cache:r.headers.get('cache-control'),contentType:r.headers.get('content-type'),body:await r.text()};}
  };
}
async function main(args){
  if(args.length===1&&args[0]==='--parse-request'){console.log(JSON.stringify(parsePinerProviderRequest(readFileSync(0,'utf8'))));return;}
  check(args.length===4,'exact retired authority arguments required');
  const [mode,phase,version,deployment]=args;
  console.log(JSON.stringify(await readRetiredToppiAuthority({mode,phase,version,deployment,io:createTrustedToppiIO()})));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2)).catch(()=>{console.error('PINER_RETIRED_TOPPI_AUTHORITY_HOLD: exact retirement evidence failed');process.exitCode=1;});
