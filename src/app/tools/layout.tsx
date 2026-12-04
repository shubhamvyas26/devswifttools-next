import { Footer } from "@/components/common/Footer";
import { ToolSiblings } from "@/components/tools/ToolSiblings";

// Tool pages live in the landing world: no sidebar, the tool owns the page, the catalogue sits on the home page.
export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dst">
      <div className="tool-page">
        <div className="wrap">{children}<ToolSiblings /></div>
      </div>
      <div style={{ height: 96 }} />
      <Footer />
    </div>
  );
}
