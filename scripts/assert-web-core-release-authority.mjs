/** PAP-2383: Web-only explicit Core release authority bridge.
 * Canonical Greenfield verifier is byte-identical to reviewed Team source.
 * HOSTED is admission evidence only; LIVE is mandatory at the Web traffic
 * boundary and terminal receipt. No new release grant.
 */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PIN,verifyRequest,loadHostedEvidence,verifyHostedEvidence,readReceipt,verifyReceipt,verifyProvider} from './assert-greenfield-core-production-authority.mjs';
export const GREENFIELD='GREENFIELD_OPEN_20261208';
const id=/^[1-9][0-9]*$/,sha=/^[0-9a-f]{40}$/,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function parseWebCoreAuthorityMode(body){
 assert.equal(typeof body,'string');assert.ok(Buffer.byteLength(body)<=64000,'oversize issue body');
 const keys=body.split(/\r?\n/).filter(x=>/^\s*CORE_AUTHORITY_MODE(?:\s|:|$)/.test(x));
 if(keys.length===0)return 'LEGACY';
 assert.equal(keys.length,1,'duplicate Core authority mode');
 const m=/^CORE_AUTHORITY_MODE:[ \t]*(LEGACY|GREENFIELD_OPEN_20261208)[ \t]*$/.exec(keys[0]);
 assert.ok(m,'invalid Core authority mode');
 return m[1];
}
function tuple(x,issue,run){
 assert.ok(x&&typeof x==='object');
 assert.match(x.sha,sha);assert.match(x.version,uuid);assert.match(x.deployment,uuid);
 assert.equal(String(x.issue),issue);assert.equal(String(x.run),run);
 return {sha:x.sha,version:x.version,deployment:x.deployment,issue,run};
}
export async function readWebCoreAuthority({mode,phase,issue,run,io}){
 assert.ok(['LEGACY',GREENFIELD].includes(mode),'unsupported Core authority mode');
 assert.ok(['HOSTED','LIVE'].includes(phase),'unsupported authority phase');
 assert.match(issue,id);assert.match(run,id);
 if(mode==='LEGACY'){
  assert.notEqual(issue,String(PIN.issue),'explicit Greenfield mode required');
  assert.notEqual(run,String(PIN.run),'explicit Greenfield mode required');
  return tuple(await io.legacy(issue,run),issue,run);
 }
 verifyRequest([PIN.core,PIN.deployment,issue,run]);
 await io.hosted();
 if(phase==='LIVE')await io.live();
 return tuple({sha:PIN.core,version:PIN.version,deployment:PIN.deployment,issue,run},issue,run);
}
export function createTrustedWebCoreIO({env=process.env,spawn=execFileSync,fetchImpl=fetch}={}){
 assert.ok(env.CORE_RELEASE_GH_TOKEN,'private Core evidence custody unavailable');
 const clean={...env};
 for(const k of Object.keys(clean))if(/(TOKEN|SECRET|PASSWORD|CREDENTIAL|API_KEY|CF_|CLOUDFLARE_)/i.test(k))delete clean[k];
 const coreEnv={...clean,GH_TOKEN:env.CORE_RELEASE_GH_TOKEN,GH_PROMPT_DISABLED:'1'};
 const bytes=path=>spawn('gh',['api','-X','GET',path],{env:coreEnv,timeout:45000,maxBuffer:16*1024*1024,stdio:['ignore','pipe','ignore']});
 return {
  legacy:(issue,run)=>JSON.parse(spawn('bash',['scripts/assert-core-provider-authority.sh',issue,run],{env:{...clean,CORE_RELEASE_GH_TOKEN:env.CORE_RELEASE_GH_TOKEN,GH_PROMPT_DISABLED:'1'},encoding:'utf8',timeout:180000,maxBuffer:16*1024*1024,stdio:['ignore','pipe','ignore']})),
  hosted:()=>{
   const evidence=loadHostedEvidence(path=>JSON.parse(bytes(path).toString('utf8')),bytes);
   verifyHostedEvidence(evidence);verifyReceipt(readReceipt(evidence.archive));
  },
  live:async()=>{
   assert.equal(env.CF_ACCOUNT_ID,PIN.account,'wrong provider account');
   assert.ok(env.CLOUDFLARE_API_TOKEN,'existing protected Web promotion custody unavailable');
   const cf=async suffix=>{
    assert.ok(['deployments','versions/'+PIN.version].includes(suffix));
    const r=await fetchImpl('https://api.cloudflare.com/client/v4/accounts/'+PIN.account+'/workers/scripts/pino-core/'+suffix,{method:'GET',headers:{Authorization:'Bearer '+env.CLOUDFLARE_API_TOKEN},signal:AbortSignal.timeout(20000)});
    assert.ok(r.ok,'provider read failed');const json=await r.json();assert.equal(json.success,true);return json.result;
   };
   verifyProvider({deployments:await cf('deployments'),version:await cf('versions/'+PIN.version)});
  }
 };
}
async function main(args){
 if(args.length===1&&args[0]==='--parse-mode'){console.log(parseWebCoreAuthorityMode(readFileSync(0,'utf8')));return;}
 assert.equal(args.length,4,'exact authority arguments required');
 const [mode,phase,issue,run]=args;
 const result=await readWebCoreAuthority({mode,phase,issue,run,io:createTrustedWebCoreIO()});
 console.log(JSON.stringify(result));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2)).catch(()=>{console.error('WEB_CORE_AUTHORITY_HOLD: exact request/evidence/provider check failed');process.exitCode=1;});
