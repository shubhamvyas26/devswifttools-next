import type { IParagraphOptions } from 'docx';
import type { Doc, Item, Style } from './types.ts';
import { PAPER } from './layout.ts';

export async function toDocx(doc: Doc, style: Style): Promise<Uint8Array> {
  const D = await import('docx');
  const { Paragraph, TextRun, ExternalHyperlink, TabStopType, HeadingLevel, BorderStyle, LevelFormat, AlignmentType } = D;
  const [w, h] = PAPER[style.paper];
  const margin = style.size === 'compact' ? 36 : 54;
  const body = (style.size === 'compact' ? 10 : 10.5) * 2;
  const tw = Math.round((w - 2 * margin) * 20);
  const font = style.font === 'serif' ? 'Cambria' : 'Calibri';
  // Spacing mirrors the PDF layout: 1.25 line height, 8pt after the header, 4pt after an entry, 3pt between paragraphs.
  const bullet = (text: string): IParagraphOptions => ({ numbering: { reference: 'bul', level: 0 }, children: [new TextRun(text)] });
  const after = (o: IParagraphOptions, n: number): IParagraphOptions => ({ ...o, spacing: { after: n } });
  const link = (text: string, url: string) => new ExternalHyperlink({ link: url, children: [new TextRun({ text, style: 'Hyperlink' })] });

  const ps: IParagraphOptions[] = [{ children: [new TextRun({ text: doc.name, bold: true, size: 40 })] }];
  if (doc.headline) ps.push({ children: [new TextRun({ text: doc.headline, size: 22 })] });
  if (doc.contact.length) {
    const ch: (InstanceType<typeof TextRun> | InstanceType<typeof ExternalHyperlink>)[] = [];
    doc.contact.forEach((c, i) => { if (i) ch.push(new TextRun(' · ')); ch.push(c.url ? link(c.text, c.url) : new TextRun(c.text)); });
    ps.push({ children: ch });
  }
  ps[ps.length - 1] = after(ps[ps.length - 1], 160);
  const item = (it: Item, next?: Item): IParagraphOptions[] => {
    switch (it.k) {
      case 'para': { const p = { children: [new TextRun(it.text)] }; return [next?.k === 'para' ? after(p, 60) : p]; }
      case 'line': return [bullet(it.text)];
      case 'skill': return [{ children: [new TextRun({ text: it.label ? `${it.label}: ` : '', bold: true }), new TextRun(it.text)] }];
      case 'entry': {
        const t = new TextRun({ text: it.title, bold: true });
        const ch: (InstanceType<typeof TextRun> | InstanceType<typeof ExternalHyperlink>)[] = [it.link ? new ExternalHyperlink({ link: it.link, children: [new TextRun({ text: it.title, bold: true, style: 'Hyperlink' })] }) : t];
        if (it.org) ch.push(new TextRun(it.title ? `, ${it.org}` : it.org));
        if (it.right) ch.push(new TextRun({ text: `\t${it.right}` }));
        const out: IParagraphOptions[] = [
          { keepNext: true, tabStops: [{ type: TabStopType.RIGHT, position: tw }], children: ch },
          ...(it.sub ? [{ children: [new TextRun(it.sub)] }] : []),
          ...it.bullets.map(bullet),
        ];
        out[out.length - 1] = after(out[out.length - 1], 80);
        return out;
      }
    }
  };
  for (const s of doc.sections) {
    ps.push({ heading: HeadingLevel.HEADING_1, keepNext: true, children: [new TextRun(s.heading)] });
    s.items.forEach((it, i) => ps.push(...item(it, s.items[i + 1])));
  }
  const kids = ps.map((o) => new Paragraph(o));

  const file = new D.Document({
    creator: doc.name || 'Resume',
    lastModifiedBy: doc.name || 'Resume',
    title: doc.name ? `${doc.name} – Resume` : 'Resume',
    styles: {
      default: { document: { run: { font, size: body }, paragraph: { spacing: { line: 300, after: 0 } } } },
      paragraphStyles: [{
        id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 22, bold: true, allCaps: true, color: '000000', font },
        paragraph: { spacing: { before: 200, after: 80 }, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '333333', space: 1 } } },
      }],
    },
    numbering: { config: [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 240, hanging: 240 } } } }] }] },
    sections: [{
      properties: { page: { size: { width: Math.round(w * 20), height: Math.round(h * 20) }, margin: { top: margin * 20, bottom: margin * 20, left: margin * 20, right: margin * 20 } } },
      children: kids,
    }],
  });
  return new Uint8Array(await D.Packer.toArrayBuffer(file));
}
