import {createHash} from "node:crypto";
import {verifyStaticProjection,type StaticProjection,type StaticAsset} from "../app/artchitect/missions/static-release-contract.ts";
const origin="https://assets.pinohouse.art";
const maxBytes=32*1024*1024;
type Fetcher=(url:string,init:RequestInit)=>Promise<Response>;
function hasImageSignature(a:StaticAsset,b:Uint8Array){
 const bytes=Buffer.from(b);
 if(a.contentType==="image/png")return bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(a.contentType==="image/jpeg")return bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 return a.contentType==="image/webp"&&bytes.length>=12&&bytes.toString("ascii",0,4)==="RIFF"&&bytes.toString("ascii",8,12)==="WEBP";
}
/** Read-only release preflight. Never grants publication approval or modifies CDN/R2. */
export async function verifyStaticMedia(projection:StaticProjection,fetcher:Fetcher=fetch){
 const validated=verifyStaticProjection(projection);
 if(!validated.ok)throw Error("Projection invalid: "+validated.errors.join("; "));
 const assets=projection.missions.flatMap(m=>[m.hero,...m.support]);
 if(assets.some(a=>a.size>maxBytes))throw Error("Image exceeds bounded verification limit");
 const verified:{key:string;size:number;sha256:string;contentType:string}[]=[];
 for(const a of assets){
  const url=origin+"/"+a.key.split("/").map(encodeURIComponent).join("/");
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetcher(url,{method:"GET",redirect:"error",cache:"no-store",credentials:"omit",signal:controller.signal});
   if(response.status!==200||response.redirected||response.url&&response.url!==url||response.headers.get("content-type")?.split(";")[0].trim()!==a.contentType||!response.body){
    await response.body?.cancel();throw Error("CDN status, origin, or MIME mismatch");
   }
   const reader=response.body.getReader(),sha=createHash("sha256");
   let size=0;const header=new Uint8Array(12);let headerSize=0;
   try{
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;
     if(size>a.size||size>maxBytes)throw Error("CDN size exceeds manifest");
     if(headerSize<12){const take=Math.min(12-headerSize,value.length);header.set(value.subarray(0,take),headerSize);headerSize+=take;}
     sha.update(value);
    }
   }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
   const digest=sha.digest("hex");
   if(size!==a.size||digest!==a.sha256||!hasImageSignature(a,header.subarray(0,headerSize)))throw Error("CDN byte identity or signature mismatch");
   verified.push({key:a.key,size,sha256:digest,contentType:a.contentType});
  }catch(e){throw Error(a.key+": "+(e instanceof Error?e.message:String(e)));}
  finally{clearTimeout(timer);controller.abort();}
 }
 return verified;
}
