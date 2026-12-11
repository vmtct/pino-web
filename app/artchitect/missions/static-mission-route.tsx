"use client";
import {useEffect,useState} from "react";
import {bindRegionFragment,type RegionResolution} from "./region-fragment";
import type {AdmittedLibrary} from "./static-publication";
import MissionLibraryView from "./mission-library-view";
export default function StaticMissionRoute({library}:{library:AdmittedLibrary|null}){
 const [resolution,setResolution]=useState<RegionResolution|null>(null);
 useEffect(()=>{
  setResolution(null);
  if(!library)return;
  const binding=bindRegionFragment(window,[library.region],library.region,setResolution);
  return ()=>binding.dispose();
 },[library]);
 if(!library)return <main data-static-closed><h1>Artchitect Mission Explorer</h1><p>Chưa phát hành.</p></main>;
 if(!resolution)return <main aria-busy="true"><p>Đang mở thư viện.</p></main>;
 if(resolution.state!=="ready"||resolution.slug!==library.region)return <main data-region-unavailable><h1>Vùng đất chưa mở</h1><p>Vui lòng kiểm tra đường dẫn.</p><a href="#verdantia">Verdantia</a></main>;
 return <MissionLibraryView key={library.region+":"+library.version} cards={library.cards}/>;
}
