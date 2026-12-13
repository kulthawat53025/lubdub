"""Guyton & Hall Physiology Review (3e) CVS chapters -> question list.

Page layout: two columns, vector figures. Figures = clusters of vector drawings plus the
small-font labels around them; each figure is rendered to a webp crop.
A figure belongs to the question whose span (number line .. last choice) contains it,
otherwise to the next question (or to the whole "Questions X-Y" group).
"""
import pymupdf as fz, re, os, io, base64, collections
H = os.path.dirname(os.path.abspath(__file__))
PDF = os.path.join(H, '..', 'data-src', 'pdf', 'cvs', 'guyton_review_cvs_3ed.pdf')
MID = 306

def fig_rects(p):
    """plain-tuple clustering (pymupdf treats zero-width line rects as empty and never merges them)"""
    rs = []
    for dr in p.get_drawings():
        x0, y0, x1, y1 = dr['rect']
        if y1 < 34 or x0 > 570: continue                  # header band / side tab
        if x1 - x0 > 500 and y1 - y0 > 500: continue      # page frame
        if x1 - x0 > 500 and y0 < 160: continue           # unit title banner
        rs.append([x0, y0, x1, y1])
    T = 25
    ch = True
    while ch:
        ch = False; out = []
        for r in rs:
            for o in out:
                if r[0] <= o[2] + T and o[0] <= r[2] + T and r[1] <= o[3] + T and o[1] <= r[3] + T:
                    o[0] = min(o[0], r[0]); o[1] = min(o[1], r[1]); o[2] = max(o[2], r[2]); o[3] = max(o[3], r[3]); ch = True; break
            else: out.append(list(r))
        rs = out
    return [fz.Rect(*r) for r in rs if r[2] - r[0] > 40 and r[3] - r[1] > 25]

def lines(p, figs):
    """text lines outside figures as (col, y, x, text, size); labels inside a figure are dropped,
    and they also grow the figure rect"""
    out = []
    d = p.get_text('dict')
    for b in d['blocks']:
        for l in b.get('lines', []):
          sp = l['spans']
          parts = [[x for x in sp if x['bbox'][0] < MID - 10], [x for x in sp if x['bbox'][0] >= MID - 10]]
          if not parts[0] or not parts[1] or (l['bbox'][2] - l['bbox'][0]) < 330: parts = [sp]
          for sp in parts:
            if not sp: continue
            t = ''.join(s['text'] for s in sp).strip()
            if not t: continue
            r = fz.Rect(sp[0]['bbox'])
            for x in sp[1:]: r |= fz.Rect(x['bbox'])
            sz = max(s['size'] for s in sp)
            if r.y1 < 34 or r.y0 > 755: continue        # running header / page number
            if re.fullmatch(r'U ?N ?I ?T ?I ?[IV ]+', t): continue
            hit = [i for i, f in enumerate(figs) if r.x0 <= f.x1 + 36 and f.x0 <= r.x1 + 36 and r.y0 <= f.y1 + 22 and f.y0 <= r.y1 + 22]
            if hit and sz < 9.4:
                f = figs[hit[0]]                            # grow the figure in place (labels, axis numbers)
                figs[hit[0]] = fz.Rect(min(f.x0, r.x0), min(f.y0, r.y0), max(f.x1, r.x1), max(f.y1, r.y1)); continue
            out.append((r, t, sz))
    return out

def page_items(p):
    figs = fig_rects(p)
    L = lines(p, figs)
    items = [('t', r, t) for r, t, sz in L] + [('f', r, None) for r in figs]
    full = lambda r: r.x0 < MID - 20 and r.x1 > MID + 20
    # reading order: bands separated by full-width items, inside a band left column then right
    fulls = sorted([it for it in items if full(it[1])], key=lambda x: x[1].y0)
    rest = [it for it in items if not full(it[1])]
    order = []; top = -1
    for fw in fulls + [('end', fz.Rect(0, 10**6, 0, 10**6), None)]:
        band = [it for it in rest if top <= it[1].y0 < fw[1].y0]
        for col in (0, 1):
            C = sorted([it for it in band if (it[1].x0 >= MID - 10) == col], key=lambda x: (x[1].y0 + x[1].y1) / 2)
            rows = []                                     # merge items sharing a baseline (table cells, "A)" + values)
            for it in C:
                yc = (it[1].y0 + it[1].y1) / 2
                if it[0] == 't' and rows and rows[-1][0][0] == 't' and abs(rows[-1][-1][3] - yc) < 5:
                    rows[-1].append(it + (yc,))
                else: rows.append([it + (yc,)])
            for r in rows:
                if r[0][0] == 'f': order.append(r[0][:3]); continue
                r.sort(key=lambda x: x[1].x0)
                rect = fz.Rect(r[0][1])
                for x in r[1:]: rect |= x[1]
                order.append(('t', rect, ' '.join(x[2] for x in r), [((x[1].x0 + x[1].x1) / 2, x[2]) for x in r]))
        if fw[0] != 'end': order.append(fw if fw[0] == 'f' else fw + ([((fw[1].x0 + fw[1].x1) / 2, fw[2])],))
        top = fw[1].y0
    return order

def crop(p, r):
    pix = p.get_pixmap(clip=r + (-4, -4, 4, 4), dpi=170)
    from PIL import Image
    im = Image.open(io.BytesIO(pix.tobytes('png'))).convert('RGB')
    b = io.BytesIO(); im.save(b, 'WEBP', quality=72)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()

QRE = re.compile(r'^(\d{1,3})\.\s+(.*)')
CRE = re.compile(r'^([A-J])\)\s*(.*)')
GRE = re.compile(r'^Questions?\s+(\d+)\s*(?:–|-|and|to)\s*(\d+)', re.I)

def questions(pages):
    """pages: 1-based page numbers of one unit's question pages"""
    d = fz.open(PDF)
    stream = []
    for pn in pages:
        p = d[pn - 1]
        for it in page_items(p):
            k, r, t = it[:3]
            stream.append((k, t if k == 't' else crop(p, r), pn, it[3] if k == 't' else None))
    qs = collections.OrderedDict(); groups = []; cur = None; grp = None; pend = []
    mode = None
    hdr = []
    def colnames():
        cols = []                                        # cluster header cells by x centre
        for row in hdr:
            for xc, tx in row:
                for c in cols:
                    if abs(c[0] - xc) < 28: c[1].append(tx); break
                else: cols.append([xc, [tx]])
        return [(c[0], ' '.join(c[1])) for c in sorted(cols)]
    for k, t, pn, cells in stream:
        if k == 't' and mode == 'stem' and cells and len(cells) >= 2 and all(len(c[1]) <= 25 for c in cells) and not CRE.match(t) and not QRE.match(t):
            hdr.append(cells); continue
        if k == 't' and mode == 'tab' and not CRE.match(t): hdr = []; mode = 'ch'
        if k == 't' and hdr and not CRE.match(t):
            qs[cur]['stem'] += ' ' + ' '.join(' '.join(c[1] for c in r) for r in hdr); hdr = []
        if k == 't' and hdr and CRE.match(t) and len(cells) >= 2:
            names = colnames(); vals = []
            for xc, tx in cells[1:]:
                nm = min(names, key=lambda c: abs(c[0] - xc))[1]
                vals.append(nm + ' ' + tx)
            qs[cur]['ch'].append([CRE.match(cells[0][1]).group(1), ' · '.join(vals)]); mode = 'tab'; continue
        if k == 'f':
            if cur is not None and mode == 'stem' or (cur is not None and mode == 'ch' and False):
                qs[cur]['img'].append(t)
            elif grp is not None and grp['open']:
                grp['img'].append(t)
            else:
                pend.append(t)
            continue
        m = GRE.match(t)
        if m:
            grp = {'a': int(m.group(1)), 'b': int(m.group(2)), 'txt': '', 'img': [], 'open': True}; groups.append(grp)
            cur = None; mode = 'grp'; continue
        m = QRE.match(t)
        if m and (cur is None or int(m.group(1)) not in qs):
            hdr = []
            n = int(m.group(1))
            cur = n; qs[n] = {'n': n, 'stem': m.group(2), 'ch': [], 'img': pend, 'grp': None}; pend = []; mode = 'stem'
            if grp is not None and grp['a'] <= n <= grp['b']:
                qs[n]['grp'] = grp; grp['open'] = False
            continue
        m = CRE.match(t)
        if m and cur is not None:
            qs[cur]['ch'].append([m.group(1), m.group(2)]); mode = 'ch'; continue
        if mode == 'grp': grp['txt'] += ' ' + t
        elif mode == 'stem': qs[cur]['stem'] += ' ' + t
        elif mode == 'ch': qs[cur]['ch'][-1][1] += ' ' + t
    return list(qs.values())

def answers(pages):
    d = fz.open(PDF)
    txt = []
    for pn in pages:
        p = d[pn - 1]
        for it in page_items(p):
            if it[0] == 't' and it[2] != 'ANSWERS': txt.append(it[2])
    A = {}; cur = None
    for t in txt:
        m = re.match(r'^(\d{1,3})\.\s+([A-J])\)\s*(.*)', t)
        if m and int(m.group(1)) not in A:
            cur = int(m.group(1)); A[cur] = [m.group(2), m.group(3)]; continue
        if cur is not None: A[cur][1] += ' ' + t
    return A

def fix(s):
    s = re.sub(r'(\w)- (\w)', r'\1\2', s)               # hyphenation across lines
    return re.sub(r'\s+', ' ', s).replace('ﬁ', 'fi').replace('ﬂ', 'fl').strip()
