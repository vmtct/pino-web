/** PAP-2527 / PAP-2533: fail-closed preflight for an explicitly approved static projection.
 * Validation does not grant publication authority. The approval receipt must be checked separately.
 * Deliberately no import of Draft catalogue, demo state, Core or Notion. */
export type StaticAsset = Readonly<{key:string;sha256:string;contentType:string;size:number}>;
export type StaticMission = Readonly<{code:string;status:"Published";title:string;name:string;subject:string;tier:string;format:string;plsValue:number;sessions:number;media:string;brief:string;challenge:string;materialRequirement:string;hero:StaticAsset;support:readonly StaticAsset[]}>;
export type StaticProjection = Readonly<{version:string;region:"verdantia";term:"26D";contentApprovalReceipt:string;missions:readonly StaticMission[]}>;
const tiers=["M1","M2","M3","M4"];
const counts=[16,8,8,4];
const reward=[50,60,100,300];
const prefix="syllabus/AC/Verdantia/Missions/";
const subjects=new Set(["illustration","character","creature","environment","architecture","object","storytelling"]);
const expected=tiers.flatMap((tier,i)=>Array.from({length:counts[i]},(_,j)=>"VER-"+tier+"-"+String(j+1).padStart(2,"0")));
const safeText=(x:unknown):x is string=>typeof x==="string"&&x.trim().length>0;
const exactKey=(asset:StaticAsset,code:string,support:boolean)=>typeof asset?.key==="string"&&asset.key.startsWith(prefix)&&!asset.key.slice(prefix.length).includes("/")&&
 !/[\u0000-\u001f\u007f\\%?#]/.test(asset.key)&&!asset.key.toLowerCase().includes("draft")&&
 new RegExp("^"+code+"[-_].+\\.(png|jpg|jpeg|webp)$","i").test(asset.key.slice(prefix.length))&&
 asset.key.includes("-SC-")===support&&/^[a-f0-9]{64}$/.test(asset.sha256)&&Number.isInteger(asset.size)&&asset.size>0&&
 ({png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp"} as Record<string,string>)[asset.key.split(".").at(-1)!.toLowerCase()]===asset.contentType;
export function verifyStaticProjection(p:StaticProjection){
 const errors:string[]=[];
 if(p?.region!=="verdantia"||p?.term!=="26D"||!safeText(p?.version)||!safeText(p?.contentApprovalReceipt))errors.push("missing release identity or content approval reference");
 if(!Array.isArray(p?.missions)){return {ok:false,errors:[...errors,"missing mission list"]};}
 const codes=new Set<string>(),keys=new Set<string>();
 for(const m of p.missions){
  if(!m||typeof m.code!=="string"){errors.push("invalid mission");continue;}
  const t=tiers.indexOf(m.tier);
  if(!expected.includes(m.code)||codes.has(m.code)||t<0||!m.code.startsWith("VER-"+m.tier+"-"))errors.push(m.code+": invalid/duplicate code or tier");
  codes.add(m.code);
  if(m.status!=="Published"||!subjects.has(m.subject)||m.plsValue!==reward[t]||!Number.isInteger(m.sessions)||m.sessions<1||
   ![m.title,m.name,m.format,m.media,m.brief,m.challenge,m.materialRequirement].every(safeText))errors.push(m.code+": not approved publishable content");
  if(!m.hero||!exactKey(m.hero,m.code,false))errors.push(m.code+": invalid hero");
  if(!Array.isArray(m.support)||m.support.length===0||!m.support.every((a:StaticAsset)=>exactKey(a,m.code,true)))errors.push(m.code+": invalid support");
  for(const a of [m.hero,...(Array.isArray(m.support)?m.support:[])]){if(!a||typeof a.key!=="string")continue;if(keys.has(a.key))errors.push(m.code+": duplicate asset");keys.add(a.key);}
 }
 for(const c of expected)if(!codes.has(c))errors.push(c+": missing mission");
 if(p.missions.length!==expected.length)errors.push("expected 36 exact missions");
 return {ok:errors.length===0,errors};
}
