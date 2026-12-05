"use client";

import { useState } from "react";
import Link from "next/link";
import interviewData from "@/data/interview-experiences.json";
import { PageHead, PageFrame } from "@/components/common/PageHead";

type Experience = (typeof interviewData.experiences)[number];
const blogs = interviewData.highlightedBlogs;
const blogHref = (b: (typeof blogs)[number]) => `/blogs/${b.topic}/${b.category.toLowerCase().replace(/\s+/g, "_")}/${b.slug}`;
const outcomeTone = (o: string) => (/accept/i.test(o) ? "ok" : /declin|pending/i.test(o) ? "warn" : "err");

function ExperienceDetail({ exp }: { exp: Experience }) {
  return (
    <div className="prose exp" id={`${exp.id}-detail`}>
      {exp.rounds.map((round) => (
        <section key={round.round} className="exp-round" aria-labelledby={`${exp.id}-r${round.round}`}>
          <h4 id={`${exp.id}-r${round.round}`}>Round {round.round} · {round.type}</h4>
          <div className="meta-line" style={{ marginTop: 0, marginBottom: 12 }}>
            <span>{round.duration}</span>
            {round.topics.map((t) => <span key={t} className="pill">{t}</span>)}
          </div>
          <ol>
            {round.questions.map((q, i) => (
              <li key={i}>
                <strong>{q.question}</strong>
                {q.hints && <p style={{ margin: "4px 0 0", color: "var(--mute)" }}>Hint: {q.hints}</p>}
                {q.relatedBlogs && q.relatedBlogs.length > 0 && (
                  <p style={{ margin: "4px 0 0", fontSize: 14.5 }}>
                    Read first:{" "}
                    {q.relatedBlogs.map((slug, j) => {
                      const b = blogs.find((x) => x.slug === slug);
                      return (
                        <span key={slug}>
                          {j > 0 && ", "}
                          {b ? <Link href={blogHref(b)}>{b.title.split(":")[0]}</Link> : slug}
                        </span>
                      );
                    })}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
      {exp.tips.length > 0 && (
        <section className="exp-round">
          <h4>Tips from the candidate</h4>
          <ul>{exp.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

export default function InterviewHomePage() {
  const [company, setCompany] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const companies = Array.from(new Set(interviewData.experiences.map((e) => e.company)));
  const experiences = company ? interviewData.experiences.filter((e) => e.company === company) : interviewData.experiences;

  return (
    <PageFrame>
      <PageHead
        title="Interview board"
        claim="Real interviews, round by round, and the concepts behind each question."
        actions={
          <>
            <Link className="btn btn-quiet" href="/community/community/question/new">Post a question</Link>
            <Link className="btn btn-primary" href="/community/community">Browse questions</Link>
          </>
        }
      />

      <div className="section-h">
        <h2>Interview experiences</h2>
        <small>{experiences.length} of {interviewData.experiences.length}</small>
      </div>

      {companies.length > 1 && (
        <div className="wb-group" style={{ flexWrap: "wrap", marginBottom: 16 }} role="group" aria-label="Filter by company">
          <button type="button" className="chip" aria-pressed={company === null} onClick={() => setCompany(null)}>All companies</button>
          {companies.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={company === c} onClick={() => setCompany(c)}>{c}</button>
          ))}
        </div>
      )}

      <ul className="list">
        {experiences.map((exp) => {
          const isOpen = open === exp.id;
          return (
            <li key={exp.id}>
              <button
                type="button"
                className="item"
                aria-expanded={isOpen}
                aria-controls={`${exp.id}-detail`}
                onClick={() => setOpen(isOpen ? null : exp.id)}
              >
                <h3>{exp.company} · {exp.position}</h3>
                {exp.tips[0] && <p>{exp.tips[0]}</p>}
                <span className="meta-line">
                  <span className={`pill ${outcomeTone(exp.outcome)}`}>{exp.outcome}</span>
                  <span className="pill">{exp.difficulty}</span>
                  <span>{exp.totalRounds} rounds</span>
                  <span>{exp.location}</span>
                  <span>{exp.date}</span>
                  <span className="more">{isOpen ? "Hide rounds" : "Show rounds"}</span>
                </span>
              </button>
              {isOpen && <ExperienceDetail exp={exp} />}
            </li>
          );
        })}
      </ul>

      <div className="section-h">
        <h2>Fundamentals</h2>
        <Link href="/blogs">All articles in the Knowledge Hub</Link>
      </div>
      <ul className="list">
        {blogs.map((b) => (
          <li key={b.id}>
            <Link href={blogHref(b)}>
              <h3>{b.title}</h3>
              <p>{b.description}</p>
              <span className="meta-line">
                <span>{b.category.replaceAll("_", " ")}</span>
                <span>{b.readTime} read</span>
                <span>{b.difficulty}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PageFrame>
  );
}
