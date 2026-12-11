"use client";
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {asset,subjects,subjectPage,subjectPageSize,subjectBadgeKey,tierBadgeKey,plsBlueKey,verdantiaVideoKey,type Subject,type Tier,type LibraryCard} from "./mission-visuals";
import s from "./mission-explorer.module.css";

const tiers:Tier[]=["M1","M2","M3","M4"];
const tierNames=["Khởi hành","Khám phá","Thử thách","Tinh hoa"];
function Art({path,alt,kind="hero",blurBackdrop=false}:{path?:string;alt:string;kind?:"hero"|"scaffold";blurBackdrop?:boolean}){
 const [failed,setFailed]=useState(false),[loaded,setLoaded]=useState(false);
 if(!path||failed)return <div className={s.artFallback} role="img" aria-label={alt||"Chưa có hình minh họa"}><span>{failed?"Không tải được hình":"Chưa có hình minh họa"}</span></div>;
 const src=asset(path);
 return <>{blurBackdrop&&loaded&&<span className={s.artBackdrop} aria-hidden="true" data-art-backdrop><img src={src} alt="" draggable={false}/></span>}<img className={s.art} src={src} alt={alt} onLoad={()=>setLoaded(true)} onError={()=>{setLoaded(false);setFailed(true);}} data-art-kind={kind}/></>;
}
function PlsBadge({value}:{value:number}){return <span className={s.plsBadge} data-pls-value={value} aria-label={value+" PLS"}><img src={asset(plsBlueKey)} alt="" aria-hidden="true" draggable={false} loading="eager" decoding="async" data-pls-icon/><span>{value}</span></span>;}
// Session-only preference; keep it across the three screen mounts, never persist or track.
let pauseVerdantiaMotion=false;
function Backdrop(){
 const [reduced,setReduced]=useState(true),[paused,setPaused]=useState(pauseVerdantiaMotion),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 const video=useRef<HTMLVideoElement>(null);
 useEffect(()=>{const mq=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(mq.matches);update();mq.addEventListener("change",update);return()=>mq.removeEventListener("change",update);},[]);
 useEffect(()=>{const el=video.current;if(!el)return;let cancelled=false;const play=()=>{if(document.hidden){el.pause();return;}el.muted=true;void el.play().catch(()=>{if(!cancelled){setReady(false);setFailed(true);}});};play();document.addEventListener("visibilitychange",play);return()=>{cancelled=true;document.removeEventListener("visibilitychange",play);el.pause();};},[reduced,paused,failed]);
 const toggle=()=>{pauseVerdantiaMotion=!paused;setPaused(!paused);setReady(false);};
 return <><img className={s.keyvisual} src={asset("Keyvisual-Verd.png")} alt="" data-visual="keyvisual"/>{!reduced&&!paused&&!failed&&<video ref={video} className={s.keyvisualVideo} data-verdantia-video data-ready={ready} src={asset(verdantiaVideoKey)} muted loop playsInline autoPlay preload="metadata" aria-hidden="true" tabIndex={-1} disablePictureInPicture onPlaying={()=>setReady(true)} onWaiting={()=>setReady(false)} onError={()=>{setReady(false);setFailed(true);}}/>}<div className={s.hubShade}/>{!reduced&&!failed&&<button className={s.motionToggle} aria-label={paused?"Phát nền động":"Tạm dừng nền động"} onClick={toggle}><svg viewBox="0 0 24 24" aria-hidden="true">{paused?<path d="M8 5l12 7-12 7z"/>:<path d="M9 5v14M15 5v14"/>}</svg></button>}</>;
}
function Chevron({right=false}:{right?:boolean}){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={right?"m9 4 8 8-8 8":"m15 4-8 8 8 8"}/></svg>;}
function Back({onClick}:{onClick:()=>void}){return <button className={s.back} aria-label="Quay lại" onClick={onClick}><Chevron/></button>;}
function Arrows({prev,next,onPrev,onNext,label}:{prev:boolean;next:boolean;onPrev:()=>void;onNext:()=>void;label:string}){
 return <><button className={s.arrow+" "+s.left} aria-label={label+" trước"} disabled={!prev} onClick={onPrev}><Chevron/></button><button className={s.arrow+" "+s.right} aria-label={label+" sau"} disabled={!next} onClick={onNext}><Chevron right/></button></>;
}
function Stage({screen,children}:{screen:"home"|"library"|"detail";children:ReactNode}){return <section className={s.stage+" "+s[screen]} data-screen={screen} aria-label={screen==="home"?"Verdantia — Trang chủ":screen==="library"?"Hành trình nhiệm vụ":"Chi tiết nhiệm vụ"}><Backdrop/>{children}</section>;}
function SubjectBadges({page,onSelect}:{page:number;onSelect:(subject:Subject)=>void}){
 const [phases,setPhases]=useState([0,1,2,3,4,5]);
 useEffect(()=>{const p=[0,1,2,3,4,5];for(let i=p.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[p[i],p[j]]=[p[j],p[i]];}setPhases(p);},[]);
 return <nav className={s.subjectTiles} aria-label="Chọn chủ đề">{subjectPage(page).map(([key,label],i)=><button className={s.tile} key={key} data-subject={key} onClick={()=>onSelect(key)}><img className={s.tileSymbol+" "+s["glow"+phases[i]]} src={asset(subjectBadgeKey(key))} alt=""/><span className={s.tileLabel}>{label}</span></button>)}</nav>;
}
function HomeHub({page,onPage,onSelect}:{page:number;onPage:(p:number)=>void;onSelect:(subject:Subject)=>void}){
 const pageCount=Math.ceil(subjects.length/subjectPageSize);
 return <Stage screen="home"><header className={s.hubHeader}><img className={s.logo} src={asset("core/Pinoria Logo golden.png")} alt="Pinoria"/></header>
  <div className={s.hubIntro}><small className={s.reveal}>THE LIVING FOREST</small><h1 className={s.reveal}>Verdantia</h1><p className={s.reveal}>Chọn một con đường sáng tạo cùng PINA!</p><img className={s.pina} src={asset("Pina-Verd.png")} alt="PINA Verdantia" data-visual="pina"/></div>
  <div className={s.hubBoard}><div className={s.boardHeading}><small>CHỌN HÀNH TRÌNH</small><h2>Khám phá chủ đề</h2></div><SubjectBadges key={page} page={page} onSelect={onSelect}/></div>
  <Arrows prev={page>0} next={page<pageCount-1} onPrev={()=>onPage(page-1)} onNext={()=>onPage(page+1)} label="Trang chủ đề"/>
 </Stage>;
}
function Decor({name,className}:{name:string;className:string}){return <img className={className} src={asset("Verd-decor/"+name+".png")} alt="" aria-hidden="true" draggable={false}/>;}
function MissionLibrary({cards,subject,tier,onTier,onHome,onSelect,scrollLeft,onScroll}:{cards:readonly LibraryCard[];subject:Subject;tier:Tier;onTier:(tier:Tier)=>void;onHome:()=>void;onSelect:(m:LibraryCard)=>void;scrollLeft:number;onScroll:(y:number)=>void}){
 const label=subjects.find(([key])=>key===subject)?.[1];
 const all=cards.filter(m=>m.subject===subject&&m.tier===tier);const deck=useRef<HTMLDivElement>(null);
 const [positions,setPositions]=useState<number[]>([0]);const [active,setActive]=useState(0);
 const stops=(el:HTMLDivElement)=>{const max=Math.max(0,el.scrollWidth-el.clientWidth);const cards=Array.from(el.querySelectorAll<HTMLElement>('[data-mission]'));const first=cards[0]?.offsetLeft??0;return [...new Set([0,...cards.map(card=>Math.min(max,Math.round(card.offsetLeft-first)))])];};
 const sync=(el:HTMLDivElement)=>{const p=stops(el);setPositions(p);setActive(p.reduce((best,x,i)=>Math.abs(x-el.scrollLeft)<Math.abs(p[best]-el.scrollLeft)?i:best,0));};
 useLayoutEffect(()=>{const el=deck.current;if(!el)return;el.scrollLeft=scrollLeft;sync(el);const ro=new ResizeObserver(()=>sync(el));ro.observe(el);const wheel=(e:WheelEvent)=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&e.deltaY){e.preventDefault();el.scrollLeft+=e.deltaY;}};el.addEventListener('wheel',wheel,{passive:false});return()=>{ro.disconnect();el.removeEventListener('wheel',wheel);};},[subject,tier]);
 const move=(i:number)=>{const el=deck.current;if(!el)return;const p=stops(el);const x=p[Math.max(0,Math.min(i,p.length-1))];el.scrollTo({left:x,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});};
 return <Stage screen="library"><Back onClick={onHome}/><Decor name="05_white_flower" className={s.foregroundFlower}/><Decor name="10_glowing_butterfly" className={s.ambientButterfly}/>
 <aside className={s.rail}><div className={s.libraryTitle}><img src={asset(subjectBadgeKey(subject))} alt=""/><h1>{label}</h1><Decor name="04_floral_divider" className={s.headerFlourish}/></div>
 <nav className={s.tiers} aria-label="Cấp độ">{tiers.map((t,i)=><button key={t} data-tier={t} aria-label={t+" — "+tierNames[i]} aria-pressed={tier===t} onClick={()=>{if(t!==tier){onScroll(0);onTier(t);}}}><span className={s.badgeWrap}>{tier===t&&<><Decor name="08_magic_halo" className={s.tierHalo}/><Decor name="07_magic_leaf_trail" className={s.tierTrail}/><Decor name="06_sparkle_cluster" className={s.tierSparkle}/></>}<img className={s.tierBadge} src={asset(tierBadgeKey(t))} alt=""/></span><small className={s.tierLabel}><span>{tierNames[i]}</span></small>{i<3&&<Decor name="07_star_divider_center" className={s.tierSeparator}/>}</button>)}</nav></aside>
 <div className={s.missionDeck} key={subject+"-"+tier} ref={deck} aria-label="Danh sách nhiệm vụ" tabIndex={0} onScroll={e=>{onScroll(e.currentTarget.scrollLeft);sync(e.currentTarget);}} onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();move(active+(e.key==="ArrowRight"?1:-1));}else if(e.key==="Home"||e.key==="End"){e.preventDefault();move(e.key==="Home"?0:positions.length-1);}}} data-count={all.length}>
 {all.length===0&&<div className={s.emptyDeck} role="status">Chưa có nhiệm vụ ở cấp độ này.</div>}{all.map(m=>{const v=m.visuals,kind=v.hero?"hero":"scaffold";return <button className={s.missionCard} data-kind={kind} data-mission={m.code} data-subject={m.subject} data-tier={m.tier} data-fixture={m.mock?"true":"false"} key={m.code} onClick={()=>onSelect(m)} aria-label={m.title} aria-description={m.plsValue+" PLS"}><div className={s.missionCaption}><Decor name="02_leaf_sprig" className={s.panelSprig}/><small><Decor name="01_single_leaf" className={s.metadataLeaf}/>{m.tier} · {m.format} · {m.sessions} buổi</small><Decor name="05_star_divider" className={s.ticketDivider}/><h2>{m.title}</h2><Decor name="05_star_divider" className={s.ticketDividerLower}/><span className={s.ticketMedia}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3a9 9 0 0 0 0 18h1.2a2 2 0 0 0 1.5-3.3 1.1 1.1 0 0 1 .8-1.8H18a3 3 0 0 0 3-3c0-5-4-9.9-9-9.9ZM7 12a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm4-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5 2a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm1 5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/></svg>{m.media}</span><div className={s.tabletReward}><PlsBadge value={m.plsValue}/></div></div><div className={s.ticketVisual} data-ticket-thumbnail data-missing-art={!v.hero&&!v.scaffolds.length}><Art path={v.hero?"Missions/"+v.hero:v.scaffolds[0]?"Missions/"+v.scaffolds[0]:undefined} kind={kind} alt=""/><div className={s.legacyReward}><PlsBadge value={m.plsValue}/></div></div><Decor name="01_corner_left" className={s.ticketCornerLeft}/><Decor name="02_corner_right" className={s.ticketCornerRight}/><Decor name="02_corner_right" className={s.ticketCornerBottomLeft}/><Decor name="01_corner_left" className={s.ticketCornerBottomRight}/></button>})}
 </div><div className={s.deckControls}><button className={s.deckPrev} aria-label="Nhiệm vụ trước" disabled={active===0} onClick={()=>move(active-1)}><Chevron/></button><button className={s.deckNext} aria-label="Nhiệm vụ sau" disabled={active>=positions.length-1} onClick={()=>move(active+1)}><Chevron right/></button></div><nav className={s.deckDots} aria-label="Trang nhiệm vụ">{positions.length>1&&positions.map((_,i)=><button key={i} aria-label={"Trang nhiệm vụ "+(i+1)} aria-current={i===active?"true":undefined} onClick={()=>move(i)}/>)}</nav>
 </Stage>;
}
function DetailCorners(){return <><Decor name="01_corner_left" className={s.ticketCornerLeft}/><Decor name="02_corner_right" className={s.ticketCornerRight}/><Decor name="02_corner_right" className={s.ticketCornerBottomLeft}/><Decor name="01_corner_left" className={s.ticketCornerBottomRight}/></>;}
function DetailMetaIcon({kind}:{kind:"format"|"media"|"sessions"}){
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{kind==="format"?<><path d="M6 3h9l4 4v14H6zM15 3v5h4"/><path d="M9 12h7M9 16h7"/></>:kind==="media"?<><path d="M12 3a9 9 0 0 0 0 18h1a2 2 0 0 0 1.4-3.4 1 1 0 0 1 .7-1.7h3A3 3 0 0 0 21 13c0-5.5-4-10-9-10Z"/><circle cx="7" cy="11" r="1"/><circle cx="11" cy="7" r="1"/><circle cx="16" cy="8" r="1"/></>:<><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 14h2M14 14h2M8 17h2"/></>}</svg>;
}
function MissionDetail({mission,onBack}:{mission:LibraryCard;onBack:()=>void}){
 const v=mission.visuals;const [visual,setVisual]=useState(0);const [expanded,setExpanded]=useState(false);const openRef=useRef<HTMLButtonElement>(null),closeRef=useRef<HTMLButtonElement>(null);
 const images=[...(v.hero?[{path:v.hero,kind:"hero" as const}]:[]),...v.scaffolds.map(path=>({path,kind:"scaffold" as const}))];const chosen=images[visual];
 const description=!chosen?"Chưa có hình minh họa":chosen.kind==="scaffold"?"Gợi ý thực hiện":"Hình truyền cảm hứng";
 useLayoutEffect(()=>{if(expanded)closeRef.current?.focus();},[expanded]);
 const close=()=>{setExpanded(false);requestAnimationFrame(()=>openRef.current?.focus());};
 return <Stage screen="detail"><Back onClick={onBack}/><Decor name="05_white_flower" className={s.foregroundFlower}/><Decor name="10_glowing_butterfly" className={s.ambientButterfly}/>
 <div className={s.detailGallery} data-single-image={images.length<=1}>
 <button ref={openRef} className={s.mainArt} aria-label={"Phóng to "+description.toLowerCase()} disabled={!chosen} onClick={()=>setExpanded(true)}><Art key={chosen?.path} path={chosen&&"Missions/"+chosen.path} kind={chosen?.kind} alt={mission.title+" · "+description} blurBackdrop/><DetailCorners/>{chosen&&<span className={s.expandIcon} aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 4H4v5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg></span>}</button>
 <div className={s.galleryLabel}><Decor name="04_floral_divider" className={s.galleryFlourish}/><span>{description}</span><Decor name="04_floral_divider" className={s.galleryFlourish}/></div>
 {images.length>1&&<nav className={s.thumbnails} aria-label="Hình nhiệm vụ">{images.map((im,i)=><button key={im.path} aria-pressed={i===visual} aria-label={im.kind==="hero"?"Hero":"Scaffold "+(v.hero?i:i+1)} aria-description={mission.plsValue+" PLS"} onClick={()=>setVisual(i)}><Art path={"Missions/"+im.path} kind={im.kind} alt=""/><PlsBadge value={mission.plsValue}/></button>)}</nav>}
 </div>
 <article className={s.detailText}><Decor name="02_leaf_sprig" className={s.detailSprig}/><DetailCorners/><div className={s.detailContent}><div className={s.detailReward} data-pls-value={mission.plsValue} aria-label={mission.plsValue+" PLS"}><img src={asset(plsBlueKey)} alt="" aria-hidden="true" draggable={false} loading="eager" decoding="async" data-pls-icon/><strong>{mission.plsValue}</strong><span>PLS</span></div><h1>{mission.title}</h1>{mission.name!==mission.title&&<p className={s.english}>{mission.name}</p>}<div className={s.metadata}><span className={s.detailTierTag} data-detail-tier={mission.tier}>{mission.tier}</span><span><DetailMetaIcon kind="format"/>{mission.format}</span><span><DetailMetaIcon kind="media"/>{mission.media}</span><span><DetailMetaIcon kind="sessions"/>{mission.sessions} buổi</span></div>{!mission.mock&&<small className={s.detailCode}>{mission.code}</small>}<Decor name="04_floral_divider" className={s.detailDivider}/><h2><Decor name="01_single_leaf" className={s.detailHeadingLeaf}/>Thử thách của con</h2><p>{mission.challenge}</p><Decor name="05_star_divider" className={s.detailSectionDivider}/><h2><Decor name="01_single_leaf" className={s.detailHeadingLeaf}/>Tóm tắt nhiệm vụ</h2><p>{mission.brief}</p>{mission.materialRequirement&&<details className={s.materialDetails}><summary>Yêu cầu chất liệu</summary><p>{mission.materialRequirement}</p></details>}</div></article>
 {expanded&&chosen&&<div className={s.artLightbox} role="dialog" aria-modal="true" aria-label="Xem ảnh phóng to" onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();close();}else if(e.key==="Tab"){e.preventDefault();closeRef.current?.focus();}}} onClick={e=>{if(e.target===e.currentTarget)close();}}><Art path={"Missions/"+chosen.path} kind={chosen.kind} alt={mission.title+" · "+description}/><button className={s.lightboxClose} ref={closeRef} aria-label="Đóng ảnh phóng to" onClick={close}><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>}
 </Stage>;
}

export default function MissionLibraryView({cards}:{cards:readonly LibraryCard[]}){
 const [subject,setSubject]=useState<Subject|null>(null);
 const [page,setPage]=useState(0);
 const [tier,setTier]=useState<Tier>("M1");
 const [selected,setSelected]=useState<LibraryCard|null>(null);
 const scroll=useRef(0);
 const enter=(key:Subject)=>{setSubject(key);setSelected(null);setTier("M1");scroll.current=0;};
 return <main className={s.root} data-ac-m1a data-ac-m1b data-ac-static-readonly><img className={s.rewardPreload} src={asset(plsBlueKey)} alt="" aria-hidden="true" loading="eager" fetchPriority="high"/>{selected?<MissionDetail key={selected.code} mission={selected} onBack={()=>setSelected(null)}/>:subject?<MissionLibrary cards={cards} key={subject} subject={subject} tier={tier} onTier={setTier} onHome={()=>setSubject(null)} onSelect={setSelected} scrollLeft={scroll.current} onScroll={y=>{scroll.current=y;}}/>:<HomeHub page={page} onPage={setPage} onSelect={enter}/>}


 </main>;
}
