/** Shapes shared by every registry-driven tool. Text tools (Micro) and file tools (FileTool) are rendered by src/app/tools/[slug]. */

/** input: the main input, passed so a preview can show it next to the output */
/** tables: a multi tool's inputs, in the order the visitor set (the first is the main one) */
export interface Opts { mode: string; args: string[]; input2?: string; input?: string; tables?: { name: string; text: string }[] }

/** text (default) · number · color · check ("1" or "") · textarea · select:a|b|c · range:min:max[:step] · columns/column: header names, ", "-joined */
export type ArgKind = 'text' | 'number' | 'color' | 'check' | 'textarea' | 'columns' | 'column' | `select:${string}` | `range:${string}`;
export type Arg = [label: string, def: string, kind?: ArgKind];

export interface Micro {
  run: (input: string, o: Opts) => string | Promise<string>;
  sample?: string;
  /** segmented control; the first is the default */
  modes?: string[];
  /** extra inputs, in the bar (or a form pane for noInput tools with 3+ args) */
  args?: Arg[];
  /** the modes are a pair of inverses: in the second mode, the sample is the first mode's output */
  twoWay?: boolean;
  /** no input pane: the tool works from its options alone (generators, calculators) */
  noInput?: boolean;
  /** output is random: show Regenerate */
  random?: boolean;
  /** re-run every N ms (clocks, TOTP) */
  tick?: number;
  /** a full HTML document shown in a sandboxed frame next to the output */
  preview?: (out: string, o: Opts) => string;
  /** let the preview frame run scripts (still sandboxed: no same-origin access) */
  scripts?: boolean;
  /** offer the output as a file */
  download?: [name: string, mime: string];
  inLabel?: string;
  outLabel?: string;
  placeholder?: string;
  /** a second input pane (JSON diff, signing key); passed as Opts.input2 */
  input2?: { label: string; placeholder?: string; sample?: string };
  /** expensive or async: wait for a pause in typing before running */
  slow?: boolean;
  /** the input is a table: the page takes dropped CSV/TSV files and runs the tool in the table worker */
  table?: boolean;
  /** a table tool that reads several tables at once (Opts.tables), in an order the visitor sets */
  multi?: boolean;
  /** a table tool whose input is usually a file (Excel): open on the Files tab */
  filesFirst?: boolean;
  /** the output is CSV for these options: show it as a grid with export */
  outTable?: (o: Opts) => boolean;
  /** show options as a form pane even with few of them */
  form?: boolean;
  /** the output is SVG: offer a PNG export at this width (-1: the SVG's own width) */
  png?: number;
}

export interface FileOut { name: string; blob: Blob; note?: string }
export interface FileResult { files?: FileOut[]; text?: string }

export interface FileTool {
  /** <input accept>, e.g. "image/*" or ".pdf,application/pdf" */
  accept: string;
  multiple?: boolean;
  /** at least this many files before running (merge needs 2) */
  min?: number;
  modes?: string[];
  args?: Arg[];
  /** heavy work: wait for a Run click instead of re-running on every option change */
  manual?: boolean;
  /** offer a folder picker too (files keep their webkitRelativePath) */
  directory?: boolean;
  /** what the drop zone says it takes */
  hint?: string;
  /** also take typed or pasted text, passed to run() as a file named pasted.<ext> ahead of any dropped files */
  paste?: { label: string; placeholder?: string; sample?: string; ext: string };
  run: (files: File[], o: Opts) => Promise<FileResult>;
}

export type AnyTool = Micro | FileTool;
export const isFileTool = (t: AnyTool): t is FileTool => 'accept' in t;

/** The sample shown for a mode: two-way tools feed their reverse mode the forward output. */
export function sampleFor(t: Micro, mode: string): string {
  const s = t.sample ?? '';
  if (!t.twoWay || !t.modes || mode === t.modes[0]) return s;
  return t.run(s, { mode: t.modes[0], args: (t.args ?? []).map(([, d]) => d) }) as string;
}
