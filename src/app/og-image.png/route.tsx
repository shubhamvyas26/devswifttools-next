import { ImageResponse } from "next/og";
import { SITE_TOOLS } from "@/data/site-tools";

// The share image every page points at (/og-image.png, and /twitter-image.png re-exports it). Built once at build time.
export const dynamic = "force-static";

const COUNT = SITE_TOOLS.filter((t) => !t.alias).length;

export function GET() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "72px 80px", background: "radial-gradient(60% 70% at 50% 110%, #31221d 0%, #0a0b0d 70%)", color: "#eceef1", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="64" height="64" viewBox="0 0 32 32"><rect x=".75" y=".75" width="30.5" height="30.5" rx="8" fill="#111318" stroke="#30343c" strokeWidth="1.5" /><path d="M8.5 10 14.5 16 8.5 22" fill="none" stroke="#ECEEF1" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /><rect x="17" y="19.6" width="8" height="3.2" rx="1.6" fill="#CC7C5E" /></svg>
          <div style={{ display: "flex", fontSize: 40, fontWeight: 700 }}>devswift<span style={{ color: "#cc7c5e" }}>tools</span></div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", flexWrap: "wrap", fontSize: 84, fontWeight: 800, lineHeight: 1.04, letterSpacing: -3 }}>
            <span>Everyday tools that never leave&nbsp;</span><span style={{ color: "#cc7c5e" }}>your browser.</span>
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "#a0a7b1" }}>{`${COUNT} free tools · no account · nothing uploaded`}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
