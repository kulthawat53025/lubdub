"""Build the CVS (RAID209) question sets for LubDub.

Output: src/data/cvs.json  (list of sets in the neurosob s2data format)
        site/img/<setid>.js (images, neurosob __IMG format)

MCQ row: [n, stem, opts, key, keytext, explanation, topic, shared, hasimg, '', unconfirmed]
  unconfirmed = 1 when the key is by the site maker (shown as "เฉลยโดยผู้ทำเว็บ ยังไม่ยืนยัน").
Lab/flashcard row: [n, [prompt lines], [answer lines], unconfirmed]
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import qp, secs, mock, cvs2021, cvs_ra60_exam

ROOT = qp.ROOT
LET = 'ABCDEFGHIJ'
UNC = 'เฉลยโดยผู้ทำเว็บ ยังไม่ยืนยัน'


def norm(t):
    return re.sub(r'[\W_]+', '', (t or '').lower())


class Set:
    def __init__(self, sid, name, short, cohort, kind='mcq', typ='past'):
        self.id, self.name, self.short, self.cohort, self.k, self.typ = sid, name, short, cohort, kind, typ
        self.qs = []
        self.img = {}      # n -> [(doc label, img idx)]

    def add(self, stem, opts, key, ex='', topic='', shared='', imgs=(), doc=None, unc=0, kt=''):
        n = len(self.qs) + 1
        zw = lambda t: re.sub(r'[\u200b\u200c\u200d\ufeff]', '', t or '')
        stem = zw(stem); opts = [zw(o) for o in opts]
        while opts and not re.search(r'[^\W_]', opts[-1]) and (not key or LET.index(key) < len(opts) - 1):
            opts = opts[:-1]
        if isinstance(ex, list):
            ex = [re.sub(r'^\s*Explanation\s*:\s*', '', zw(x)) for x in ex]
            if key and key in LET and LET.index(key) < len(opts):
                ex = [x for x in ex if norm(x) != norm(opts[LET.index(key)])]
        ex = '\n'.join(x for x in ex if x) if isinstance(ex, list) else (ex or '')
        if unc and UNC not in ex:
            ex = ('⚠️ ' + UNC + '\n' + ex).strip()
        self.qs.append([n, stem.strip(), [o.strip() for o in opts], key or '', kt, ex.strip(), topic, shared, 1 if imgs else 0, '', 1 if unc else 0])
        if imgs:
            self.img[n] = [(doc, i) for i in imgs]
        return n

    def card(self, prompt, answer, imgs=(), doc=None, unc=0):
        n = len(self.qs) + 1
        self.qs.append([n, prompt, answer, 1 if unc else 0])
        if imgs:
            self.img[n] = [(doc, i) for i in imgs]
        return n

    def out(self):
        return {'id': self.id, 'name': self.name, 'short': self.short, 'blk': 'cvs', 'co': self.cohort, 'typ': self.typ,
                'k': self.k, 's2': True, 'qs': self.qs}


def write_imgs(s):
    if not s.img:
        return
    P, idx, m = [], {}, {}
    for n, L in s.img.items():
        for doc, i in L:
            if (doc, i) not in idx:
                idx[(doc, i)] = len(P); P.append(qp.DOC[doc]['imgs'][i])
            m.setdefault(str(n), []).append(idx[(doc, i)])
    os.makedirs(os.path.join(ROOT, 'site', 'img'), exist_ok=True)
    with open(os.path.join(ROOT, 'site', 'img', s.id + '.js'), 'w') as f:
        f.write('(window.__IMG=window.__IMG||{})[%s]=%s' % (json.dumps(s.id), json.dumps({'p': P, 'm': m}, separators=(',', ':'))))


# ---------------------------------------------------------------- helpers for qp questions
def explain(q, keyflag):
    opts, notes = qp.clean_choices(q, keyflag)
    ex = []
    if q.get('ex'):
        ex += q['ex']
    if notes:
        ex += notes
    return opts, ex


def map_keytext(q, opts):
    kt = q.get('keytext')
    if not kt or q.get('key'):
        return
    m = re.match(r'^\s*\(?([A-Ea-e])\s*[\.\)]\s*(.*)$', kt)
    if m and m.group(1).upper() in LET[:len(opts)]:
        q['key'] = m.group(1).upper(); return
    hit = [i for i, o in enumerate(opts) if norm(o) and norm(kt) == norm(o)] or \
        [i for i, o in enumerate(opts) if norm(o) and (norm(kt) in norm(o) or norm(o) in norm(kt))]
    if len(hit) == 1:
        q['key'] = LET[hit[0]]


def ans_in_stem(q):
    m = re.search(r'\s*\(Ans\.?\s*([A-E])\)\s*', q['stem'])
    if m:
        q['stem'] = (q['stem'][:m.start()] + ' ' + q['stem'][m.end():]).strip()
        if not q.get('key'):
            q['key'] = m.group(1); q['keysrc'] = 'stem'


def clean_stem(t):
    t = re.sub(r'^(?:Refined Question:\s*\n?)', '', t)
    t = re.sub(r'\n\s*Choices:\s*$', '', t)
    t = re.sub(r'\n\s*Choices:\s*\n', '\n', t)
    return t.strip()


# per-question overrides: (doc label, element index of the stem) -> dict
#   key / opts / stem / ex (prepended) / unc / drop / imgs
OV = {
    # ---- RA59 KEY bank
    ('CVS RA59 KEY bank', 872): {'opts': ['PV loop A', 'PV loop B', 'PV loop C', 'PV loop D', 'PV loop E'], 'key': 'C',
                                  'stem_add': '(ภาพ PV loop A–E เรียงตามลำดับ)'},
    ('CVS RA59 KEY bank', 960): {'opts': ['Large arteries', 'Medium arteries', 'Capillaries', 'Venules', 'Large veins'], 'key': 'E'},
    ('CVS RA59 KEY bank', 971): {'opts': ['↓ capillary hydrostatic pressure, ↓ capillary filtration', '↓ capillary hydrostatic pressure, ↑ capillary filtration',
                                          '↑ capillary hydrostatic pressure, ↓ capillary filtration', '↑ capillary hydrostatic pressure, ↑ capillary filtration',
                                          '↑ capillary hydrostatic pressure, ↔ capillary filtration'], 'noimg': True},
    ('CVS RA59 KEY bank', 972): {'opts': ['↓ TPR, ↓ contractility', '↓ TPR, ↑ contractility', '↑ TPR, ↓ contractility', '↑ TPR, ↑ contractility', '↓ TPR, ↔ contractility'],
                                  'noimg': True},
    ('CVS RA59 KEY bank', 1045): {'key': 'B'},
    ('CVS RA59 KEY bank', 1282): {'key': 'A', 'unc': 1,
                                   'ex': 'ต้นฉบับไฮไลต์ไว้ 3 ตัว (Aprocitentan, Hydralazine, Sacubitril/valsartan) เลือกข้อที่ดีที่สุดคือ Aprocitentan: dual endothelin receptor antagonist ตัวแรกที่ได้รับอนุมัติสำหรับ resistant hypertension (PRECISION trial) ส่วน bosentan/macitentan ใช้ใน pulmonary arterial hypertension; hydralazine เป็นยาเสริมได้แต่ไม่ได้มีหลักฐานเฉพาะ; sacubitril/valsartan เป็นยา HFrEF'},
    # ---- KEY PAST PAPER
    ('CVS KEY PAST PAPER RA56-58', 337): {'key': 'D', 'unc': 1,
                                           'ex': 'ทารกอายุ 8 เดือนมีก้อนที่ตับ = infantile hepatic hemangioma ซึ่ง histology เป็นแบบ capillary hemangioma (หลอดเลือดขนาด capillary เรียงแน่น มี endothelial proliferation) cavernous hemangioma เป็นเนื้องอกตับที่พบบ่อยในผู้ใหญ่'},
    ('CVS KEY PAST PAPER RA56-58', 398): {'key': 'C', 'unc': 1,
                                           'ex': 'S. pyogenes (group A) = gram-positive cocci in chains, β-hemolysis, bacitracin sensitive, PYR positive; CAMP positive = S. agalactiae, optochin sensitive = S. pneumoniae'},
    ('CVS KEY PAST PAPER RA56-58', 504): {'key': 'B', 'unc': 1,
                                           'ex': 'ต้นฉบับทำตัวหนาไว้ 2 ตัว (thickening > 4 mm และ enhancement) เลือกข้อที่ดีที่สุด: CT ของ acute pericarditis เห็น pericardium หนาตัวร่วมกับ enhancement หลังฉีด contrast ซึ่งบ่งบอกการอักเสบที่ active; thickening เพียงอย่างเดียวพบได้ใน chronic/constrictive pericarditis ด้วย'},
    # ---- RA59 Summative
    ('CVS RA59 Summative', 96): {'key': 'A', 'unc': 1,
                                  'ex': 'ต้นฉบับเขียน "Maybe A) or B)" เลือก ADH: หลังเสียเลือด baroreceptor unloading กระตุ้นการหลั่ง vasopressin ได้ภายในไม่กี่นาที (สูงได้หลายสิบเท่า) ส่วน renin–angiotensin system ต้องใช้เวลา ~20 นาทีจึงทำงานเต็มที่ (Guyton)'},
}


def apply_ov(label, q, opts, ex):
    o = OV.get((label, q['at']))
    if not o:
        return opts, ex, 0, False
    if 'opts' in o:
        opts = o['opts']
    if 'key' in o:
        q['key'] = o['key']
    if 'stem_add' in o:
        q['stem'] += '\n' + o['stem_add']
    if 'ex' in o:
        ex = [o['ex']] + list(ex)
    return opts, ex, o.get('unc', 0), o.get('noimg', False)


def add_qp(S, label, qs, keyflag, topic_of=None, saq=None, skip_unkeyed=False):
    for q in qs:
        ans_in_stem(q)
        if q.get('saq') or (not q['ch'] and saq is not None and q.get('ex')):
            if saq is not None:
                saq.card([q['stem']], [x for x in q['ex'] if x] or ['(ไม่มีเฉลย)'], q['img'], label)
            continue
        opts, ex = explain(q, keyflag)
        map_keytext(q, opts)
        opts, ex, unc, noimg = apply_ov(label, q, opts, ex)
        if not q['key'] and not unc:
            print('  !! no key', label, q['at'], q['stem'][:70])
        stem = clean_stem(q['stem'])
        S.add(stem, opts, q['key'], ex, topic_of(q) if topic_of else q.get('sec', ''), '', q['img'], label, unc)


# ---------------------------------------------------------------- CVS 2021 -> RA56
DISPUTE = {   # RA56 qn: (chosen key, explanation) where the bold key (KEY PAST PAPER) and the red key (2021 PDF) differ
    14: ('A', 'MAP = CO × TPR; ยาลดทั้ง contractility (→ CO) และความดันลงเท่ากัน 10% → TPR เท่าเดิม จึงไม่มีผลต่อ periphery'),
    16: ('B', 'โจทย์ให้ตัดเรื่องยืนนานออก เหลือผลของความร้อน: cutaneous vasodilation เพื่อระบายความร้อน → TPR ลด → BP และ cerebral perfusion ลด (heat syncope)'),
    19: ('C', 'คนออกกำลังกายสม่ำเสมอมี SV ขณะพักสูงขึ้น (eccentric hypertrophy, blood volume เพิ่ม) จึงใช้ HR ต่ำลงเพื่อให้ได้ CO เท่าเดิม ร่วมกับ vagal tone ที่สูงขึ้นและ intrinsic rate ของ SA node ที่ลดลง'),
    30: ('B', 'ยาที่ลด fatty acid oxidation (เช่น trimetazidine) ทำให้หัวใจใช้ glucose oxidation ซึ่งได้ ATP ต่อ O₂ มากกว่า ลด O₂ consumption และชะลอ remodeling; อีกแนวคิดในเฉลยไฟล์ 2021 คือ ลด glycolysis → ลด mTORC1 → ลด hypertrophy (รุ่นพี่เขียนว่าไม่ชัวร์)'),
    31: ('B', 'บทเรียนเน้น endothelial dysfunction ใน COVID-19 (โดยเฉพาะผู้ป่วย DM) → procoagulant, microthrombosis, organ failure ซึ่งเป็นสาเหตุหลักของการตาย; cytokine storm เป็นตัวกระตุ้น endothelium อีกที'),
    72: ('A', 'Lateral CXR: retrosternal space ด้านล่างชิดกับ right ventricle (anterior border ของหัวใจ) ส่วนบนเป็น ascending aorta/RVOT; RV โตจะทำให้ retrosternal space แคบลง'),
    79: ('C', 'Ultrasonography (duplex/Doppler ร่วมกับ ABI) เป็น non-invasive screening ของ PAD; CT ทั้งตัวหรือ CT with contrast ไม่ใช่ screening'),
}


def merge_2021(s):
    out, K, loc = cvs2021.build()
    by = {q['n']: q for q in out}
    for q in s.qs:
        n = q[0]
        o = by.get({11: 12, 12: 11}.get(n, n))
        if o is None:
            continue
        ch = list(o['ch'])
        if n in (18, 51, 65) and len(ch) == len(K[o['n']]['choices']) + 1:
            ch = ch[1:]
            o['key'] = 'ABCDE'[ 'ABCDE'.index(o['key']) - 1] if o['key'] and o['key'] in 'ABCDE' else o['key']
        ex = [re.sub(r'\s*(Summative Examination -- RAID 209|Use this situation to answer).*$', '', x).strip() for x in o['ex']]
        ex = [x for x in ex if x and len(x) > 3]
        kt = lambda opts, k: norm(opts[LET.index(k)]) if k and k in LET and LET.index(k) < len(opts) else ''
        k2 = kt(ch, o['key']) if o['key'] and len(o['key']) == 1 else ''
        k1 = kt(q[2], q[3])
        if n in DISPUTE:
            key, e = DISPUTE[n]
            orig = s_letter(q, k1)
            q[3] = key; q[10] = 1
            q[5] = ('⚠️ ' + UNC + ' — เฉลยของรุ่นพี่สองไฟล์ไม่ตรงกัน (Past paper RA56–58 ตอบ ' + orig +
                    ', ไฟล์ CVS 2021 ตอบ ' + (o['key'] or '-') + ' ' + (ch[LET.index(o['key'])] if o['key'] and o['key'] in LET and LET.index(o['key']) < len(ch) else '') + ')\n' + e + ('\n' + q[5] if q[5] else '')).strip()
        elif ex:
            q[5] = (q[5] + '\n' if q[5] else '') + 'คำอธิบายจากไฟล์ CVS 2021: ' + ' / '.join(ex)
        if k2 and k1 and k1[:20] != k2[:20] and n not in DISPUTE:
            print('  !! 2021 key differs', n, q[3], o['key'])
        if n in s.img or not o['img'] or n == 11:
            continue
        s.img[n] = [(cvs2021.L, i) for i in o['img']]
        q[8] = 1


def s_letter(q, k1):
    return q[3] + ' ' + (q[2][LET.index(q[3])] if q[3] in LET and LET.index(q[3]) < len(q[2]) else '')


# ---------------------------------------------------------------- sets
def build():
    S = {}

    def mk(*a, **k):
        s = Set(*a, **k); S[s.id] = s; return s

    saq = mk('lb_cvs_saq', 'CVS SAQ / บัตรคำถาม (RA56–60)', 'SAQ', 'all', 'lab', 'saq')

    # KEY PAST PAPER RA56-58 (bold = key)
    P = 'CVS KEY PAST PAPER RA56-58'
    for sid, name, a, b, sec in (('lb_cvs_ra58', 'CVS Summative RA58', 0, 548, True),
                                 ('lb_cvs_ra57', 'CVS Summative RA57', 548, 997, False),
                                 ('lb_cvs_ra56', 'CVS Summative RA56', 997, None, False)):
        s = mk(sid, name, sid[-4:].upper(), sid[-4:].upper())
        qs = qp.parse_range(P, a, b, 'num', 'B')
        add_qp(s, P, qs, 'B', (lambda q: q['sec']) if sec else (lambda q: ''), saq)

    # RA59 Summative (text keys)
    R = 'CVS RA59 Summative'
    s = mk('lb_cvs_ra59', 'CVS Summative RA59', 'RA59', 'RA59')
    qs = qp.parse_range(R, 13, 633, 'num', None)
    add_qp(s, R, qs, None, lambda q: 'Lecture' if 'Lecture' in q['sec'] else ('Lab' if 'Lab' in q['sec'] else ''), None)
    # section 3 SAQ (sub-questions 1) 2) with "Answer:")
    st = qp.DOC[R]['st']
    i = 634
    while i < len(st):
        t = qp.text(st[i])
        m = re.match(r'^(\d+)\.\s*(.+)$', t)
        if m:
            prompt, ans, imgs = [m.group(2)], [], list(st[i]['i'])
            sub = ''
            j = i + 1
            while j < len(st) and not re.match(r'^\d+\.\s', qp.text(st[j])):
                tj = qp.text(st[j]); imgs += st[j]['i']
                if re.match(r'^\d\)', tj):
                    prompt.append(tj); sub = tj[:2] + ' '
                elif tj.lower().startswith('answer'):
                    a = tj.split(':', 1)[1].strip()
                    if a:
                        ans.append(sub + a)
                    elif sub:
                        ans.append(sub.strip())
                elif tj:
                    ans.append('• ' + tj.lstrip('•').strip())
                j += 1
            # pair answers with sub-questions
            al = []
            k = 0
            for p_ in prompt[1:]:
                pass
            unc = 0
            if any('ตามสไลด์' in x for x in ans):
                ans = [('2) [' + UNC + '] smoking, hypertension, อายุมาก (> 65 ปี)/เพศชาย, atherosclerosis จาก dyslipidemia, family history' if 'ตามสไลด์' in x else x) for x in ans]
                unc = 1
            saq.card(prompt, ans, imgs, R, unc)
            i = j
        else:
            i += 1

    # RA60 EXAM209 (recalled; site maker's key)
    s = mk('lb_cvs_ra60', 'CVS Summative RA60 (ข้อสอบที่รุ่นพี่จำมา)', 'RA60', 'RA60')
    for n, stem, given, added, key, ex, imgs in cvs_ra60_exam.ITEMS:
        note = ''
        if added and given:
            note = f'ตัวเลือก {LET[len(given)]}–{LET[len(given) + len(added) - 1]} เติมโดยผู้ทำเว็บ (รุ่นพี่จำตัวเลือกมาไม่ครบ)'
        elif added:
            note = 'รุ่นพี่จำตัวเลือกมาไม่ได้ ตัวเลือกทั้งหมดเติมโดยผู้ทำเว็บ'
        s.add(stem, given + added, key, [ex, note], '', '', imgs, 'CVS RA60 EXAM209', 1)

    # RA60 MOCK
    M = 'CVS RA60 MOCK'
    s = mk('lb_cvs_mock60', 'CVS MOCK RA60 (RA60 Academic)', 'Mock RA60', 'RA60', typ='mock')
    for sec, qs in mock.build():
        for q in qs:
            if len(q['ch']) == 3 and len(set(q['ch'])) == 1:      # L10 q2: the three choices are PV loop pictures
                q['ch'] = [f'PV loop ภาพที่ {i + 1} — {c}' for i, c in enumerate(q['ch'])]
            ex = list(q.get('ex') or [])
            ki = LET.index(q['key'])
            if ex and ki < len(q['ch']) and norm(ex[0]) == norm(q['ch'][ki]):
                ex = ex[1:]
            if q.get('keyfix'):
                ex.append('(' + q['keyfix'] + ')')
            s.add(q['stem'], q['ch'], q['key'], ex, sec, '', q['img'], M, 0)
    # MOCK L16 q5 (label the chambers) -> SAQ
    saq.card(['MOCK RA60 L16: Label the cardiac chambers 1–4 in this parasternal long axis view'],
             ['1: Right ventricle', '2: Left ventricle', '3: Aorta', '4: Left atrium'], [13], M)

    # CVS 2021 = the same RA56 exam as "Summative Evaluation RA56" in KEY PAST PAPER (same order, 11/12 swapped).
    # Merge its PDF explanations into lb_cvs_ra56 and compare the two keys.
    merge_2021(S['lb_cvs_ra56'])

    # RA59 KEY bank sections (yellow highlight = key)
    names = {'lb_cvs_lab': ('CVS Lab pre/post-test (RA59)', 'Lab', 'RA59', 'lab'),
             'lb_cvs_ex': ('CVS Exercise & quiz (RA57–59)', 'Exercise', 'RA57–59', 'ex'),
             'lb_cvs_tbl': ('CVS TBL 1–2 (RA57–59)', 'TBL', 'RA57–59', 'tbl'),
             'lb_cvs_fm1': ('CVS Formative 1 (RA57–59)', 'Formative 1', 'RA57–59', 'form'),
             'lb_cvs_fm2': ('CVS Formative 2 (RA57–59)', 'Formative 2', 'RA57–59', 'form')}
    for lab, a, b, sid, secname in secs.CVS:
        if sid not in S:
            nm, sh_, co, ty = names[sid]
            mk(sid, nm, sh_, co, typ=ty)
        qs = qp.parse_range(lab, a, b, 'num', 'H')
        if a == 947:   # q158 + an unnumbered question got interleaved in the doc
            q158 = [q for q in qs if q['at'] == 960][0]
            q158['ch'] = []
            new = {'n': 0, 'stem': qp.text(qp.DOC[lab]['st'][963]), 'ch': [{'t': t, 'H': 0, 'B': 0, 'C': 0, 'raw': t} for t in
                   ['Adenosine, prostacyclin', 'Prostacyclin, adenosine', 'Prostacyclin, nitric oxide', 'Adenosine, nitric oxide', 'Nitric oxide, adenosine']],
                   'key': 'E', 'keysrc': 'H', 'ex': [], 'img': [], 'sec': secname, 'at': 963, 'multi': ''}
            qs = [q for q in qs if q['at'] not in (963,)]
            qs.insert(qs.index(q158) + 1, new)
        add_qp(S[sid], lab, qs, 'H', lambda q, sn=secname: sn, saq)

    # Guyton & Hall Physiology Review 3e (RA59 Drive folder "Textbook"); keys + explanations from the book
    import guyton
    gimgs = []; qp.DOC['GUYTON'] = {'imgs': gimgs}
    def gi(u):
        if u not in gimgs: gimgs.append(u)
        return gimgs.index(u)
    for sid, name, short, unit, qpg, apg in (('lb_cvs_gy3', 'Guyton Physiology Review · Unit III The Heart', 'Guyton: Heart', 'The Heart', range(2, 11), range(12, 19)),
                                             ('lb_cvs_gy4', 'Guyton Physiology Review · Unit IV The Circulation', 'Guyton: Circulation', 'The Circulation', range(20, 35), range(36, 49))):
        s = mk(sid, name, short, 'textbook', 'mcq', 'tb')
        A = guyton.answers(apg)
        for q in guyton.questions(qpg):
            g = q['grp']
            shared = guyton.fix(g['txt']) if g else ''
            imgs = [gi(u) for u in (g['img'] if g else [])] + [gi(u) for u in q['img']]
            opts = [re.sub(r'\s*(The Circulation|The Heart)$', '', guyton.fix(c[1])) for c in q['ch']]
            k, ex = A[q['n']]
            ex = re.sub(r'\s*TMP13 pp?\. ?[\d\-–, ]+$', '', guyton.fix(ex))
            s.add(guyton.fix(q['stem']), opts, k, ex, unit, shared, imgs, 'GUYTON')
    return S


SRC = {'lb_cvs_ra56': 'pp', 'lb_cvs_ra57': 'pp', 'lb_cvs_ra58': 'pp'}


def dedupe(S, order):
    seen = {}
    dropped = []
    for sid in order:
        s = S[sid]
        if s.k != 'mcq':
            continue
        keep = []
        for q in s.qs:
            sig = norm(q[1])[:90] + '|' + '|'.join(sorted(norm(o)[:25] for o in q[2]))
            sig2 = norm(q[1])[:120]
            ch = {norm(o)[:25] for o in q[2]}
            prev = seen.get(sig)
            if not prev and len(sig2) > 60 and sig2 in seen:
                # same stem start: only a duplicate if the choices mostly match too
                # (Guyton repeats long vignettes with different numbers/choices)
                p2 = seen[sig2]
                if not ch or not p2[2] or len(ch & p2[2]) >= 0.6 * max(len(ch), len(p2[2])):
                    prev = p2
            if prev and (prev[0] == sid or SRC.get(prev[0], prev[0]) != SRC.get(sid, sid)):
                dropped.append((sid, q[0], prev[:2], q[1][:60]))
                continue
            seen[sig] = (sid, q[0], ch); seen.setdefault(sig2, (sid, q[0], ch))
            keep.append(q)
        # renumber + remap images
        newimg = {}
        for i, q in enumerate(keep, 1):
            if q[0] in s.img:
                newimg[i] = s.img[q[0]]
            q[0] = i
        s.qs = keep; s.img = newimg
    return dropped


ORDER = ['lb_cvs_ra56', 'lb_cvs_ra57', 'lb_cvs_ra58', 'lb_cvs_ra59', 'lb_cvs_ra60', 'lb_cvs_mock60',
         'lb_cvs_fm1', 'lb_cvs_fm2', 'lb_cvs_tbl', 'lb_cvs_ex', 'lb_cvs_lab', 'lb_cvs_saq', 'lb_cvs_gy3', 'lb_cvs_gy4']

if __name__ == '__main__':
    S = build()
    dropped = dedupe(S, ORDER)
    print('dropped duplicates:', len(dropped))
    for d in dropped:
        print('   ', d)
    os.makedirs(os.path.join(ROOT, 'src', 'data'), exist_ok=True)
    data = [S[i].out() for i in ORDER]
    json.dump(data, open(os.path.join(ROOT, 'src', 'data', 'cvs.json'), 'w'), ensure_ascii=False, indent=0)
    for i in ORDER:
        write_imgs(S[i])
        s = S[i]
        unc = sum(1 for q in s.qs if q[-1])
        nok = sum(1 for q in s.qs if s.k == 'mcq' and not q[3])
        print(f'{i:15} {len(s.qs):4} q  unconfirmed {unc:3}  nokey {nok}  imgs {sum(len(v) for v in s.img.values())}')
