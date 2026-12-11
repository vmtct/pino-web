import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {admittedStaticLibrary,prepareStaticLibrary} from "../app/artchitect/missions/static-publication.ts";
test("PAP-2533 singular route is closed without an admitted projection and cannot fall back to local Draft",()=>{
 assert.equal(admittedStaticLibrary(),null);
 assert.equal(prepareStaticLibrary(null),null);
 const page=readFileSync(new URL("../app/artchitect/mission/page.tsx",import.meta.url),"utf8");
 const route=readFileSync(new URL("../app/artchitect/missions/static-mission-route.tsx",import.meta.url),"utf8");
 assert.ok(!page.includes("mission-fixture"));assert.ok(!route.includes("mission-fixture"));
 assert.match(page,/admittedStaticLibrary\(\)/);assert.match(route,/data-static-closed/);assert.match(route,/bindRegionFragment/);
 assert.throws(()=>prepareStaticLibrary({region:"verdantia",term:"26D",version:"test",contentApprovalReceipt:"test",missions:[]}),/not ready/);
});
