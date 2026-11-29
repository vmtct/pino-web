// PAP-2424 · PLT-LEAD. This entrypoint is selected only by the Web Staging config.
import sharedWorker from "./worker-entry";
import { createWebsiteQaAdmission, websiteQaStagingPath } from "./lib/synthetic-website-admission";

export default {
  fetch(request: Request, env: Parameters<typeof sharedWorker.fetch>[1]) {
    if (new URL(request.url).pathname === websiteQaStagingPath) {
      return createWebsiteQaAdmission(env)(request);
    }
    return sharedWorker.fetch(request, env);
  },
};
