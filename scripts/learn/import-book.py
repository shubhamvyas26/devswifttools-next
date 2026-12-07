#!/usr/bin/env python3
"""One-off: convert 'Go: From Fundamentals to Internals' (owner-supplied, Claude-written) into draft lessons.

Usage: pdftohtml -xml -i -q BOOK.pdf /tmp/book && python3 scripts/learn/import-book.py /tmp/book.xml OUTDIR
Writes OUTDIR/<NN.MM>-<slug>.md per section plus OUTDIR/index.json (part/section titles) and figures.md.
Classification is by font (see FONT RULES); everything it can't place is dropped and listed in figures.md.
"""
import html, json, re, sys
from collections import Counter, defaultdict

xml, out = sys.argv[1], sys.argv[2]
src = open(xml, encoding='utf-8').read()
specs = {i: (int(s), fam.split('+')[-1], col) for i, s, fam, col in
         re.findall(r'<fontspec id="(\d+)" size="(\d+)" family="([^"]+)" color="([^"]+)"', src)}

# FONT RULES -> kind of a text run
def kind(f):
    size, fam, col = specs[f]
    if fam.startswith('DejaVuSansMono'):
        return 'code' if size == 12 else 'icode'
    if fam.startswith('Lora'):
        return 'bold' if col == '#111726' else 'body'
    if size == 25 and col == '#111726': return 'section'
    if size == 42: return 'part'
    if size == 19 and col == '#0a6e82': return 'sub'
    if size == 15 and fam == 'Inter-SemiBold': return 'boxlabel'
    if size == 15 and col == '#1f2933': return 'box'
    if size == 14 and col == '#0a4f5d': return 'thead'
    if size == 14 and fam == 'Inter-SemiBold' and col == '#111726': return 'tkey'
    if size == 14 and col == '#1f2933': return 'tcell'
    if size == 14 and col in ('#111726', '#5b646f'): return 'caption'
    return 'skip'

runs = []  # (page, top, left, width, kind, text)
for page, body in re.findall(r'<page number="(\d+)"[^>]*>(.*?)</page>', src, re.S):
    for top, left, width, f, t in re.findall(r'<text top="(\d+)" left="(\d+)" width="(\d+)" height="\d+" font="(\d+)">(.*?)</text>', body, re.S):
        t = html.unescape(re.sub(r'<[^>]+>', '', t))
        runs.append((int(page), int(top), int(left), int(width), kind(f), t))

# group into lines: same page, tops within 3px
lines = []
for r in sorted(runs, key=lambda r: (r[0], r[1], r[2])):
    if lines and lines[-1]['page'] == r[0] and abs(lines[-1]['top'] - r[1]) <= 3:
        lines[-1]['runs'].append(r)
    else:
        lines.append({'page': r[0], 'top': r[1], 'runs': [r]})
for L in lines:
    L['runs'].sort(key=lambda r: r[2])
    c = Counter()
    for r in L['runs']:
        c[r[4]] += len(r[5].strip()) or 0.1
    L['kind'] = c.most_common(1)[0][0]
    if any(r[4] == 'section' for r in L['runs']): L['kind'] = 'section'
    if any(r[4] == 'boxlabel' for r in L['runs']) and L['kind'] in ('box', 'boxlabel'): L['kind'] = 'boxstart'
    L['left'] = L['runs'][0][2]

def join(rs, inline=True):
    s, prev_end, cur = '', None, None
    for r in rs:
        t = r[5]
        if prev_end is not None and r[2] - prev_end >= 3 and not s.endswith(' ') and not t.startswith(' '):
            t = ' ' + t
        k = r[4] if inline else None
        if k in ('icode',) and cur != 'icode':
            s += t[:len(t) - len(t.lstrip())] + '`' + t.lstrip()
        elif k != 'icode' and cur == 'icode':
            s = s.rstrip() + '`' + ('' if t[:1] in ' .,;:)' else '') + t
        else:
            s += t
        cur = k if k else cur
        prev_end = r[2] + r[3]
    if cur == 'icode': s = s.rstrip() + '`'
    return re.sub(r'``', '', s)

def code_line(L, base):
    txt = ''.join(r[5] for r in L['runs'])
    # indentation comes from the first run's offset (~7.22 px per char) when the leading spaces were not emitted
    lead = len(txt) - len(txt.lstrip(' '))
    ind = max(0, round((L['left'] - base) / 7.22))
    return ' ' * max(ind, lead) + txt.lstrip(' ') if ind > lead else txt.rstrip()

sections, cur, figures = [], None, []
i = 0
started = False
while i < len(lines):
    L = lines[i]; k = L['kind']
    if k == 'section':
        title = join(L['runs'], False).strip()
        m = re.match(r'^(\d+)\.(\d+)\s+(.*)', title)
        if m:
            started = True
            cur = {'id': f'{int(m[1]):02d}.{int(m[2]):02d}', 'part': int(m[1]), 'title': m[3].strip(), 'blocks': []}
            sections.append(cur)
        i += 1; continue
    if not started or cur is None or k in ('skip', 'part'):
        i += 1; continue
    B = cur['blocks']
    if k == 'caption':
        figures.append(f"{cur['id']} {join(L['runs'], False).strip()}"); i += 1; continue
    if k == 'code':
        block = [L]
        while i + 1 < len(lines) and lines[i + 1]['kind'] == 'code': i += 1; block.append(lines[i])
        base = min(b['left'] for b in block)
        B.append(('code', [code_line(b, base) for b in block])); i += 1; continue
    if k in ('thead', 'tkey', 'tcell'):
        rows, cols, last_top, last_page = [], None, None, None
        while i < len(lines) and lines[i]['kind'] in ('thead', 'tkey', 'tcell'):
            T = lines[i]
            if T['kind'] == 'thead':
                hdr = [r for r in T['runs'] if r[5].strip()]
                cs = []
                for r in hdr:
                    if not cs or r[2] - (cs[-1][1]) > 12: cs.append([r[2], r[2] + r[3], r[5]])
                    else: cs[-1][1] = r[2] + r[3]; cs[-1][2] += r[5]
                if cols is None: cols = [c[0] for c in cs]; rows.append([c[2].strip() for c in cs])
                last_top, last_page = None, T['page']; i += 1; continue
            if cols is None: cols = [T['left']]; rows.append(['Topic'])
            cells = [[] for _ in cols]
            for r in T['runs']:
                ci = max([j for j, c in enumerate(cols) if r[2] >= c - 6] or [0])
                cells[ci].append(r)
            texts = [join(c).strip() for c in cells]
            new_row = (last_top is None or T['page'] != last_page or T['top'] - last_top > 22) and texts[0]
            if new_row or not rows[1:]:
                rows.append(texts)
            else:
                rows[-1] = [(a + ' ' + b).strip() for a, b in zip(rows[-1], texts)]
            last_top, last_page = T['top'], T['page']; i += 1
        B.append(('table', rows)); continue
    if k in ('boxstart', 'box'):
        text, label = [], ''
        while i < len(lines) and lines[i]['kind'] in (('boxstart', 'box') if not text else ('box',)):
            T = lines[i]
            lab = ''.join(r[5] for r in T['runs'] if r[4] == 'boxlabel').strip()
            if lab and not label: label = lab
            text.append(join([r for r in T['runs'] if r[4] != 'boxlabel']).strip())
            i += 1
        B.append(('box', (label, ' '.join(text)))); continue
    if k == 'sub':
        B.append(('h2', join(L['runs'], False).strip())); i += 1; continue
    # body / bold paragraph: merge lines until a vertical gap or a kind change
    para = [L]
    while i + 1 < len(lines) and lines[i + 1]['kind'] in ('body', 'bold') and lines[i + 1]['page'] == para[-1]['page'] and lines[i + 1]['top'] - para[-1]['top'] <= 30 \
            and not re.match(r'^\s*(\d+\.|•)\s', join(lines[i + 1]['runs'])):
        i += 1; para.append(lines[i])
    def render(Lx):
        out_, bold = '', False
        for r in Lx['runs']:
            b = r[4] == 'bold'
            if b != bold: out_ += '**' if not b else ' **'; bold = b
            out_ += r[5] if r[4] != 'icode' else '`' + r[5] + '`'
        return (out_ + ('**' if bold else '')).replace('** **', ' ').replace('``', '')
    B.append(('p', ' '.join(render(p).strip() for p in para))); i += 1

def md_table(rows):
    w = max(len(r) for r in rows)
    rows = [r + [''] * (w - len(r)) for r in rows]
    esc = lambda s: s.replace('|', '\\|')
    return '\n'.join(['| ' + ' | '.join(esc(c) for c in rows[0]) + ' |', '|' + '---|' * w] + ['| ' + ' | '.join(esc(c) for c in r) + ' |' for r in rows[1:]])

def slug(t):
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', t.lower())).strip('-')

import os
os.makedirs(out, exist_ok=True)
index = []
for s in sections:
    md, prev = [], None
    for kind_, v in s['blocks']:
        if kind_ == 'code':
            lang = 'text' if prev == ('p', 'Output') or (prev and prev[0] == 'p' and prev[1].strip('* ') == 'Output') else \
                   ('bash' if all(l.startswith(('$', '#', 'go ', 'GO', 'curl', 'export', 'docker', 'kubectl')) or not l.strip() for l in v) else 'go')
            md.append(f'```{lang}\n' + '\n'.join(v).rstrip() + '\n```')
        elif kind_ == 'table': md.append(md_table(v))
        elif kind_ == 'box':
            label, text = v
            name = label.rstrip('.').strip()
            md.append(f'> **{name}:** {text}' if name else f'> {text}')
        elif kind_ == 'h2': md.append('## ' + v)
        else: md.append(v)
        prev = (kind_, v if kind_ == 'p' else None)
    body = '\n\n'.join(md)
    fn = f"{s['id']}-{slug(s['title'])}.md"
    open(os.path.join(out, fn), 'w').write(f"# {s['title']}\n\n{body}\n")
    index.append({'id': s['id'], 'part': s['part'], 'title': s['title'], 'file': fn, 'words': len(body.split())})
json.dump(index, open(os.path.join(out, 'index.json'), 'w'), indent=1)
open(os.path.join(out, 'figures.md'), 'w').write('\n'.join(figures) + '\n')
print(len(index), 'sections,', len(figures), 'figure captions')
