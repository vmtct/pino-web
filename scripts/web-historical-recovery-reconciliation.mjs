// PAP-2622: bounded historical disposition; never a live watchdog or replay authority.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const proof = JSON.parse(readFileSync(new URL('./pap2622-historical-web-recovery-proof.json',import.meta.url),'utf8'));
const sha256 = s=>createHash('sha256').update(s,'utf8').digest('hex');
assert.equal(sha256(JSON.stringify(proof)),'92cadfead995c0571d1bdfb31906faf21685060fbb03dd53d10a48d2aa502edf','historical proof digest drift');
const at = s=>Date.parse(s);
const eq = assert.deepEqual;
const expectedRuns = Object.freeze(['37141123123','37141806644','37169151032']);
export const historicalWebRunIds = expectedRuns;
const approval = 'PROD-202612091451-PAP2622-FOUNDER-DISPOSITION-APPROVAL';
function verifyProviderProof() {
  eq(proof.schema,1);
  eq(proof.approval.receipt,approval);
  eq(proof.approval.approvedRuns,expectedRuns.slice(0,2).map(run=>run+'/1'));
  eq(proof.attempts.map(a=>a.run),expectedRuns.slice(0,2));
  eq(proof.successor.run,expectedRuns[2]);
  const [first,second]=proof.attempts, p=proof.providerSnapshot;
  assert.ok(at(first.end)<at(second.start));
  assert.ok(at(second.end)<at(proof.successor.start));
  eq(p.query.count,13);
  eq(p.audit.length,p.query.count);
  eq(new Set(p.audit.map(a=>a[0])).size,p.audit.length);
  assert.ok(p.audit.every(a=>a[4]===true&&at(a[1])>=at(p.query.since)&&at(a[1])<=at(p.query.before)));
  assert.ok(p.audit.every((a,i)=>!i||at(a[1])>=at(p.audit[i-1][1])));
  const routeEvents=p.audit.filter(a=>a[2].startsWith('route_'));
  eq(routeEvents.length,8);
  assert.ok(routeEvents.every(a=>at(a[1])>at(first.end)&&at(a[1])<at(second.start)));
  eq(routeEvents.filter(a=>a[2]==='route_create').map(a=>a[3]),p.routes.map(r=>r[0]));
  eq(routeEvents.filter(a=>a[2]==='route_delete').length,6);
  eq(p.routes.map(r=>r.slice(1)),[['pinohouse.art/*','pino-web'],['www.pinohouse.art/*','pino-web']]);
  for(const a of proof.attempts) {
    const events=p.audit.filter(e=>at(e[1])>=at(a.start)&&at(e[1])<=at(a.end));
    eq(events.map(e=>e[0]),a.deployEvents);
    assert.ok(events.every(e=>e[2]==='script_deploy'&&e[3]===proof.worker));
    const i=p.deployments.findIndex(d=>d[0]===a.candidateDeployment);
    assert.ok(i>0&&i+1<p.deployments.length);
    const [before,candidate,after]=p.deployments.slice(i-1,i+2);
    eq([before[0],before[2],before[3]],[a.oldDeployment,proof.oldVersion,100]);
    eq([candidate[0],candidate[2],candidate[3],candidate[4]],[a.candidateDeployment,proof.candidateVersion,100,a.marker]);
    eq([after[0],after[2],after[3]],[a.restoredDeployment,proof.oldVersion,100]);
    assert.ok(at(before[1])<at(candidate[1])&&at(candidate[1])<at(after[1]));
    for(const [d,e] of [[candidate,events[0]],[after,events[1]]]) {
      assert.ok(at(d[1])>=at(a.promoteStart)&&at(d[1])<=at(a.promoteEnd));
      assert.ok(Math.abs(at(d[1])-at(e[1]))<1000,'deployment/audit timestamp mismatch');
    }
    assert.ok(at(a.receipts[0].created)<=at(candidate[1])&&at(after[1])<=at(a.receipts[1].created));
    assert.ok(at(a.receipts[1].created)<at(a.receipts[2].created));
  }
  eq(first.restoredDeployment,second.oldDeployment);
  const latest=p.deployments.at(-1), s=proof.successor;
  eq([latest[0],latest[2],latest[3],latest[4]],[s.deployment,s.version,100,s.marker]);
  assert.ok(at(latest[1])>=at(s.promoteStart)&&at(latest[1])<=at(s.promoteEnd));
  eq(p.currentAtObservation,{deployment:s.deployment,version:s.version,percentage:100});
}
function verifyExactSnapshot(snapshot, expected, get, success) {
  assert.ok(snapshot,'missing exact historical release run '+expected.run);
  const {identity,run,attempt,issue,records,outcome}=snapshot;
  const source=success?expected.source:proof.source;
  eq([identity.surface,identity.run,identity.attempt,identity.sha,issue],['web',expected.run,'1',source,expected.issue]);
  eq([String(run.id),run.run_attempt,run.head_sha,run.workflow_id,run.path,run.event,run.status,run.conclusion],
     [expected.run,1,source,proof.workflowId,proof.workflowPath,'issues','completed',success?'success':'failure']);
  eq(run.display_title,'Web production release #'+expected.issue+' @ '+source);
  eq([String(attempt.id),attempt.run_attempt,attempt.head_sha,attempt.conclusion],[expected.run,1,source,success?'success':'failure']);
  eq(outcome.state,success?'SUCCESS':'HOLD');
  eq(outcome.routeArmed,false);
  eq(records.map(r=>({id:r.id,status:r.status,created:new Date(r.time).toISOString().replace('.000Z','Z'),sha256:sha256(r.body)})),expected.receipts);
  if(success) {
    eq(outcome.arm?.candidateVersion,expected.version);
    eq(outcome.arm?.marker,expected.marker);
    assert.ok(records[1].body.split('\n').some(l=>l.replace(/^- /,'')==='Deployment ID: '+expected.deployment));
  } else {
    eq(outcome.arm?.schema,'1');
    eq([outcome.arm?.oldDeployment,outcome.arm?.oldVersion,outcome.arm?.candidateVersion,outcome.arm?.marker],
       [expected.oldDeployment,proof.oldVersion,proof.candidateVersion,expected.marker]);
    assert.ok(records[2].body.includes('(REFUSE_OWNERSHIP). No traffic was overwritten.'));
  }
  const jobs=get('/repos/vmtct/pino-web/actions/runs/'+expected.run+'/attempts/1/jobs?per_page=100',false);
  eq(jobs.total_count,1);
  eq(jobs.jobs.length,1);
  const job=jobs.jobs[0];
  eq([job.id,job.name,job.started_at,job.completed_at,job.status,job.conclusion],
    [expected.jobId,'release',expected.start,expected.end,'completed',success?'success':'failure']);
  const validation=job.steps.filter(s=>s.name==='Validate Founder release request');
  eq(validation.length,1);
  eq(validation[0].conclusion,'success');
  const promote=job.steps.filter(s=>s.name==='Promote exact tagged candidate');
  eq(promote.length,1);
  eq([promote[0].started_at,promote[0].completed_at,promote[0].conclusion],[expected.promoteStart,expected.promoteEnd,success?'success':'failure']);
}
// All three exact histories must be present and match. No mutable operator switch,
// no synthetic receipt, no general exception; no alteration to classifyAttempt/inspect.
export function verifyHistoricalWebDispositions(snapshots,get) {
  verifyProviderProof();
  for (const run of expectedRuns) eq(snapshots.filter(s=>s.identity.run===run).length,1,'missing or repeated historical run '+run);
  for (const a of proof.attempts) verifyExactSnapshot(snapshots.find(s=>s.identity.run===a.run),a,get,false);
  verifyExactSnapshot(snapshots.find(s=>s.identity.run===proof.successor.run),proof.successor,get,true);
  return proof.attempts.map(a=>({run:a.run,attempt:a.attempt,issue:a.issue,approval,originalHold:a.receipts[2].id,restoredDeployment:a.restoredDeployment,successorRun:proof.successor.run}));
}
