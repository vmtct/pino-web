import test from "node:test";
import assert from "node:assert/strict";
import {verifyStaticProjection,type StaticMission,type StaticProjection} from "../app/artchitect/missions/static-release-contract.ts";
import {missions} from "./ac-mission-synthetic-data.ts";
import {staticLibraryCards} from "../app/artchitect/missions/static-library-model.ts";
import {readFileSync} from "node:fs";
const create=():StaticProjection=>({version:"TEST_ONLY",region:"verdantia",term:"26D",contentApprovalReceipt:"TEST_ONLY_NOT_APPROVAL",missions:missions.map(m=>({...m,status:"Published",materialRequirement:m.materialRequirement!,hero:{key:"syllabus/AC/Verdantia/Missions/"+m.code+"-test.png",sha256:"a".repeat(64),contentType:"image/png",size:1},support:[{key:"syllabus/AC/Verdantia/Missions/"+m.code+"-SC-test.png",sha256:"b".repeat(64),contentType:"image/png",size:1}]}))});
test("PAP-2527 requires 36 exact explicitly publishable mission codes, complete same-code verified media",()=>{
 const p=create();assert.equal(verifyStaticProjection(p).ok,true);assert.equal(verifyStaticProjection({...p,missions:p.missions.slice(0,7)}).ok,false);
 assert.equal(verifyStaticProjection({...p,contentApprovalReceipt:""}).ok,false);
 assert.equal(verifyStaticProjection({...p,missions:missions as unknown as readonly StaticMission[]}).ok,false);
});
test("PAP-2527 rejects wrong code, draft path, missing support, MIME/hash and duplicates",()=>{
 const p=create(),m=p.missions[0],replace=(x:StaticMission)=>verifyStaticProjection({...p,missions:[x,...p.missions.slice(1)]});
 assert.equal(replace({...m,hero:p.missions[1].hero}).ok,false);
 assert.equal(replace({...m,support:[]}).ok,false);
 assert.equal(replace({...m,hero:{...m.hero,key:m.hero.key.replace("-test","-draft")}}).ok,false);
 assert.equal(replace({...m,hero:{...m.hero,sha256:"bad"}}).ok,false);
 assert.equal(replace({...m,hero:{...m.hero,contentType:"text/html"}}).ok,false);
 assert.equal(replace({...m,support:[m.support[0],m.support[0]]}).ok,false);
 assert.equal(replace({...m,plsValue:999}).ok,false);
});

test("PAP-2527 public model projects only admitted display fields, with no fixture fallback",()=>{
 const p=create();const cards=staticLibraryCards(p);
 assert.equal(cards.length,36);assert.equal(cards[0].visuals.hero,"VER-M1-01-test.png");
 assert.deepEqual(cards[0].visuals.scaffolds,["VER-M1-01-SC-test.png"]);
 for(const c of cards){assert.ok(!("status" in c));assert.ok(!("access" in c));assert.ok(!("contentApprovalReceipt" in c));assert.equal(c.mock,false);}
 assert.throws(()=>staticLibraryCards({...p,missions:[]}),/not ready/);
 const renderer=readFileSync(new URL("../app/artchitect/missions/mission-library-view.tsx",import.meta.url),"utf8");
 assert.ok(!renderer.includes("mission-fixture"));assert.ok(!renderer.includes("previewCards("));assert.ok(!renderer.includes("previewCardVisuals("));
});
