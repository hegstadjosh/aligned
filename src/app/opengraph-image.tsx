import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "AlignEd: Turn Course Readings Into Live Math Labs & Spaced Recall";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#0B0F15",
          color: "#F1F5F9",
          padding: "56px 68px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "54%",
            gap: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <svg width="54" height="54" viewBox="0 0 32 32" fill="none">
              <rect x="1" y="1" width="30" height="30" rx="8" fill="#17202E" stroke="#334155" strokeWidth="1.2" />
              <path d="M7.5 9.5C11.5 14 17.5 18.8 24.5 22.5" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M7.5 23C12 19.2 18 14.2 24.5 9.5" stroke="#2DD4A0" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="16" cy="16.2" r="3.6" fill="#E04F26" stroke="#0B0F15" strokeWidth="1.4" />
            </svg>
            <div style={{ display: "flex", fontSize: "48px", fontWeight: 700, letterSpacing: "-0.03em" }}>
              <span style={{ color: "#FFFFFF" }}>Align</span>
              <span style={{ color: "#E04F26" }}>Ed</span>
            </div>
          </div>

          <div
            style={{
              fontSize: "52px",
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#FFFFFF",
            }}
          >
            Turn dense readings into live math labs.
          </div>

          <div
            style={{
              fontSize: "22px",
              lineHeight: 1.45,
              color: "#94A3B8",
            }}
          >
            Cited study guides, interactive 60fps models, worked problems, and FSRS-5 spaced recall at alnd.ai
          </div>
        </div>

        {/* Hardware Oscilloscope Card (properly bounded inside outer bezel) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "41%",
            borderRadius: "22px",
            background: "#161F2D",
            border: "2px solid #2D3D54",
            padding: "18px",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 4px" }}>
            <span style={{ fontSize: "16px", fontWeight: 700, color: "#E2E8F0" }}>Equilibrium &amp; Tax Wedge</span>
            <span style={{ fontSize: "14px", color: "#E04F26", fontWeight: 700 }}>alnd.ai</span>
          </div>

          <div
            style={{
              display: "flex",
              width: "100%",
              borderRadius: "14px",
              background: "#0A0E15",
              border: "1px solid #1E293B",
              padding: "10px",
              overflow: "hidden",
            }}
          >
            <svg width="396" height="252" viewBox="0 0 396 252" fill="none">
              <line x1="36" y1="18" x2="36" y2="226" stroke="#334155" strokeWidth="1.5" />
              <line x1="36" y1="226" x2="372" y2="226" stroke="#334155" strokeWidth="1.5" />
              <polygon points="36,38 182,126 36,126" fill="rgba(56,189,248,0.18)" />
              <polygon points="36,208 182,158 36,158" fill="rgba(45,212,160,0.18)" />
              <rect x="36" y="126" width="146" height="32" fill="rgba(224,79,38,0.24)" />
              <polygon points="182,126 228,146 182,158" fill="rgba(244,63,94,0.45)" />
              <line x1="36" y1="38" x2="346" y2="218" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="36" y1="208" x2="358" y2="90" stroke="#2DD4A0" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="36" y1="176" x2="358" y2="58" stroke="#F59E0B" strokeWidth="2.5" strokeDasharray="8 6" />
              <circle cx="182" cy="126" r="7" fill="#E04F26" stroke="#0A0E15" strokeWidth="2.5" />
              <circle cx="182" cy="158" r="6" fill="#2DD4A0" stroke="#0A0E15" strokeWidth="2.5" />
            </svg>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", padding: "2px 4px", fontSize: "15px", color: "#94A3B8" }}>
            <span>Q* = 30.0</span>
            <span style={{ color: "#38BDF8" }}>Buyer P = $55</span>
            <span style={{ color: "#F59E0B" }}>DWL = $45</span>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
