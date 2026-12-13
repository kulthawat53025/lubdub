import json, os, re, sys
R = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'raw', 'lubdub_raw1.json')))
LAB = {v['label']: v for v in R.values()}

QRE = re.compile(r'^\s*(?:ข้อ\s*)?(\d{1,3})\s*[\.\)]\s*(.*)$', re.S)
CRE = re.compile(r'^\s*\(?([A-Ea-e])\s*[\.\)]\s*(.+)$', re.S)
ANS = re.compile(r'(?:correct\s*answer|answer|ans|key|เฉลย|คำตอบ)\s*[:：\-–—]?\s*\(?([A-Ea-e])\b(?:[\.\)]|\s|$)', re.I)
PACK = re.compile(r'(?:(?<=\S)|^)\s*([B-E])\s*[\.\)]\s+')
IMGHINT = re.compile(r'(shown|below|figure|picture|image|arrow|ECG|EKG|รูป|ภาพ|graph|กราฟ|X-?ray|CT|histolog|slide|tracing|loop)', re.I)

def txt(e):
    return re.sub(r'[ \t ]+', ' ', ''.join(t for t, f in e['s'])).strip()

def flagfrac(e, fl):
    tot = sum(len(t.strip()) for t, f in e['s']) or 1
    return sum(len(t.strip()) for t, f in e['s'] if fl in f) / tot

def split_packed(t):
    # "A. xxxB. yyyC. zzz" -> list
    parts = re.split(r'(?:(?<=[^\sA-Za-z])|(?<=\s)|(?<=[a-z\)\]\.]))([B-E])\s*[\.\)]\s', t)
    if len(parts) < 5:
        return None
    m = CRE.match(parts[0])
    if not m:
        return None
    out = [(m.group(1).upper(), m.group(2).strip())]
    for i in range(1, len(parts) - 1, 2):
        out.append((parts[i], parts[i + 1].strip()))
    if [x[0] for x in out] != list('ABCDE')[:len(out)]:
        return None
    return out

def parse(label, start=0, end=None, sec_from=('H1', 'H2', 'H3', 'H4')):
    v = LAB[label]
    st = v['st'][start:end]
    qs = []
    sec = ''
    grp = ''
    cur = None
    pend_img = []
    for e in st:
        t = txt(e)
        g = e['g']
        im = e['i']
        if im and not t:
            if cur and not IMGHINT.search(cur['stem']) and cur['ch']:
                pend_img += im
            elif cur and (not cur['ch']):
                cur['img'] += im
            else:
                pend_img += im
            continue
        if not t:
            continue
        m = QRE.match(t)
        is_q = bool(m) and g != 'LI' and len(m.group(2)) > 8 and not CRE.match(t)
        if is_q and cur and len(cur['ch']) < 2 and int(m.group(1)) <= cur['n'] and not cur['ex']:
            is_q = False
        if is_q:
            # attach pending images: to new q if its stem hints an image, else previous
            cur = {'grp': grp, 'sec': sec, 'n': int(m.group(1)), 'stem': m.group(2).strip(), 'ch': [], 'img': [], 'ex': [], 'key': None, 'keysrc': ''}
            if pend_img:
                if IMGHINT.search(cur['stem']) or not qs:
                    cur['img'] += pend_img
                else:
                    qs[-1]['img'] += pend_img
                pend_img = []
            cur['img'] += im
            qs.append(cur)
            continue
        if (g in sec_from or e['c'] in ('sub', 'title')) and not (cur and not cur['ch']):
            grp = t; sec = ''
            cur = None
            continue
        if g == 'P' and flagfrac(e, 'B') > 0.95 and len(t) < 90 and not t[0].isdigit() and not CRE.match(t) and (not cur or cur['ch']) and not ANS.search(t):
            sec = t; cur = None
            continue
        if cur is None:
            continue
        am = ANS.search(t)
        if am and cur['ch'] and len(t) < 400:
            cur['key'] = am.group(1).upper(); cur['keysrc'] = 'text'
            rest = t[am.end():].strip()
            if rest:
                cur['ex'].append(t)
            continue
        if not cur['ex']:
            pk = split_packed(t) if g != 'LI' else None
            if pk:
                for L, c in pk:
                    cur['ch'].append({'t': c, 'L': L, 'H': 0, 'B': 0, 'C': 0})
                continue
            cm = CRE.match(t)
            if g == 'LI' or (cm and g in ('P', 'H3', 'H4')):
                c = cm.group(2).strip() if (cm and g != 'LI') else t
                if g == 'LI' and cm and len(cur['ch']) < 5 and cm.group(1).upper() == 'ABCDE'[len(cur['ch'])]:
                    c = cm.group(2).strip()
                if len(cur['ch']) < 6:
                    cur['ch'].append({'t': c, 'H': flagfrac(e, 'H'), 'B': flagfrac(e, 'B'), 'C': flagfrac(e, 'C'), 'img': im})
                    continue
            if not cur['ch']:
                cur['stem'] += '\n' + t
                cur['img'] += im
                continue
        cur['ex'].append(t)
        cur['img'] += im
    # decide inline keys
    for q in qs:
        if q['key'] or len(q['ch']) < 2:
            continue
        for fl in ('H', 'C', 'B'):
            on = [i for i, c in enumerate(q['ch']) if c[fl] > 0.5]
            if len(on) == 1:
                q['key'] = 'ABCDEF'[on[0]]; q['keysrc'] = fl
                break
    return qs

def summary(label, **kw):
    qs = parse(label, **kw)
    import collections
    nch = collections.Counter(len(q['ch']) for q in qs)
    keyd = collections.Counter(q['keysrc'] or '-' for q in qs)
    print(f"{label}: {len(qs)} qs, choices {dict(nch)}, key {dict(keyd)}, imgs {sum(len(q['img']) for q in qs)}")
    return qs

if __name__ == '__main__':
    for l in sys.argv[1:]:
        summary(l)
