import type { ImageAsset } from "./web-images";

export function candidateImages(raw: unknown, environment: string): Record<string, ImageAsset> {
  if (typeof raw !== "string" || !["staging","production"].includes(environment))
    throw Error("Missing image snapshot");
  const snapshot = JSON.parse(raw);
  if (snapshot?.schema !== 1 || snapshot.environment !== environment || !Array.isArray(snapshot.images)
      || !snapshot.images.length) throw Error("Image scope mismatch");
  const result: Record<string, ImageAsset> = Object.create(null);
  for (const image of snapshot.images) {
    const {key,url,alt,aspectRatio,type,group} = image;
    if (![key,url,alt,aspectRatio,type,group].every(v => typeof v === "string") ||
        !key.trim() || key !== key.trim() || result[key] || ["__proto__","constructor","prototype"].includes(key))
      throw Error("Invalid image");
    const target = new URL(url);
    if (target.origin !== "https://assets.pinohouse.art" || target.username || target.password ||
        target.pathname === "/" || target.hash) throw Error("Invalid media URL");
    result[key] = {key,url,alt,aspectRatio,type,group};
  }
  return result;
}
