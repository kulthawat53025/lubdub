"""Generic question parser for the Google-Doc extracts in data-src/raw/lubdub_raw1.json.

Each doc is a stream of elements {g: P|LI|H1..H4, c: ''|title|sub, lt: OL|UL|'', s: [[text, flags]], i: [img idx]}
flags: H highlight, C colour, B bold, U underline.  parse_range() turns a slice of that stream into
question dicts {n, stem, ch: [{t, H, B, C, note}], key, keysrc, ex: [..], img: [..], sec}.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = json.load(open(os.path.join(ROOT, 'data-src', 'raw', 'lubdub_raw1.json')))
DOC = {v['label']: v for v in RAW.values()}

QNUM = re.compile(r'^\s*(?:ข้อ\s*)?(\d{1,3})\s*[\.\)]\s*(\S.*)$', re.S)
CHL = re.compile(r'^\s*\(?([A-Ea-e])\s*[\.\)]\s*(.*)$', re.S)
KEYTXT = re.compile(r'(?:correct\s*answer|answer|ans\.?|เฉลย|คำตอบ)\s*[:：\-–—]?\s*\(?\s*([A-Ea-e])(?![A-Za-z])', re.I)


def text(e):
    return re.sub(r'[ \t ]+', ' ', ''.join(t for t, f in e['s'])).strip()


def frac(e, fl):
    tot = sum(len(t.strip()) for t, f in e['s']) or 1
    return sum(len(t.strip()) for t, f in e['s'] if fl in f) / tot


def flagged_part(e, fl):
    """text covered by flag fl and the rest (for 'bold answer + plain note' choices)"""
    a = ''.join(t for t, f in e['s'] if fl in f).strip()
    b = ''.join(t for t, f in e['s'] if fl not in f).strip()
    return a, b


def starts_with_flag(c, fl):
    e = c.get('e')
    if e is None:
        return c.get(fl, 0) > 0.5
    sp = [(s, f) for s, f in e['s'] if s.strip()]
    if not sp:
        return False
    s0 = sp[0][0].strip()
    if CHL.match(s0) and len(s0) <= 3 and len(sp) > 1:   # 'A. ' prefix span
        sp = sp[1:]
    return fl in sp[0][1] and (fl != 'B' or frac(e, 'B') < 0.999 or True)


def split_packed(t):
    """'A. xxxB. yyyC. zzz' -> [('A','xxx'),...] or None"""
    m = CHL.match(t)
    if not m or m.group(1).upper() != 'A':
        return None
    rest = m.group(2)
    out = [['A', '']]
    pos = 0
    for L in 'BCDEF':
        ms = [m for m in (re.search(r'(?:(?<=[^A-Za-z])|^)' + L + r'\s*[\.\)]\s*', rest[pos:]), re.search(L + r'[\.\)]\s*(?=[A-Z0-9↑↓])', rest[pos:])) if m]
        mm = min(ms, key=lambda m: m.start()) if ms else None
        if not mm:
            break
        out[-1][1] += rest[pos:pos + mm.start()]
        out.append([L, ''])
        pos += mm.end()
    out[-1][1] += rest[pos:]
    if len(out) < 3:
        return None
    return [(L, c.strip()) for L, c in out]


NOTE_PAREN = re.compile(r'\s*\(([^()]*[ก-๙a-z][^()]*)\)\s*$')


def strip_note(t):
    """'Glycogen (ischemia)' -> ('Glycogen', 'ischemia'); keeps '(AV) node', '(ANP)'"""
    m = NOTE_PAREN.search(t)
    if m and m.start() > 0 and (re.search(r'[ก-๙]', m.group(1)) or ' ' in m.group(1).strip() or m.group(1).islower()):
        return t[:m.start()].strip(), m.group(1).strip()
    return t, ''


IMGHINT = re.compile(r'(shown|below|figure|picture|image|arrow|ECG|EKG|รูป|ภาพ|graph|กราฟ|X-?ray|CXR|CT\b|histolog|slide|tracing|loop|this (?:patient|disease|condition|lesion))', re.I)


def parse_range(label, a=0, b=None, stem_mode='num', keyflag=None, sec_of=None, choices_li=True, auto_sec=True):
    """stem_mode: 'num' = numbered lines are stems; 'bold' = fully bold lines (LI/P) are stems too.
    keyflag: 'H' / 'B' / 'C' / None  (inline answer mark on one choice)."""
    st = DOC[label]['st'][a:b]
    qs, cur, pend = [], None, []
    sec = ''
    for k, e in enumerate(st):
        t = text(e)
        im = list(e['i'])
        if sec_of:
            s2 = sec_of(a + k, e, t)
            if s2 is not None:
                sec = s2; cur = None
                continue
        if t and (e['g'] in ('H1', 'H2', 'H3', 'H4') or e['c'] in ('title', 'sub') or (e['g'] == 'P' and frac(e, 'B') > 0.95 and len(t) < 90
                  and not QNUM.match(t) and not CHL.match(t) and not KEYTXT.search(t))) \
                and not (cur is not None and (cur.get('saq') and not cur['ex'] or not cur['ch'])) and auto_sec:
            sec = t; cur = None
            continue
        if not t:
            if im:
                if cur is not None and not cur['ch']:
                    cur['img'] += im
                else:
                    pend += im
            continue
        mq = QNUM.match(t)
        is_stem = False
        if mq and not CHL.match(t) and len(mq.group(2)) > 6 and not KEYTXT.match(mq.group(2)):
            is_stem = True
            if cur is not None and cur['ch'] == [] and stem_mode == 'num' and e['g'] == 'LI':
                is_stem = False
            if cur is not None and cur['ch'] == [] and int(mq.group(1)) < cur['n']:
                is_stem = False
        if stem_mode == 'bold' and not is_stem and frac(e, 'B') > 0.85 and len(t) > 12 and not CHL.match(t) \
                and not KEYTXT.search(t) and (cur is None or cur['ch']):
            is_stem = True; mq = None
        if is_stem:
            cur = {'n': int(mq.group(1)) if mq else len(qs) + 1, 'stem': (mq.group(2) if mq else t).strip(), 'ch': [], 'key': None,
                   'keysrc': '', 'ex': [], 'img': [], 'sec': sec, 'at': a + k, 'multi': ''}
            if pend:
                if IMGHINT.search(cur['stem']) or not qs:
                    cur['img'] += pend
                else:
                    qs[-1]['img'] += pend
                pend = []
            cur['img'] += im
            if re.search(r'\[?SAQ\]?|short answer', cur['stem'], re.I):
                cur['saq'] = True
            qs.append(cur)
            continue
        if cur is None:
            continue
        if cur.get('await') and cur['ch']:
            cur['await'] = False
            cm2 = CHL.match(t)
            if cm2 and not cur['key']:
                cur['key'] = cm2.group(1).upper(); cur['keysrc'] = 'text'
            elif not cur['key']:
                cur['keytext'] = t; cur['keysrc'] = 'text'
            cur['img'] += im
            continue
        if cur['ch'] and re.match(r'^\s*(?:correct\s*answer|answer|ans\.?|เฉลย|คำตอบ)\s*[:：]?\s*$', t, re.I):
            cur['await'] = True; cur['keysrc'] = 'text'
            continue
        km2 = re.match(r'^\s*(?:correct\s*answer|answer|เฉลย)\s*[:：]\s*(.+)$', t, re.I)
        if km2 and cur['ch'] and not KEYTXT.search(t) and not cur['key']:
            cur['keytext'] = km2.group(1).strip(); cur['keysrc'] = 'text'
            continue
        km = KEYTXT.search(t)
        if km and cur['ch'] and len(t) < 600 and (km.start() < 25 or 'correct' in t.lower()):
            if not cur['key'] or cur['keysrc'] != 'text':
                cur['key'] = km.group(1).upper(); cur['keysrc'] = 'text'
            rest = re.sub(r'^[\s\.:\-–—)]*', '', t[km.end():]).strip(' ✅')
            rest = re.sub(r'^[A-E]?\s*[\.\)]?\s*', '', rest) if False else rest
            if rest:
                cur['ex'].append(rest)
            cur['img'] += im
            continue
        if cur.get('saq'):
            cur['ex'].append(t); cur['img'] += im
            continue
        if cur['ch'] and not cur['ex'] and not CHL.match(t) and e['g'] != 'LI' and re.search(r'[?:]\s*$', t) and not cur['key']:
            cur['stem'] += '\n' + '\n'.join('• ' + c['t'] for c in cur['ch']) + '\n' + t
            cur['ch'] = []; cur['img'] += im
            continue
        if cur['ex'] and cur['keysrc'] == 'text':
            cur['ex'].append(t); cur['img'] += im
            continue
        pk = split_packed(t)
        if pk and len(cur['ch']) == 0:
            for L, c in pk:
                cur['ch'].append({'t': c, 'H': 0, 'B': 0, 'C': 0, 'raw': c})
            cur['img'] += im
            continue
        cm = CHL.match(t)
        lettered = cm and cm.group(1).upper() == 'ABCDEF'[len(cur['ch'])] if len(cur['ch']) < 6 else False
        if lettered or (choices_li and e['g'] == 'LI' and len(cur['ch']) < 10):
            c = cm.group(2).strip() if lettered else t
            item = {'t': c, 'H': frac(e, 'H'), 'B': frac(e, 'B'), 'C': frac(e, 'C'), 'raw': c, 'e': e}
            cur['ch'].append(item)
            cur['img'] += im
            continue
        if not cur['ch']:
            cur['stem'] += '\n' + t
            cur['img'] += im
            continue
        cur['ex'].append(t)
        cur['img'] += im
    if pend and qs:
        qs[-1]['img'] += pend
    for q in qs:
        if len(q['ch']) > 6:
            k = len(q['ch']) - 5
            q['stem'] += '\n' + '\n'.join('• ' + c['t'] for c in q['ch'][:k])
            q['ch'] = q['ch'][k:]
    for q in qs:
        if q['key'] or len(q['ch']) < 2 or not keyflag:
            continue
        on = [i for i, c in enumerate(q['ch']) if starts_with_flag(c, keyflag)]
        if len(on) == 1:
            q['key'] = 'ABCDEF'[on[0]]; q['keysrc'] = keyflag
        elif len(on) > 1:
            strong = [i for i in on if q['ch'][i][keyflag] > 0.9]
            if len(strong) == 1:
                q['key'] = 'ABCDEF'[strong[0]]; q['keysrc'] = keyflag
            else:
                q['multi'] = ''.join('ABCDEF'[i] for i in on)
    return qs


def clean_choices(q, keyflag=None):
    """split senior notes off choices -> (opts, notes)"""
    opts, notes = [], []
    ki = 'ABCDEF'.index(q['key']) if q.get('key') and q['key'] in 'ABCDEF' else -1
    for i, c in enumerate(q['ch']):
        t = c['t']; e = c.get('e'); note = ''
        if e is not None and keyflag and i == ki and 0.2 < c[keyflag] < 0.97:
            a, rest = flagged_part(e, keyflag)
            am = CHL.match(a)
            if am and am.group(1).upper() == 'ABCDEF'[i]:
                a = am.group(2).strip()
            if a and re.sub(r'\W', '', t).startswith(re.sub(r'\W', '', a)):
                t, note = a, rest.strip().strip('()').strip()
        if not note and e is not None and keyflag != 'C' and 0 < c['C'] < 1:
            main = ''.join(s for s, f in e['s'] if 'C' not in f).strip()
            col = ''.join(s for s, f in e['s'] if 'C' in f).strip()
            mm = CHL.match(main)
            if mm and q['ch'] and len(main) - len(mm.group(2)) <= 4:
                main = mm.group(2).strip()
            if main:
                t, note = main, col.lstrip('→ ').strip()
        if not note:
            t, note = strip_note(t)
        if note:
            notes.append(('✔ ' if i == ki else '') + t + ' — ' + note)
        opts.append(t.strip())
    return opts, notes
