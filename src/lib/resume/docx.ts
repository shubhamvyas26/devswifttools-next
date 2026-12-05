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
  const bullet = (text: string) => new Paragraph({ numbering: { reference: 'bul', level: 0 }, children: [new TextRun(text)] });
  const link = (text: string, url: string) => new ExternalHyperlink({ link: url, children: [new TextRun({ text, style: 'Hyperlink' })] });

  const kids: InstanceType<typeof Paragraph>[] = [
    new Paragraph({ children: [new TextRun({ text: doc.name, bold: true, size: 40 })] }),
  ];
  if (doc.headline) kids.push(new Paragraph({ children: [new TextRun({ text: doc.headline, size: 22 })] }));
  if (doc.contact.length) {
    const ch: (InstanceType<typeof TextRun> | InstanceType<typeof ExternalHyperlink>)[] = [];
    doc.contact.forEach((c, i) => { if (i) ch.push(new TextRun(' · ')); ch.push(c.url ? link(c.text, c.url) : new TextRun(c.text)); });
    kids.push(new Paragraph({ children: ch }));
  }
  const item = (it: Item) => {
    switch (it.k) {
      case 'para': return [new Paragraph({ children: [new TextRun(it.text)] })];
      case 'line': return [bullet(it.text)];
      case 'skill': return [new Paragraph({ children: [new TextRun({ text: it.label ? `${it.label}: ` : '', bold: true }), new TextRun(it.text)] })];
      case 'entry': {
        const t = new TextRun({ text: it.title, bold: true });
        const ch: (InstanceType<typeof TextRun> | InstanceType<typeof ExternalHyperlink>)[] = [it.link ? new ExternalHyperlink({ link: it.link, children: [new TextRun({ text: it.title, bold: true, style: 'Hyperlink' })] }) : t];
        if (it.org) ch.push(new TextRun(`, ${it.org}`));
        if (it.right) ch.push(new TextRun({ text: `\t${it.right}` }));
        return [
          new Paragraph({ keepNext: true, tabStops: [{ type: TabStopType.RIGHT, position: tw }], children: ch }),
          ...(it.sub ? [new Paragraph({ children: [new TextRun(it.sub)] })] : []),
          ...it.bullets.map(bullet),
        ];
      }
    }
  };
  for (const s of doc.sections) {
    kids.push(new Paragraph({ heading: HeadingLevel.HEADING_1, keepNext: true, children: [new TextRun(s.heading)] }));
    for (const it of s.items) kids.push(...item(it));
  }

  const file = new D.Document({
    creator: 'DevSwiftTools Resume Builder',
    title: doc.name ? `${doc.name} – Resume` : 'Resume',
    styles: {
      default: { document: { run: { font, size: body } } },
      paragraphStyles: [{
        id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 22, bold: true, allCaps: true, color: '000000', font },
        paragraph: { spacing: { before: 200, after: 80 }, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '333333', space: 1 } } },
      }],
    },
    numbering: { config: [{ reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
    sections: [{
      properties: { page: { size: { width: Math.round(w * 20), height: Math.round(h * 20) }, margin: { top: margin * 20, bottom: margin * 20, left: margin * 20, right: margin * 20 } } },
      children: kids,
    }],
  });
  return new Uint8Array(await D.Packer.toArrayBuffer(file));
}
