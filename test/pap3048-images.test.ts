import assert from "node:assert/strict";
import {candidateImages} from "../lib/candidate-images.ts";
const image={key:"qa",url:"https://assets.pinohouse.art/qa.png",alt:"",aspectRatio:"1",type:"image",group:"qa"};
const raw=(images: Array<typeof image>)=>JSON.stringify({schema:1,environment:"staging",images});
assert.equal(candidateImages(raw([image]),"staging").qa.url,image.url);
for(const bad of [undefined,raw([]),raw([image,image]),raw([{...image,url:"https://evil.invalid/a"}])])
  assert.throws(()=>candidateImages(bad,"staging"));
assert.throws(()=>candidateImages(raw([image]),"production"));
