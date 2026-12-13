"""Read data-src/pdf/cvs/key2021_rearranged.pdf: answers are the red (0xff0000) choice lines.
Returns {qnum: {'key': 'A'..'E', 'ex': 'text after the choice', 'choices': [...]}}"""
import re, os, warnings
warnings.filterwarnings('ignore')
import pymupdf

def lines(path):
    d = pymupdf.open(path)
    for p in d:
        for b in p.get_text('dict')['blocks']:
            for l in b.get('lines', []):
                sp = [s for s in l['spans'] if s['text'].strip()]
                if not sp: continue
                t = ''.join(s['text'] for s in l['spans']).strip()
                red = sum(len(s['text'].strip()) for s in sp if s['color'] == 0xff0000) / max(1, sum(len(s['text'].strip()) for s in sp))
                yield t, red, l['bbox'][0]

def parse(path):
    out = {}; cur = None; ch = None
    for t, red, x in lines(path):
        m = re.match(r'^(\d{1,3})\.\s*(.*)$', t)
        if m and red < 0.5 and x < 90:
            cur = {'n': int(m.group(1)), 'key': None, 'ex': '', 'choices': [], 'stem': m.group(2)}
            out[cur['n']] = cur; ch = None; continue
        if cur is None: continue
        m = re.match(r'^([a-e])\.\s*(.*)$', t)
        if m:
            ch = m.group(1).upper(); cur['choices'].append([ch, m.group(2), red > 0.5])
            if red > 0.5:
                cur['key'] = cur['key'] + ch if cur['key'] else ch
            continue
        if ch and cur['choices']:
            cur['choices'][-1][1] += ' ' + t
        else:
            cur['stem'] += ' ' + t
    for q in out.values():
        for L, t, r in q['choices']:
            if r:
                q['ex'] = t
    return out

if __name__ == '__main__':
    K = parse(os.path.join(os.path.dirname(__file__), '..', 'data-src', 'pdf', 'cvs', 'key2021_rearranged.pdf'))
    print(len(K), sorted(K)[:5], sorted(K)[-3:])
    for n in sorted(K):
        q = K[n]
        if not q['key'] or len(q['key']) > 1 or len(q['choices']) != 5: print(n, q['key'], len(q['choices']), q['stem'][:60])
    print(K[1])
