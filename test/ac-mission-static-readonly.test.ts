import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const renderer=readFileSync(new URL("../app/artchitect/missions/mission-library-view.tsx",import.meta.url),"utf8");
const page=readFileSync(new URL("../app/artchitect/mission/page.tsx",import.meta.url),"utf8");
test("PAP-2527 static library review excludes synthetic student, staff and assignment UI",()=>{
 assert.match(renderer,/data-ac-static-readonly/);
 for(const x of ["DemoDialog","DemoSession","demoAvailability","demoConfirm","demoSearch","demoLauncher","demoAction","setDemo","setDialog","onChoose","data-availability"])assert.ok(!renderer.includes(x),x);
 assert.match(renderer,/function HomeHub/);assert.match(renderer,/function MissionLibrary/);assert.match(renderer,/function MissionDetail/);
});
test("PAP-2527 draft content remains local-only pending explicit publishable projection",()=>{
 assert.match(page,/admittedStaticLibrary\(\)/);assert.ok(!page.includes("mission-fixture"));
});
