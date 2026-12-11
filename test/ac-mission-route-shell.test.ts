import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isStaticMissionPath} from "../app/artchitect/missions/route-shell-contract.ts";
test("only the singular Mission Explorer route bypasses the shared marketing CMS shell",()=>{
 for(const p of ["/artchitect/mission","/artchitect/mission/"])assert.equal(isStaticMissionPath(p),true);
 for(const p of [null,"/","/artchitect","/artchitect/missions","/artchitect/mission/other","/api/web-content","/afterschool","/open-studio"])assert.equal(isStaticMissionPath(p),false);
 const layout=readFileSync(new URL("../app/layout.tsx",import.meta.url),"utf8");
 const shell=readFileSync(new URL("../app/public-site-shell.tsx",import.meta.url),"utf8");
 assert.match(layout,/<PublicSiteShell>\{children\}<\/PublicSiteShell>/);
 assert.match(shell,/if\(isStaticMissionPath\(pathname\)\)return <>\{children\}<\/>;/);
 assert.match(shell,/<LocaleProvider><CmsHydrator>\{children\}<\/CmsHydrator><PublicEnhancements\/><ScrollMotion\/><ContactBubble\/><\/LocaleProvider>/);
});
