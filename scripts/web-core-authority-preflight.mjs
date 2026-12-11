/** PAP-2383 / RT-20261211-TW-01: standalone nonpromoting custody diagnostic.
 * Draft: the existing canonical verifier remains authoritative. No provider
 * access, release request, credential printing, secret fallback, or writes.
 */
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PIN,loadHostedEvidence,verifyHostedEvidence,readReceipt,verifyReceipt} from './assert-greenfield-core-production-authority.mjs';

const base='repos/vmtct/pino-core/';
const workflow='actions/workflows/core-greenfield-production-release.yml/runs';
const allow=new Map([
 [base+'actions/runs/'+PIN.run,'RUN'],
 [base+'issues/'+PIN.issue,'ISSUE'],
 [base+'actions/runs/'+PIN.run+'/jobs?per_page=100','JOBS'],
 [base+'actions/artifacts/'+PIN.artifact,'ARTIFACT_METADATA'],
 [base+'issues/comments/'+PIN.armComment,'DURABLE_ARM'],
 [base+workflow+'?created=%3E%3D2026-12-08T08%3A00%3A00Z&per_page=100','RECENT_RUNS'],
 ...['queued','in_progress','requested','waiting','pending'].map(s=>[base+workflow+'?status='+s+'&per_page=100','ACTIVE_RUNS']),
 [base+'actions/artifacts/'+PIN.artifact+'/zip','ARTIFACT_BYTES']
]);
const phases=new Set(allow.values());
const codes=new Set(['CUSTODY_MISSING','HTTP_401','HTTP_403','HTTP_404','HTTP_429','HTTP_5XX','TRANSPORT','INVALID_JSON','HOSTED_PREDICATE','ARCHIVE_PREDICATE','UNEXPECTED']);
class SafeFailure extends Error {
 constructor(phase,reason){super('CORE_AUTHORITY_PREFLIGHT_HOLD');this.phase=phase;this.reason=reason;}
}
const result=(status,phase,reason)=>({kind:'WEB_CORE_AUTHORITY_READ_ONLY_PREFLIGHT_V1',status,phase,reason,providerLiveVerified:false,releaseAuthorized:false,productionMutation:false});
function tokenPresent(t){return typeof t==='string'&&t.trim().length>0&&t===t.trim();}
function classify(stderr){
 const match=/\bHTTP\s+(401|403|404|429|5\d\d)\b/i.exec(String(stderr??''));
 return match?(match[1].startsWith('5')?'HTTP_5XX':'HTTP_'+match[1]):'TRANSPORT';
}
export function createProtectedReader({env=process.env,spawn=spawnSync}={}){
 const token=env.CORE_RELEASE_GH_TOKEN;
 if(!tokenPresent(token))throw new SafeFailure('CUSTODY','CUSTODY_MISSING');
 const clean={};
 for(const [k,v] of Object.entries(env))if(!/^(?:GH_|GITHUB_|GIT_ASKPASS)/i.test(k)&&!/(TOKEN|SECRET|PASSWORD|CREDENTIAL|API_KEY|CF_|CLOUDFLARE_)/i.test(k))clean[k]=v;
 const childEnv={...clean,GH_TOKEN:token,GH_HOST:'github.com',GH_PROMPT_DISABLED:'1',GH_NO_UPDATE_NOTIFIER:'1'};
 return path=>{
  const phase=allow.get(path);
  if(!phase)throw new SafeFailure('CUSTODY','UNEXPECTED');
  let r;
  try{r=spawn('gh',['api','--hostname','github.com','-X','GET',path],{env:childEnv,timeout:45000,maxBuffer:16*1024*1024,stdio:['ignore','pipe','pipe']});}
  catch{throw new SafeFailure(phase,'TRANSPORT');}
  if(r?.status!==0||r?.error)throw new SafeFailure(phase,classify(r?.stderr));
  if(!Buffer.isBuffer(r.stdout)||!r.stdout.length)throw new SafeFailure(phase,'TRANSPORT');
  return r.stdout;
 };
}
export function runPreflight({env=process.env,spawn=spawnSync,checks={loadHostedEvidence,verifyHostedEvidence,readReceipt,verifyReceipt}}={}){
 try{
  const bytes=createProtectedReader({env,spawn});
  const evidence=checks.loadHostedEvidence(path=>{
   const raw=bytes(path);
   try{return JSON.parse(raw.toString('utf8'));}catch{throw new SafeFailure(allow.get(path),'INVALID_JSON');}
  },bytes);
  try{checks.verifyHostedEvidence(evidence);}catch{throw new SafeFailure('HOSTED_EVIDENCE','HOSTED_PREDICATE');}
  try{checks.verifyReceipt(checks.readReceipt(evidence.archive));}catch{throw new SafeFailure('ARCHIVE_RECEIPT','ARCHIVE_PREDICATE');}
  return result('PASS_HOSTED_EVIDENCE_ONLY','COMPLETE',null);
 }catch(e){
  const valid=e instanceof SafeFailure&&(['CUSTODY','HOSTED_EVIDENCE','ARCHIVE_RECEIPT'].includes(e.phase)||phases.has(e.phase))&&codes.has(e.reason);
  return result('HOLD',valid?e.phase:'UNKNOWN',valid?e.reason:'UNEXPECTED');
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const report=runPreflight();
 console.log(JSON.stringify(report));
 if(report.status!=='PASS_HOSTED_EVIDENCE_ONLY')process.exitCode=1;
}
