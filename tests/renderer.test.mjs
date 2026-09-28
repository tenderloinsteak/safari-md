import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../extension/renderer.js", import.meta.url), "utf8");
const context = { URL, console };
context.globalThis = context;
vm.runInNewContext(source, context, { filename: "renderer.js" });

const renderer = context.SafariMarkdownReader;

test("renders headings, formatting, lists, tables, and code", () => {
  const html = renderer.renderMarkdown(
    "# Title\n\n**bold** and `code`\n\n- one\n- two\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n```js\nconst x = 1 < 2;\n```",
    { baseUrl: "file:///tmp/notes/readme.md" }
  );

  assert.match(html, /<h1 id="title">Title<\/h1>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
  assert.match(html, /<table>/);
  assert.match(html, /&lt; 2/);
});

test("escapes raw HTML and rejects unsafe URLs", () => {
  const html = renderer.renderMarkdown(
    "<script>alert(1)</script>\n\n[bad](javascript:alert(1))\n\n[also bad](data:text/html,<script>alert(2)</script>)\n\n[vbscript](vbscript:msgbox(1))\n\n![bad](https://example.com/image.png)",
    { baseUrl: "file:///tmp/notes/readme.md" }
  );

  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /javascript:/i);
  assert.doesNotMatch(html, /data:text\/html/i);
  assert.doesNotMatch(html, /vbscript:/i);
  assert.doesNotMatch(html, /https:\/\/example\.com\/image\.png/);
});

test("uses the first H1 as the document title", () => {
  assert.equal(renderer.titleFromMarkdown("\n# 읽기 문서\n\n내용"), "읽기 문서");
  assert.equal(renderer.titleFromMarkdown("내용", "sample.md"), "sample.md");
});

