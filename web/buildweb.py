# Build the LubDub website from the artifact bank build (src/qz/LubDub.html)
import os,re,shutil,sys
import hashlib as _hl,glob as _gl,json as _js
IMGV=_js.dumps({os.path.basename(p)[:-3]:_hl.md5(open(p,'rb').read()).hexdigest()[:8] for p in sorted(_gl.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','site','img','*.js')))},separators=(',',':'))
R=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(R)
QZ=os.path.join(ROOT,'src','qz')
src=open(os.path.join(QZ,'LubDub.html'),encoding='utf-8').read()
rd=lambda f:open(os.path.join(R,f),encoding='utf-8').read()
src=re.sub(r'<title>.*?</title>','',src,count=1)
src=src.replace('<meta name="claude:viewport-fit-sides" content="cover">','')
mark='<header class="top wrap">'
assert src.count(mark)==1
src=src.replace(mark,'<style>'+rd('web.css')+'</style>\n'+mark)
head=('<!doctype html><html lang="th"><head><meta charset="utf-8">'
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
 '<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#b0304a">'
 '<title>LubDub · คลังข้อสอบเก่า RA61</title>'
 '<meta name="description" content="คลังข้อสอบเก่า RA61 ปี 2 เทอม 2: CVS · Renal · Neuro II · Respi">'
 '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 rx=%278%27 fill=%27%23b0304a%27/%3E%3Cpath d=%27M4 19h8l2-3 2 3h1l2-10 2 16 2-9 1 3h4%27 fill=%27none%27 stroke=%27white%27 stroke-width=%272.4%27 stroke-linejoin=%27round%27 stroke-linecap=%27round%27/%3E%3C/svg%3E">'
 '<script>window.IMGV='+IMGV+'</script>'
 '<script>'+rd('shim.js')+'</script><script>'+rd('avatars.js')+'</script><script>'+rd('web.js')+'</script></head><body>')
out=head+src+'</body></html>'
S=os.path.join(ROOT,'site');os.makedirs(S,exist_ok=True)
open(os.path.join(S,'index.html'),'w',encoding='utf-8').write(out)
if os.path.isdir(os.path.join(QZ,'img')):shutil.copytree(os.path.join(QZ,'img'),os.path.join(S,'img'),dirs_exist_ok=True)
open(os.path.join(S,'robots.txt'),'w').write('User-agent: *\nDisallow: /\n')
open(os.path.join(S,'_headers'),'w').write('/img/*\n  Cache-Control: public, max-age=86400\n/*\n  X-Robots-Tag: noindex\n')
print('site/index.html',len(out),'bytes')
