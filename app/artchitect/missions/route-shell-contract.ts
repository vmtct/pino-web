/** The exact singular static route must never mount the marketing CMS shell. */
export function isStaticMissionPath(pathname:string|null):boolean{
 return pathname==="/artchitect/mission"||pathname==="/artchitect/mission/";
}
