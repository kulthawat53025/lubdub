import json,sys,re
R=json.load(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'raw','lubdub_raw1.json')))
def lv(l):
    m=re.search(r'-(\d+)$',l or '');return int(m.group(1)) if m else -1
def txt(e):
    o=''
    for t,f in e['s']:
        if f and t.strip(): o+='{%s:%s}'%(f,t)
        else:o+=t
    return o.replace('\n',' / ').strip()
def view(label,a=0,b=60):
    v=[x for x in R.values() if x['label']==label][0]
    for i,e in enumerate(v['st'][a:b],a):
        print(i,e['g'],e['c'],('L%d'%lv(e['l'])) if e['l'] else '',('img%s'%e['i']) if e['i'] else '',txt(e)[:220])
if __name__=='__main__':view(sys.argv[1],int(sys.argv[2]),int(sys.argv[3]))
