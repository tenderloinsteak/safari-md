import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../extension/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("manifest.json", root), "utf8"));

assert.equal(manifest.manifest_version, 3);
assert.ok(manifest.name);
assert.equal(manifest.content_scripts, undefined);
assert.equal(manifest.web_accessible_resources, undefined);
assert.equal(manifest.action.default_popup, "viewer.html");

for (const file of [
  "renderer.js",
  "source.js",
  "reader.css",
  "viewer.html",
  "viewer.js",
  "viewer.css"
]) {
  await readFile(new URL(file, root));
}

const contentCode = await readFile(new URL("content.js", root), "utf8");
assert.match(contentCode, /Safari Markdown Reader injected/);
assert.doesNotMatch(contentCode, /pre\.textContent|body\.innerText/);

console.log(`validated ${manifest.name} ${manifest.version}`);

