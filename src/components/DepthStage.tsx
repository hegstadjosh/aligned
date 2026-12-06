"use client";

import { useEffect, useRef, useState } from "react";

interface DepthStageProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}

export function DepthStage({ children, className = "", maxTilt = 1.6 }: DepthStageProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, sx: 50, sy: 20, active: false });
  const [disabled, setDisabled] = useState(true);

  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setDisabled(coarse || reduced);
  }, []);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !ref.current) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [data-no-tilt='true']")) {
      setTilt((prev) => (prev.active ? { rx: 0, ry: 0, sx: 50, sy: 20, active: false } : prev));
      return;
    }
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const ry = (px - 0.5) * 2 * maxTilt;
    const rx = (0.5 - py) * 2 * maxTilt;
    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      sx: Math.round(px * 100),
      sy: Math.round(py * 100),
      active: true,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, sx: 50, sy: 20, active: false });
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`relative ${className}`}
      style={{ perspective: "1200px" }}
    >
      <div
        className="relative transition-transform duration-300 ease-out will-change-transform"
        style={{
          transform: disabled
            ? undefined
            : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transformStyle: "preserve-3d",
        }}
      >
        {children}
        {!disabled && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[18px] transition-opacity duration-300"
            style={{
              opacity: tilt.active ? 1 : 0,
              background: `radial-gradient(520px circle at ${tilt.sx}% ${tilt.sy}%, rgba(255,255,255,0.14), transparent 55%)`,
            }}
          />
        )}
      </div>
    </div>
  );
}
