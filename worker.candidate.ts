import shared from "./worker-entry";
import staging from "./worker-entry-staging";
import { candidateImages } from "./lib/candidate-images";
import { websiteQaStagingPath } from "./lib/synthetic-website-admission";

export default {
  async fetch(request: Request, env: Record<string, any>): Promise<Response> {
    const u = new URL(request.url);
    const stage = env.ENVIRONMENT === "staging";
    const allowed = stage ? ["staging.pinohouse.art"] : ["pinohouse.art","www.pinohouse.art"];
    const deny = () => new Response(null,{status:404});
    if ((!stage && (env.ENVIRONMENT !== "production" || env.RELEASE_ADMISSION !== "enabled" ||
        u.pathname === websiteQaStagingPath || env.WEBSITE_SYNTHETIC_ENABLED === "true")) ||
        u.protocol !== "https:" || !allowed.includes(u.host) || (request.headers.get("host") ?? u.host) !== u.host ||
        env.RELEASE_PROFILE !== "web-"+env.ENVIRONMENT || env.CORE_PROFILE !== "pino-core-"+env.ENVIRONMENT ||
        typeof env.PINO_WEB_CMS_CORE?.fetch !== "function" || typeof env.ASSETS?.fetch !== "function") return deny();
    if (u.pathname === "/api/web-images") {
      if (request.method !== "GET") return deny();
      try {
        const images = candidateImages(env.WEB_IMAGE_SNAPSHOT, env.ENVIRONMENT);
        return Response.json({images},{headers:{"cache-control":"no-store"}});
      } catch { return new Response(null,{status:503,headers:{"cache-control":"no-store"}}); }
    }
    return (stage ? staging : shared).fetch(request, env);
  },
};
