import { getAllBlogs } from "@/lib/blog-utils";
import BlogsClient from "./BlogsClient";

export const metadata = {
  title: "Developer Blogs & Engineering Insights | DevSwiftTools",
  description: "Deep dives into Go, Node.js, distributed systems, APIs, architecture, scaling patterns, and developer workflows. Master system design with our comprehensive technical articles.",
  keywords: [
    "developer blogs",
    "engineering insights",
    "system design",
    "distributed systems",
    "golang tutorials",
    "nodejs tutorials",
    "technical articles",
    "software architecture",
  ],
};

export default function BlogsPage() {
  const blogs = getAllBlogs();

  return <BlogsClient initialBlogs={blogs} />;
}
