(() => {
  "use strict";

  console.info("Safari Markdown Reader injected", {
    href: window.location.href,
    readyState: document.readyState,
    characterSet: document.characterSet,
    contentType: document.contentType
  });

  let path = window.location.pathname;
  try {
    path = decodeURIComponent(path);
  } catch {
    console.warn("Safari Markdown Reader: could not decode file URL pathname");
  }
  const sourceReader = globalThis.SafariMarkdownSource;
  if (!sourceReader?.isMarkdownFileName(path)) return;

  const renderer = globalThis.SafariMarkdownReader;
  const fileName = path.split("/").pop() || "Markdown document";
  let renderOperation = 0;

  function runtimeUrl(resource) {
    const runtime = globalThis.browser?.runtime || globalThis.chrome?.runtime;
    return runtime?.getURL?.(resource) || "";
  }

  function appendDetail(list, label, value) {
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.textContent = value || "(none)";
    list.append(term, description);
  }

  function showFallback(message, error) {
    document.documentElement.dataset.safariMarkdownReader = "true";
    document.title = `Markdown viewer — ${fileName}`;

    const main = document.createElement("main");
    main.className = "safari-markdown-reader source-fallback";

    const heading = document.createElement("h1");
    heading.textContent = "Markdown 원문을 안전하게 읽지 못했습니다";

    const explanation = document.createElement("p");
    explanation.textContent = message;
    main.append(heading, explanation);

    const viewer = runtimeUrl("viewer.html");
    if (viewer) {
      const link = document.createElement("a");
      link.href = viewer;
      link.textContent = "Markdown viewer에서 파일을 다시 선택하세요";
      link.rel = "noopener";
      main.append(link);
    } else {
      const instruction = document.createElement("p");
      instruction.textContent = "확장 프로그램 아이콘의 Markdown viewer를 열고 파일을 다시 드롭하세요.";
      main.append(instruction);
    }

    const diagnostics = document.createElement("dl");
    appendDetail(diagnostics, "URL", window.location.href);
    appendDetail(diagnostics, "readyState", document.readyState);
    appendDetail(diagnostics, "characterSet", document.characterSet);
    appendDetail(diagnostics, "contentType", document.contentType);
    appendDetail(diagnostics, "오류", error?.message);
    main.append(diagnostics);

    document.body?.replaceChildren(main);
  }

  function renderSource(source, sourceInfo, operation) {
    if (operation !== renderOperation) return;

    const html = renderer.renderMarkdown(source, {
      baseUrl: window.location.href
    });
    document.documentElement.dataset.safariMarkdownReader = "true";
    document.title = renderer.titleFromMarkdown(source, sourceInfo.fileName);
    document.body.replaceChildren();

    const main = document.createElement("main");
    main.className = "safari-markdown-reader";
    main.setAttribute("aria-label", document.title);
    main.innerHTML = html || '<p class="empty-document">이 Markdown 문서는 비어 있습니다.</p>';
    document.body.append(main);

    console.info("Safari Markdown Reader source decoded", {
      source: sourceInfo.source,
      fileName: sourceInfo.fileName,
      encoding: sourceInfo.encoding,
      byteLength: sourceInfo.byteLength
    });
  }

  async function renderDroppedFile(file) {
    const operation = ++renderOperation;
    try {
      const decoded = await sourceReader.readMarkdownFile(file);
      renderSource(decoded.text, {
        source: "file.arrayBuffer",
        fileName: file.name || "Markdown document",
        encoding: decoded.encoding,
        byteLength: decoded.byteLength
      }, operation);
    } catch (error) {
      if (operation !== renderOperation) return;
      console.error("Safari Markdown Reader source decode failed", {
        source: "file.arrayBuffer",
        fileName: file.name || "Markdown document",
        error
      });
      showFallback(
        "Finder에서 받은 파일이 strict UTF-8 또는 BOM이 있는 UTF-16 문서가 아닙니다. 원문을 추정해서 표시하지 않았습니다.",
        error
      );
    }
  }

  async function renderCurrentFile() {
    const operation = ++renderOperation;
    try {
      const response = await fetch(window.location.href);
      if (!response.ok && response.status !== 0) {
        throw new Error(`file URL fetch failed with HTTP ${response.status}`);
      }

      const decoded = sourceReader.decodeMarkdownBytesDetailed(
        await response.arrayBuffer()
      );
      renderSource(decoded.text, {
        source: "file-url.fetch",
        fileName,
        encoding: decoded.encoding,
        byteLength: decoded.byteLength
      }, operation);
    } catch (error) {
      if (operation !== renderOperation) return;
      console.warn("Safari Markdown Reader could not read original file bytes", {
        source: "file-url.fetch",
        href: window.location.href,
        error
      });
      showFallback(
        "Safari가 file:// 문서의 원본 바이트를 확장 프로그램에 제공하지 않았습니다. viewer에서 파일을 직접 드롭하면 인코딩을 제어할 수 있습니다.",
        error
      );
    }
  }

  function installDropHandler() {
    if (document.documentElement.dataset.safariMarkdownReaderDrop === "true") return;
    document.documentElement.dataset.safariMarkdownReaderDrop = "true";

    document.addEventListener("dragover", (event) => {
      const file = event.dataTransfer?.files?.[0];
      if (!file || !sourceReader.isMarkdownFileName(file.name)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    }, true);

    document.addEventListener("drop", (event) => {
      const file = event.dataTransfer?.files?.[0];
      if (!file || !sourceReader.isMarkdownFileName(file.name)) return;
      event.preventDefault();
      event.stopPropagation();
      void renderDroppedFile(file);
    }, true);
  }

  function whenBodyReady(callback) {
    if (document.body) {
      callback();
      return;
    }

    const run = () => {
      if (document.body) callback();
    };
    document.addEventListener("DOMContentLoaded", run, { once: true });
    setTimeout(run, 0);
  }

  if (!renderer) {
    console.warn("Safari Markdown Reader: renderer.js was not loaded");
    return;
  }
  if (!sourceReader) {
    console.warn("Safari Markdown Reader: source.js was not loaded");
    return;
  }

  whenBodyReady(() => {
    installDropHandler();
    if (document.documentElement.dataset.safariMarkdownReader !== "true") {
      void renderCurrentFile();
    }
  });
})();

