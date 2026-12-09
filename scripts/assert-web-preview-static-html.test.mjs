import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyPreviewHtml} from './assert-web-preview-static-html.mjs';
const good='<p data-preview-contact-cta="true"><a href="https://m.me/pino.house">Contact</a></p><form method="post" action="/api/registration-preview-disabled"><input required="" data-preview-contact="name" disabled=""/><input data-preview-contact="phone" disabled="" type="tel"/><select name="program"></select><button type="submit" disabled="">Submit</button></form>';
test('PAP-2611 exported HTML allows only disabled unnamed sample controls',()=>verifyPreviewHtml(good,'fixture',true));
for (const [label,bad] of [
 ['GET fallback',good.replace('method="post"','method="get"')],
 ['named contact',good.replace('data-preview-contact="phone"','data-preview-contact="phone" name="phone"')],
 ['public editable',good.replace('data-preview-contact="name" disabled=""','data-preview-contact="name"')],
 ['enabled submit',good.replace('type="submit" disabled=""','type="submit"')],
 ['direct audio',good+'<audio controls="" src="/draft/example.mp3"></audio>'],
 ['missing contact path',good.replace('data-preview-contact-cta="true"','class="none"')],
])test('PAP-2611 refuses '+label,()=>assert.throws(()=>verifyPreviewHtml(bad,label,true)));
