import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyAttempt, normalizeReceipt, verifyArmReadback, scanHistory } from './release-recovery-journal.mjs';

const sha='a'.repeat(40);
const oldDeployment='10000000-0000-4000-8000-000000000001';
const oldVersion='10000000-0000-4000-8000-000000000002';
const candidate='10000000-0000-4000-8000-000000000003';
const deployment='10000000-0000-4000-8000-000000000004';
const nonce='10000000-0000-4000-8000-000000000005';
const id={surface:'web',run:'123',attempt:'1',sha};
const prefix=i=>i.surface==='web'?'WEB_PRODUCTION_RELEASE':'PINER_PRODUCTION_RELEASE';
const stamp=n=>'2026-12-09T00:00:'+String(n).padStart(2,'0')+'Z';
const rec=(status,n,body,i=id)=>({id:n,user:{login:'github-actions[bot]'},created_at:stamp(n),updated_at:stamp(n),
  body:(status.endsWith('_ARMED')?'PINO_':'')+prefix(i)+': **'+status+'**\n\nWorkflow run: '+i.run+'\nWorkflow attempt: '+i.attempt+'\n'+body});
const arm=(i=id,n=1,schema='2')=>rec('RECOVERY_ARMED',n,[
  'Journal schema: '+schema,'Source SHA: '+i.sha,'Old deployment ID: '+oldDeployment,'Old version ID: '+oldVersion,
  'Candidate version ID: '+candidate,'Deployment marker: PINO_'+prefix(i)+':'+i.sha+':'+i.run+':'+i.attempt+':'+nonce
].join('\n'),i);
const route=(i=id,n=2)=>rec('ROUTE_ARMED',n,[
  'Journal schema: 2','Source SHA: '+i.sha,'Route transition: pinohouse.art',
  'Candidate version ID: '+candidate,'Deployment ID: '+deployment].join('\n'),i);
const pass=(i=id,n=3)=>rec('PASS',n,'- Web source: '+i.sha+'\n- Worker version: '+candidate+'\n- Deployment ID: '+deployment,i);
const fail=(i=id,n=3)=>rec('FAIL_SAFE',n,i.surface==='web'?
  'Run-owned Web version and route mutations were restored, or their exact prior baseline remained active.':
  'Prior Piner version was restored or exact baseline remained active.',i);
const confirmed=(i=id,n=4)=>rec('WATCHDOG_RECOVERY_CONFIRMED',n,'Independent watchdog confirmed same-run rollback receipt.',i);
const hold=(i=id,n=5)=>rec('WATCHDOG_HOLD',n,'Recovery refused because exact ownership could not be proven.',i);
const recovery=(i=id,n=4)=>rec('WATCHDOG_RECOVERED',n,'Recovery result: RESTORED.',i);
const state=(records,i=id,result='failure')=>classifyAttempt(records,i,result).state;

test('exact identity, literal backslash-newline and CRLF normalize; run/attempt prefix collisions cannot resolve',()=>{
  assert.equal(normalizeReceipt('a\\nb\r\nc'),'a\nb\nc');
  const old=arm();old.body=old.body.replace(/\n/g,'\\n');
  assert.equal(state([old]),'ARMED');
  assert.equal(state([old,fail({...id,run:'1234'}),confirmed({...id,attempt:'10'})]),'ARMED');
  assert.equal(state([old,rec('WATCHDOG_RECOVERED',4,'ok',{...id,run:'1230'})]),'ARMED');
  const impostor=confirmed();impostor.user.login='human';assert.equal(state([old,fail(),impostor]),'ROLLBACK_REPORTED');
});
test('duplicate fields/arms, malformed marker, wrong source and edited receipts fail closed',()=>{
  for(const change of [
    x=>x.body+='\nWorkflow run: 123',
    x=>x.body=x.body.replace(':'+nonce,':invalid'),
    x=>x.body=x.body.replace('Source SHA: '+sha,'Source SHA: '+'b'.repeat(40)),
    x=>x.updated_at=stamp(9),
    x=>x.body=x.body.replace('Workflow attempt: 1','Workflow attempt: 1-extra'),
  ]){const a=arm();change(a);assert.throws(()=>state([a]));}
  assert.throws(()=>state([arm(),arm(id,2)]),/duplicate RECOVERY_ARMED/);
});
test('later HOLD survives FAIL_SAFE, watchdog confirmation, ordinary PASS and newer same-source run',()=>{
  const records=[arm(),fail(),confirmed(),hold()];
  assert.equal(state(records),'HOLD');
  assert.equal(state([...records,pass(id,6)],id,'success'),'HOLD');
  assert.equal(state([...records,confirmed({...id,run:'124'},6)]),'HOLD');
  assert.equal(state([arm(),pass()],id,'failure'),'HOLD');
  assert.equal(state([arm(),pass()],id,'success'),'SUCCESS');
  assert.equal(state([arm()],id,'success'),'HOLD');
  assert.equal(state([pass()],id,'success'),'HOLD');
});
test('terminal ordering and exact rollback vocabulary; no-arm failure requires no-mutation receipt',()=>{
  assert.throws(()=>state([arm(id,4),fail(id,3)]),/precedes/);
  assert.equal(state([arm(),rec('FAIL_SAFE',3,'Someone wrote "version was restored" but recovery refused.'),confirmed()]),'HOLD');
  assert.equal(state([arm(),fail()]),'ROLLBACK_REPORTED');
  assert.equal(state([arm(),fail(),confirmed()]),'RECOVERED');
  assert.equal(state([rec('FAIL_SAFE',3,'No candidate traffic promotion had started.')]),'NO_ARM');
  assert.equal(state([rec('FAIL_SAFE',3,'Rollback was refused or failed.')]),'HOLD');
});
test('route-only rebind and schema-2 traffic journal never allow traffic-only watchdog to attest route recovery',()=>{
  assert.equal(state([route()]),'HOLD');
  assert.equal(state([arm(),route(),recovery()]),'HOLD');
  assert.equal(state([arm(id,1,'1'),recovery()]),'HOLD');
  assert.equal(state([arm(),recovery()]),'RECOVERED');
  assert.equal(state([route(),pass()],id,'success'),'SUCCESS');
  assert.equal(state([arm(),route(),fail(),confirmed()]),'RECOVERED');
  const p={...id,surface:'piner'};
  assert.equal(state([arm(p),recovery(p)],p),'RECOVERED');
  assert.throws(()=>state([arm(p),route(p)],p),/unexpected Piner/);
});
test('durable arm readback must match exact unedited body, with no prior terminal or duplicate',()=>{
  assert.equal(verifyArmReadback([arm()],id,arm().body),1);
  assert.equal(verifyArmReadback([arm(),route()],id,route().body),2);
  assert.equal(verifyArmReadback([route()],id,route().body),2);
  assert.throws(()=>verifyArmReadback([],id,arm().body),/readback mismatch/);
  assert.throws(()=>verifyArmReadback([arm()],id,arm().body+' changed'),/readback mismatch/);
  assert.throws(()=>verifyArmReadback([arm(),hold()],id,arm().body),/conflicts/);
  assert.throws(()=>verifyArmReadback([arm(id,1,'1')],id,arm(id,1,'1').body),/schema 2/);
});
test('legacy #102 exact existing confirmation compatibility is not a general waiver',()=>{
  const old={surface:'web',run:'35268578034',attempt:'1',sha:'06d026f3a318b5a126421bd049b420c1ee97b360'};
  const a=arm(old,1,'1');a.id=5720535990;
  const f=rec('FAIL_SAFE',3,'Prior Web version was restored or exact pinned baseline remained active.\nNo route, binding, secret, D1, or application-data mutation was authorized.',old);f.id=5720537874;
  const c=confirmed(old);c.id=5720541309;
  assert.equal(state([a,f,c],old),'RECOVERED');
  const other={...f,id:5720537875};
  assert.equal(state([a,other,c],old),'HOLD');
  assert.equal(state([a,f,c,hold(old)],old),'HOLD');
});
test('full run census checks prior failed attempt even when latest succeeded, and rejects truncated pages',()=>{
  const r={id:123,head_sha:sha,display_title:'Web production release #8 @ '+sha,run_attempt:2,status:'completed',conclusion:'success'};
  const i2={...id,attempt:'2'};
  const receipts=[arm(),hold(),arm(i2,6),pass(i2,7)];
  const calls=[];
  const get=(path,paginated)=>{
    calls.push(path);
    if(path.includes('piner-production-release.yml/runs'))return [{total_count:0,workflow_runs:[]}];
    if(path.includes('production-release.yml/runs'))return [{total_count:1,workflow_runs:[r]}];
    if(path.includes('/issues/8/comments'))return [receipts];
    if(path.endsWith('/attempts/1'))return {...r,run_attempt:1,conclusion:'failure'};
    if(path.endsWith('/attempts/2'))return r;
    throw Error('unexpected read '+path);
  };
  const out=scanHistory(get);
  assert.deepEqual(out.map(x=>x.state),['HOLD','SUCCESS']);
  assert.ok(calls.some(x=>x.endsWith('/attempts/1'))&&calls.some(x=>x.endsWith('/attempts/2')));
  assert.throws(()=>scanHistory(()=>[{total_count:2,workflow_runs:[r]}]),/incomplete workflow census/);
});
test('release workflows read back durable arm before mutation, route arm before apply; watchdog rechecks same journal',()=>{
  const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
  for(const [surface,f,w] of [
    ['web','.github/workflows/production-release.yml','.github/workflows/production-release-recovery-watchdog.yml'],
    ['piner','.github/workflows/piner-production-release.yml','.github/workflows/piner-production-release-recovery-watchdog.yml']
  ]){
    const flow=read(f),watch=read(w);
    const armAt=flow.indexOf('**RECOVERY_ARMED**'),verifyAt=flow.indexOf('verify-arm '+surface),deployAt=flow.indexOf('versions deploy "${candidate_id}@100%"'.replace('\\$','$'));
    assert.ok(armAt>=0&&verifyAt>armAt&&deployAt>verifyAt,surface);
    assert.match(watch,/release-recovery-journal\.mjs inspect/);
    assert.match(watch,/fresh_journal/);
    assert.ok(watch.indexOf('fresh_journal')<watch.indexOf('result="$(bash scripts/recover-worker-promotion.sh'));
    assert.doesNotMatch(watch,/contains\("Workflow run:/);
    if(surface==='web'){
      assert.ok(flow.indexOf('**ROUTE_ARMED**')<flow.lastIndexOf('verify-arm web')&&flow.lastIndexOf('verify-arm web')<flow.indexOf('web-production-route-transition.ts apply'));
      assert.match(flow,/route_ok=0/);
    }
  }
});


const exactHistoricalFixture=()=>JSON.parse(readFileSync(new URL('./pap2622-historical-web-recovery-fixture.json',import.meta.url),'utf8'));
function historicalScan(data) {
  return scanHistory((path,paginated)=>{
    if(path.includes('piner-production-release.yml/runs'))return [{total_count:0,workflow_runs:[]}];
    if(path.includes('production-release.yml/runs'))return [{total_count:data.length,workflow_runs:data.map(x=>x.run)}];
    const entry=data.find(x=>path.includes('/issues/'+x.issue+'/')||path.includes('/runs/'+x.run.id+'/'));
    if(!entry)throw Error('unexpected historical read '+path);
    if(path.includes('/comments?'))return [entry.comments];
    if(path.includes('/jobs?'))return entry.jobs;
    if(path.includes('/attempts/'))return {...entry.run,run_attempt:Number(path.split('/').at(-1))};
    throw Error('unexpected historical read '+path);
  });
}
test('exact Founder historical disposition closes only both verified failures and retains original watchdog HOLD',()=>{
  const data=exactHistoricalFixture();
  const out=historicalScan(data);
  assert.deepEqual(out.map(x=>x.state),['RECONCILED_HISTORICAL_HOLD','RECONCILED_HISTORICAL_HOLD','SUCCESS']);
  assert.deepEqual(out.slice(0,2).map(x=>x.disposition.originalHold),[5971806313,5971907459]);
  assert.ok(out.slice(0,2).every(x=>x.originalState==='HOLD'&&x.disposition.approval==='PROD-202612091451-PAP2622-FOUNDER-DISPOSITION-APPROVAL'));
  for(const x of data.slice(0,2)) {
    const i={surface:'web',run:String(x.run.id),attempt:'1',sha:x.run.head_sha};
    assert.equal(classifyAttempt(x.comments,i,'failure').state,'HOLD');
    assert.throws(()=>verifyArmReadback(x.comments,i,x.comments[0].body));
  }
});
test('historical disposition fails closed on missing, edited, added or reordered evidence, successor and job drift',()=>{
  const variants=[
    x=>x.splice(1,1),
    x=>x.pop(),
    x=>x[0].comments.pop(),
    x=>x[0].comments[1].body+=' changed',
    x=>x[1].comments[2].updated_at='2026-12-09T00:00:00Z',
    x=>x[0].comments[2].created_at=x[0].comments[2].updated_at='2026-10-03T17:42:25Z',
    x=>x[0].comments.push({...x[0].comments[2],id:5971806314}),
    x=>x[0].jobs.jobs[0].completed_at='2026-10-03T17:46:30Z',
    x=>x[1].jobs.jobs[0].steps[0].conclusion='failure',
    x=>x[1].run.workflow_id++,
    x=>x[2].comments[1].body+=' changed',
    x=>x[0].run.run_attempt=2,
  ];
  for(const alter of variants) {
    const data=exactHistoricalFixture();
    alter(data);
    const out=historicalScan(data);
    assert.ok(out.some(x=>x.state==='HOLD'));
    assert.ok(!out.some(x=>x.state==='RECONCILED_HISTORICAL_HOLD'));
  }
});
