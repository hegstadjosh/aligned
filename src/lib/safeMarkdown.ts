import katex from "katex";

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderLatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      trust: false, // Hard XSS protection: never allow raw HTML or javascript: links
      strict: false,
      throwOnError: false,
      output: "htmlAndMathml",
    });
  } catch {
    return `<code>${escapeHtml(expr)}</code>`;
  }
}

/**
 * Safely converts Markdown + KaTeX math ($...$ and $$...$$) + citation chips ([cite:N])
 * into sanitized HTML without ever allowing raw HTML injection.
 */
export function renderSafeMathMarkdown(source: string): string {
  if (!source) return "";

  const tokens: string[] = [];
  const stash = (html: string) => {
    const idx = tokens.length;
    tokens.push(html);
    return `@@TOKEN_${idx}@@`;
  };

  // 1. Stash display math $$...$$
  let work = source.replace(/\$\$([\s\S]+?)\$\$/g, (_m, expr: string) =>
    stash(`<div class="my-3 overflow-x-auto py-1">${renderLatex(expr, true)}</div>`),
  );

  // 2. Stash inline math $...$
  work = work.replace(/(^|[^\\$])\$([^\n$]+?)\$/g, (_m, pre: string, expr: string) => {
    // Avoid matching currency like "$5 and $10" when expr starts with digit + space
    if (/^\d[\d,.]*\s/.test(expr)) return `${pre}$${expr}$`;
    return `${pre}${stash(renderLatex(expr, false))}`;
  });

  // 3. Stash inline code `...`
  work = work.replace(/`([^`\n]+)`/g, (_m, code: string) =>
    stash(
      `<code class="rounded bg-black/6 px-1.5 py-0.5 font-mono text-[0.86em] dark:bg-white/10">${escapeHtml(code)}</code>`,
    ),
  );

  // 4. Escape ALL remaining raw HTML so zero user/LLM HTML can execute
  work = escapeHtml(work);

  // 5. Citations [cite:0] -> clickable chip button
  work = work.replace(/\[cite:(\d+)\]/g, (_m, n: string) => {
    const num = Number(n);
    return stash(
      `<button type="button" data-cite-index="${num}" class="aligned-cite-chip inline-flex items-center rounded border border-current/20 px-1.5 py-0.5 align-baseline font-mono text-[11px] font-medium leading-none opacity-80 transition hover:opacity-100">[§${num + 1}]</button>`,
    );
  });

  // 6. Basic inline bold / italic
  work = work.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  work = work.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

  // 7. Block formatting (headings, bullets, paragraphs)
  const blocks = work
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const htmlBlocks = blocks.map((block) => {
    if (block.startsWith("### ")) {
      return `<h4 class="mt-4 mb-1.5 text-sm font-semibold tracking-tight">${block.slice(4)}</h4>`;
    }
    if (block.startsWith("## ")) {
      return `<h3 class="mt-5 mb-2 text-base font-semibold tracking-tight">${block.slice(3)}</h3>`;
    }
    const lines = block.split("\n");
    if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
      const items = lines
        .map((l) => `<li class="ml-4 list-disc pl-1">${l.trim().replace(/^[-*]\s+/, "")}</li>`)
        .join("");
      return `<ul class="my-2 space-y-1.5">${items}</ul>`;
    }
    if (lines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
      const items = lines
        .map((l) => `<li class="ml-4 list-decimal pl-1">${l.trim().replace(/^\d+\.\s+/, "")}</li>`)
        .join("");
      return `<ol class="my-2 space-y-1.5">${items}</ol>`;
    }
    return `<p class="my-2 leading-relaxed">${lines.join("<br />")}</p>`;
  });

  let html = htmlBlocks.join("\n");
  html = html.replace(/@@TOKEN_(\d+)@@/g, (_m, i: string) => tokens[Number(i)] ?? "");
  return html;
}
