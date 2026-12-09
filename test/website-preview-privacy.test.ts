import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isLocalWebsitePreviewOrigin,readPreviewContact,LOCAL_WEBSITE_PREVIEW_ORIGIN} from "../lib/website-local-preview.ts";
const read=(p:string)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("PAP-2611 exact local review origin only, public and SSR fail closed",()=>{
  assert.equal(isLocalWebsitePreviewOrigin(LOCAL_WEBSITE_PREVIEW_ORIGIN),true);
  for(const x of [undefined,null,"","https://192.168.1.6:8811","http://192.168.1.6:8800","http://localhost:8811","https://staging.pinohouse.art","https://pinohouse.art","https://d48adec6-pino-web.minhtri-van42.workers.dev","http://192.168.1.6:8811.example.com"])assert.equal(isLocalWebsitePreviewOrigin(x),false);
  assert.match(read("app/components/local-web-preview.tsx"),/useState\(false\)/);
});
test("PAP-2611 public submit cannot read contact values; local sample validation still works",()=>{
  let reads=0;
  const form={querySelector:(q:string)=>{reads++;return {value:q.includes("name")?" Sample Person ":"090 000 0000"};}} as unknown as HTMLFormElement;
  assert.equal(readPreviewContact(form,false),null);
  assert.equal(reads,0);
  assert.deepEqual(readPreviewContact(form,true),{name:"Sample Person",phone:"0900000000"});
  assert.equal(reads,2);
});
test("PAP-2611 three preview forms have no named PII, no GET fallback, and no public submit",()=>{
  for(const p of ["app/registration-interest.tsx","app/mytime/v3.tsx","app/mytime/concept-interest.tsx"]){
    const s=read(p);
    assert.match(s,/method="post" action="\/api\/registration-preview-disabled"/,p);
    assert.doesNotMatch(s,/<input[^>]*\bname="(?:name|phone)"/,p);
    for(const name of ["name","phone"])assert.ok(s.includes('data-preview-contact="'+name+'" disabled={!localPreview}'),p);
    assert.match(s,/type="submit" disabled=\{!localPreview\}/,p);
    assert.match(s,/readPreviewContact\(e\.currentTarget,localPreview\);if\(!contact\)return/,p);
    assert.match(s,/!localPreview&&<p data-preview-contact-cta>/,p);
    assert.doesNotMatch(s,/\/api\/qa\/website-registration-interest|WEBSITE_SYNTHETIC_CAPABILITY/,p);
  }
});
test("PAP-2611 new direct recordings only render on local review; public official link retained",()=>{
  const concept=read("app/mytime/concept-interest.tsx"),editorial=read("app/featured-editorial.tsx");
  assert.match(concept,/\{localPreview\?<audio controls preload="none" src=\{m.url\}/);
  assert.match(concept,/Official recording on YouTube/);
  assert.match(editorial,/export function DecemberMusic\(\)\{const localPreview=useLocalWebsitePreview\(\)/);
  assert.match(editorial,/\{localPreview\?<audio controls preload="none" style=/);
  assert.match(concept,/Public playback rights are pending/);
  assert.match(editorial,/Public playback rights are pending/);
});
