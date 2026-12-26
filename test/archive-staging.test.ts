import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const modulePath = "../scripts/archive-staging.mjs";

test("archive exact fresh Web release only", async t=>{
  const {archive} = await import(modulePath);
  const dir=mkdtempSync(join(tmpdir(),"web-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const [out,assets,dest]=["out","assets","dest"].map(n=>join(dir,n));
  mkdirSync(out);
  mkdirSync(assets);
  writeFileSync(join(out,"worker-entry-staging.js"),"module");
  writeFileSync(join(assets,"app.js"),"asset");
  writeFileSync(join(assets,"app.js.map"),"private");
  const r={worker:"pino-web-staging",productionMutation:false,reusedExistingDeployment:false,
    result:"PASS",smokeResult:"PASS",sourceSha:"a".repeat(40),runId:"12",deploymentRunId:"12",
    activeVersionId:"01234567-1234-1234-1234-123456789abc"};
  const run=(change: Partial<typeof r>)=>archive(out,assets,dest,{...r,...change},{WEB_SHA:r.sourceSha,GITHUB_RUN_ID:r.runId});
  for(const change of [{worker:"pino-web"},{deploymentRunId:"1"},{smokeResult:"FAIL"},
    {reusedExistingDeployment:true},{sourceSha:"b".repeat(40)}]) assert.throws(()=>run(change));
  writeFileSync(join(out,"extra.json"),"private");
  assert.throws(()=>run({}));
  rmSync(join(out,"extra.json"));
  run({});
  assert.deepEqual(readdirSync(join(dest,"assets")),["app.js"]);
});
