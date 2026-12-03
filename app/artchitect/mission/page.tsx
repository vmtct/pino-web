import type { Metadata } from "next";
import { admittedStaticLibrary } from "../missions/static-publication";
import StaticMissionRoute from "../missions/static-mission-route";

export const metadata:Metadata={title:"Artchitect Mission Explorer — PINO House",robots:{index:false,follow:false}};
/** No draft imports. Closed until an exact independently approved projection is admitted. */
export default function MissionPage(){
 return <StaticMissionRoute library={admittedStaticLibrary()}/>;
}
