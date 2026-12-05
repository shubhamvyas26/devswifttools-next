import { LostPage } from "@/components/common/LostPage";

export const metadata = { title: "Tool not found", robots: { index: false, follow: true } };

export default function ToolNotFound() {
  return <LostPage />;
}
