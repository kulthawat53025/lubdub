# Merge the per-block question sets (src/data/*.json) into data3.js and the single-file bank LubDub.html (head2 + body)
import json, os, glob
H = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(H, '..', 'data')
BLOCKS = ['cvs', 'renal', 'neuro2', 'respi']
DATA = []
for b in BLOCKS:
    p = os.path.join(D, b + '.json')
    if os.path.exists(p):
        DATA += json.load(open(p))
G = {'past': 'Summative', 'mock': 'Mock', 'form': 'ระหว่างเรียน', 'tbl': 'ระหว่างเรียน', 'ex': 'ระหว่างเรียน', 'lab': 'Lab · SAQ', 'saq': 'Lab · SAQ', 'tb': 'Textbook'}
IMG = os.path.join(H, '..', '..', 'site', 'img')
for d in DATA:
    d['g'] = G.get(d.get('typ'), 'อื่น ๆ')
    if os.path.exists(os.path.join(IMG, d['id'] + '.js')):
        d['img'] = 1
open(os.path.join(H, 'data3.js'), 'w').write('const DATA=' + json.dumps(DATA, ensure_ascii=False, separators=(',', ':')) + ';')
h = open(os.path.join(H, 'head2.html')).read()
s = open(os.path.join(H, 'body.html')).read()
open(os.path.join(H, 'LubDub.html'), 'w').write(h + s.replace('__DATA__', open(os.path.join(H, 'data3.js')).read()))
print('sets', len(DATA), 'questions', sum(len(d['qs']) for d in DATA), {b: sum(len(d['qs']) for d in DATA if d.get('blk') == b) for b in BLOCKS})
