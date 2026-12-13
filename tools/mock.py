"""RA60 MOCK: questions (elements < KEYSTART) and keys (after) are in 26 parallel sections (H4 + H1 pair).
Keys are paired with questions by section order and question order."""
import re, qp
L = 'CVS RA60 MOCK'
D = qp.DOC[L]['st']
KEYSTART = 824
B = [i for i in range(len(D) - 1) if D[i]['g'] == 'H4' and D[i + 1]['g'] == 'H1']
QS = [b for b in B if b < KEYSTART]
KS = [b for b in B if b > KEYSTART]
PATS = [
    r'^(?:\d+\s*[\.\)]\s*)?(?:correct\s*answer|answer|เฉลย)\s*:?\s*([A-E])\b',
    r'—\s*Answer:\s*([A-E])\b',
    r'^ข้อ\s*\d+\s*→\s*([A-E])\b',
    r'^Question\s*\d+\s*—\s*([A-E])\b',
    r'^\d+\s*\.\s*([A-E])(?:[\.\s]|$)',
]


def keys(j):
    a = KS[j] + 2
    b = KS[j + 1] if j + 1 < len(KS) else len(D)
    out = []
    for i in range(a, b):
        e = D[i]; t = qp.text(e)
        k = None
        for p in PATS:
            m = re.search(p, t, re.I if 'answer' in p else 0)
            if m:
                k = m.group(1).upper(); break
        sp = [f for x, f in e['s'] if x.strip()]
        if not k and (qp.frac(e, 'B') > 0.3 or (sp and 'B' in sp[0])):
            m = re.match(r'^([A-Ea-e])\s*[\.\)](?:\s|$)', t)
            if m:
                k = m.group(1).upper()
        if k:
            out.append({'k': k, 'at': i, 'ex': [t]})
        elif out:
            out[-1]['ex'].append(t)
    return out


if __name__ == '__main__':
    for j in range(len(KS)):
        ks = keys(j)
        print(j, qp.text(D[QS[j] + 1])[:28], len(ks), ''.join(k['k'] for k in ks))


LET = re.compile(r'^\s*\(?([A-Ea-e])\s*[\.\)]\s*(.*)$', re.S)


def _packed(t):
    """split 'A. xB. y...' (or trailing '...?A) 5') -> (prefix, [choices]) or None"""
    m = re.search(r'(?:^|(?<=[\?\:\.\s]))A\s*[\.\)]\s*', t)
    if not m:
        return None
    pk = qp.split_packed(t[m.start():])
    if not pk:
        return None
    return t[:m.start()].strip(), [c for L, c in pk]


def questions(j):
    a = QS[j] + 2
    b = QS[j + 1] if j + 1 < len(QS) else KEYSTART
    qs, cur = [], None
    for i in range(a, b):
        e = D[i]; t = qp.text(e); im = list(e['i'])
        if not t:
            if im:
                (cur['img'] if cur else []).extend(im)
            continue
        t = re.sub(r'^Question\s*\d+\s*', '', t)
        m1 = re.match(r'^(.*[\?\:])\s*A\s*\)\s*(\S.{0,40})$', t)
        if m1 and (cur is None or len(cur['ch']) >= 2):
            cur = {'stem': re.sub(r'^\d+\s*\.\s*', '', m1.group(1)), 'ch': [m1.group(2)], 'img': im, 'at': i}
            qs.append(cur); continue
        pk = _packed(t)
        lm = LET.match(t)
        nxt = 'ABCDE'[len(cur['ch'])] if cur and len(cur['ch']) < 5 else None
        if pk and cur and not cur['ch'] and not pk[0]:
            cur['ch'] = pk[1]; cur['img'] += im; continue
        if lm and cur and nxt and lm.group(1).upper() == nxt:
            cur['ch'].append(lm.group(2).strip()); cur['img'] += im
            if len(cur['ch']) == 4 and len(lm.group(2)) < 30:
                # 'D) RL E) D5W'
                mm = re.match(r'^(.*?)\s+E\s*[\.\)]\s*(.+)$', cur['ch'][-1])
                if mm:
                    cur['ch'][-1] = mm.group(1); cur['ch'].append(mm.group(2))
            continue
        bold = qp.frac(e, 'B') > 0.5
        new = cur is None or len(cur['ch']) >= 5 or (len(cur['ch']) >= 2 and (e['g'] != 'LI' or bold or re.match(r'^\d+\s*\.', t)))
        if cur and not cur['ch'] and not new:
            pass
        if new:
            stem = re.sub(r'^\d+\s*\.\s*', '', t)
            ch = []
            if pk and pk[0]:
                stem = re.sub(r'^\d+\s*\.\s*', '', pk[0]); ch = pk[1]
            cur = {'stem': stem, 'ch': ch, 'img': im, 'at': i}
            qs.append(cur); continue
        if not cur['ch'] and e['g'] != 'LI':
            if pk:
                cur['stem'] += '\n' + pk[0]; cur['ch'] = pk[1]
            else:
                cur['stem'] += '\n' + t
            cur['img'] += im; continue
        cur['ch'].append(t); cur['img'] += im
    return qs


# per-section choice of question parser: 'qp:<mode>' = generic parser, 'm' = questions() above
PARSER = {2: 'qp:bold', 3: 'qp:bold', 10: 'qp:bold', 11: 'qp:num', 14: 'qp:num', 17: 'qp:num', 18: 'qp:bold', 22: 'qp:bold'}


def qlist(j):
    how = PARSER.get(j, 'm')
    if how == 'm':
        return questions(j)
    a = QS[j] + 2
    b = QS[j + 1] if j + 1 < len(QS) else KEYSTART
    out = []
    for q in qp.parse_range(L, a, b, how[3:], None, auto_sec=False):
        out.append({'stem': q['stem'], 'ch': [c['t'] for c in q['ch']], 'img': q['img'], 'at': q['at']})
    return out


if __name__ == '__main__':
    for j in range(26):
        q = qlist(j); k = keys(j)
        flag = '' if len(q) == len(k) and all(len(x['ch']) in (4, 5) for x in q) else '  <<<'
        print(j, len(q), len(k), [len(x['ch']) for x in q], flag)


def _t(i):
    return qp.text(D[i])


MANUAL = {
    11: [([315], range(316, 321)), (range(321, 327), range(327, 332)), ([332], [333, 334, 335, 336, 338, 337, 339]),
         ([340], range(341, 346)), ([346], range(347, 352))],
    9: [([251, 252], range(253, 258)), ([258], range(259, 262)), ([262], range(263, 268)), ([268], range(269, 274)),
        ([274], range(275, 280)), ([280], range(281, 286))],
}
L4KEY = 'BCDABAEDE'   # handwritten key image (img 19) in the key part
L4NOTE = ['Elastic artery ✗ — arteriole = highest resistance; capillary = lowest velocity (exchange site)',
          'MABP = DBP + ⅓PP = 80 + ⅓(120−80) ≈ 93',
          'Aging: ↓compliance, ↓elasticity → ↑PP (↑SBP, ↓DBP) จึงไม่ใช่ ↓PP',
          'R ∝ ηL/r⁴ ; 2r, ½η → Q เพิ่ม 16 × ½ = 8 เท่า',
          'albumin รั่วทางปัสสาวะ → plasma oncotic pressure ลด',
          'Myxedema: สร้าง glycoprotein ใน ECM มากขึ้น → interstitial oncotic pressure ↑ ดึงน้ำไว้',
          'Fibrinogen เป็น large plasma protein ผ่าน endothelium ไม่ได้',
          'Histamine → vasodilation',
          'Lymph กลับเข้า circulation ที่ subclavian vein ไม่ใช่ IVC']


def build():
    """-> list of (section label, [question dicts {stem, ch, img, key, ex, at}])"""
    out = []
    for j in range(len(QS)):
        sec = _t(QS[j] + 1).strip()
        tag = _t(QS[j]).strip()
        if tag.startswith('L') and tag[1:].isdigit():
            sec = f'L{tag[1:]} {sec}'
        elif tag.startswith('Lab'):
            sec = f'{tag} {sec}'
        else:
            sec = 'E-learning Lab ECG'
        if j in MANUAL:
            qs = []
            for st, ch in MANUAL[j]:
                im = sum((list(D[i]['i']) for i in list(st) + list(ch)), [])
                qs.append({'stem': '\n'.join(_t(i) for i in st if _t(i)), 'ch': [_t(i) for i in ch], 'img': im, 'at': st[0]})
        else:
            qs = qlist(j)
        ks = keys(j)
        if j == 11:
            q3 = qs[2]; q3['ch'] = q3['ch'][:5]; q3['stem'] += '\n(ตัวเลือก E: ภาพ PV loop — Normal เทียบกับ Patient with this condition)'
        if j == 24:
            q1 = qs[0]; st = q1['stem'].split('\n')
            q1['stem'] = '\n'.join(st[:-1]); q1['ch'] = [st[-1]] + q1['ch'][:4]
        if j == 3:
            ks = [{'k': k, 'ex': [n], 'at': 867} for k, n in zip(L4KEY, L4NOTE)]
        if j == 15:
            qs = qs[:4]                       # q5 = label the chambers (SAQ)
        if j == 18:                           # q1 is a table: type / output / presentation / treatment
            rows = []
            for i in range(564, 589, 5):
                rows.append(' / '.join(_t(x) for x in range(i + 1, i + 5)))
            qs.insert(0, {'stem': 'Which of the following is incorrect? (Type of shock / Output / Presentation / Treatment)',
                          'ch': rows, 'img': [], 'at': 559})
        if j == 20:
            ks = ks[:5]                       # key 6 has no question in the question part
        if j == 21:
            ks = ks[:4] + ks[5:]              # key 5 (AV valve leaflets) has no question
        assert len(qs) == len(ks), (j, len(qs), len(ks))
        for q, k in zip(qs, ks):
            q['key'] = k['k']
            kt = re.sub(r'^(?:.*?(?:answer|เฉลย)\s*:?\s*)?(?:\d+\s*\.\s*|ข้อ\s*\d+\s*→\s*|Question\s*\d+\s*—\s*)?[A-Ea-e]\s*[\.\)]\s*', '', k['ex'][0], flags=re.I)
            norm = lambda x: re.sub(r'[\W_]+', '', x.lower().replace('✅', ''))
            hit = [i for i, c in enumerate(q['ch']) if norm(c) and norm(c) == norm(kt)]
            if len(hit) == 1 and 'ABCDEF'[hit[0]] != q['key']:
                q['keyfix'] = f"เอกสารเฉลยเขียน {q['key']} แต่ข้อความตรงกับตัวเลือก {'ABCDEF'[hit[0]]}"
                q['key'] = 'ABCDEF'[hit[0]]
            ex = [x for x in k['ex'] if x and not re.fullmatch(r'(?:Short )?explanation\s*:?', x, re.I)]
            if ex:
                ex[0] = re.sub(r'^.*?(?:correct\s*answer|answer|เฉลย)\s*:?\s*[A-E]\b[\.\)]?\s*', '', ex[0], flags=re.I) if re.search(r'answer|เฉลย', ex[0][:40], re.I) else ex[0]
                ex[0] = re.sub(r'^(?:\d+\s*\.\s*|ข้อ\s*\d+\s*→\s*|Question\s*\d+\s*—\s*)?[A-Ea-e](?:\s*[\.\)]\s*|\s+|$)', '', ex[0])
                ex[0] = re.sub(r'^\d+\s*\.\s*(?=\S)', '', ex[0])
            q['ex'] = [re.sub(r'^(?:Short )?explanation\s*:\s*', '', x, flags=re.I) for x in ex]
        out.append((sec, qs))
    return out
