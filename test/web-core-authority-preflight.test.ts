import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("Web authority diagnostic: execute every synthetic custody case in the canonical regression", () => {
  const childEnv: NodeJS.ProcessEnv = { NODE_ENV: "test" };
  for (const key of ["PATH", "Path", "SystemRoot", "SYSTEMROOT", "TEMP", "TMP", "TMPDIR", "HOME", "USERPROFILE", "LANG", "LC_ALL"]) {
    if (process.env[key] !== undefined) childEnv[key] = process.env[key];
  }
  const child = spawnSync(process.execPath, ["--test", "--test-reporter=tap", "scripts/web-core-authority-preflight.cases.mjs"], {
    env: childEnv,
    encoding: "utf8",
    timeout: 30_000,
    maxBuffer: 1024 * 1024,
  });
  assert.ifError(child.error);
  assert.equal(child.signal, null);
  assert.equal(child.status, 0, "synthetic custody cases failed");
  const output = child.stdout.replace(/\r\n/g, "\n");
  const count = (label: string) => Number(output.match(new RegExp("^# " + label + " ([0-9]+)$", "m"))?.[1]);
  assert.ok(Number.isInteger(count("tests")) && count("tests") >= 14, "incomplete synthetic case inventory");
  assert.equal(count("pass"), count("tests"));
  assert.equal(count("fail"), 0);
  assert.equal(count("cancelled"), 0);
  assert.equal(count("skipped"), 0);
  assert.equal(count("todo"), 0);
});
