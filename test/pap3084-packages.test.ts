import test from "node:test";
import assert from "node:assert/strict";
import {plans} from "../lib/iap-package-guide.ts";

test("IAP-COMMON-20261211-v1: tuition by installment count, LP piano excluded from discount",()=>{
  assert.deepEqual(plans.map(x=>x.sessions),[24,48,96]);
  const discounts = [[0],[8,5],[12,8,5]];
  plans.forEach((p,i)=>{
    const courses = p.sessions/24;
    assert.equal(p.weeks,12*courses);
    const fees=discounts[i].map(d=>3900000*courses*(100-d)/100);
    assert.deepEqual(p.fees,fees);
    assert.deepEqual(p.plus,fees.map(n=>n+1500000*courses));
  });
});
