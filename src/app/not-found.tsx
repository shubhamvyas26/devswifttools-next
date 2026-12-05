import type { Metadata } from "next";
import { LostPage } from "@/components/common/LostPage";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you are looking for does not exist.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return <LostPage />;
}
