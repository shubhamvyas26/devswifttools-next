const MAX = 5 * 1024 * 1024;
const ent = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Paragraph text from a DOCX word/document.xml; regex, not DOMParser, so it also runs in Node. */
export function docxParagraphs(xml: string): string[] {
  return (xml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) ?? [])
    .map((p) => (p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>|<w:tab\/>/g) ?? []).map((t) => (t === '<w:tab/>' ? '\t' : ent(t.replace(/<[^>]+>/g, '')))).join(''))
    .filter((p) => p.trim());
}

/** Text from a dropped file: DOCX paragraphs, PDF page text, or the file as text. Nothing leaves the browser. */
export async function readFile(f: File): Promise<string> {
  if (f.size > MAX) throw new Error('File is over 5 MB.');
  const name = f.name.toLowerCase();
  if (name.endsWith('.docx')) {
    const { unzipSync, strFromU8 } = await import('fflate');
    const doc = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (x) => x.name === 'word/document.xml' })['word/document.xml'];
    if (!doc) throw new Error('This DOCX has no document text.');
    return docxParagraphs(strFromU8(doc)).join('\n\n');
  }
  if (name.endsWith('.pdf')) {
    const { pdfjs } = await import('@/lib/tools/pdf');
    const J = await pdfjs();
    const pdf = await J.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const items = (await (await pdf.getPage(i)).getTextContent()).items as { str?: string; hasEOL?: boolean }[];
      pages.push(items.map((t) => (t.str ?? '') + (t.hasEOL ? '\n' : '')).join(''));
    }
    return pages.join('\n\n');
  }
  return f.text();
}
