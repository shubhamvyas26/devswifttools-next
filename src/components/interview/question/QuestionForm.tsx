"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import CompanyAutocomplete from "../shared/CompanyAutocomplete";
import { TOPIC_CATEGORIES, type Company } from "@/lib/companies";
import { Workbench } from "@/components/tools/Workbench";
import MarkdownRenderer from "../shared/MarkdownRenderer";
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
  const [preview, setPreview] = useState(false);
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

  const set = (k: keyof typeof formData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setFormData({ ...formData, [k]: k === "year" ? parseInt(e.target.value) : e.target.value });

  return (
    <form onSubmit={handleSubmit}>
      <Workbench
        autoHeight
        badge={false}
        bar={
          <>
            <button type="submit" className="wb-btn primary" disabled={isSubmitting}>
              {isSubmitting ? "Submitting…" : "Submit for review"}
            </button>
            <span className="wb-sep" aria-hidden="true" />
            <span className="meta-line" style={{ marginTop: 0 }}>Fields marked * are required</span>
          </>
        }
        status={`${formData.title.length}/200 title · ${formData.initialAnswer.length} answer characters`}
        statusRight="A moderator reviews every question before it appears"
      >
        <div className="pane">
          <div className="pane-head"><b>Question</b></div>
          <div className="pane-body"><div className="wb-body" style={{ display: "grid", gap: 18 }}>
            <label className="field">
              <span>Question title *</span>
              <input id="title" className="ctl" type="text" required minLength={10} maxLength={200} value={formData.title} onChange={set("title")} placeholder="Explain how goroutines are scheduled" />
            </label>
            <label className="field">
              <span>Short description</span>
              <textarea id="description" className="ctl" rows={3} style={{ minHeight: 88 }} value={formData.description} onChange={set("description")} placeholder="What the interviewer was looking for, in a sentence or two" />
            </label>
            <div className="fields">
              <label className="field">
                <span>Category *</span>
                <select id="category" className="ctl" required value={formData.category} onChange={set("category")}>
                  {TOPIC_CATEGORIES.map((cat) => <option key={cat.value} value={cat.value}>{cat.label}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Difficulty *</span>
                <select id="difficulty" className="ctl" required value={formData.difficulty} onChange={set("difficulty")}>
                  {DIFFICULTIES.map((d) => <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Topic *</span>
                <select id="topic" className="ctl" required value={formData.topic} onChange={set("topic")}>
                  <option value="">Choose a topic</option>
                  {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Subtopic</span>
                <input id="subTopic" className="ctl" type="text" value={formData.subTopic} onChange={set("subTopic")} placeholder="concurrency" />
              </label>
            </div>
            <label className="field">
              <span>Role *</span>
              <input id="role" className="ctl" type="text" required value={formData.role} onChange={set("role")} placeholder="Backend Engineer" />
              <small className="help">The role this question was asked for.</small>
            </label>
            <div className="fields">
              <div className="field">
                <span>Company</span>
                <CompanyAutocomplete value={formData.company} onChange={(company) => setFormData({ ...formData, company })} placeholder="Search companies" />
              </div>
              <label className="field">
                <span>Year</span>
                <input id="year" className="ctl" type="number" min={2000} max={2100} value={formData.year} onChange={set("year")} />
              </label>
            </div>
            <label className="field">
              <span>Tags <small>comma-separated</small></span>
              <input id="tags" className="ctl" type="text" value={formData.tags} onChange={set("tags")} placeholder="concurrency, channels, goroutines" />
            </label>
            <label className="field">
              <span>Further reading <small>comma-separated URLs</small></span>
              <input id="blogLinks" className="ctl" type="text" value={formData.blogLinks} onChange={set("blogLinks")} placeholder="https://go.dev/blog/pipelines" />
            </label>
          </div></div>
        </div>

        <div className="pane">
          <div className="pane-head" role="tablist" aria-label="Answer view">
            <button type="button" role="tab" className="v" aria-selected={!preview} onClick={() => setPreview(false)}>Write</button>
            <button type="button" role="tab" className="v" aria-selected={preview} onClick={() => setPreview(true)} disabled={!formData.initialAnswer}>Preview</button>
            <span className="meta">Answer · Markdown</span>
          </div>
          <div className="pane-body">
            {preview ? (
              <div className="wb-body" style={{ overflow: "auto", height: "100%" }}><MarkdownRenderer content={formData.initialAnswer} /></div>
            ) : (
              <textarea
                id="initialAnswer"
                aria-label="Answer, in Markdown"
                value={formData.initialAnswer}
                onChange={set("initialAnswer")}
                placeholder={"## Answer\nExplain the solution. Fenced code blocks are fine:\n\n```go\ngo worker(jobs)\n```"}
              />
            )}
          </div>
        </div>
      </Workbench>

      <LoginDialog
        isOpen={showLoginDialog}
        onClose={() => setShowLoginDialog(false)}
        message="Sign in to submit a question. It goes to a moderator before it appears."
      />
    </form>
  );
}
