// PAP-2533: region URL routing only. Caller supplies admitted region slugs from
// the authorized content projection; this module does not authorize or publish content.
export const MISSION_ROUTE_PATH = "/artchitect/mission/";
export type RegionResolution =
  | { state: "ready"; slug: string }
  | { state: "missing" }
  | { state: "unavailable" };

const validSlug = (s: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
export function resolveRegionFragment(hash: string, admitted: readonly string[]): RegionResolution {
  if (hash === "" || hash === "#") return { state: "missing" };
  if (!hash.startsWith("#")) return { state: "unavailable" };
  const slug = hash.slice(1);
  return validSlug(slug) && admitted.includes(slug)
    ? { state: "ready", slug } : { state: "unavailable" };
}

type FragmentBrowser = Pick<Window, "addEventListener" | "removeEventListener"> & {
  location: Pick<Location, "hash" | "pathname" | "search">;
  history: Pick<History, "replaceState" | "state">;
};

// Explicit default only when admitted. Unknown/malformed fragments never fall back to
// another region. A region change creates a native history entry; back/forward
// and reload resolve the actual fragment, not a cached region or identity.
export function bindRegionFragment(
  browser: FragmentBrowser,
  admitted: readonly string[],
  defaultSlug: string | undefined,
  onChange: (value: RegionResolution) => void,
) {
  const allowed = [...admitted];
  let previous: string | undefined;
  const refresh = () => {
    let value = resolveRegionFragment(browser.location.hash, allowed);
    if (value.state === "missing" && defaultSlug && validSlug(defaultSlug) && allowed.includes(defaultSlug)) {
      browser.history.replaceState(browser.history.state, "", browser.location.pathname + browser.location.search + "#" + defaultSlug);
      value = resolveRegionFragment(browser.location.hash, allowed);
    }
    const key = value.state === "ready" ? "ready:" + value.slug : value.state;
    if (key !== previous) { previous = key; onChange(value); }
  };
  browser.addEventListener("hashchange", refresh);
  browser.addEventListener("popstate", refresh);
  refresh();
  return {
    select(slug: string) {
      if (!validSlug(slug) || !allowed.includes(slug)) return false;
      if (browser.location.hash !== "#" + slug) browser.location.hash = "#" + slug;
      refresh();
      return true;
    },
    dispose() {
      browser.removeEventListener("hashchange", refresh);
      browser.removeEventListener("popstate", refresh);
    },
  };
}
