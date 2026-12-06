import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "AlignEd: Turn Anything You're Reading Into Active Study Tools";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const tools = [
    { name: "Cited Study Guide & Cheat Sheet", color: "#E04F26", tag: "Source-linked" },
    { name: "Concept Maps & Comparisons", color: "#38BDF8", tag: "Any subject" },
    { name: "2-Host Audio Seminar", color: "#2DD4A0", tag: "Instant play" },
    { name: "Teach It Back Coach", color: "#F59E0B", tag: "Feynman check" },
    { name: "Practice Exams & Rubrics", color: "#FB7185", tag: "Step-by-step" },
    { name: "Spaced Flashcards & Anki", color: "#A78BFA", tag: "1-click export" },
  ];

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
          padding: "54px 66px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "54%",
            gap: "22px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <svg width="54" height="54" viewBox="0 0 32 32" fill="none">
              <rect x="1" y="1" width="30" height="30" rx="8" fill="#17202E" stroke="#334155" strokeWidth="1.2" />
              <path d="M8.5 11.2H18.5" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M8.5 16H21.5" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M8.5 20.8H16.5" stroke="#2DD4A0" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="22.8" cy="11.2" r="2.8" fill="#E04F26" />
            </svg>
            <div style={{ display: "flex", fontSize: "48px", fontWeight: 700, letterSpacing: "-0.03em" }}>
              <span style={{ color: "#FFFFFF" }}>Align</span>
              <span style={{ color: "#E04F26" }}>Ed</span>
            </div>
          </div>

          <div
            style={{
              fontSize: "50px",
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#FFFFFF",
            }}
          >
            Turn anything you&apos;re reading into active study tools.
          </div>

          <div
            style={{
              fontSize: "21px",
              lineHeight: 1.45,
              color: "#94A3B8",
            }}
          >
            History, biology, CS, law, economics, or research papers. Upload once and study six ways at alnd.ai
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "41%",
            borderRadius: "22px",
            background: "#161F2D",
            border: "2px solid #2D3D54",
            padding: "20px",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 4px" }}>
            <span style={{ fontSize: "16px", fontWeight: 700, color: "#E2E8F0" }}>One Upload &rarr; Six Study Tools</span>
            <span style={{ fontSize: "14px", color: "#E04F26", fontWeight: 700 }}>alnd.ai</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {tools.map((t) => (
              <div
                key={t.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  borderRadius: "12px",
                  background: "#0B1018",
                  border: "1px solid #1E293B",
                  padding: "10px 14px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div
                    style={{
                      width: "10px",
                      height: "10px",
                      borderRadius: "99px",
                      background: t.color,
                    }}
                  />
                  <span style={{ fontSize: "16px", fontWeight: 600, color: "#F1F5F9" }}>{t.name}</span>
                </div>
                <span style={{ fontSize: "13px", color: "#94A3B8" }}>{t.tag}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
