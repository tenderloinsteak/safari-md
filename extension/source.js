(() => {
  "use strict";

  const UTF8_BOM = [0xef, 0xbb, 0xbf];
  const UTF16LE_BOM = [0xff, 0xfe];
  const UTF16BE_BOM = [0xfe, 0xff];

  function asBytes(buffer) {
    if (buffer instanceof Uint8Array) return buffer;
    if (buffer instanceof ArrayBuffer) return new Uint8Array(buffer);
    if (ArrayBuffer.isView(buffer)) {
      return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    }
    throw new TypeError("Markdown source must be an ArrayBuffer or byte view");
  }

  function startsWith(bytes, prefix) {
    return prefix.every((value, index) => bytes[index] === value);
  }

  function normalizeEncoding(encoding) {
    const normalized = String(encoding || "utf-8").toLowerCase();
    if (normalized === "utf8") return "utf-8";
    if (normalized === "utf16le") return "utf-16le";
    if (normalized === "utf16be") return "utf-16be";
    if (!["utf-8", "utf-16le", "utf-16be"].includes(normalized)) {
      throw new RangeError(`Unsupported Markdown encoding: ${encoding}`);
    }
    return normalized;
  }

  function swapBigEndianBytes(bytes) {
    if (bytes.byteLength % 2 !== 0) {
      throw new TypeError("UTF-16BE source has an odd number of bytes");
    }

    const littleEndian = new Uint8Array(bytes.byteLength);
    for (let index = 0; index < bytes.byteLength; index += 2) {
      littleEndian[index] = bytes[index + 1];
      littleEndian[index + 1] = bytes[index];
    }
    return littleEndian;
  }

  function decodeWithFatalDecoder(bytes, encoding) {
    try {
      const decoder = new TextDecoder(encoding, { fatal: true });
      return decoder.decode(bytes);
    } catch (error) {
      const decodeError = new Error(
        `Markdown source is not valid ${encoding.toUpperCase()}`
      );
      decodeError.name = "MarkdownDecodeError";
      decodeError.code = "INVALID_ENCODING";
      decodeError.cause = error;
      throw decodeError;
    }
  }

  function decodeMarkdownBytesDetailed(buffer, preferredEncoding = "utf-8") {
    const bytes = asBytes(buffer);
    let encoding;
    let payload = bytes;

    if (startsWith(bytes, UTF8_BOM)) {
      encoding = "utf-8";
      payload = bytes.subarray(UTF8_BOM.length);
    } else if (startsWith(bytes, UTF16LE_BOM)) {
      encoding = "utf-16le";
      payload = bytes.subarray(UTF16LE_BOM.length);
    } else if (startsWith(bytes, UTF16BE_BOM)) {
      encoding = "utf-16be";
      payload = bytes.subarray(UTF16BE_BOM.length);
    } else {
      encoding = normalizeEncoding(preferredEncoding);
    }

    const text = decodeWithFatalDecoder(
      encoding === "utf-16be" ? swapBigEndianBytes(payload) : payload,
      encoding === "utf-16be" ? "utf-16le" : encoding
    );

    return {
      text,
      encoding,
      byteLength: bytes.byteLength
    };
  }

  function decodeMarkdownBytes(buffer, preferredEncoding = "utf-8") {
    return decodeMarkdownBytesDetailed(buffer, preferredEncoding).text;
  }

  async function readMarkdownFile(file, preferredEncoding = "utf-8") {
    if (!file || typeof file.arrayBuffer !== "function") {
      throw new TypeError("A File with arrayBuffer() is required");
    }

    return decodeMarkdownBytesDetailed(
      await file.arrayBuffer(),
      preferredEncoding
    );
  }

  function isMarkdownFileName(fileName) {
    return /\.(?:md|markdown|mdown|mkd)$/i.test(String(fileName).split(/[?#]/, 1)[0]);
  }

  globalThis.SafariMarkdownSource = {
    decodeMarkdownBytes,
    decodeMarkdownBytesDetailed,
    isMarkdownFileName,
    readMarkdownFile
  };
})();
