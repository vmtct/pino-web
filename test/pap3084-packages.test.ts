import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {plans} from "../lib/iap-package-guide.ts";
test("Afterschool shows Open Studio, Single and Duo without quoting fees",()=>{
 assert.deepEqual(plans.map(x=>[x.name,x.sessions,x.weeks]),[["Single",24,12],["Duo",48,24]]);
 const view=readFileSync("app/package-guide.tsx","utf8");
 assert.match(view,/data-plan="open-studio"/);
 assert.match(view,/chưa mở đăng ký/);
 assert.doesNotMatch(view+JSON.stringify(plans),/Full Year|VND|₫|[0-9]đ|[0-9]%|priceMinor|priceVnd/);
});
