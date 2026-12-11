import { Footer } from "@/components/common/Footer";
import { ToolSiblings } from "@/components/tools/ToolSiblings";

// Tool pages are a workspace (the site-wide shell and sidebar come from the root layout): the tool fills the rest.
// The header and a filling workbench run edge to edge; everything else in .wrap keeps the reading column (see .tool-shell in site.css).
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="tool-page">
        <div className="wrap">{children}<ToolSiblings /></div>
      </div>
      <div style={{ height: 96 }} />
      <Footer />
    </>
  );
}
