import test from "node:test";
import assert from "node:assert/strict";
import { MISSION_ROUTE_PATH, resolveRegionFragment, bindRegionFragment } from "../app/artchitect/missions/region-fragment.ts";

const admitted = ["verdantia", "test-region"] as const; // synthetic second region only
function fakeBrowser(hash: string) {
  const listeners = new Map<string, Set<() => void>>();
  const replacements: string[] = [];
  const location = { pathname: MISSION_ROUTE_PATH, search: "?qa=1", hash };
  const history = { state: { sentinel: true }, replaceState(state: unknown, _unused: string, url: string) {
    assert.deepEqual(state, { sentinel: true });
    replacements.push(url); location.hash = new URL(url, "https://example.invalid").hash;
  }};
  return { location, history, replacements,
    addEventListener(type: string, fn: () => void) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type)!.add(fn); },
    removeEventListener(type: string, fn: () => void) { listeners.get(type)?.delete(fn); },
    emit(type: string) { for (const fn of listeners.get(type) ?? []) fn(); }
  };
}
test("singular target path; only admitted exact region slugs resolve", () => {
  assert.equal(MISSION_ROUTE_PATH, "/artchitect/mission/");
  assert.deepEqual(resolveRegionFragment("#verdantia", admitted), { state: "ready", slug: "verdantia" });
  for (const hash of ["#unknown", "#Verdantia", "#%76erdantia", "#verdantia/path", "#verdantia?x", "verdantia", "#javascript:alert(1)", "#../verdantia"])
    assert.deepEqual(resolveRegionFragment(hash, admitted), { state: "unavailable" });
  assert.deepEqual(resolveRegionFragment("#verdantia", []), { state: "unavailable" });
});
test("missing fragment is explicit without an admitted default", () => {
  assert.deepEqual(resolveRegionFragment("", admitted), { state: "missing" });
  assert.deepEqual(resolveRegionFragment("#", admitted), { state: "missing" });
  const b = fakeBrowser("");
  const values: unknown[] = [];
  const c = bindRegionFragment(b as never, [], "verdantia", x => values.push(x));
  assert.deepEqual(values, [{ state: "missing" }]); assert.equal(b.replacements.length, 0); c.dispose();
});
test("admitted default replaces missing only, preserving route/query and history state", () => {
  const b = fakeBrowser("");
  const values: unknown[] = [];
  const c = bindRegionFragment(b as never, admitted, "verdantia", x => values.push(x));
  assert.deepEqual(b.replacements, ["/artchitect/mission/?qa=1#verdantia"]);
  assert.deepEqual(values, [{ state: "ready", slug: "verdantia" }]); c.dispose();
});
test("unknown deep link is not replaced with the default", () => {
  const b = fakeBrowser("#unknown");
  const values: unknown[] = [];
  const c = bindRegionFragment(b as never, admitted, "verdantia", x => values.push(x));
  assert.deepEqual(values, [{ state: "unavailable" }]); assert.equal(b.replacements.length, 0); c.dispose();
});
test("select/back/forward and reload read the exact fragment, duplicate events coalesce, dispose stops events", () => {
  const b = fakeBrowser("#verdantia");
  const values: unknown[] = [];
  const c = bindRegionFragment(b as never, admitted, "verdantia", x => values.push(x));
  assert.equal(c.select("test-region"), true); assert.equal(b.location.hash, "#test-region");
  b.emit("hashchange"); b.emit("popstate"); assert.equal(values.length, 2);
  assert.equal(c.select("unknown"), false); assert.equal(b.location.hash, "#test-region");
  b.location.hash="#verdantia"; b.emit("popstate"); b.emit("hashchange");
  b.location.hash="#test-region"; b.emit("hashchange");
  assert.deepEqual(values, [{state:"ready",slug:"verdantia"},{state:"ready",slug:"test-region"},{state:"ready",slug:"verdantia"},{state:"ready",slug:"test-region"}]);
  const reloaded: unknown[] = [];
  const other = bindRegionFragment(fakeBrowser(b.location.hash) as never, admitted, undefined, x=>reloaded.push(x));
  assert.deepEqual(reloaded, [{state:"ready",slug:"test-region"}]); other.dispose();
  c.dispose(); b.location.hash="#unknown"; b.emit("hashchange"); assert.equal(values.length, 4);
});
