"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Footer } from "@/components/common/Footer";
import { PageHead, PageFrame } from "@/components/common/PageHead";
import TopicMap from "@/components/blog/TopicMap";
import { label, topicStops, ordered } from "@/lib/blog-labels";
import { useRead } from "@/components/blog/useRead";

interface BlogPost {
  slug: string;
  title: string;
  description?: string;
  date?: string;
  readtime?: string;
  author?: string;
  tags?: string[];
  featured?: boolean;
  views?: number;
  likes?: number;
}

interface BlogStructure {
  [topic: string]: {
    [category: string]: BlogPost[];
  };
}

const formatName = label;
const countIn = (cats: Record<string, BlogPost[]>) => Object.values(cats).reduce((a, p) => a + p.length, 0);
const anchor = (topic: string) => `topic-${topic.replace(/[^\w-]/g, "-")}`;

function Category({ topic, category, posts, read }: { topic: string; category: string; posts: BlogPost[]; read: Record<string, number> }) {
  const [all, setAll] = useState(false);
  const shown = all ? posts : posts.slice(0, 6);
  return (
    <div className="hub-cat">
      <h3>
        {category.split("/").map(formatName).join(" / ")} <small>{posts.length}</small>
      </h3>
      <ul className="list cols">
        {shown.map((post) => (
          <li key={post.slug}>
            <Link href={`/blogs/${topic}/${category}/${post.slug}`}>
              <h3>{post.title}</h3>
              {post.description && <p className="clamp2">{post.description}</p>}
              {post.readtime && <span className="meta-line">{post.readtime.replace(/\s*min.*$/i, "")} min read{read[`/blogs/${topic}/${category}/${post.slug}`] && <span className="hub-read"> · ✓ Read</span>}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {posts.length > 6 && (
        <button type="button" className="btn btn-quiet" style={{ marginTop: 16 }} onClick={() => setAll(!all)} aria-expanded={all}>
          {all ? "Show fewer" : `Show ${posts.length - 6} more`}
        </button>
      )}
    </div>
  );
}

export default function BlogsClient({ initialBlogs }: { initialBlogs: BlogStructure }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);

  const blogs = useMemo(() => ordered(initialBlogs), [initialBlogs]);
  const read = useRead();
  const topics = Object.keys(blogs);
  const total = topics.reduce((a, t) => a + countIn(blogs[t]), 0);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const result: BlogStructure = {};
    topics.forEach((topic) => {
      if (selectedTopic && topic !== selectedTopic) return;
      Object.entries(blogs[topic]).forEach(([category, posts]) => {
        const hits = posts.filter((p) => !q || p.title.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q));
        if (!hits.length) return;
        (result[topic] ||= {})[category] = [...hits].sort((a, b) =>
          a.slug.localeCompare(b.slug, undefined, { numeric: true, sensitivity: "base" })
        );
      });
    });
    return result;
  }, [blogs, topics, searchQuery, selectedTopic]);

  const shownCount = Object.values(filtered).reduce((a, c) => a + countIn(c), 0);

  return (
    <div className="dst">
      <PageFrame>
        <PageHead
          title="Knowledge Hub"
          claim="Engineering articles on Go, Node.js, distributed systems, databases and system design, written to be read end to end."
        />
        <TopicMap stops={topicStops(blogs)} blogs={blogs} read={read} />

        <div className="q-search">
          <label className="sr" htmlFor="hub-q">Search articles</label>
          <input id="hub-q" type="search" className="ctl" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search articles: consistent hashing, goroutines, B-trees…" />
          <span className="meta-line" style={{ marginTop: 0 }}>{shownCount === total ? `${total} articles` : `${shownCount} of ${total} articles`}</span>
        </div>
        <div className="wb-group" role="group" aria-label="Filter by topic" style={{ flexWrap: "wrap", marginTop: 14 }}>
          <button type="button" className="chip" aria-pressed={selectedTopic === null} onClick={() => setSelectedTopic(null)}>All topics</button>
          {topics.map((t) => (
            <button key={t} type="button" className="chip" aria-pressed={selectedTopic === t} onClick={() => setSelectedTopic(selectedTopic === t ? null : t)}>
              {formatName(t)} <small style={{ fontFamily: "var(--mono)", fontWeight: 500, color: "var(--dim)" }}>{countIn(blogs[t])}</small>
            </button>
          ))}
        </div>

        {topics.length === 0 ? (
          <div className="box empty" style={{ marginTop: 40 }}>No articles yet.</div>
        ) : Object.keys(filtered).length === 0 ? (
          <div className="box empty" style={{ marginTop: 40 }}>
            <p style={{ color: "var(--ink)", fontWeight: 700 }}>No article matches that.</p>
            <p style={{ marginTop: 16 }}>
              <button type="button" className="btn btn-quiet" onClick={() => { setSearchQuery(""); setSelectedTopic(null); }}>Clear search</button>
            </p>
          </div>
        ) : (
          Object.entries(filtered).map(([topic, categories]) => (
            <section key={topic} aria-labelledby={anchor(topic)}>
              <div className="section-h">
                <h2 id={anchor(topic)}>{formatName(topic)}</h2>
                <small>{countIn(categories)} articles</small>
              </div>
              {Object.entries(categories).map(([category, posts]) => (
                <Category key={category} topic={topic} category={category} posts={posts} read={read} />
              ))}
            </section>
          ))
        )}
      </PageFrame>
      <Footer />
    </div>
  );
}
