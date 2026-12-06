"use client";

import { byokHeaders } from "@/lib/byok";

export interface ExtractedPdfResult {
  pages: Array<{ pageNumber: number; text: string }>;
  figures: Array<{
    pageNumber: number;
    label: string;
    caption: string;
    bboxJson: { ymin: number; xmin: number; ymax: number; xmax: number };
    dataUrl: string;
  }>;
}

/**
 * Extracts text per page in the user's browser via pdfjs-dist (bypassing Vercel's 4.5MB body cap),
 * then optionally detects diagram bounding boxes with Gemini Vision and crops high-DPI figures
 * onto an HTMLCanvasElement client-side.
 */
export async function extractPdfInBrowser(
  file: File,
  opts: {
    extractFigures: boolean;
    maxPages?: number;
    onProgress?: (msg: string) => void;
  },
): Promise<ExtractedPdfResult> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

  opts.onProgress?.("Reading PDF in browser...");
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;

  const limit = Math.min(pdf.numPages, opts.maxPages ?? 30);
  const pages: Array<{ pageNumber: number; text: string }> = [];
  const candidateVisualPages: number[] = [];

  for (let p = 1; p <= limit; p++) {
    opts.onProgress?.(`Extracting text from page ${p} of ${limit}...`);
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const text = tc.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s{2,}/g, " ")
      .trim();

    if (text.length > 15) {
      pages.push({ pageNumber: p, text });
    }
    if (
      opts.extractFigures &&
      candidateVisualPages.length < 3 &&
      /\b(figure|fig\.|graph|table|diagram|chart|equilibrium|matrix)\b/i.test(text)
    ) {
      candidateVisualPages.push(p);
    }
  }

  const figures: ExtractedPdfResult["figures"] = [];

  if (opts.extractFigures && candidateVisualPages.length > 0) {
    opts.onProgress?.(`Scanning ${candidateVisualPages.length} pages for diagrams and charts...`);
    const thumbs: Array<{ pageNumber: number; jpegDataUrl: string; canvas: HTMLCanvasElement }> = [];

    for (const pNum of candidateVisualPages) {
      const page = await pdf.getPage(pNum);
      const baseVp = page.getViewport({ scale: 1 });
      const scale = Math.min(1.8, 900 / Math.max(1, baseVp.width));
      const vp = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      thumbs.push({
        pageNumber: pNum,
        jpegDataUrl: canvas.toDataURL("image/jpeg", 0.72),
        canvas,
      });
    }

    if (thumbs.length > 0) {
      try {
        const res = await fetch("/api/vision/bboxes", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...byokHeaders() },
          body: JSON.stringify({
            pages: thumbs.map((t) => ({ pageNumber: t.pageNumber, jpegDataUrl: t.jpegDataUrl })),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            figures?: Array<{
              pageNumber: number;
              label: string;
              caption: string;
              ymin: number;
              xmin: number;
              ymax: number;
              xmax: number;
            }>;
          };
          for (const f of data.figures ?? []) {
            const src = thumbs.find((t) => t.pageNumber === f.pageNumber);
            if (!src) continue;
            const x = Math.max(0, Math.round((f.xmin / 1000) * src.canvas.width));
            const y = Math.max(0, Math.round((f.ymin / 1000) * src.canvas.height));
            const w = Math.max(40, Math.round(((f.xmax - f.xmin) / 1000) * src.canvas.width));
            const h = Math.max(40, Math.round(((f.ymax - f.ymin) / 1000) * src.canvas.height));
            const crop = document.createElement("canvas");
            crop.width = Math.min(w, src.canvas.width - x);
            crop.height = Math.min(h, src.canvas.height - y);
            const cctx = crop.getContext("2d");
            if (!cctx || crop.width < 40 || crop.height < 40) continue;
            cctx.drawImage(src.canvas, x, y, crop.width, crop.height, 0, 0, crop.width, crop.height);
            figures.push({
              pageNumber: f.pageNumber,
              label: f.label,
              caption: f.caption,
              bboxJson: { ymin: f.ymin, xmin: f.xmin, ymax: f.ymax, xmax: f.xmax },
              dataUrl: crop.toDataURL("image/webp", 0.85),
            });
          }
        }
      } catch {
        // Vision figure extraction is best-effort and never blocks text pack creation
      }
    }
  }

  return { pages, figures };
}
