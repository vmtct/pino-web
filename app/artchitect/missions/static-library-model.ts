import {verifyStaticProjection,type StaticProjection} from "./static-release-contract.ts";
import type {Subject,Tier,LibraryCard} from "./mission-visuals.ts";
/** Caller must independently admit the projection. No fixture fallback. */
export function staticLibraryCards(projection:StaticProjection):readonly LibraryCard[]{
 const result=verifyStaticProjection(projection);
 if(!result.ok)throw Error("Static projection not ready: "+result.errors.join("; "));
 const basename=(key:string)=>key.slice(key.lastIndexOf("/")+1);
 return projection.missions.map(m=>({
  code:m.code,title:m.title,name:m.name,subject:m.subject as Subject,tier:m.tier as Tier,format:m.format,
  plsValue:m.plsValue,sessions:m.sessions,media:m.media,brief:m.brief,challenge:m.challenge,materialRequirement:m.materialRequirement,
  mock:false,visuals:{hero:basename(m.hero.key),scaffolds:m.support.map(a=>basename(a.key))}
 }));
}
