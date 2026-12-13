"""CVS 2021 (RA56 recall): gdoc is one flat list (stem LI + choice LIs). Stems/choices/keys come from the
red-marked PDF key (tools/key2021.py); the gdoc stream supplies clean choice text, section (CLO) headings and images."""
import os, re, difflib, qp, key2021
L = 'CVS 2021 rearranged'
PDF = os.path.join(qp.ROOT, 'data-src', 'pdf', 'cvs', 'key2021_rearranged.pdf')


def norm(t):
    return re.sub(r'\W+', '', t.lower())


def build():
    K = key2021.parse(PDF)
    st = qp.DOC[L]['st']
    items = []   # (kind, text, imgs, idx)
    sec = ''
    for i, e in enumerate(st[19:], 19):
        t = qp.text(e)
        if e['g'] == 'P' and t and qp.frac(e, 'B') > 0.9:
            items.append(('sec', t, [], i)); continue
        if e['g'] == 'LI' or (e['g'] == 'P' and t):
            items.append(('li', t, list(e['i']), i))
        elif e['i']:
            items.append(('img', '', list(e['i']), i))
    lis = [j for j, it in enumerate(items) if it[0] == 'li']
    # locate each PDF stem in the gdoc stream (monotonic)
    loc = {}
    p = 0
    for n in sorted(K):
        best, bj = 0, None
        for j in lis:
            if j < p or j > p + 40:
                continue
            r = difflib.SequenceMatcher(None, norm(items[j][1])[:150], norm(K[n]['stem'])[:150]).ratio()
            if r > best:
                best, bj = r, j
        if best > 0.6:
            loc[bj] = n; p = bj + 1
    # segment: a stem is a located LI; unlocated LIs right after a full choice block may be extra questions
    out = []
    cur = None
    for j, it in enumerate(items):
        kind, t, im, at = it
        if kind == 'sec':
            sec = t; continue
        if j in loc:
            cur = {'n': loc[j], 'stem': t, 'ch': [], 'img': list(im), 'sec': sec, 'at': at}
            out.append(cur); continue
        if cur is None:
            continue
        if kind == 'img':
            cur['img'] += im; continue
        cur['ch'].append(t); cur['img'] += im
    for q in out:
        k = K[q['n']]
        q['pstem'] = k['stem'].strip(); q['key'] = None; q['ex'] = []; q['extra'] = []
        ch = q['ch']
        # choices beyond the PDF choice count belong to a question missing from the PDF
        if len(ch) > len(k['choices']) + 1 and len(k['choices']) >= 2:
            q['extra'] = ch[len(k['choices']):]; q['ch'] = ch = ch[:len(k['choices'])]
        for (L_, pt, red) in k['choices']:
            if not red:
                continue
            hit = [i for i, g in enumerate(ch) if norm(g) and norm(pt).startswith(norm(g))]
            if hit:
                i = max(hit, key=lambda i: len(norm(ch[i])))
                q['key'] = (q['key'] or '') + 'ABCDEF'[i]
                extra = pt.strip(); acc = ''; cut = 0
                for c_i, c in enumerate(extra):
                    acc += c
                    if norm(acc) == norm(ch[i]):
                        cut = c_i + 1
                rest = extra[cut:].strip(' -:()') if cut else ''
                if rest:
                    q['ex'].append(rest)
            else:
                q['key'] = (q['key'] or '') + '?'
    return out, K, loc

if __name__ == '__main__':
    out, K, loc = build()
    print(len(out), 'located of', len(K), 'missing', sorted(set(K) - set(loc.values())))
    for q in out:
        flag = '' if q['key'] and '?' not in q['key'] and len(q['ch']) == len(K[q['n']]['choices']) else ' <<<'
        print(q['n'], q['key'], len(q['ch']), len(K[q['n']]['choices']), q['img'], q['sec'][:12], q['stem'][:45], '|', q['ex'][:1], q['extra'][:2], flag)
