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
        {/* Subtle coordinate crosshairs */}
        <line x1="7" y1="16" x2="25" y2="16" stroke="rgba(255,255,255,0.11)" strokeWidth="1" />
        <line x1="16" y1="7" x2="16" y2="25" stroke="rgba(255,255,255,0.11)" strokeWidth="1" />
        {/* Demand curve (sky cobalt) */}
        <path
          d="M7.5 9.5C11.5 14 17.5 18.8 24.5 22.5"
          stroke="#38BDF8"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Supply curve (caliper viridian) */}
        <path
          d="M7.5 23C12 19.2 18 14.2 24.5 9.5"
          stroke="#2DD4A0"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Equilibrium Signal Vermilion actuator node */}
        <circle cx="16" cy="16.2" r="3.4" fill="#E04F26" stroke="#0D1219" strokeWidth="1.4" />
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
