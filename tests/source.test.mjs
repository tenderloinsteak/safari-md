import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";

const sourceCode = await readFile(new URL("../extension/source.js", import.meta.url), "utf8");
const context = {
  ArrayBuffer,
  TextDecoder,
  Uint8Array,
  console
};
context.globalThis = context;
vm.runInNewContext(sourceCode, context, { filename: "source.js" });

const sourceReader = context.SafariMarkdownSource;

function hexFixture(value) {
  return Uint8Array.from(
    value.replace(/\s+/g, "").match(/.{2}/g).map((byte) => Number.parseInt(byte, 16))
  );
}

function encodeUtf16(text, littleEndian) {
  const codeUnits = [];
  for (const character of text) {
    const codePoint = character.codePointAt(0);
    if (codePoint <= 0xffff) {
      codeUnits.push(codePoint);
      continue;
    }
    const adjusted = codePoint - 0x10000;
    codeUnits.push(0xd800 + (adjusted >> 10), 0xdc00 + (adjusted & 0x3ff));
  }

  const bytes = new Uint8Array(2 + codeUnits.length * 2);
  bytes[0] = littleEndian ? 0xff : 0xfe;
  bytes[1] = littleEndian ? 0xfe : 0xff;
  codeUnits.forEach((codeUnit, index) => {
    const offset = 2 + index * 2;
    if (littleEndian) {
      bytes[offset] = codeUnit & 0xff;
      bytes[offset + 1] = codeUnit >> 8;
    } else {
      bytes[offset] = codeUnit >> 8;
      bytes[offset + 1] = codeUnit & 0xff;
    }
  });
  return bytes;
}

test("reads a no-BOM UTF-8 Korean fixture without replacement characters", async () => {
  const bytes = await readFile(new URL("../extension/fixtures/utf8-korean.md", import.meta.url));
  const decoded = sourceReader.decodeMarkdownBytesDetailed(bytes);

  assert.equal(decoded.encoding, "utf-8");
  assert.match(decoded.text, /Safari Markdown Reader 테스트/);
  assert.doesNotMatch(decoded.text, /\uFFFD/);
});

test("strips exactly one UTF-8 BOM before rendering", async () => {
  const fixture = await readFile(new URL("../extension/fixtures/utf8-bom.hex", import.meta.url), "utf8");
  const bytes = hexFixture(fixture);
  const decoded = sourceReader.decodeMarkdownBytesDetailed(bytes);

  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  assert.equal(decoded.encoding, "utf-8");
  assert.match(decoded.text, /^# UTF-8 BOM 한국어 fixture/);
  assert.doesNotMatch(decoded.text, /^\uFEFF/);
});

test("decodes UTF-16LE and UTF-16BE BOM sources", () => {
  for (const littleEndian of [true, false]) {
    const decoded = sourceReader.decodeMarkdownBytesDetailed(
      encodeUtf16("# 한국어", littleEndian)
    );
    assert.equal(decoded.text, "# 한국어");
    assert.equal(decoded.encoding, littleEndian ? "utf-16le" : "utf-16be");
  }
});

test("rejects invalid UTF-8 instead of inserting replacement characters", async () => {
  const fixture = await readFile(new URL("../extension/fixtures/invalid-utf8.hex", import.meta.url), "utf8");
  const bytes = hexFixture(fixture);

  assert.throws(
    () => sourceReader.decodeMarkdownBytes(bytes),
    (error) => error.name === "MarkdownDecodeError" && error.code === "INVALID_ENCODING"
  );
});

test("reads File.arrayBuffer() and keeps the source path explicit", async () => {
  const bytes = new TextEncoder().encode("# 파일 drop");
  const decoded = await sourceReader.readMarkdownFile({
    name: "한글 파일.md",
    arrayBuffer: async () => bytes.buffer
  });

  assert.equal(decoded.encoding, "utf-8");
  assert.equal(decoded.text, "# 파일 drop");
  assert.equal(sourceReader.isMarkdownFileName("한글 파일.md"), true);
  assert.equal(sourceReader.isMarkdownFileName("notes.txt"), false);
});
