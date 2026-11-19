"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Search,
  BookOpen,
  Clock,
  TrendingUp,
  ChevronRight,
  ArrowUpRight,
  Filter,
  Calendar,
  Code2,
  Database,
  Server,
  Terminal,
  Cpu,
  Layers,
  Globe,
  Shield,
  Cloud,
  Sparkles,
  X,
  ChevronDown,
  Eye,
  Flame,
} from "lucide-react";
import { Footer } from "@/components/common/Footer";

// Types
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

// Topic configuration with icons and colors
const TOPIC_CONFIG: Record<string, { icon: any; color: string; gradient: string; bgColor: string }> = {
  programming: {
    icon: Code2,
    color: "text-blue-400",
    gradient: "from-blue-500/20 to-cyan-500/10",
    bgColor: "bg-blue-500/10"
  },
  "infrastructure_&_distributed_systems": {
    icon: Server,
    color: "text-emerald-400",
    gradient: "from-emerald-500/20 to-teal-500/10",
    bgColor: "bg-emerald-500/10"
  },
  infrastructure_and_distributed_systems: {
    icon: Server,
    color: "text-emerald-400",
    gradient: "from-emerald-500/20 to-teal-500/10",
    bgColor: "bg-emerald-500/10"
  },
  system_design: {
    icon: Cpu,
    color: "text-purple-400",
    gradient: "from-purple-500/20 to-pink-500/10",
    bgColor: "bg-purple-500/10"
  },
  databases: {
    icon: Database,
    color: "text-amber-400",
    gradient: "from-amber-500/20 to-orange-500/10",
    bgColor: "bg-amber-500/10"
  },
  database: {
    icon: Database,
    color: "text-amber-400",
    gradient: "from-amber-500/20 to-orange-500/10",
    bgColor: "bg-amber-500/10"
  },
  devops: {
    icon: Cloud,
    color: "text-cyan-400",
    gradient: "from-cyan-500/20 to-blue-500/10",
    bgColor: "bg-cyan-500/10"
  },
  security: {
    icon: Shield,
    color: "text-red-400",
    gradient: "from-red-500/20 to-rose-500/10",
    bgColor: "bg-red-500/10"
  },
  apis: {
    icon: Globe,
    color: "text-indigo-400",
    gradient: "from-indigo-500/20 to-violet-500/10",
    bgColor: "bg-indigo-500/10"
  },
  networking: {
    icon: Globe,
    color: "text-indigo-400",
    gradient: "from-indigo-500/20 to-violet-500/10",
    bgColor: "bg-indigo-500/10"
  },
  ai_engineering: {
    icon: Sparkles,
    color: "text-pink-400",
    gradient: "from-pink-500/20 to-purple-500/10",
    bgColor: "bg-pink-500/10"
  },
  default: {
    icon: Terminal,
    color: "text-slate-400",
    gradient: "from-slate-500/20 to-gray-500/10",
    bgColor: "bg-slate-500/10"
  },
};

// Trending topics
const TRENDING_TOPICS = [
  "Go", "Node.js", "Distributed Systems", "Redis",
  "Docker", "Kubernetes", "gRPC", "PostgreSQL", "System Design"
];

// Sort options
const SORT_OPTIONS = [
  { value: "latest", label: "Latest", icon: Calendar },
  { value: "trending", label: "Trending", icon: TrendingUp },
  { value: "popular", label: "Most Read", icon: Eye },
];

function getTopicConfig(topic: string) {
  const normalized = topic.toLowerCase().replace(/\s+/g, "_");
  return TOPIC_CONFIG[normalized] || TOPIC_CONFIG.default;
}

function formatName(name: string): string {
  return name
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
    .replace(" & ", " & ");
}

// Blog Card Component - Clean card without images
function BlogCard({ post, topic, category }: { post: BlogPost; topic: string; category: string }) {
  return (
    <Link
      href={`/blogs/${topic}/${category}/${post.slug}`}
      className="group relative bg-white dark:bg-slate-900/60 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-indigo-500/40 hover:shadow-lg transition-all duration-300"
    >
      {/* Gradient Top Border on Hover */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>

      {/* Content */}
      <div className="p-6">
        {/* Category Tag */}
        <div className="flex items-center gap-2 mb-3">
          <span className="px-2 py-0.5 bg-indigo-500/10 border border-indigo-500/20 rounded text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {formatName(category.split("/").pop() || category)}
          </span>
        </div>

        {/* Title */}
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-2 line-clamp-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-snug">
          {post.title}
        </h3>

        {/* Excerpt */}
        {post.description && (
          <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 mb-4 leading-relaxed">
            {post.description}
          </p>
        )}

        {/* Meta */}
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-500 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            {post.readtime && (
              <span className="flex items-center gap-1">
                <Clock size={11} />
                {post.readtime} min
              </span>
            )}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 group-hover:text-indigo-500 transition-colors flex items-center gap-1">
            Read <ArrowUpRight className="w-3 h-3" />
          </span>
        </div>
      </div>
    </Link>
  );
}

// Compact List Card Component
function CompactCard({ post, topic, category }: { post: BlogPost; topic: string; category: string }) {
  return (
    <Link
      href={`/blogs/${topic}/${category}/${post.slug}`}
      className="group flex items-center justify-between py-2.5 border-b border-slate-200 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/20 -mx-2 px-2 rounded-lg transition-colors"
    >
      <div className="flex-1 min-w-0">
        <h4 className="text-xs font-medium text-slate-600 dark:text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
          {post.title}
        </h4>
      </div>
      <div className="flex items-center gap-2 text-[10px] text-slate-400 dark:text-slate-600 shrink-0 ml-3">
        {post.readtime && <span>{post.readtime}m</span>}
        <ChevronRight size={10} className="text-slate-400 dark:text-slate-600 group-hover:text-indigo-500 transition-colors" />
      </div>
    </Link>
  );
}

// Topic Section Component
function TopicSection({
  topic,
  categories,
}: {
  topic: string;
  categories: Record<string, BlogPost[]>;
}) {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const config = getTopicConfig(topic);
  const Icon = config.icon;
  const totalPosts = Object.values(categories).reduce((acc, posts) => acc + posts.length, 0);

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
  };

  return (
    <div className="mb-20" id={`topic-${topic}`}>
      {/* Topic Header */}
      <div className="flex items-center justify-between mb-10 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-2xl bg-gradient-to-br ${config.gradient} border border-slate-200 dark:border-slate-800/50`}>
            <Icon className={`w-6 h-6 ${config.color}`} />
          </div>
          <div>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">{formatName(topic)}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-500 mt-0.5">{totalPosts} articles across {Object.keys(categories).length} categories</p>
          </div>
        </div>
      </div>

      {/* Categories */}
      {Object.entries(categories).map(([category, posts]) => {
        const isExpanded = expandedCategories.has(category);
        const displayPosts = isExpanded ? posts : posts.slice(0, 6);

        return (
          <div key={category} className="mb-12">
            {/* Category Label */}
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1 h-6 bg-gradient-to-b from-indigo-500 to-purple-500 rounded-full"></div>
              <h3 className="text-lg font-bold text-slate-700 dark:text-slate-200">
                {formatName(category.split("/").map(part => formatName(part)).join(" / "))}
              </h3>
              <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[10px] font-medium text-slate-500">
                {posts.length}
              </span>
            </div>

            {/* Posts Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayPosts.map((post) => (
                <BlogCard key={`${topic}/${category}/${post.slug}`} post={post} topic={topic} category={category} />
              ))}
            </div>

            {posts.length > 6 && (
              <div className="mt-6 text-center">
                <button
                  onClick={() => toggleCategory(category)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-100 dark:bg-slate-800/50 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors border border-slate-200 dark:border-slate-700/50"
                >
                  {isExpanded ? (
                    <>Show less <ChevronDown size={14} className="rotate-180" /></>
                  ) : (
                    <>Show {posts.length - 6} more <ChevronDown size={14} /></>
                  )}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Sidebar Component
function Sidebar({
  topics,
  blogs,
  selectedTopic,
  onSelectTopic
}: {
  topics: string[];
  blogs: BlogStructure;
  selectedTopic: string | null;
  onSelectTopic: (topic: string | null) => void;
}) {
  // Get recent posts
  const recentPosts: Array<{ post: BlogPost; topic: string; category: string }> = [];
  topics.forEach((topic) => {
    Object.entries(blogs[topic]).forEach(([category, posts]) => {
      posts.slice(0, 1).forEach((post) => {
        if (recentPosts.length < 8) {
          recentPosts.push({ post, topic, category });
        }
      });
    });
  });

  return (
    <aside className="w-72 shrink-0 space-y-6 sticky top-24 h-fit hidden xl:block">
      {/* Topics Navigation */}
      <div className="bg-white dark:bg-slate-900/60 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2 uppercase tracking-wider">
          <Layers size={14} className="text-indigo-500" />
          Topics
        </h3>
        <div className="space-y-1">
          <button
            onClick={() => onSelectTopic(null)}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
              !selectedTopic ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80"
            }`}
          >
            <span className="font-medium">All Topics</span>
            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-medium">
              {topics.reduce((acc, t) => acc + Object.values(blogs[t]).reduce((a, p) => a + p.length, 0), 0)}
            </span>
          </button>
          {topics.map((topic) => {
            const count = Object.values(blogs[topic]).reduce((acc, posts) => acc + posts.length, 0);

            return (
              <button
                key={topic}
                onClick={() => onSelectTopic(selectedTopic === topic ? null : topic)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                  selectedTopic === topic ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                }`}
              >
                <span className="font-medium">
                  {formatName(topic).length > 20 ? formatName(topic).slice(0, 20) + "..." : formatName(topic)}
                </span>
                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-medium">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Articles */}
      <div className="bg-white dark:bg-slate-900/60 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2 uppercase tracking-wider">
          <Flame size={14} className="text-orange-500" />
          Recent Articles
        </h3>
        <div className="space-y-0.5">
          {recentPosts.slice(0, 6).map(({ post, topic, category }) => (
            <CompactCard key={`${topic}/${category}/${post.slug}`} post={post} topic={topic} category={category} />
          ))}
        </div>
      </div>

      {/* Stay Updated - Commented out as requested */}
      {/*
      <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 backdrop-blur-sm rounded-2xl border border-indigo-500/20 p-5">
        <h3 className="text-xs font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
          <Sparkles size={14} className="text-indigo-500" />
          Stay Updated
        </h3>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
          Get weekly engineering insights delivered to your inbox.
        </p>
        <input
          type="email"
          placeholder="your@email.com"
          className="w-full px-3 py-2 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 mb-2.5"
        />
        <button className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 rounded-xl text-xs font-bold text-white transition-colors">
          Subscribe
        </button>
      </div>
      */}

      {/* Your Progress - Commented out as requested */}
      {/*
      <div className="bg-white dark:bg-slate-900/60 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2 uppercase tracking-wider">
          <BarChart3 size={14} className="text-emerald-500" />
          Your Progress
        </h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Articles Read</span>
            <span className="text-slate-900 dark:text-white font-bold">0</span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Reading Streak</span>
            <span className="text-emerald-500 font-bold flex items-center gap-1">
              <Flame size={10} /> 0 days
            </span>
          </div>
          <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full w-0 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"></div>
          </div>
          <p className="text-[10px] text-slate-400 dark:text-slate-600">Start reading to track your progress</p>
        </div>
      </div>
      */}
    </aside>
  );
}

// Main Client Component
export default function BlogsClient({ initialBlogs }: { initialBlogs: BlogStructure }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState("latest");
  const [showFilters, setShowFilters] = useState(false);

  const blogs = initialBlogs;
  const topics = Object.keys(blogs);

  // Get total counts
  const totalBlogs = topics.reduce(
    (acc, topic) => acc + Object.values(blogs[topic]).reduce((a, posts) => a + posts.length, 0),
    0
  );
  const totalCategories = topics.reduce(
    (acc, topic) => acc + Object.keys(blogs[topic]).length,
    0
  );

  // Filter blogs based on search and filters
  const filteredBlogs = useMemo(() => {
    const result: BlogStructure = {};

    topics.forEach((topic) => {
      if (selectedTopic && topic !== selectedTopic) return;

      Object.entries(blogs[topic]).forEach(([category, posts]) => {
        const filtered = posts.filter((post) => {
          const matchesSearch = !searchQuery ||
            post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            post.description?.toLowerCase().includes(searchQuery.toLowerCase());

          return matchesSearch;
        });

        if (filtered.length > 0) {
          if (!result[topic]) result[topic] = {};
          // Always sort by slug in ascending order
          result[topic][category] = [...filtered].sort((a, b) =>
            a.slug.localeCompare(b.slug, undefined, { numeric: true, sensitivity: 'base' })
          );
        }
      });
    });

    return result;
  }, [blogs, topics, searchQuery, selectedTopic]);

  if (topics.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] flex items-center justify-center">
        <div className="text-center">
          <BookOpen className="w-16 h-16 mx-auto mb-4 text-slate-400 dark:text-slate-600" />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">No blogs found</h1>
          <p className="text-slate-500 dark:text-slate-400">Add markdown files to the data/blogs/ directory</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-200 transition-colors duration-300 relative overflow-hidden ">
      {/* Background Effects */}
      <div className="absolute inset-0 z-0 h-full w-full bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-size-[24px_24px] mask-[radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none"></div>
      {/* <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:24px_24px]"></div>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-indigo-500/5 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-0 right-0 w-[500px] h-[300px] bg-purple-500/5 rounded-full blur-[100px]"></div>
      </div> */}

      {/* Hero Section */}
      <section className="relative pt-24 pb-12 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-3xl mx-auto mb-12">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-[11px] font-bold uppercase tracking-widest mb-8">
              <Sparkles size={14} />
              <span>Engineering Knowledge Base</span>
            </div>

            {/* Heading */}
            <h1 className="text-6xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-gray-100 mb-6">
              Developer Blogs & <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-500">
                Engineering Insights
              </span>
            </h1>

            {/* Subheading */}
            <p className="text-base md:text-lg text-slate-500 dark:text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
              Deep dives into Go, Node.js, distributed systems, APIs, architecture,
              scaling patterns, and developer workflows.
            </p>

            {/* Search Bar */}
            <div className="relative max-w-2xl mx-auto mb-8">
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-cyan-500/10 rounded-2xl blur-xl"></div>
              <div className="relative flex items-center">
                <Search className="absolute left-5 w-5 h-5 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search articles, topics, or keywords..."
                  className="w-full pl-14 pr-32 py-4 bg-white dark:bg-slate-900/80 backdrop-blur-sm border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/50 transition-colors"
                />
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className={`absolute right-3 px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 ${
                    showFilters ? "bg-indigo-500 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Filter size={14} />
                  Filters
                </button>
              </div>
            </div>

            {/* Trending Topics */}
            <div className="flex flex-wrap justify-center gap-2">
              {TRENDING_TOPICS.map((topic) => (
                <button
                  key={topic}
                  onClick={() => setSearchQuery(topic)}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/50 hover:border-indigo-500/30 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
            <div className="p-4 bg-white dark:bg-slate-900/50 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-2xl font-black text-slate-900 dark:text-white mb-0.5">{totalBlogs}+</div>
              <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Articles</div>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900/50 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-2xl font-black text-slate-900 dark:text-white mb-0.5">{topics.length}</div>
              <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Topics</div>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900/50 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-2xl font-black text-slate-900 dark:text-white mb-0.5">{totalCategories}</div>
              <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Categories</div>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900/50 backdrop-blur-sm rounded-xl border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-2xl font-black text-emerald-500 mb-0.5">Weekly</div>
              <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Updates</div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Panel */}
      {showFilters && (
        <section className="relative px-6 pb-6">
          <div className="max-w-7xl mx-auto">
            <div className="p-5 bg-white dark:bg-slate-900/80 backdrop-blur-sm rounded-2xl border border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap gap-6 items-center justify-between">
                {/* Sort */}
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Sort:</span>
                  <div className="flex gap-2">
                    {SORT_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        onClick={() => setSortBy(option.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                          sortBy === option.value
                            ? "bg-indigo-500 text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        <option.icon size={12} />
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Clear Filters */}
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedTopic(null);
                    setSortBy("latest");
                  }}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1.5"
                >
                  <X size={12} />
                  Clear All
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Content */}
      <section className="relative px-6 pb-20">
        <div className="max-w-7xl mx-auto flex gap-8">
          {/* Main Content Area */}
          <main className="flex-1 min-w-0">
            {Object.keys(filteredBlogs).length === 0 ? (
              /* Empty State */
              <div className="text-center py-20">
                <Search className="w-14 h-14 mx-auto mb-4 text-slate-300 dark:text-slate-700" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">No articles found</h3>
                <p className="text-slate-500 dark:text-slate-400 mb-6 text-sm">
                  Try adjusting your search or filters to find what you're looking for.
                </p>
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedTopic(null);
                  }}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 rounded-xl text-sm font-bold text-white transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              /* Topics */
              Object.entries(filteredBlogs).map(([topic, categories]) => (
                <TopicSection key={topic} topic={topic} categories={categories} />
              ))
            )}
          </main>

          {/* Sidebar */}
          <Sidebar
            topics={topics}
            blogs={blogs}
            selectedTopic={selectedTopic}
            onSelectTopic={setSelectedTopic}
          />
        </div>
      </section>

      <Footer />
    </div>
  );
}
