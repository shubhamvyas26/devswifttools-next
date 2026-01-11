"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import CompanyAutocomplete from "../shared/CompanyAutocomplete";
import { TOPIC_CATEGORIES, type Company } from "@/lib/companies";
import { Edit3, Eye, Info } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { LoginDialog } from "@/components/auth/LoginDialog";

const TOPICS = [
  "golang",
  "javascript",
  "typescript",
  "python",
  "java",
  "system-design",
  "algorithms",
  "data-structures",
  "databases",
  "networking",
  "security",
  "devops",
];

const DIFFICULTIES = ["easy", "medium", "hard"];

export default function QuestionForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    content: "",
    topic: "",
    subTopic: "",
    difficulty: "medium",
    category: "it",
    company: "",
    role: "",
    year: new Date().getFullYear(),
    tags: "",
    initialAnswer: "",
    blogLinks: "",
  });

  const router = useRouter();
  const { data: session } = useSession();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Check auth
    if (!session?.user) {
      setIsSubmitting(false);
      setShowLoginDialog(true);
      return;
    }

    try {
      const companies = formData.company
        ? [
            {
              name: formData.company,
              role: formData.role || undefined,
              year: formData.year,
            },
          ]
        : [];

      const tags = formData.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const blogLinks = formData.blogLinks
        .split(",")
        .map((link) => link.trim())
        .filter(Boolean);

      const response = await fetch("/api/interview/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          description: formData.description,
          content: formData.content,
          topic: formData.topic,
          subTopic: formData.subTopic || undefined,
          difficulty: formData.difficulty,
          category: formData.category,
          role: formData.role || undefined,
          companies,
          tags,
          initialAnswer: formData.initialAnswer || undefined,
          blogLinks,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to submit question");
      }

      toast.success("Question submitted for review!");
      router.push("/interview/community");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to submit");
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 grid grid-cols-1 lg:grid-cols-2 gap-4"
    >
      <div className="bg-white dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200/60 dark:border-white/15">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Category */}
          <div className="mb-4">
            <label
              htmlFor="category"
              className="block text-sm font-medium mb-2"
            >
              Category *
            </label>
            <select
              id="category"
              required
              value={formData.category}
              onChange={(e) =>
                setFormData({ ...formData, category: e.target.value })
              }
              className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {TOPIC_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.icon} {cat.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              Select the category that best describes this question
            </p>
          </div>

          <div className="mb-4">
            <label
              htmlFor="difficulty"
              className="block text-sm font-medium mb-2"
            >
              Difficulty *
            </label>
            <select
              id="difficulty"
              required
              value={formData.difficulty}
              onChange={(e) =>
                setFormData({ ...formData, difficulty: e.target.value })
              }
              className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {DIFFICULTIES.map((diff) => (
                <option key={diff} value={diff}>
                  {diff.charAt(0).toUpperCase() + diff.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>
        {/* Title */}
        <div className="mb-4">
          <label htmlFor="title" className="block text-sm font-medium mb-2">
            Question Title *
          </label>
          <input
            id="title"
            type="text"
            required
            minLength={10}
            maxLength={200}
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="e.g., Explain how goroutines work in Go"
          />
          <p className="text-sm text-gray-500 mt-1">
            {formData.title.length}/200 characters
          </p>
        </div>

        {/* Description */}
        <div className="mb-4">
          <label
            htmlFor="description"
            className="block text-sm font-medium mb-2"
          >
            Short Description
          </label>
          <textarea
            id="description"
            rows={3}
            value={formData.description}
            onChange={(e) =>
              setFormData({ ...formData, description: e.target.value })
            }
            className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Brief overview of the question..."
          />
        </div>
        {/* Role - Prominent placement */}
        <div className="mb-4">
          <label htmlFor="role" className="block text-sm font-medium mb-2">
            Role / Position *
          </label>
          <input
            id="role"
            type="text"
            required
            value={formData.role}
            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
            className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="e.g., Backend Engineer, Data Scientist, Product Manager"
          />
          <p className="text-xs text-gray-500 mt-1">
            Which role/position was this question asked for?
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="mb-4">
            <label htmlFor="topic" className="block text-sm font-medium mb-2">
              Topic *
            </label>
            <select
              id="topic"
              required
              value={formData.topic}
              onChange={(e) =>
                setFormData({ ...formData, topic: e.target.value })
              }
              className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Select topic...</option>
              {TOPICS.map((topic) => (
                <option key={topic} value={topic}>
                  {topic}
                </option>
              ))}
            </select>
          </div>

          <div className="mb-4">
            <label
              htmlFor="subTopic"
              className="block text-sm font-medium mb-2"
            >
              Sub-topic
            </label>
            <input
              id="subTopic"
              type="text"
              value={formData.subTopic}
              onChange={(e) =>
                setFormData({ ...formData, subTopic: e.target.value })
              }
              className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="e.g., concurrency"
            />
          </div>
        </div>

        {/* Company Autocomplete and Year */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 mb-4">
            <label htmlFor="company" className="block text-sm font-medium mb-2">
              Company (Optional)
            </label>
            <CompanyAutocomplete
              value={formData.company}
              onChange={(company) => setFormData({ ...formData, company })}
              placeholder="Search companies..."
            />
            <p className="text-xs text-gray-500 mt-1">
              Where was this question asked?
            </p>
          </div>

          <div className="mb-4">
            <label htmlFor="year" className="block text-sm font-medium mb-2">
              Year
            </label>
            <input
              id="year"
              type="number"
              min={2000}
              max={2100}
              value={formData.year}
              onChange={(e) =>
                setFormData({ ...formData, year: parseInt(e.target.value) })
              }
              className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="mb-4">
            <label htmlFor="tags" className="block text-sm font-medium mb-2">
              Tags (comma-separated)
            </label>
            <input
              id="tags"
              type="text"
              value={formData.tags}
              onChange={(e) =>
                setFormData({ ...formData, tags: e.target.value })
              }
              className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="e.g., concurrency, channels, goroutines"
            />
          </div>
          {/* Blog Links - Optional */}
          <div className="mb-4">
            <label
              htmlFor="blogLinks"
              className="block text-sm font-medium mb-2"
            >
              Related Blog Links (Optional)
            </label>
            <input
              id="blogLinks"
              type="text"
              value={formData.blogLinks}
              onChange={(e) =>
                setFormData({ ...formData, blogLinks: e.target.value })
              }
              className="w-full px-4 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="https://blog1.com/article, https://blog2.com/guide"
            />
            <p className="text-xs text-gray-500 mt-1">
              Add comma-separated URLs to related blog posts or articles
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full px-6 py-3 mb-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isSubmitting ? "Submitting..." : "Submit Question"}
        </button>

        <p className="text-sm mb-2 text-gray-500 text-center">
          Your question will be reviewed by moderators before being published
        </p>
      </div>
      {/* RIGHT COLUMN: Answer Editor & Preview */}
      <div className="flex flex-col lg:h-auto border border-slate-200/60 dark:border-white/15 rounded-2xl overflow-hidden bg-white/50 dark:bg-slate-900/50 backdrop-blur-sm">
        {/* Tab Header */}
        <div className="flex justify-between p-2 px-4 border-b border-slate-200/60 dark:border-white/15 items-center">
          <div className="flex gap-1 items-center">
            Answer
          </div>
          <div className="flex items-center gap-4 px-3 py-1 bg-blue-50 dark:bg-blue-500/10 text-blue-600 rounded-full text-[10px] font-bold uppercase tracking-widest">
            <Info className="w-3 h-3" /> Markdown
          </div>
        </div>

        {/* Editor/Preview Body */}
        <div className="flex-1 overflow-y-auto ">
          <textarea
            id="initialAnswer"
            value={formData.initialAnswer}
            onChange={(e) =>
              setFormData({ ...formData, initialAnswer: e.target.value })
            }
            className="w-full h-full p-6 bg-transparent resize-none focus:outline-none font-mono text-sm leading-relaxed"
            placeholder="## Your Answer

Describe the solution here using Markdown formatting.

```javascript
// Example
const greeting = 'Hello World';
```"
          />
        </div>

        <div className="px-4 py-2 border-t border-slate-200/60 dark:border-white/15 bg-slate-50/50 dark:bg-white/5">
          <p className="text-[11px] text-gray-500 text-center leading-tight">
            Approved questions are published to the community feed. Formatting
            your answer well helps other candidates learn faster.
          </p>
        </div>
      </div>

      {/* Login Dialog */}
      <LoginDialog
        isOpen={showLoginDialog}
        onClose={() => setShowLoginDialog(false)}
        message="You need to sign in to submit a question. Sign in to contribute and help the community."
      />
    </form>
  );
}
