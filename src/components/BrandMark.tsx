interface BrandMarkProps {
  showWordmark?: boolean;
  size?: "sm" | "md";
  inverted?: boolean;
}

export function BrandMark({
  showWordmark = true,
  size = "md",
  inverted = false,
}: BrandMarkProps) {
  const iconDim = size === "sm" ? 26 : 30;

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="alndBezel" x1="0" y1="0" x2="0" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={inverted ? "#233044" : "#1D2634"} />
            <stop offset="100%" stopColor={inverted ? "#111722" : "#0D1219"} />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="8"
          fill="url(#alndBezel)"
          stroke={inverted ? "rgba(255,255,255,0.18)" : "rgba(14,19,27,0.22)"}
          strokeWidth="1.2"
        />
        {/* Precision stacked folio / knowledge alignment bars converging on a focal node */}
        <path
          d="M8.5 11.2H18.5"
          stroke="#94A3B8"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M8.5 16H21.5"
          stroke="#38BDF8"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M8.5 20.8H16.5"
          stroke="#2DD4A0"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="22.8" cy="11.2" r="2.7" fill="#E04F26" />
        <circle cx="22.8" cy="20.8" r="2" fill="rgba(255,255,255,0.32)" />
      </svg>

      {showWordmark && (
        <span
          className={`font-display font-bold tracking-[-0.03em] ${
            size === "sm" ? "text-[15px]" : "text-[17px]"
          } ${inverted ? "text-white" : "text-current"}`}
        >
          Align<span className="text-[#E04F26]">Ed</span>
        </span>
      )}
    </span>
  );
}
