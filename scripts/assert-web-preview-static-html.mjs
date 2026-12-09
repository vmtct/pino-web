import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export function verifyPreviewHtml(html, label, requireNoAudio=false) {
  const forms=[...html.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/gi)].map(m=>m[0]);
  const previews=forms.filter(f=>/^\s*<form\b[^>]*\saction="\/api\/registration-preview-disabled"/i.test(f));
  assert.equal(previews.length,1,label+' one disabled preview form');
  const form=previews[0];
  assert.match(form,/^<form\b[^>]*\smethod="post"/i,label+' POST fallback');
  const inputs=[...form.matchAll(/<input\b[^>]*>/gi)].map(m=>m[0]);
  const personal=inputs.filter(x=>/\sdata-preview-contact="(?:name|phone)"/i.test(x));
  assert.equal(personal.length,2,label+' contact control count');
  for (const k of ['name','phone']) {
    const matches=personal.filter(x=>x.includes('data-preview-contact="'+k+'"'));
    assert.equal(matches.length,1,label+' '+k+' control count');
    assert.match(matches[0],/\sdisabled(?:=""|="disabled"|(?=\s|\/?>))/i,label+' disabled '+k);
    assert.doesNotMatch(matches[0],/\sname\s*=/i,label+' unnamed '+k);
  }
  assert.ok(inputs.every(x=>!/\sname="(?:name|phone)"/i.test(x)),label+' no named contact fields');
  const buttons=[...form.matchAll(/<button\b[^>]*>/gi)].map(m=>m[0]).filter(x=>/\stype="submit"/i.test(x));
  assert.equal(buttons.length,1,label+' submit button count');
  assert.match(buttons[0],/\sdisabled(?:=""|="disabled"|(?=\s|\/?>))/i,label+' disabled public submit');
  assert.match(html,/<p\b[^>]*\sdata-preview-contact-cta(?:="true"|=""|(?=\s|>))/i,label+' contact CTA');
  if(requireNoAudio)assert.doesNotMatch(html,/<audio\b[^>]*\ssrc\s*=/i,label+' public direct audio absent');
}
function readPage(root,route){
  const candidates=[resolve(root,route+'.html'),resolve(root,route,'index.html')].filter(existsSync);
  assert.equal(candidates.length,1,'exact static page '+route);
  return readFileSync(candidates[0],'utf8');
}
function main(){
  const root=resolve(process.argv[2]??'out');
  for(const [route,noAudio] of [['mytime',true],['mytime/register',false],['afterschool',true],['open-studio',false]]){
    verifyPreviewHtml(readPage(root,route),route,noAudio);
    console.log('WEB_PREVIEW_STATIC_PASS '+route);
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
