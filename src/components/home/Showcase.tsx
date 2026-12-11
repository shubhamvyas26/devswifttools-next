"use client";

/**
 * Landing showcase: eight tools and pages, each playing a short input-to-result demo. The active row's progress line
 * drives the rotation (its animationend advances), so keyboard focus or scrolling away pauses both together,
 * and with reduced motion nothing advances: every demo shows its finished state.
 */

import Link from '@/components/common/Link';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight } from "@/components/common/SiteIcons";

const at = (d: number, extra?: CSSProperties) => ({ "--d": `${d}s`, ...extra }) as CSSProperties;
const Bar = ({ w, d, ink }: { w: string; d: number; ink?: boolean }) => <i className={`sc-bar${ink ? " ink" : ""}`} style={at(d, { width: w })} />;

// Smart format: the escaped JSON inside "payload" comes out as a real object (lines 3–8, marked)
const JSON_IN = String.raw`{"id":7,"payload":"{\"user\":\"Ada\",\"tags\":[\"go\"]}"}`;
const JSON_OUT = ['{', '  "id": 7,', '  "payload": {', '    "user": "Ada",', '    "tags": [', '      "go"', '    ]', '  }', '}'];
const CSV_ROWS = [["1", "Ada", "Pune"], ["2", "Lin", "Oslo"], ["3", "Sam", "Lima"]];
const SAMPLE_ROWS = ["id,email,city", "1,ada.k@mail.com,Pune", "2,lin.ho@mail.com,Oslo", "3,sam.r@mail.com,Lima", "4,eva.m@mail.com,Kyiv"];
// the stops of content/learn/interview.yaml, in order; [share read, 0–1]
const STOPS: [string, number][] = [["Your language", 1], ["DSA", 1], ["LLD", 1], ["System design", 0.45], ["Databases", 0], ["Networking basics", 0], ["OS and concurrency basics", 0]];

const DEMOS: { name: string; href: string; line: string; demo: ReactNode }[] = [
  {
    name: "JSON Formatter", href: "/tools/json-formatter", line: "Formats JSON, and with Smart on, expands JSON hidden inside strings.",
    demo: (
      <div className="sc-io">
        <div className="sc-pane in"><em>Input <span className="sc-opt sc-rise" style={at(0.9)}>Smart</span></em>
          <code className="wrap sc-rise" style={at(0.2)}>{JSON_IN.slice(0, 18)}<span className="sc-mark del" style={at(0.9)}>{JSON_IN.slice(18, -1)}</span>{JSON_IN.slice(-1)}</code>
          <p className="sc-foot sc-rise" style={at(0.9)}>&quot;payload&quot; is JSON stored as a string</p>
        </div>
        <div className="sc-pane"><em>Output <span className="sc-chip sc-rise" style={at(2.6)}><s />Valid JSON</span></em>
          <code>{JSON_OUT.map((l, i) => (
            <span key={i} className={`sc-rise${i >= 2 && i <= 7 ? " sc-mark add" : ""}`} style={at(1.4 + i * 0.12)}>{l}</span>
          ))}</code>
        </div>
      </div>
    ),
  },
  {
    name: "Diff Checker", href: "/tools/diffchecker", line: "Two versions side by side, the changes marked.",
    demo: (
      <div className="sc-io">
        {[["port: 8080", "replicas: 2", "debug: false"], ["port: 8080", "replicas: 4", "debug: false"]].map((side, s) => (
          <div className="sc-pane" key={s}><em>{s ? "Changed" : "Original"}</em>
            <code>{side.map((l, i) => <span key={i} className={i === 1 ? `sc-mark ${s ? "add" : "del"}` : undefined} style={at(1 + s * 0.3)}>{l}</span>)}</code>
            {s === 1 && <p className="sc-foot sc-rise" style={at(1.8)}>1 line changed</p>}
          </div>
        ))}
      </div>
    ),
  },
  {
    name: "CSV Sort & Filter", href: "/tools/csv-sort-filter", line: "A CSV opened as a table, filtered and sorted by any column.",
    demo: (
      <div className="sc-io">
        <div className="sc-pane in"><em>people.csv</em><code>{["id,name,city", ...CSV_ROWS.map((r) => r.join(","))].map((l, i) => <span key={i} className="sc-rise" style={at(0.2 + i * 0.15)}>{l}</span>)}</code></div>
        <div className="sc-pane"><em>Table</em>
          <table className="sc-table"><thead><tr className="sc-rise" style={at(1)}><th>id</th><th>name</th><th>city</th></tr></thead>
            <tbody>{CSV_ROWS.map((r, i) => <tr key={i} className="sc-rise" style={at(1.3 + i * 0.2)}>{r.map((c, j) => <td key={j} className={j ? undefined : "num"}>{c}</td>)}</tr>)}</tbody>
          </table>
          <p className="sc-foot sc-rise" style={at(2.1)}>3 rows × 3 columns</p>
        </div>
      </div>
    ),
  },
  {
    name: "Merge PDF", href: "/tools/pdf-merge", line: "Several PDFs joined into one, in the order you set.",
    demo: (
      <div className="sc-merge">
        <div className="sc-sheets">
          {["a.pdf", "b.pdf", "c.pdf"].map((f, i) => (
            <div key={f} className="sc-sheet" style={{ "--x": `${(i - 1) * 120}%`, "--r": `${(i - 1) * 4}deg`, zIndex: 3 - i } as CSSProperties}>
              <b>{f}</b><Bar w="70%" d={0} ink /><Bar w="85%" d={0} /><Bar w="60%" d={0} />
            </div>
          ))}
        </div>
        <p className="sc-foot sc-rise" style={at(2)}>3 files → merged.pdf, 9 pages</p>
      </div>
    ),
  },
  {
    name: "Image Compressor", href: "/tools/image-compress", line: "A smaller photo that looks the same, with the saving shown.",
    demo: (
      <div className="sc-img">
        <svg className="sc-photo" viewBox="0 0 160 100" aria-hidden="true">
          <rect width="160" height="100" className="p-sky" /><circle cx="118" cy="30" r="12" className="p-sun" />
          <path d="M0 100 52 46l30 30 22-18 56 42Z" className="p-hill" />
        </svg>
        <div className="sc-size">
          <div className="sc-q"><span>Quality</span><i><s /></i><b>78</b></div>
          <div className="sc-meter"><i /></div>
          <p><span className="sc-was">2.4 MB</span><span className="sc-now sc-rise" style={at(1.9)}>412 KB <small>83% smaller</small></span></p>
        </div>
      </div>
    ),
  },
  {
    name: "Sample Data Files", href: "/tools/sample-data", line: "A sample CSV, Excel, JSON, XML or SQL file, up to 10 million rows.",
    demo: (
      <div className="sc-io">
        <div className="sc-pane in"><em>Options</em>
          <dl className="sc-opts">
            {[["Dataset", "User (Basic)"], ["Format", "CSV"], ["Rows", "10M"]].map(([k, v], i) => (
              <div key={k} className="sc-rise" style={at(0.2 + i * 0.25)}><dt>{k}</dt><dd><span className="sc-opt">{v}</span></dd></div>
            ))}
          </dl>
        </div>
        <div className="sc-pane"><em>users-10m.csv <span className="sc-chip sc-rise" style={at(2.8)}><s />Saved</span></em>
          <code>{SAMPLE_ROWS.map((l, i) => <span key={i} className="sc-rise" style={at(1.1 + i * 0.15)}>{l}</span>)}</code>
          <div className="sc-meter grow"><i /></div>
          <p className="sc-foot sc-rise" style={at(2.8)}>10,000,000 rows · 1.2 GB</p>
        </div>
      </div>
    ),
  },
  {
    name: "Interview path", href: "/interview", line: "Everything interviews test, in order, with what you have read ticked off.",
    demo: (
      <div className="sc-path">
        <ol>
          {STOPS.map(([t, done], i) => (
            <li key={t} className={`sc-rise${done === 1 ? " done" : done ? " now" : ""}`} style={at(0.2 + i * 0.12)}>
              <s /><b>{t}</b><i><u style={at(1 + i * 0.15, { width: `${done * 100}%` })} /></i>
            </li>
          ))}
        </ol>
        <span className="sc-chip sc-rise" style={at(2.4)}><s />Continue · System design</span>
      </div>
    ),
  },
  {
    name: "Resume Builder", href: "/tools/resume-builder", line: "Fill in a form, get an ATS-friendly resume as PDF and Word.",
    demo: (
      <div className="sc-cv">
        <div className="sc-page">
          <Bar w="46%" d={0.2} ink /><Bar w="30%" d={0.4} />
          <hr />
          {[78, 64, 70, 52].map((w, i) => <Bar key={i} w={`${w}%`} d={0.7 + i * 0.15} />)}
          <hr />
          {[58, 74, 40].map((w, i) => <Bar key={i} w={`${w}%`} d={1.4 + i * 0.15} />)}
        </div>
        <div className="sc-files">{["PDF", "Word"].map((f, i) => <span key={f} className="sc-chip sc-rise" style={at(2 + i * 0.2)}><s />{f}</span>)}</div>
      </div>
    ),
  },
];

export function Showcase() {
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const [away, setAway] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const d = DEMOS[i];

  useEffect(() => {
    const el = root.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // on phones the list is a scrolling strip: keep the playing tool in view (the strip only, never the page)
  useEffect(() => {
    const tab = document.getElementById(`sc-tab-${i}`), strip = tab?.parentElement;
    if (tab && strip && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: tab.offsetLeft - 16, behavior: "smooth" });
  }, [i]);

  return (
    <div
      ref={root}
      className="sc"
      data-paused={held || away ? "" : undefined}
      onFocus={(e) => { if (e.target.matches(":focus-visible")) setHeld(true); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHeld(false); }}
    >
      <div className="sc-list" role="tablist" aria-label="Featured tools" aria-orientation="vertical">
        {DEMOS.map((t, j) => (
          <button
            key={t.href} type="button" role="tab" id={`sc-tab-${j}`} aria-controls="sc-stage" aria-selected={j === i} tabIndex={j === i ? 0 : -1}
            onClick={() => setI(j)}
            onKeyDown={(e) => {
              const k = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[e.key];
              if (!k) return;
              e.preventDefault();
              const n = (j + k + DEMOS.length) % DEMOS.length;
              setI(n); document.getElementById(`sc-tab-${n}`)?.focus();
            }}
          >
            <b>{t.name}</b><span>{t.line}</span>
            {j === i && <i className="sc-prog" aria-hidden="true" onAnimationEnd={() => setI((x) => (x + 1) % DEMOS.length)} />}
          </button>
        ))}
      </div>
      <div className="sc-stage" id="sc-stage" role="tabpanel" aria-labelledby={`sc-tab-${i}`}>
        <div className="sc-demo" key={i} aria-hidden="true">{d.demo}</div>
        <div className="sc-cta">
          <span>{d.line}</span>
          <Link className="btn btn-quiet" href={d.href}>Open {d.name} <ArrowRight /></Link>
        </div>
      </div>
    </div>
  );
}
