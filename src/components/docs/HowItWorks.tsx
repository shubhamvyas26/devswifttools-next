/**
 * The docs' explainer: the path from the landing box to a result (four stops, each with a drawn vignette),
 * and a labelled tool page. Drawn in the site's own strokes and tokens, so it follows the theme.
 */

import Link from '@/components/common/Link';

const Stop = ({ n, title, children, art }: { n: number; title: string; children: React.ReactNode; art: React.ReactNode }) => (
  <li className="hw-stop">
    <svg className="hw-art" viewBox="0 0 200 124" aria-hidden="true">{art}</svg>
    <h3><span className="hw-n">{n}</span>{title}</h3>
    {children}
  </li>
);

const box = (x: number, y: number, w: number, h: number, cls = "hw-line", r = 8) => <rect x={x} y={y} width={w} height={h} rx={r} className={cls} />;
const bar = (x: number, y: number, w: number, cls = "hw-ink") => <rect x={x} y={y} width={w} height={4} rx={2} className={cls} />;

export function Journey() {
  return (
    <ol className="hw-journey">
      <Stop n={1} title="Paste or drop" art={<>
        {box(18, 14, 164, 96, "hw-line hw-dash", 12)}
        {bar(38, 36, 74)}{bar(38, 48, 108, "hw-dim")}{bar(38, 60, 92, "hw-dim")}
        {box(118, 78, 26, 22, "hw-line", 5)}{box(148, 78, 22, 22, "hw-line", 5)}
        <text x="131" y="93" className="hw-t">⌘</text><text x="159" y="93" className="hw-t">V</text>
      </>}>
        <p>Put text in the box on the <Link href="/">home page</Link>, or drop a file on it. <kbd>⌘</kbd> <kbd>V</kbd> anywhere on the page pastes into the box.</p>
      </Stop>
      <Stop n={2} title="It's recognised" art={<>
        <rect x="18" y="14" width="96" height="22" rx="11" className="hw-chip" />
        <circle cx="31" cy="25" r="3.5" className="hw-acc" /><text x="40" y="29" className="hw-t hw-acc-t" textAnchor="start">Valid JSON</text>
        {[0, 1, 2].map((i) => <g key={i}>{box(18, 50 + i * 22, 164, 18, i === 0 ? "hw-line hw-on" : "hw-line", 6)}{bar(28, 57 + i * 22, i === 0 ? 70 : 54 + i * 10, i === 0 ? "hw-ink" : "hw-dim")}</g>)}
      </>}>
        <p>Text is identified (JSON, YAML, SQL, CSV, XML, Markdown, Base64…) and formatted in place. The tools that fit it are listed underneath. A spreadsheet (CSV or Excel), PDF, image, audio or video file lists every tool that opens it.</p>
      </Stop>
      <Stop n={3} title="Pick a tool" art={<>
        {box(14, 36, 54, 66, "hw-line", 6)}{bar(24, 50, 30)}{bar(24, 60, 22, "hw-dim")}{bar(24, 70, 28, "hw-dim")}
        <path d="M78 69h40m-9-8 9 8-9 8" className="hw-stroke" />
        {box(128, 22, 58, 90, "hw-line hw-panel", 8)}{bar(136, 34, 26)}{bar(136, 46, 40, "hw-dim")}{bar(136, 56, 34, "hw-dim")}
      </>}>
        <p>Your text or file goes with you: the tool opens with it already loaded, so there is nothing to paste twice.</p>
      </Stop>
      <Stop n={4} title="Copy or download" art={<>
        {box(14, 12, 172, 100, "hw-line hw-panel", 10)}
        <line x1="100" y1="12" x2="100" y2="94" className="hw-hair" /><line x1="14" y1="94" x2="186" y2="94" className="hw-hair" />
        {bar(24, 26, 50, "hw-dim")}{bar(24, 36, 62, "hw-dim")}{bar(24, 46, 40, "hw-dim")}
        {bar(110, 26, 56)}{bar(116, 36, 48)}{bar(116, 46, 52)}{bar(110, 56, 30)}
        {box(140, 70, 38, 16, "hw-line", 5)}
        <text x="24" y="106" className="hw-t hw-mono" textAnchor="start">0 requests</text>
      </>}>
        <p>The result updates as you type or change an option. Copy it, download it, or change the input and watch it follow.</p>
      </Stop>
    </ol>
  );
}

const PARTS: [title: string, text: string][] = [
  ["Title and actions", "What the tool does, Load sample to see it work on real input, and Docs for this page."],
  ["Options bar", "Modes and settings. The result follows every change; heavy tools wait for a pause in typing."],
  ["State", "Ready, waiting or the problem in plain words. It turns the accent colour when the input is valid."],
  ["Input", "Paste or type. Table tools also take dropped CSV, TSV and Excel files in a Files tab."],
  ["Output", "The result, with its views, Copy and Download. Large tables scroll in a grid instead of a text box."],
  ["Status strip", "Counts network requests since you last edited. It stays at 0: the work happens in this tab."],
];

/** A tool page drawn as the real panel, with numbered parts and a legend. */
export function Anatomy() {
  const m = (n: number) => <span className="an-m" aria-hidden="true">{n}</span>;
  return (
    <figure className="an">
      <div className="an-page" aria-hidden="true">
        <div className="an-head"><span><b>JSON Formatter</b><i>Pretty-print, validate and minify JSON.</i></span><span className="an-btns"><u>Load sample</u><u>Docs</u></span>{m(1)}</div>
        <div className="an-panel">
          <div className="an-bar"><span className="an-chip"><s />Valid JSON</span>{m(3)}<span className="an-opt on">Formatted</span><span className="an-opt">Minified</span><span className="an-opt">Tree</span>{m(2)}</div>
          <div className="an-panes">
            <div className="an-pane"><em><span>{m(4)}Input</span></em><code>{'{"id":7,"tags":["a"]}'}</code></div>
            <div className="an-pane"><em><span>{m(5)}Output</span><u>Copy</u></em><code>{'{\n  "id": 7,\n  "tags": [\n    "a"\n  ]\n}'}</code></div>
          </div>
          <div className="an-status"><span>Ready</span><span>0 network requests since edit</span>{m(6)}</div>
        </div>
      </div>
      <figcaption>
        <ol className="an-legend">{PARTS.map(([t, d], i) => <li key={t}><span className="an-m">{i + 1}</span><b>{t}</b><span>{d}</span></li>)}</ol>
      </figcaption>
    </figure>
  );
}
