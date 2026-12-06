"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import type { ConceptMapLabData } from "@/lib/schemas/labs";
import { MathMarkdown } from "@/components/MathMarkdown";

const LETTERS = ["A", "B", "C", "D"] as const;

const CATEGORY_STYLE: Record<
  ConceptMapLabData["nodes"][number]["category"],
  { label: string; dot: string; ring: string; badge: string }
> = {
  core: {
    label: "Core Idea",
    dot: "#E04F26",
    ring: "border-[#E04F26]/70 bg-[#E04F26]/18",
    badge: "text-[#FFB49C] bg-[#E04F26]/20 border-[#E04F26]/40",
  },
  mechanism: {
    label: "Mechanism",
    dot: "#38BDF8",
    ring: "border-sky-400/70 bg-sky-500/18",
    badge: "text-sky-200 bg-sky-500/20 border-sky-400/40",
  },
  evidence: {
    label: "Evidence / Case",
    dot: "#F59E0B",
    ring: "border-amber-400/70 bg-amber-500/18",
    badge: "text-amber-200 bg-amber-500/20 border-amber-400/40",
  },
  implication: {
    label: "Outcome",
    dot: "#2DD4A0",
    ring: "border-emerald-400/70 bg-emerald-500/18",
    badge: "text-emerald-200 bg-emerald-500/20 border-emerald-400/40",
  },
};

export function ConceptMapLab({
  data,
  compact = false,
}: {
  data: ConceptMapLabData;
  compact?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string>(data.nodes[0]?.id ?? "");
  const [pickedOption, setPickedOption] = useState<number | null>(null);

  const selectedNode = data.nodes.find((n) => n.id === selectedId) ?? data.nodes[0];

  const positions = useMemo(() => {
    const count = data.nodes.length;
    const cols = count <= 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const map = new Map<string, { x: number; y: number }>();
    data.nodes.forEach((node, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const xStep = 520 / (cols + 1);
      const yStep = rows === 1 ? 120 : 210 / (rows + 1);
      const x = Math.round(xStep * (col + 1) + (row % 2 === 1 && cols === 3 ? 18 : 0));
      const y = Math.round(32 + yStep * (row + 1) + (col % 2 === 1 ? 10 : -8));
      map.set(node.id, { x: Math.min(450, Math.max(70, x)), y: Math.min(205, Math.max(45, y)) });
    });
    return map;
  }, [data.nodes]);

  const connectedEdges = useMemo(
    () =>
      data.edges.filter((e) => e.from === selectedNode?.id || e.to === selectedNode?.id),
    [data.edges, selectedNode?.id],
  );

  const neighborIds = useMemo(() => {
    const set = new Set<string>();
    if (selectedNode) set.add(selectedNode.id);
    for (const e of connectedEdges) {
      set.add(e.from);
      set.add(e.to);
    }
    return set;
  }, [connectedEdges, selectedNode]);

  const well = (
    <div className="alnd-well-dark overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
          <h3 className="font-display truncate text-sm font-semibold text-white sm:text-[15px]">
            {data.title}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400">
          {(Object.entries(CATEGORY_STYLE) as Array<[keyof typeof CATEGORY_STYLE, (typeof CATEGORY_STYLE)["core"]]>).map(
            ([k, st]) => (
              <span key={k} className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: st.dot }} />
                {st.label}
              </span>
            ),
          )}
        </div>
      </div>

      <div className={compact ? "p-3.5" : "p-5"} data-no-tilt="true">
        {/* Interactive SVG Relationship Graph */}
        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#070B11] p-2">
          <svg
            viewBox="0 0 520 245"
            className="h-auto w-full"
            role="img"
            aria-label={data.title}
          >
            <defs>
              <marker
                id="alndArrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="rgba(148,163,184,0.65)" />
              </marker>
              <marker
                id="alndArrowActive"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#E04F26" />
              </marker>
            </defs>

            {data.edges.map((edge, idx) => {
              const p1 = positions.get(edge.from);
              const p2 = positions.get(edge.to);
              if (!p1 || !p2) return null;
              const isHot = edge.from === selectedNode?.id || edge.to === selectedNode?.id;
              const midX = (p1.x + p2.x) / 2;
              const midY = (p1.y + p2.y) / 2 - 12;
              return (
                <g key={`${edge.from}-${edge.to}-${idx}`}>
                  <path
                    d={`M ${p1.x} ${p1.y} Q ${midX} ${midY} ${p2.x} ${p2.y}`}
                    fill="none"
                    stroke={isHot ? "#E04F26" : "rgba(148,163,184,0.28)"}
                    strokeWidth={isHot ? 2.2 : 1.3}
                    markerEnd={isHot ? "url(#alndArrowActive)" : "url(#alndArrow)"}
                  />
                  {isHot && (
                    <text
                      x={midX}
                      y={midY + 2}
                      textAnchor="middle"
                      fill="#FDBA74"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {edge.relation}
                    </text>
                  )}
                </g>
              );
            })}

            {data.nodes.map((node) => {
              const pos = positions.get(node.id);
              if (!pos) return null;
              const isSelected = node.id === selectedNode?.id;
              const isNeighbor = neighborIds.has(node.id);
              const cat = CATEGORY_STYLE[node.category];
              const shortLabel =
                node.label.length > 22 ? `${node.label.slice(0, 20)}...` : node.label;
              const boxWidth = Math.max(104, Math.min(156, shortLabel.length * 6.5 + 24));
              return (
                <g
                  key={node.id}
                  onClick={() => setSelectedId(node.id)}
                  className="cursor-pointer"
                  opacity={isNeighbor ? 1 : 0.45}
                >
                  <rect
                    x={pos.x - boxWidth / 2}
                    y={pos.y - 17}
                    width={boxWidth}
                    height={34}
                    rx={9}
                    fill={isSelected ? "#1C2738" : "#111824"}
                    stroke={isSelected ? cat.dot : "rgba(255,255,255,0.18)"}
                    strokeWidth={isSelected ? 2 : 1}
                  />
                  <circle cx={pos.x - boxWidth / 2 + 11} cy={pos.y} r={3.5} fill={cat.dot} />
                  <text
                    x={pos.x + 5}
                    y={pos.y + 3.5}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="10"
                    fontWeight={isSelected ? 700 : 500}
                    fontFamily="sans-serif"
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Clickable Node Selector Strip (great for mobile tapping too) */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {data.nodes.map((node) => {
            const active = node.id === selectedNode?.id;
            const cat = CATEGORY_STYLE[node.category];
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedId(node.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? `${cat.ring} text-white`
                    : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:text-white"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cat.dot }} />
                {node.label}
              </button>
            );
          })}
        </div>

        {/* Selected Node Inspector */}
        {selectedNode && (
          <div className="alnd-readout-cell mt-3.5 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h4 className="font-display text-sm font-bold text-white sm:text-base">
                  {selectedNode.label}
                </h4>
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${CATEGORY_STYLE[selectedNode.category].badge}`}
                >
                  {CATEGORY_STYLE[selectedNode.category].label}
                </span>
              </div>
              {selectedNode.citationRef && (
                <span className="font-mono text-[11px] text-slate-400">
                  {selectedNode.citationRef}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
              {selectedNode.summary}
            </p>
            {connectedEdges.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5 font-mono text-[11px]">
                {connectedEdges.map((e, i) => {
                  const otherId = e.from === selectedNode.id ? e.to : e.from;
                  const other = data.nodes.find((n) => n.id === otherId);
                  if (!other) return null;
                  const dir = e.from === selectedNode.id ? "->" : "<-";
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelectedId(other.id)}
                      className="rounded-md border border-white/10 bg-white/[0.05] px-2 py-1 text-slate-300 transition hover:border-[#E04F26]/60 hover:text-white"
                    >
                      {dir} <span className="text-amber-300">{e.relation}</span> {other.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (compact) return well;

  return (
    <div className="space-y-6">
      <div className="alnd-chassis">{well}</div>

      <div className="alnd-plate rounded-2xl p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="font-display text-sm font-semibold text-[#0E131B] dark:text-white">
            Check the connection
          </h4>
          <span className="font-mono text-[11px] text-[#E04F26]">Quick check</span>
        </div>
        <MathMarkdown
          content={data.predictChallenge.prompt}
          className="text-sm leading-relaxed text-[#0E131B] dark:text-slate-200"
        />
        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
          {data.predictChallenge.options.map((opt, idx) => {
            const picked = pickedOption === idx;
            const correct = idx === data.predictChallenge.correctIndex;
            const revealed = pickedOption !== null;
            return (
              <button
                key={idx}
                type="button"
                disabled={revealed}
                onClick={() => setPickedOption(idx)}
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                  !revealed
                    ? "alnd-keycap-secondary cursor-pointer"
                    : correct
                      ? "cursor-default border-emerald-600 bg-emerald-500/12 font-medium text-emerald-950 dark:text-emerald-200"
                      : picked
                        ? "cursor-default border-rose-500 bg-rose-500/12 text-rose-950 dark:text-rose-200"
                        : "cursor-default border-current/10 opacity-55"
                }`}
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current/15 bg-black/[0.04] font-mono text-[10px] font-semibold dark:bg-white/10">
                  {revealed && correct ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : revealed && picked && !correct ? (
                    <XCircle className="h-3.5 w-3.5 text-rose-500" />
                  ) : (
                    LETTERS[idx] ?? idx + 1
                  )}
                </span>
                <span className="leading-snug">
                  <MathMarkdown inline content={opt} />
                </span>
              </button>
            );
          })}
        </div>
        {pickedOption !== null && (
          <div className="mt-4 border-t border-current/10 pt-3.5 text-xs leading-relaxed text-[#4A5565] dark:text-slate-300">
            <MathMarkdown content={data.predictChallenge.explanation} />
          </div>
        )}
      </div>
    </div>
  );
}
