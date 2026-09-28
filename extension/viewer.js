(() => {
  "use strict";

  const app = document.getElementById("viewer-app");
  const dropZone = document.getElementById("drop-zone");
  const status = document.getElementById("viewer-status");
  const renderer = globalThis.SafariMarkdownReader;
  const sourceReader = globalThis.SafariMarkdownSource;
  let renderOperation = 0;

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("error", isError);
  }

  function bindFileInput(input) {
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (file) void renderFile(file);
    });
  }

  function createFileInput() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".md,.markdown,.mdown,.mkd";
    bindFileInput(input);
    return input;
  }

  function renderDocument(file, decoded, operation) {
    if (operation !== renderOperation) return;

    const html = renderer.renderMarkdown(decoded.text, {
      baseUrl: `file:///tmp/${encodeURIComponent(file.name)}`
    });
    document.documentElement.dataset.safariMarkdownReader = "true";
    document.title = renderer.titleFromMarkdown(decoded.text, file.name);

    const toolbar = document.createElement("div");
    toolbar.className = "viewer-toolbar";

    const title = document.createElement("span");
    title.className = "viewer-toolbar-title";
    title.textContent = `${file.name} · ${decoded.encoding}`;

    const label = document.createElement("label");
    label.textContent = "다른 파일 선택";
    const input = createFileInput();
    label.append(input);
    toolbar.append(title, label);

    const article = document.createElement("main");
    article.className = "safari-markdown-reader";
    article.setAttribute("aria-label", document.title);
    article.innerHTML = html || '<p class="empty-document">이 Markdown 문서는 비어 있습니다.</p>';

    app.replaceChildren(toolbar, article);
    console.info("Safari Markdown Reader source decoded", {
      source: "file.arrayBuffer",
      fileName: file.name,
      encoding: decoded.encoding,
      byteLength: decoded.byteLength
    });
  }

  async function renderFile(file) {
    if (!sourceReader.isMarkdownFileName(file.name)) {
      setStatus("Markdown 확장자를 가진 파일만 열 수 있습니다.", true);
      return;
    }

    const operation = ++renderOperation;
    setStatus("원본 바이트를 읽고 있습니다…");

    try {
      const decoded = await sourceReader.readMarkdownFile(file);
      renderDocument(file, decoded, operation);
    } catch (error) {
      if (operation !== renderOperation) return;
      console.error("Safari Markdown Reader source decode failed", {
        source: "file.arrayBuffer",
        fileName: file.name,
        error
      });
      setStatus(
        "파일을 strict UTF-8 또는 BOM이 있는 UTF-16으로 해석할 수 없습니다. 자동 치환 없이 중단했습니다.",
        true
      );
    }
  }

  if (!renderer || !sourceReader) {
    setStatus("viewer 구성 요소를 불러오지 못했습니다.", true);
    return;
  }

  document.addEventListener("dragover", (event) => {
    const file = event.dataTransfer?.files?.[0];
    if (!file || !sourceReader.isMarkdownFileName(file.name)) return;
    event.preventDefault();
    event.stopPropagation();
    dropZone.classList.add("is-dragging");
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  }, true);

  document.addEventListener("dragleave", () => {
    dropZone.classList.remove("is-dragging");
  }, true);

  document.addEventListener("drop", (event) => {
    const file = event.dataTransfer?.files?.[0];
    if (!file || !sourceReader.isMarkdownFileName(file.name)) return;
    event.preventDefault();
    event.stopPropagation();
    dropZone.classList.remove("is-dragging");
    void renderFile(file);
  }, true);

  bindFileInput(document.getElementById("file-input"));
})();
