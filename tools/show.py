import sys, qp
def show(qs, full=False):
    for q in qs:
        flag = '' if q['key'] else ' **NOKEY**'
        if len(q['ch']) != 5: flag += f' [{len(q["ch"])}ch]'
        if q.get('multi'): flag += ' MULTI=' + q['multi']
        if q.get('keytext'): flag += ' KT=' + q['keytext'][:50]
        if q.get('saq'): flag += ' SAQ'
        print(f"{q['at']:5} q{q['n']:<3} {q['key'] or '-'} img{q['img']} {q['sec'][:25]!r} {q['stem'][:70]!r}{flag}")
        if full:
            for c in q['ch']: print('      ', c['t'][:90])
            for x in q['ex'][:3]: print('      ex:', x[:100])
if __name__ == '__main__':
    a = sys.argv
    show(qp.parse_range(a[1], int(a[2]) if len(a) > 2 else 0, int(a[3]) if len(a) > 3 and a[3] != '-' else None, a[4] if len(a) > 4 else 'num', (a[5] if len(a) > 5 and a[5] != '-' else None)), '-f' in a)
