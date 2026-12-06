"use client";

import { useMemo } from "react";
import { renderSafeInlineMathMarkdown, renderSafeMathMarkdown } from "@/lib/safeMarkdown";

interface MathMarkdownProps {
  content: string;
  className?: string;
  inline?: boolean;
  onCitationClick?: (chunkIndex: number) => void;
}

export function MathMarkdown({
  content,
  className = "",
  inline = false,
  onCitationClick,
}: MathMarkdownProps) {
  const html = useMemo(
    () => (inline ? renderSafeInlineMathMarkdown(content) : renderSafeMathMarkdown(content)),
    [content, inline],
  );

  if (inline) {
    return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
  }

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
