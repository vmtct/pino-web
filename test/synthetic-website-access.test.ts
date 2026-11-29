// PAP-2424 · PLT-LEAD · Signed assertion tests for the Web Staging operator boundary.
import assert from "node:assert/strict";
import test from "node:test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { createWebsiteQaAccessVerifier } from "../lib/synthetic-website-access.ts";

const issuer = "https://qa-fixture.cloudflareaccess.com";
const audience = "a".repeat(64);
const email = "founder@example.test";
const env = {
  WEBSITE_QA_ACCESS_ISSUER: issuer,
  WEBSITE_QA_ACCESS_AUDIENCE: audience,
  WEBSITE_QA_ACCESS_OPERATOR_EMAIL: email,
};

function request(assertion?: string): Request {
  return new Request("https://example.test", {
    headers: {
      "Cf-Access-Authenticated-User-Email": email,
      ...(assertion ? { "Cf-Access-Jwt-Assertion": assertion } : {}),
    },
  });
}

test("rejects absent or invalid configuration before attempting authentication", () => {
  assert.equal(createWebsiteQaAccessVerifier({}), undefined);
  assert.equal(createWebsiteQaAccessVerifier({
    ...env, WEBSITE_QA_ACCESS_ISSUER: issuer + "/unexpected",
  }), undefined);
  assert.equal(createWebsiteQaAccessVerifier({
    ...env, WEBSITE_QA_ACCESS_OPERATOR_EMAIL: "founder@example.test,other@example.test",
  }), undefined);
});

test("accepts only a signed, current Access assertion for the configured Founder and application", async t => {
  const trusted = await generateKeyPair("RS256");
  const untrusted = await generateKeyPair("RS256");
  const publicJwk = await exportJWK(trusted.publicKey);
  const remoteFetch = t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(String(url), issuer + "/cdn-cgi/access/certs");
    return Response.json({ keys: [{ ...publicJwk, kid: "fixture", alg: "RS256" }] });
  });

  function sign(payload: Record<string, unknown> = {}, key = trusted.privateKey) {
    return new SignJWT({
      sub: "fixture-founder",
      iss: issuer,
      aud: audience,
      email,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 60,
      ...payload,
    }).setProtectedHeader({ alg: "RS256", kid: "fixture" }).sign(key);
  }

  const verify = createWebsiteQaAccessVerifier(env);
  assert.ok(verify);
  assert.equal(await verify(request()), false);
  assert.equal(await verify(request("not-signed")), false);
  assert.equal(remoteFetch.mock.callCount(), 0);
  assert.equal(await verify(request(await sign())), true);
  for (const claims of [
    { email: "other@example.test" },
    { email: undefined },
    { iss: "https://other.cloudflareaccess.com" },
    { aud: "other-application" },
    { exp: 1 },
    { exp: undefined },
    { nbf: Math.floor(Date.now() / 1000) + 60 },
  ]) assert.equal(await verify(request(await sign(claims))), false);
  assert.equal(await verify(request(await sign({}, untrusted.privateKey))), false);
  assert.equal(remoteFetch.mock.callCount(), 1);
});
