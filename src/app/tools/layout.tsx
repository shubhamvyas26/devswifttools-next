import { Footer } from "@/components/common/Footer";
import { ToolSiblings } from "@/components/tools/ToolSiblings";
import { ToolShell } from "@/components/tools/ToolSidebar";

// Tool pages are a workspace: the tools sidebar on the left, the tool filling the rest, the site nav bar hidden.
// The header and a filling workbench run edge to edge; everything else in .wrap keeps the reading column (see .tool-shell in site.css).
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToolShell>
      <div className="tool-page">
        <div className="wrap">{children}<ToolSiblings /></div>
      </div>
      <div style={{ height: 96 }} />
      <Footer />
    </ToolShell>
  );
}
