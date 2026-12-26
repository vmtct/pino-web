import {candidateImages} from "./candidate-images.ts";

// Published homepage assets verified in the isolated Web rehearsal.
const paths = [
  ["little-piner", "littlePiner/231126/Joyful%20Messy%20Painting%20Day.png", "Little Piner painting day"],
  ["panel", "homepage/Revise%20221126/Blank%20Watercolor%20Text%20Panel.png", ""],
  ["open-studio", "OpenStudio/Revise/Seashell%20Art%20in%20the%20Cozy%20Studio.png", "Open Studio seashell art"],
  ["entrance", "homepage/creative-studio-entrance-hall.png", "Creative studio entrance"],
];
const snapshot = JSON.stringify({schema:1,environment:"staging",images:paths.map(([key,path,alt])=>({
  key, url:"https://assets.pinohouse.art/site/"+path, alt, aspectRatio:"1672:941", type:"image", group:"home"
}))});

export function stagingHomeImages(method: string, environment: unknown) {
  if (environment !== "staging" || method !== "GET") return new Response(null, {status:404});
  const images = candidateImages(snapshot, "staging");
  return Response.json({images}, {headers:{
    "Cache-Control":"no-store",
    "X-Image-Source":"staging-homepage-snapshot",
    "Access-Control-Allow-Origin":"*"
  }});
}
