"use client";
import {useEffect,useState} from "react";
import {isLocalWebsitePreviewOrigin} from "../../lib/website-local-preview";
export {readPreviewContact} from "../../lib/website-local-preview";
// False on static export and until the existing local review origin is verified.
export function useLocalWebsitePreview(): boolean {
  const [local,setLocal] = useState(false);
  useEffect(()=>{setLocal(isLocalWebsitePreviewOrigin(window.location.origin));},[]);
  return local;
}
