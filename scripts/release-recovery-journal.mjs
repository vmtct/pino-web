// PAP-2622: exact, read-only recovery journal admission. Never synthesizes a terminal receipt.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { historicalWebRunIds, verifyHistoricalWebDispositions } from './web-historical-recovery-reconciliation.mjs';

const REPO = 'vmtct/pino-web';
const surfaces = {
  web: { label: 'Web', prefix: 'WEB_PRODUCTION_RELEASE', workflow: 'production-release.yml' },
  piner: { label: 'Piner', prefix: 'PINER_PRODUCTION_RELEASE', workflow: 'piner-production-release.yml' },
};
const decimal = /^[1-9][0-9]*$/;
const shaPattern = /^[0-9a-f]{40}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const statuses = new Set(['RECOVERY_ARMED','ROUTE_ARMED','PASS','FAIL_SAFE','REJECTED',
  'WATCHDOG_HOLD','WATCHDOG_RECOVERED','WATCHDOG_RECOVERY_CONFIRMED']);
export const normalizeReceipt = body => String(body ?? '').replace(/\\r\\n|\\n|\r\n|\r/g, '\n');
const lines = body => normalizeReceipt(body).split('\n');
function field(body, name, optional = false) {
  const prefix = name + ':';
  const matches = lines(body).map(l => l.startsWith('- ') ? l.slice(2) : l)
    .filter(l => l.startsWith(prefix)).map(l => l.slice(prefix.length).trim());
  assert.ok(matches.length <= 1, 'duplicate receipt field: ' + name);
  if (!optional) assert.equal(matches.length, 1, 'missing receipt field: ' + name);
  return matches[0];
}
function recordsFor(comments, identity) {
  const s = surfaces[identity.surface];
  assert.ok(s && decimal.test(identity.run) && decimal.test(identity.attempt) && shaPattern.test(identity.sha),
    'invalid attempt identity');
  const selected = [];
  for (const c of comments) {
    if (c.user?.login !== 'github-actions[bot]') continue;
    const body = normalizeReceipt(c.body);
    const header = lines(body)[0];
    const match = new RegExp('^(?:PINO_)?' + s.prefix + ': \\*\\*([A-Z_]+)\\*\\*$').exec(header);
    if (!match || !statuses.has(match[1])) continue;
    const status = match[1];
    const run = field(body, 'Workflow run', true);
    if (!run && status === 'REJECTED') continue; // legacy pre-admission rejection has no mutation authority
    assert.ok(run && decimal.test(run), 'invalid recovery receipt run');
    if (run !== identity.run) continue;
    let attempt = field(body, 'Workflow attempt', true);
    if (!attempt && identity.legacyAttemptOne === true) attempt = '1';
    assert.ok(attempt && decimal.test(attempt), 'invalid recovery receipt attempt');
    if (attempt !== identity.attempt) continue;
    assert.equal(c.created_at, c.updated_at, 'edited recovery receipt');
    assert.ok(Number.isSafeInteger(c.id) && c.id > 0 && Number.isFinite(Date.parse(c.created_at)), 'invalid receipt metadata');
    const arm = status === 'RECOVERY_ARMED' || status === 'ROUTE_ARMED';
    assert.equal(header.startsWith('PINO_'), arm, 'incorrect receipt namespace');
    if (arm) assert.equal(field(body, 'Source SHA'), identity.sha, 'arm source mismatch');
    selected.push({ id: c.id, time: Date.parse(c.created_at), status, body });
  }
  selected.sort((a,b) => a.time-b.time || a.id-b.id);
  assert.equal(new Set(selected.map(r=>r.id)).size, selected.length, 'duplicate receipt id');
  return selected;
}
function singleton(rs, status) {
  const found = rs.filter(r=>r.status===status);
  assert.ok(found.length <= 1, 'duplicate ' + status);
  return found[0];
}
function parseArm(record, identity) {
  if (!record) return null;
  const b = record.body;
  const oldDeployment = field(b,'Old deployment ID');
  const oldVersion = field(b,'Old version ID');
  const candidateVersion = field(b,'Candidate version ID');
  const marker = field(b,'Deployment marker');
  const schema = field(b,'Journal schema',true) ?? '1';
  assert.ok(['1','2'].includes(schema), 'unknown recovery schema');
  assert.ok([oldDeployment,oldVersion,candidateVersion].every(v=>uuid.test(v)), 'invalid recovery tuple');
  const prefix = 'PINO_' + surfaces[identity.surface].prefix + ':' + identity.sha + ':' + identity.run + ':' + identity.attempt + ':';
  assert.ok(marker.startsWith(prefix) && uuid.test(marker.slice(prefix.length)), 'invalid deployment marker');
  return {oldDeployment,oldVersion,candidateVersion,marker,schema,receiptId:record.id};
}
const rollbackLines = {
  web: 'Run-owned Web version and route mutations were restored, or their exact prior baseline remained active.',
  piner: 'Prior Piner version was restored or exact baseline remained active.',
};
export function classifyAttempt(comments, identity, conclusion) {
  const rs = recordsFor(comments, identity);
  const armRecord = singleton(rs,'RECOVERY_ARMED');
  const routeRecord = singleton(rs,'ROUTE_ARMED');
  const pass = singleton(rs,'PASS');
  const fail = singleton(rs,'FAIL_SAFE');
  const hold = singleton(rs,'WATCHDOG_HOLD');
  const recovered = singleton(rs,'WATCHDOG_RECOVERED');
  const confirmed = singleton(rs,'WATCHDOG_RECOVERY_CONFIRMED');
  const rejected = singleton(rs,'REJECTED');
  const arm = parseArm(armRecord,identity);
  if (routeRecord) {
    assert.equal(identity.surface,'web','unexpected Piner route arm');
    assert.equal(field(routeRecord.body,'Journal schema'),'2','invalid route journal schema');
    assert.equal(field(routeRecord.body,'Route transition'),'pinohouse.art','unexpected route scope');
    assert.ok(uuid.test(field(routeRecord.body,'Candidate version ID')) &&
      uuid.test(field(routeRecord.body,'Deployment ID')), 'invalid route arm tuple');
    if (arm) {
      assert.equal(arm.schema,'2','route arm without schema-2 traffic arm');
      assert.equal(field(routeRecord.body,'Candidate version ID'),arm.candidateVersion,'route candidate mismatch');
      assert.ok(rs.indexOf(routeRecord)>rs.indexOf(armRecord),'route arm precedes traffic arm');
    }
  }
  const lastArm = routeRecord ?? armRecord;
  for (const terminal of [pass,fail,hold,recovered,confirmed].filter(Boolean)) {
    if (lastArm) assert.ok(rs.indexOf(terminal)>rs.indexOf(lastArm),'terminal receipt precedes mutation arm');
  }
  const result = (state, reason) => ({state,reason,arm,routeArmed:!!routeRecord,receipts:rs.map(r=>({id:r.id,status:r.status}))});
  if (hold) return result('HOLD','watchdog HOLD requires independently authorized exact reconciliation; no ordinary PASS or retry clears it');
  if ((rejected && lastArm) || (recovered && confirmed)) return result('HOLD','conflicting recovery journal receipts');
  if (pass) {
    if (conclusion !== 'success' || fail || recovered || confirmed) return result('HOLD','PASS conflicts with workflow conclusion or recovery');
    assert.equal(field(pass.body,'Web source'),identity.sha,'PASS source mismatch');
    assert.ok(uuid.test(field(pass.body,'Deployment ID')),'invalid PASS deployment');
    const version = field(pass.body,'Worker version');
    assert.ok(uuid.test(version),'invalid PASS version');
    if (arm) assert.equal(version,arm.candidateVersion,'PASS candidate mismatch');
    if (routeRecord) {
      assert.equal(version,field(routeRecord.body,'Candidate version ID'),'route PASS candidate mismatch');
      assert.equal(field(pass.body,'Deployment ID'),field(routeRecord.body,'Deployment ID'),'route PASS deployment mismatch');
    }
    if (!lastArm) return result('HOLD','successful release lacks durable mutation/route journal');
    return result('SUCCESS','exact successful workflow and terminal receipt');
  }
  if (conclusion === 'success') return result('HOLD','successful run lacks exact terminal PASS');
  // Exact legacy route-read-only release: immutable source blob c6343e89438aeea962943ad52ee3feee45343ea4.
  // #102 already has its own bot-confirmed recovery; this only recognizes its older wording, never a HOLD.
  const legacy102 = identity.surface==='web' && identity.sha==='06d026f3a318b5a126421bd049b420c1ee97b360' &&
    identity.run==='35268578034' && identity.attempt==='1' && arm?.receiptId===5720535990 &&
    fail?.id===5720537874 && confirmed?.id===5720541309 &&
    lines(fail.body).includes('Prior Web version was restored or exact pinned baseline remained active.') &&
    lines(fail.body).includes('No route, binding, secret, D1, or application-data mutation was authorized.');
  const restored = !!fail && (lines(fail.body).includes(rollbackLines[identity.surface]) || legacy102);
  if (confirmed && (!restored || rs.indexOf(confirmed)<rs.indexOf(fail))) return result('HOLD','watchdog confirmation has no prior exact rollback receipt');
  if (confirmed && restored && lastArm) return result('RECOVERED','exact rollback and later watchdog confirmation');
  if (recovered) {
    if (!['RESTORED.','NOOP_BASELINE.'].includes(field(recovered.body,'Recovery result',true))) return result('HOLD','watchdog recovery lacks exact provider outcome');
    if (!arm || routeRecord || (identity.surface==='web' && arm.schema!=='2')) return result('HOLD','traffic-only watchdog does not prove full route recovery');
    return result('RECOVERED','exact watchdog recovery without route mutation');
  }
  if (restored && lastArm) return result('ROLLBACK_REPORTED','exact original rollback receipt; no later HOLD');
  if (!lastArm) {
    if (restored || confirmed || recovered) return result('HOLD','terminal mutation receipt without durable arm');
    if (fail && !lines(fail.body).includes(identity.surface==='web' ? 'No candidate traffic promotion had started.' : 'No Piner traffic promotion had started.'))
      return result('HOLD','failure without durable arm does not establish no mutation');
    return result('NO_ARM','no durable mutation arm observed');
  }
  if (routeRecord || (identity.surface==='web' && arm?.schema!=='2')) return result('HOLD','possible route mutation requires reconciliation; no blind traffic replay');
  return result('ARMED','exact unresolved traffic arm; existing run-owned recovery only');
}
function pagesArray(pages, property) {
  assert.ok(Array.isArray(pages) && pages.length>0,'invalid paginated response');
  if (!property) {
    assert.ok(pages.every(Array.isArray),'invalid comment page');
    return pages.flat();
  }
  assert.ok(pages.every(p=>Array.isArray(p[property])),'invalid run page');
  const result = pages.flatMap(p=>p[property]);
  assert.equal(result.length,pages[0].total_count,'incomplete workflow census');
  assert.equal(new Set(result.map(r=>r.id)).size,result.length,'duplicate run history');
  return result;
}
function ghGet(path, paginated=false) {
  assert.ok(path.startsWith('/repos/'+REPO+'/'),'unexpected repository path');
  const env = {...process.env, GH_PROMPT_DISABLED:'1'};
  // The journal reader needs GitHub read custody only, never a provider secret.
  for (const k of Object.keys(env)) if (/^(CLOUDFLARE_|CF_|CORE_RELEASE_GH_TOKEN|TOPPI_RELEASE_GH_TOKEN)/.test(k)) delete env[k];
  const args = ['api','-X','GET',...(paginated?['--paginate','--slurp']:[]),path];
  return JSON.parse(execFileSync('gh',args,{env,encoding:'utf8',timeout:60000,maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']}));
}
const commentPages = issue => ghGet('/repos/'+REPO+'/issues/'+issue+'/comments?per_page=100',true);
export function scanHistory(get=ghGet) {
  const outcomes = [];
  const historical = [];
  for (const [surface,s] of Object.entries(surfaces)) {
    const runs = pagesArray(get('/repos/'+REPO+'/actions/workflows/'+s.workflow+'/runs?event=issues&status=completed&per_page=100',true),'workflow_runs');
    for (const run of runs) {
      const m = new RegExp('^'+s.label+' production release #([1-9][0-9]*) @ ([0-9a-f]{40})$').exec(run.display_title??'');
      if (!m) continue;
      const id=String(run.id), count=run.run_attempt;
      assert.ok(decimal.test(id) && Number.isSafeInteger(count) && count>=1 && run.head_sha===m[2], 'invalid release run identity');
      assert.equal(run.status,'completed','incomplete release run');
      if (count===1 && run.conclusion==='skipped') continue;
      const cs=pagesArray(get('/repos/'+REPO+'/issues/'+m[1]+'/comments?per_page=100',true));
      for (let i=1;i<=count;i++) {
        const a=count===1?run:get('/repos/'+REPO+'/actions/runs/'+id+'/attempts/'+i,false);
        assert.equal(String(a.id),id,'attempt run mismatch');
        assert.equal(a.run_attempt,i,'attempt number mismatch');
        assert.equal(a.head_sha,m[2],'attempt SHA mismatch');
        assert.equal(a.status,'completed','attempt is not terminal');
        const identity={surface,run:id,attempt:String(i),sha:m[2],legacyAttemptOne:count===1};
        let outcome;
        try { outcome=classifyAttempt(cs,identity,a.conclusion); }
        catch(e) { outcome={state:'HOLD',reason:String(e.message)}; }
        const entry={surface,issue:m[1],run:id,attempt:i,conclusion:a.conclusion,...outcome};
        outcomes.push(entry);
        if (surface==='web' && historicalWebRunIds.includes(id)) {
          let records;
          try { records=recordsFor(cs,identity); } catch { records=null; }
          historical.push({identity,run,attempt:a,issue:m[1],records,outcome:entry});
        }
      }
    }
  }
  // The historic exception is evidence-bound and available ONLY to the complete
  // read-only history scan. Live watchdog inspect always returns the original HOLD.
  if (historical.length || get===ghGet) {
    try {
      const dispositions=verifyHistoricalWebDispositions(historical,get);
      for (const disposition of dispositions) {
        const entry=outcomes.find(r=>r.surface==='web'&&r.run===disposition.run&&r.attempt===disposition.attempt);
        assert.equal(entry.state,'HOLD');
        entry.originalState='HOLD';
        entry.state='RECONCILED_HISTORICAL_HOLD';
        entry.reason='Founder-approved exact historical provider/receipt reconciliation; no replay authority';
        entry.disposition=disposition;
      }
    } catch(e) {
      outcomes.push({surface:'web',state:'HOLD',reason:'historical disposition evidence mismatch: '+e.message});
    }
  }
  return outcomes;
}
export function verifyArmReadback(comments,identity,expectedBody) {
  const rs=recordsFor(comments,identity);
  const expected=normalizeReceipt(expectedBody);
  const status=lines(expected)[0].endsWith('**ROUTE_ARMED**')?'ROUTE_ARMED':'RECOVERY_ARMED';
  const r=singleton(rs,status);
  assert.ok(r && r.body===expected,'durable arm exact body readback mismatch');
  assert.equal(field(r.body,'Journal schema'),'2','arm readback requires schema 2');
  const result=classifyAttempt(comments,identity,'failure');
  assert.ok(result.state==='ARMED'||(status==='ROUTE_ARMED'&&result.routeArmed&&
    result.state==='HOLD'&&result.reason.startsWith('possible route mutation')), 'arm readback conflicts with terminal journal');
  return r.id;
}
function main() {
  assert.equal(process.env.GITHUB_REPOSITORY??REPO,REPO,'unexpected repository');
  const [mode,surface,run,attempt,sha,issue]=process.argv.slice(2);
  if (mode==='scan') {
    const results=scanHistory();
    const blockers=results.filter(r=>!['NO_ARM','SUCCESS','RECOVERED','RECONCILED_HISTORICAL_HOLD'].includes(r.state));
    process.stdout.write(JSON.stringify({attempts:results.length,states:results.reduce((o,r)=>(o[r.state]=(o[r.state]??0)+1,o),{}),dispositions:results.filter(r=>r.state==='RECONCILED_HISTORICAL_HOLD').map(r=>r.disposition),blockers})+'\n');
    if (blockers.length) process.exitCode=1;
    return;
  }
  const identity={surface,run,attempt,sha};
  if (mode==='inspect') {
    const cs=pagesArray(JSON.parse(readFileSync(0,'utf8')));
    process.stdout.write(JSON.stringify(classifyAttempt(cs,identity,'failure'))+'\n');
    return;
  }
  if (mode==='verify-arm') {
    assert.ok(decimal.test(issue),'invalid issue');
    const body=readFileSync(0,'utf8');
    const id=verifyArmReadback(pagesArray(commentPages(issue)),identity,body);
    process.stdout.write('Verified durable arm receipt '+id+'\n');
    return;
  }
  throw new Error('unknown journal operation');
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try { main(); } catch(e) { process.stderr.write('Recovery journal refused: '+e.message+'\n'); process.exitCode=1; }
}
