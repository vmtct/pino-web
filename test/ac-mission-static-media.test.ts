import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {verifyStaticMedia} from "../scripts/verify-ac-static-media.ts";
import type {StaticProjection} from "../app/artchitect/missions/static-release-contract.ts";
import {missions} from "./ac-mission-synthetic-data.ts";
const bytes=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/9i8AAAAASUVORK5CYII=","base64");
const sha256=createHash("sha256").update(bytes).digest("hex");
const projection:StaticProjection={region:"verdantia",term:"26D",version:"TEST_ONLY",contentApprovalReceipt:"TEST_ONLY_NOT_APPROVAL",missions:missions.map(m=>({...m,status:"Published",materialRequirement:m.materialRequirement!,hero:{key:"syllabus/AC/Verdantia/Missions/"+m.code+"-test image.png",sha256,size:bytes.length,contentType:"image/png"},support:[{key:"syllabus/AC/Verdantia/Missions/"+m.code+"-SC-test.png",sha256,size:bytes.length,contentType:"image/png"}]}))};
const ok=()=>new Response(bytes,{headers:{"content-type":"image/png"}});
test("PAP-2527 CDN read-only byte preflight verifies every exact key, MIME, length and SHA",async()=>{
 let n=0;
 const checked=await verifyStaticMedia(projection,async(url,init)=>{
  assert.ok(url.startsWith("https://assets.pinohouse.art/syllabus/AC/Verdantia/Missions/"));
  assert.equal(init.method,"GET");assert.equal(init.redirect,"error");assert.equal(init.credentials,"omit");
  if(n===0)assert.ok(url.endsWith("-test%20image.png"));n++;return ok();
 });
 assert.equal(n,72);assert.equal(checked.length,72);assert.equal(checked[0].sha256,sha256);
});
test("PAP-2527 verifier fails closed before network on incomplete catalogue and rejects drift",async()=>{
 let called=0;
 await assert.rejects(verifyStaticMedia({...projection,missions:[]},async()=>{called++;return ok();}),/Projection invalid/);
 assert.equal(called,0);
 for(const response of [
  ()=>new Response(bytes,{status:404,headers:{"content-type":"image/png"}}),
  ()=>new Response(bytes,{headers:{"content-type":"text/html"}}),
  ()=>new Response(Buffer.concat([bytes,bytes]),{headers:{"content-type":"image/png"}}),
  ()=>new Response(Buffer.from(bytes).fill(0),{headers:{"content-type":"image/png"}}),
 ])await assert.rejects(verifyStaticMedia(projection,async()=>response()),/mismatch|exceeds/);
});
