"use client";

import { useMemo } from "react";
import { renderSafeMathMarkdown } from "@/lib/safeMarkdown";

interface MathMarkdownProps {
  content: string;
  className?: string;
  onCitationClick?: (chunkIndex: number) => void;
}

export function MathMarkdown({ content, className = "", onCitationClick }: MathMarkdownProps) {
  const html = useMemo(() => renderSafeMathMarkdown(content), [content]);

  return (
    <div
      className={className}
      onClick={(e) => {
        if (!onCitationClick) return;
        const target = e.target as HTMLElement | null;
        const btn = target?.closest?.("[data-cite-index]") as HTMLElement | null;
        if (btn) {
          const idx = Number(btn.getAttribute("data-cite-index"));
          if (!Number.isNaN(idx)) onCitationClick(idx);
        }
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
