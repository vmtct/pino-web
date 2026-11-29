// PAP-2424 · PLT-LEAD · Verify the Founder identity at the private Web Staging boundary.
import { createRemoteJWKSet, jwtVerify } from "jose";

export interface WebsiteQaAccessConfig {
  WEBSITE_QA_ACCESS_ISSUER?: unknown;
  WEBSITE_QA_ACCESS_AUDIENCE?: unknown;
  WEBSITE_QA_ACCESS_OPERATOR_EMAIL?: unknown;
}

export function createWebsiteQaAccessVerifier(config: WebsiteQaAccessConfig):
  ((request: Request) => Promise<boolean>) | undefined {
  const issuer = config.WEBSITE_QA_ACCESS_ISSUER;
  const audience = config.WEBSITE_QA_ACCESS_AUDIENCE;
  const operatorEmail = config.WEBSITE_QA_ACCESS_OPERATOR_EMAIL;
  if (typeof issuer !== "string" || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
      typeof audience !== "string" || !/^[a-f0-9]{64}$/.test(audience) ||
      typeof operatorEmail !== "string" || operatorEmail.length > 254 ||
      !/^[^\s@,]+@[^\s@,]+$/.test(operatorEmail)) return;

  const keys = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer), { timeoutDuration: 3000 });
  return async (request) => {
    const assertion = request.headers.get("Cf-Access-Jwt-Assertion");
    if (!assertion || assertion.length > 8192 ||
        !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(assertion)) return false;

    try {
      const { payload } = await jwtVerify(assertion, keys, {
        algorithms: ["RS256"],
        issuer,
        audience,
        requiredClaims: ["sub", "iat", "exp", "email"],
      });
      return typeof payload.email === "string" && payload.email.toLowerCase() === operatorEmail.toLowerCase();
    } catch {
      return false;
    }
  };
}
