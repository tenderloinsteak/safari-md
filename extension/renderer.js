(() => {
  "use strict";

  const TOKEN_START = "\uE000";
  const TOKEN_END = "\uE001";

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function tokenStore() {
    const values = [];
    return {
      put(value) {
        const index = values.push(value) - 1;
        return `${TOKEN_START}${index}${TOKEN_END}`;
      },
      restore(value) {
        return value.replace(new RegExp(`${TOKEN_START}(\\d+)${TOKEN_END}`, "g"), (_, index) => values[Number(index)] ?? "");
      }
    };
  }

  function safeUrl(rawUrl, baseUrl, kind) {
    const candidate = String(rawUrl).trim().replace(/^<|>$/g, "");
    if (!candidate) return "";

    try {
      const resolved = new URL(candidate, baseUrl);
      const allowed = kind === "image"
        ? ["file:", "data:"]
        : ["file:", "http:", "https:"];

      if (!allowed.includes(resolved.protocol)) return "";
      if (resolved.protocol === "data:" && !/^data:image\/(?:gif|png|jpeg|webp);/i.test(resolved.href)) return "";
      return resolved.href;
    } catch {
      return "";
    }
  }

  function inlineMarkdown(text, baseUrl) {
    const store = tokenStore();
    let value = String(text);

    value = value.replace(/!\[([^\]]*)\]\((?:<([^>]+)>|([^\s)]+))(?:\s+["']([^"']*)["'])?\)/g, (_, alt, angleUrl, plainUrl, title) => {
      const url = safeUrl(angleUrl || plainUrl, baseUrl, "image");
      if (!url) return escapeHtml(`[image: ${alt}]`);
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
      return store.put(`<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}"${titleAttr} loading="lazy">`);
    });

    value = value.replace(/\[([^\]]+)\]\((?:<([^>]+)>|([^\s)]+))(?:\s+["']([^"']*)["'])?\)/g, (_, label, angleUrl, plainUrl, title) => {
      const url = safeUrl(angleUrl || plainUrl, baseUrl, "link");
      if (!url) return escapeHtml(label);
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
      return store.put(`<a href="${escapeHtml(url)}"${titleAttr} rel="noreferrer noopener">${escapeHtml(label)}</a>`);
    });

    value = escapeHtml(value);
    value = value.replace(/`([^`\n]+)`/g, (_, code) => store.put(`<code>${code}</code>`));
    value = value.replace(/\*\*([^*\n]+)\*\*|__([^_\n]+)__/g, (_, strongA, strongB) => `<strong>${strongA ?? strongB}</strong>`);
    value = value.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
    value = value.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
    value = value.replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, "$1<em>$2</em>");
    value = value.replace(/ {2}\n/g, "<br>\n");
    value = store.restore(value);
    return value;
  }

  function slugify(text) {
    const slug = String(text)
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .replace(/[\s-]+/g, "-");
    return slug || "section";
  }

  function splitTableRow(line) {
    let value = String(line).trim();
    if (value.startsWith("|")) value = value.slice(1);
    if (value.endsWith("|")) value = value.slice(0, -1);
    return value.split("|").map((cell) => cell.trim());
  }

  function tableDelimiter(cells) {
    return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
  }

  function renderTable(headerLine, delimiterLine, bodyLines, baseUrl) {
    const headers = splitTableRow(headerLine);
    const delimiters = splitTableRow(delimiterLine);
    const alignments = headers.map((_, index) => {
      const delimiter = delimiters[index] ?? "";
      if (delimiter.startsWith(":") && delimiter.endsWith(":")) return "center";
      if (delimiter.endsWith(":")) return "right";
      return "left";
    });

    const head = headers.map((cell, index) => `<th style="text-align:${alignments[index]}">${inlineMarkdown(cell, baseUrl)}</th>`).join("");
    const body = bodyLines.map((line) => {
      const cells = splitTableRow(line);
      return `<tr>${headers.map((_, index) => `<td style="text-align:${alignments[index]}">${inlineMarkdown(cells[index] ?? "", baseUrl)}</td>`).join("")}</tr>`;
    }).join("");

    return `<table><thead><tr>${head}</tr></thead>${body ? `<tbody>${body}</tbody>` : ""}</table>`;
  }

  function renderList(lines, ordered, baseUrl) {
    const tag = ordered ? "ol" : "ul";
    const items = lines.map((line) => {
      const match = line.match(/^\s*(?:[-+*]|\d+[.)])\s+(.*)$/);
      const content = match ? match[1] : line;
      const task = content.match(/^\[([ xX])\]\s+(.*)$/);
      if (!task) return `<li>${inlineMarkdown(content, baseUrl)}</li>`;
      const checked = task[1].toLowerCase() === "x" ? " checked" : "";
      return `<li class="task"><label><input type="checkbox" disabled${checked}> ${inlineMarkdown(task[2], baseUrl)}</label></li>`;
    }).join("");
    return `<${tag}>${items}</${tag}>`;
  }

  function renderMarkdown(markdown, options = {}) {
    const baseUrl = options.baseUrl || (globalThis.location?.href ?? "file:///tmp/markdown.md");
    const lines = String(markdown ?? "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];

    for (let index = 0; index < lines.length;) {
      const line = lines[index];
      if (!line.trim()) {
        index += 1;
        continue;
      }

      const fence = line.match(/^\s*(`{3,}|~{3,})\s*([^\s]*)\s*$/);
      if (fence) {
        const marker = fence[1][0];
        const language = fence[2].replace(/[^A-Za-z0-9_+-]/g, "");
        const codeLines = [];
        index += 1;
        while (index < lines.length && !new RegExp(`^\\s*${marker}{${fence[1].length},}\\s*$`).test(lines[index])) {
          codeLines.push(lines[index]);
          index += 1;
        }
        if (index < lines.length) index += 1;
        const className = language ? ` class="language-${escapeHtml(language)}"` : "";
        blocks.push(`<pre><code${className}>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        continue;
      }

      const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (heading) {
        const level = heading[1].length;
        const text = heading[2];
        blocks.push(`<h${level} id="${escapeHtml(slugify(text))}">${inlineMarkdown(text, baseUrl)}</h${level}>`);
        index += 1;
        continue;
      }

      if (/^\s*((\*\s*){3,}|(-\s*){3,}|(_\s*){3,})$/.test(line)) {
        blocks.push("<hr>");
        index += 1;
        continue;
      }

      if (/^\s*>/.test(line)) {
        const quoteLines = [];
        while (index < lines.length && /^\s*>/.test(lines[index])) {
          quoteLines.push(lines[index].replace(/^\s*>\s?/, ""));
          index += 1;
        }
        blocks.push(`<blockquote>${renderMarkdown(quoteLines.join("\n"), { baseUrl })}</blockquote>`);
        continue;
      }

      if (index + 1 < lines.length && line.includes("|") && tableDelimiter(splitTableRow(lines[index + 1]))) {
        const bodyLines = [];
        index += 2;
        while (index < lines.length && lines[index].trim() && lines[index].includes("|")) {
          bodyLines.push(lines[index]);
          index += 1;
        }
        blocks.push(renderTable(line, lines[index - bodyLines.length - 1], bodyLines, baseUrl));
        continue;
      }

      const listMatch = line.match(/^\s*([-+*]|\d+[.)])\s+(.+)$/);
      if (listMatch) {
        const ordered = /^\d/.test(listMatch[1]);
        const listLines = [];
        while (index < lines.length) {
          const current = lines[index];
          const currentMatch = current.match(/^\s*([-+*]|\d+[.)])\s+(.+)$/);
          if (!currentMatch || /^\d/.test(currentMatch[1]) !== ordered) break;
          listLines.push(current);
          index += 1;
        }
        blocks.push(renderList(listLines, ordered, baseUrl));
        continue;
      }

      const paragraphLines = [line];
      index += 1;
      while (index < lines.length && lines[index].trim()) {
        const next = lines[index];
        if (/^\s*(#{1,6})\s+/.test(next) || /^\s*(`{3,}|~{3,})/.test(next) || /^\s*>/.test(next) || /^\s*([-+*]|\d+[.)])\s+/.test(next)) break;
        paragraphLines.push(next);
        index += 1;
      }
      blocks.push(`<p>${inlineMarkdown(paragraphLines.join("\n"), baseUrl).replace(/\n/g, "\n")}</p>`);
    }

    return blocks.join("\n");
  }

  function titleFromMarkdown(markdown, fallback = "Markdown document") {
    const firstHeading = String(markdown ?? "").match(/^\s*#\s+(.+?)\s*#*\s*$/m);
    return firstHeading ? firstHeading[1].trim() : fallback;
  }

  globalThis.SafariMarkdownReader = {
    inlineMarkdown,
    renderMarkdown,
    titleFromMarkdown
  };
})();

