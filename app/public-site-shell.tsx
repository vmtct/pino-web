"use client";
import type {ReactNode} from "react";
import {usePathname} from "next/navigation";
import CmsHydrator from "./cms-hydrator";
import {LocaleProvider} from "./localization";
import PublicEnhancements from "./public-enhancements";
import ContactBubble from "./contact-bubble";
import ScrollMotion from "./scroll-motion";
import {isStaticMissionPath} from "./artchitect/missions/route-shell-contract";

export default function PublicSiteShell({children}:{children:ReactNode}){
 const pathname=usePathname();
 if(isStaticMissionPath(pathname))return <>{children}</>;
 return <LocaleProvider><CmsHydrator>{children}</CmsHydrator><PublicEnhancements/><ScrollMotion/><ContactBubble/></LocaleProvider>;
}
