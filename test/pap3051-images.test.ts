import assert from "node:assert/strict";
import {test} from "node:test";
import {stagingHomeImages} from "../lib/staging-home-images.ts";
test("Staging image snapshot works without upstream credentials", async () => {
  const res = stagingHomeImages("GET","staging");
  assert.equal(res.status,200);
  const {images} = await res.json();
  assert.equal(Object.keys(images).length,4);
  assert.equal(images.entrance.url,"https://assets.pinohouse.art/site/homepage/creative-studio-entrance-hall.png");
  for (const env of [undefined,"production","preview"]) assert.equal(stagingHomeImages("GET",env).status,404);
  assert.equal(stagingHomeImages("POST","staging").status,404);
});
