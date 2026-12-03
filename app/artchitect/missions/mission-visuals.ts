export const assetBase = "https://assets.pinohouse.art/syllabus/AC/Verdantia/";
export const subjects = [
 ["illustration","Minh họa"],["character","Nhân vật"],["creature","Sinh vật"],
 ["environment","Cảnh quan"],["architecture","Kiến trúc"],
 ["object","Vật Phẩm"],["storytelling","Kể chuyện"]
] as const;
export type Subject = typeof subjects[number][0];
export type Tier = "M1"|"M2"|"M3"|"M4";
export const verdantiaVideoKey="pinoria/regions/Verdantia-keyvisual-vid.mp4";
export const verdantiaVideoSource={size:11613966,etag:"729875a4876a5ba319775da69a375874"} as const;
export const plsBlueKey="pinoria/PLS-Blue.PNG";
export const homeVisuals=["core/Pinoria Logo golden.png","Keyvisual-Verd.png","Pina-Verd.png","Verd-decor/03_crest_top.png"] as const;
export function subjectBadgeKey(subject:Subject){return "AC Skill Symbol/"+(subject==="illustration"?"illustration (4)":subject)+".png";}
export const libraryDecor = ["Verd-decor/01_corner_left.png","Verd-decor/02_corner_right.png","Verd-decor/02_leaf_sprig.png","Verd-decor/01_single_leaf.png","Verd-decor/05_star_divider.png","Verd-decor/04_floral_divider.png","Verd-decor/01_green_ribbon.png","Verd-decor/08_magic_halo.png","Verd-decor/07_star_divider_center.png","Verd-decor/06_sparkle_cluster.png","Verd-decor/07_magic_leaf_trail.png","Verd-decor/10_glowing_butterfly.png","Verd-decor/05_white_flower.png"] as const;
export function tierBadgeKey(tier:Tier){return "Verd-decor/Verdantia_"+tier+".png";}
export const subjectPageSize=6;
export function subjectPage(page:number){return subjects.slice(page*subjectPageSize,(page+1)*subjectPageSize);}
export function assetSourceUrl(path:string){if(path===verdantiaVideoKey)return "https://assets.pinohouse.art/pinoria/regions/Verdantia-keyvisual-vid.mp4";if(path===plsBlueKey)return "https://assets.pinohouse.art/pinoria/PLS-Blue.PNG";if(path==="core/Pinoria Logo golden.png")return "https://assets.pinohouse.art/core/Pinoria%20Logo%20golden.png";return assetBase+path.split("/").map(encodeURIComponent).join("/");}
export function asset(path:string){
 return assetSourceUrl(path);
}

export type LibraryCard = Readonly<{code:string;title:string;name:string;subject:Subject;tier:Tier;format:string;plsValue:number;sessions:number;media:string;brief:string;challenge:string;materialRequirement?:string;mock:boolean;visuals:Readonly<{hero?:string;scaffolds:readonly string[]}>}>;
