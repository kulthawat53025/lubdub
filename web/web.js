/* LubDub web extras: class answer map, Top 10 traps, leaderboard, sync code, exam countdown per block */
(function(){
  /* exam date follows the block picked in the header (BANK.BLOCKS: [key, short, full, [y,m,d], thai date]) */
  var EXAM=[2027,3,1],EXAM_TXT="CVS · 1 มี.ค.";
  function examSync(){try{var B=BANK.BLOCKS.filter(function(b){return b[0]===BANK.blk})[0];if(B){EXAM=B[3];EXAM_TXT=B[1]+" · "+B[4].replace(/ 25\d\d$/,"")}}catch(e){}}
  var MIN=5,STATS=null,PEND=[],ONLINE=false;
  function E(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){return null}}
  function api(p,o){return window.NS?NS.api(p,o):Promise.reject(0)}

  /* ---- answer statistics ---- */
  function loadStats(){return fetch("/api/stats").then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(s){STATS=s;ONLINE=true;
      var p=PEND;PEND=[];p.forEach(function(f){try{f()}catch(e){}})}).catch(function(){})}
  var queue=[],qt=null;
  function flushPicks(){if(!queue.length)return;var b=queue;queue=[];
    var body=JSON.stringify(b);
    if(navigator.sendBeacon&&document.visibilityState==="hidden"){try{navigator.sendBeacon("/api/pick",new Blob([body],{type:"application/json"}));return}catch(e){}}
    fetch("/api/pick",{method:"POST",headers:{"content-type":"application/json"},body:body,keepalive:true}).catch(function(){})}
  function pick(s,q,L){if(!s||s.k!=="mcq"||!q[3]||!q[2]||!q[2].length)return;
    var k="ns_p:"+s.id+":"+q[0];if(ls(k))return;ls(k,"1");
    queue.push({s:s.id,q:q[0],c:L});if(!qt)qt=setTimeout(function(){qt=null;flushPicks()},30000);if(queue.length>=40){clearTimeout(qt);qt=null;flushPicks()}
    if(STATS){var a=((STATS[s.id]||(STATS[s.id]={}))[q[0]]||(STATS[s.id][q[0]]={}));a[L]=(a[L]||0)+1}}
  document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")flushPicks()});

  function dist(box,s,q,picked){if(!s||s.k!=="mcq"||!q[3]||!q[2]||q[2].length<2)return;
    var wrap=E("div","ns-dist");box.appendChild(wrap);
    function draw(){var c=(STATS&&STATS[s.id]&&STATS[s.id][q[0]])||{};var tot=0;Object.keys(c).forEach(function(k){tot+=c[k]});
      wrap.textContent="";if(tot<MIN){wrap.remove();return}
      var key=q[3],top=null;Object.keys(c).forEach(function(k){if(k!==key&&(!top||c[k]>c[top]))top=k});
      var h=E("div","ns-dist-h");var pr=Math.round(100*(c[key]||0)/tot);
      h.appendChild(E("b",null,"คำตอบของรุ่น"));h.appendChild(E("span",null,"ตอบถูก "+pr+"% · "+tot+" คน"));wrap.appendChild(h);
      if(top&&c[top]/tot>=0.25){var t=E("div","ns-trap");t.appendChild(E("b",null,"หลุมพราง "));
        t.append(Math.round(100*c[top]/tot)+"% เลือก "+top+(top===picked?" เหมือนคุณ":"")+" · ดูในเฉลยว่าทำไม "+top+" ถึงผิด");wrap.appendChild(t)}
      q[2].forEach(function(o,i){var L="ABCDEFGHIJ"[i],n=c[L]||0,p=n/tot;var r=E("div","ns-row"+(L===key?" ok":"")+(L===picked&&L!==key?" me":""));
        r.appendChild(E("span","ns-L",L));var bar=E("span","ns-bar");var f=E("i");f.style.width=(100*p).toFixed(1)+"%";bar.appendChild(f);r.appendChild(bar);
        r.appendChild(E("span","ns-p",Math.round(100*p)+"%"));wrap.appendChild(r)})}
    if(STATS)draw();else PEND.push(draw)}

  /* ---- Top 10 traps ---- */
  function eraSets(){try{return BANK.sets.filter(function(x){return x.k==="mcq"&&x.qs&&BANK.inEra(x)})}catch(e){return[]}}
  function traps(){var out=[];if(!STATS)return out;eraSets().forEach(function(s){var S=STATS[s.id];if(!S)return;
      s.qs.forEach(function(q){var c=S[q[0]];if(!c||!q[3])return;var tot=0,top=null;Object.keys(c).forEach(function(k){tot+=c[k];if(k!==q[3]&&(!top||c[k]>c[top]))top=k});
        if(tot<MIN)return;out.push({s:s,q:q,tot:tot,wr:1-(c[q[3]]||0)/tot,top:top,tp:top?c[top]/tot:0})})});
    out.sort(function(a,b){return b.wr-a.wr||b.tot-a.tot});return out.slice(0,10)}
  function trapPanel(root){var sec=E("section","home-sec ns-traps");root.appendChild(sec);
    function draw(){sec.textContent="";var hd=E("div","ns-sec-h");hd.appendChild(E("h2","home-h","Top 10 หลุมพรางของรุ่น"));sec.appendChild(hd);
      var T=traps();if(T.length<3){sec.appendChild(E("p","home-intro","ยังไม่พอจัดอันดับ ลองทำข้อสอบเก่าแล้วกลับมาดูใหม่"));return}
      var go=E("button","btn ns-go","ฝึก "+T.length+" ข้อนี้");go.type="button";go.onclick=function(){BANK.startRetry(T.map(function(x){return[x.s.id,x.q[0]]}),"Top 10 หลุมพรางของรุ่น")};hd.appendChild(go);
      var ol=E("ol","ns-tl");T.forEach(function(x){var li=E("li");var a=E("button","ns-ti");a.type="button";
        a.appendChild(E("span","ns-ts",(x.q[1]||"").replace(/\s+/g," ").slice(0,110)+((x.q[1]||"").length>110?"…":"")));
        var m=E("span","ns-tm");m.appendChild(E("b",null,"ผิด "+Math.round(100*x.wr)+"%"));m.append(" · "+(x.s.short||x.s.name||x.s.id)+(x.top?" · ส่วนใหญ่เลือก "+x.top:""));a.appendChild(m);
        a.onclick=function(){BANK.startRetry([[x.s.id,x.q[0]]],"หลุมพรางของรุ่น")};li.appendChild(a);ol.appendChild(li)});sec.appendChild(ol)}
    if(STATS)draw();else{sec.appendChild(E("p","home-intro","กำลังโหลด…"));PEND.push(draw)}}

  /* ---- server features ---- */
  var MAILON=false,CLASH=false;
  (NS.ping?NS.ping():fetch("/api/ping").then(function(r){return r.json()})).then(function(o){MAILON=!!(o&&o.mail)}).catch(function(){});
  function post(p,b){return fetch("/api/"+p,{method:"POST",headers:{"content-type":"application/json","x-key":NS.getKey()},body:JSON.stringify(b)}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){j._s=r.status;return j})})}
  function mailLink(email){return post("email/link",{email:email})}
  var EMRE=/^[^@\s<>"']{1,64}@[^@\s<>"']{1,190}\.[a-z]{2,24}$/i;

  /* ---- profile + leaderboard ---- */
  var lbT=0,HUM=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];function ANI(){return window.NSAV?NSAV.list.map(function(a){return a.id}):[]}
  function prof(){try{var P=BANK.PROF;if(P&&P.data&&P.data.locked){var g=BANK.profGet();return{name:g.name,av:g.av}}}catch(e){}return null}
  function onBoard(){return ls("ns_lb")!=="0"}
  function myScore(){try{var r=BANK.xpCalc();return{xp:r.x,lv:BANK.xpLevel(),done:r.ok+r.bad+r.seen}}catch(e){return null}}
  function lbPush(force){var p=prof();if(!p||!onBoard())return Promise.resolve();var now=Date.now();if(!force&&now-lbT<60000)return Promise.resolve();lbT=now;
    var m=myScore();if(!m)return Promise.resolve();m.nick=p.name;m.av=p.av;
    var sig=JSON.stringify(m);if(sig===ls("ns_lbsig")&&!CLASH)return Promise.resolve();/* nothing changed since last successful push: skip the write */
    return post("lb",m).then(function(j){CLASH=j._s===409;if(j._s===200&&j.ok)ls("ns_lbsig",sig)}).catch(function(){})}
  document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")lbPush(true)});
  /* keep the board fresh while the tab stays open: try every 3 min (no request at all when XP is unchanged, thanks to ns_lbsig) */
  setInterval(function(){if(document.visibilityState==="visible")lbPush(false)},180000);
  var lbFixT=0;
  function lvName(i){try{return BANK.LV[i][1]}catch(e){return""}}
  /* ---- own profile photo (av 900): cached locally, stored on server, shown to everyone ---- */
  var PHOTO=900,PHIMG=null;
  function phData(){return ls("ns_photo")||""}
  function phLoad(){var d=phData();if(!d){PHIMG=null;return}PHIMG=new Image();PHIMG.src=d}
  phLoad();
  function phCanvas(){if(!PHIMG)return null;var c=document.createElement("canvas");c.width=c.height=96;c.style.imageRendering="auto";
    var draw=function(){try{c.getContext("2d").drawImage(PHIMG,0,0,96,96)}catch(e){}};if(PHIMG.complete&&PHIMG.naturalWidth)draw();else PHIMG.addEventListener("load",draw);return c}
  function phFromFile(file){return new Promise(function(res,rej){if(!file||!/^image\//.test(file.type||"image/"))return rej("type");var u=URL.createObjectURL(file),im=new Image();
    im.onload=function(){var n=Math.min(im.naturalWidth,im.naturalHeight);if(!n)return rej("size");var c=document.createElement("canvas");c.width=c.height=160;var g=c.getContext("2d");
      g.fillStyle="#fff";g.fillRect(0,0,160,160);g.drawImage(im,(im.naturalWidth-n)/2,(im.naturalHeight-n)/2,n,n,0,0,160,160);URL.revokeObjectURL(u);
      var d=c.toDataURL("image/webp",.8);if(d.indexOf("data:image/webp")!==0)d=c.toDataURL("image/jpeg",.82);
      if(d.length>60000)d=c.toDataURL("image/jpeg",.6);res(d)};im.onerror=function(){URL.revokeObjectURL(u);rej("decode")};im.src=u})}
  function phPull(){var p=prof();if(!p||p.av!==PHOTO||phData())return;api("photo/me").then(function(j){if(j&&j.data){ls("ns_photo",j.data);phLoad();phRefresh()}}).catch(function(){})}
  function phRefresh(){var old=document.querySelector("#mebadge .me-av");if(old){var c=phCanvas();if(c){c.className="me-av";old.replaceWith(c)}}document.querySelectorAll(".ns-lb li.me .ns-av").forEach(function(x){var c=phCanvas();if(c){c.className="ns-av ns-ph";x.replaceWith(c)}})}
  document.addEventListener("DOMContentLoaded",function(){var n=0;(function t(){if(window.BANK&&BANK.PROF)return setTimeout(phPull,1500);if(n++<20)setTimeout(t,300)})()});
  function avCanvas(i){if(i===PHOTO){var pc=phCanvas();if(pc)return pc}if(i>=100&&window.NSAV){var c=NSAV.draw(i);if(c)return c}return BANK.face(BANK.TEAM[i]||BANK.TEAM[1])}
  function avEl(i){try{var c=avCanvas(i);c.className="ns-av";return c}catch(e){return E("span","ns-av")}}
  function lbRow(x,rank,me){var li=E("li",me?"me":null);li.appendChild(E("span","ns-rk",String(rank)));if(x.ph){var im=E("img","ns-av ns-ph");im.src=x.ph;im.alt="";im.loading="lazy";im.onerror=function(){im.replaceWith(avEl(x.av))};li.appendChild(im)}else li.appendChild(avEl(x.av));
    var nm=E("span","ns-nm");nm.appendChild(E("b",null,x.nick+(me?" (คุณ)":"")));nm.appendChild(E("small",null,"Lv "+x.lv+" "+lvName(x.lv)));li.appendChild(nm);
    li.appendChild(E("span","ns-xp",x.xp.toLocaleString()+" XP"));return li}
  function lbPanel(sec){var full=false;
    function draw(){sec.textContent="";var hd=E("div","ns-sec-h");hd.appendChild(E("h2","home-h","🏆 กระดานคะแนน"));sec.appendChild(hd);
      var p=prof();
      if(!p){var cta=E("div","ns-cta");cta.appendChild(E("span",null,"ตั้งชื่อและรูปโปรไฟล์ เพื่อขึ้นกระดานกับเพื่อน"));var b=E("button","btn ns-go","ตั้งโปรไฟล์");b.type="button";b.onclick=function(){onboard(true)};cta.appendChild(b);sec.appendChild(cta)}
      else if(CLASH){var cc=E("div","ns-cta");cc.appendChild(E("span",null,"ชื่อ “"+p.name+"” มีผู้ใช้อื่นในระบบแล้ว เปลี่ยนชื่อเพื่อขึ้นกระดาน"));var cb2=E("button","btn ns-go","เปลี่ยนชื่อ");cb2.type="button";cb2.onclick=editProfile;cc.appendChild(cb2);sec.appendChild(cc)}
      else if(!onBoard()){var cta2=E("div","ns-cta");cta2.appendChild(E("span",null,"คุณซ่อนชื่อจากกระดานอยู่"));var b2=E("button","btn","กลับขึ้นกระดาน");b2.type="button";b2.onclick=function(){ls("ns_lb","1");lbPush(true).then(draw)};cta2.appendChild(b2);sec.appendChild(cta2)}
      var body=E("div","ns-lb-body");body.appendChild(E("p","home-intro","กำลังโหลด…"));sec.appendChild(body);
      api("lb").then(function(r){body.textContent="";
        /* self-heal: board is missing this user or shows LESS XP than this device has (a stale tab/device overwrote it, or the row was removed while ns_lbsig still matched) -> push again; never pushes to lower it */
        var ms=myScore();if(p&&onBoard()&&!CLASH&&ms&&ms.xp>0&&(!r.mine||r.mine.xp<ms.xp)&&Date.now()-lbFixT>300000){lbFixT=Date.now();ls("ns_lbsig",null);lbPush(true).then(draw);return}if(!r.top.length){body.appendChild(E("p","home-intro","ยังไม่มีใครบนกระดาน เป็นคนแรกเลย"));return}
        var n=full?r.top.length:Math.min(5,r.top.length),ol=E("ol","ns-lbl"),seen=false;
        r.top.slice(0,n).forEach(function(x,i){if(x.me)seen=true;ol.appendChild(lbRow(x,i+1,x.me))});
        if(!seen&&r.mine){var gap=E("li","ns-gap","⋯");ol.appendChild(gap);ol.appendChild(lbRow(r.mine,r.mine.rank,true))}
        body.appendChild(ol);
        var ft=E("div","ns-lb-ft");ft.appendChild(E("span",null,(r.total||r.top.length)+" คนบนกระดาน"));
        if(r.top.length>5){var more=E("button","ns-link",full?"ย่อ":"ดูทั้งหมด");more.type="button";more.onclick=function(){full=!full;draw()};ft.appendChild(more)}
        if(p&&onBoard()){var off=E("button","ns-link","ซ่อนชื่อจากกระดาน");off.type="button";off.onclick=function(){api("lb",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({off:1})}).then(function(){ls("ns_lb","0");ls("ns_lbsig",null);draw()})};ft.appendChild(off)}
        if(p){var ed=E("button","ns-link","แก้ไขโปรไฟล์");ed.type="button";ed.onclick=editProfile;ft.appendChild(ed)}var code=E("button","ns-link","รหัสผู้ใช้ของฉัน");code.type="button";code.onclick=function(){codeModal()};ft.appendChild(code);
        body.appendChild(ft)
      }).catch(function(e){body.textContent="";body.appendChild(E("p","home-intro",e&&/^http_5/.test(e.code||"")?"คลาวด์ไม่ว่างชั่วคราว (โควตารายวันรีเซ็ต 07:00 น.) · ความคืบหน้ายังบันทึกในเครื่อง ขึ้นกระดานให้เองเมื่อกลับมา":"กระดานยังไม่พร้อมใช้งาน"))})}
    lbPush(false).then(draw)}

  /* ---- user code (log in on other devices) ---- */
  function fmt(k){return k.match(/.{1,4}/g).join("-")}
  function saveTxt(){var p=prof();var txt="LubDub · รหัสผู้ใช้ (ใช้ร่วมกับเว็บคลังข้อสอบ RAID214 ได้)\n"+(p?"ชื่อ: "+p.name+"\n":"")+"รหัส: "+fmt(NS.getKey())+"\n\nเข้าสู่ระบบเครื่องอื่น: เปิดเว็บ > เข้าสู่ระบบด้วยรหัส > วางรหัสนี้\nเก็บเป็นความลับ ใครมีรหัสนี้จะเข้าถึงความคืบหน้าของคุณได้\n";
    var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/plain"}));a.download="lubdub-code"+(p?"-"+p.name.replace(/[^\w฀-๿-]+/g,""):"")+".txt";document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},1000)}
  function codeBlock(w){var box=E("div","ns-codebox");var t=E("textarea","ns-codetxt");t.readOnly=true;t.rows=2;t.value=fmt(NS.getKey());t.onclick=function(){t.select()};box.appendChild(t);
    var r=E("div","ns-acts");var cp=E("button","btn","คัดลอก");cp.type="button";cp.onclick=function(){t.select();try{navigator.clipboard.writeText(t.value).then(function(){cp.textContent="คัดลอกแล้ว ✓"},function(){document.execCommand("copy");cp.textContent="คัดลอกแล้ว ✓"})}catch(e){try{document.execCommand("copy");cp.textContent="คัดลอกแล้ว ✓"}catch(_){}}};
    var sv=E("button","btn ns-go","บันทึกเป็นไฟล์ .txt");sv.type="button";sv.onclick=function(){saveTxt();ls("ns_saved","1");sv.textContent="บันทึกแล้ว ✓"};r.appendChild(cp);r.appendChild(sv);box.appendChild(r);w.appendChild(box)}
  function modal(){var m=E("div","pcmodal ns-modal");var w=E("div","bkpop ns-pop");m.appendChild(w);document.body.appendChild(m);return{m:m,w:w,close:function(){m.remove()}}}
  function emailForm(w){if(!MAILON)return;var f=E("form","ns-join");f.appendChild(E("span",null,"ส่งรหัสนี้เข้าอีเมล (ใช้กู้คืนรหัสได้ภายหลัง)"));var i=E("input");i.type="email";i.autocomplete="email";i.placeholder="name@example.com";f.appendChild(i);
    var b=E("button","btn","ส่ง");b.type="submit";f.appendChild(b);var m=E("p","ns-msg","");f.appendChild(m);
    f.onsubmit=function(ev){ev.preventDefault();var v=i.value.trim();if(!EMRE.test(v)){m.className="ns-msg";m.textContent="รูปแบบอีเมลไม่ถูกต้อง";return}b.disabled=true;m.className="ns-ok";m.textContent="กำลังส่ง…";
      mailLink(v).then(function(j){b.disabled=false;if(j.ok){m.className="ns-ok";m.textContent="ส่งไปที่ "+v+" แล้ว ✓ (ถ้าไม่เห็น เช็กใน Spam)"}else{m.className="ns-msg";m.textContent=j.error==="rate"?"ส่งถี่เกินไป ลองใหม่ภายหลัง":"ส่งไม่สำเร็จ ลองใหม่อีกครั้ง"}},function(){b.disabled=false;m.className="ns-msg";m.textContent="เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง"})};w.appendChild(f)}
  function forgotForm(w){if(!MAILON)return;var d=E("details","ns-forgot");d.appendChild(E("summary",null,"ลืมรหัส? ส่งรหัสเข้าอีเมลที่เคยลงทะเบียน"));var f=E("form","ns-join");var i=E("input");i.type="email";i.autocomplete="email";i.placeholder="อีเมลที่เคยใส่ไว้";f.appendChild(i);
    var b=E("button","btn","ส่งรหัส");b.type="submit";f.appendChild(b);var m=E("p","ns-msg","");f.appendChild(m);d.appendChild(f);
    f.onsubmit=function(ev){ev.preventDefault();var v=i.value.trim();if(!EMRE.test(v)){m.className="ns-msg";m.textContent="รูปแบบอีเมลไม่ถูกต้อง";return}b.disabled=true;
      fetch("/api/email/recover",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:v})}).then(function(r){return r.json().then(function(j){j._s=r.status;return j})}).then(function(j){b.disabled=false;
        if(j._s===429){m.className="ns-msg";m.textContent="ขอบ่อยเกินไป ลองใหม่ในอีก 1 ชั่วโมง";return}m.className="ns-ok";m.textContent="ถ้าอีเมลนี้เคยลงทะเบียน รหัสจะถูกส่งไปภายในไม่กี่นาที (เช็กใน Spam ด้วย)"},function(){b.disabled=false;m.className="ns-msg";m.textContent="เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง"})};w.appendChild(d)}
  function codeModal(){var o=modal();o.w.appendChild(E("h3",null,"รหัสผู้ใช้ของคุณ"));o.w.appendChild(E("p",null,"ใช้รหัสนี้เข้าสู่ระบบในเครื่องอื่น ความคืบหน้าและโปรไฟล์จะตามไปด้วย เก็บเป็นความลับ"));codeBlock(o.w);emailForm(o.w);
    loginForm(o.w,"ใช้รหัสจากเครื่องอื่นแทน");forgotForm(o.w);var c=E("button","btn ns-close","ปิด");c.type="button";c.onclick=o.close;o.w.appendChild(c);o.m.onclick=function(e){if(e.target===o.m)o.close()}}
  function loginForm(w,label){var f=E("form","ns-join");if(label)f.appendChild(E("span",null,label));var i=E("input");i.placeholder="วางรหัส เช่น 1a2b-3c4d-…";i.autocomplete="off";f.appendChild(i);var b=E("button","btn","เข้าสู่ระบบ");b.type="submit";f.appendChild(b);
    f.onsubmit=function(ev){ev.preventDefault();if(/R2[ZJ][:：]/i.test(i.value)){var m=document.querySelector(".ns-modal");if(m)m.remove();ls("ns_onb","done");try{BANK.bkPanel()}catch(e){}return}if(NS.setKey(i.value)){ls("ns_onb","done");location.reload()}else{i.value="";i.placeholder="รหัสไม่ถูกต้อง (ตัวอักษร 0-9 a-f 32 ตัว)"}};w.appendChild(f)}

  /* ---- profile form (new + edit) ---- */
  function avGrid(pane,cur,set,onPhoto){var wrap=E("div","ns-avwrap");
    wrap.appendChild(E("span","ns-avh","รูปของฉัน"));var pg=E("div","pe-avs ns-avs");var up=E("button","pe-av ns-up"+(cur===PHOTO?" on":""));up.type="button";up.title="อัปโหลดรูปของฉัน";
    function upFace(d){up.textContent="";if(d){var im=E("img","pe-cv ns-ph");im.src=d;im.alt="";up.appendChild(im)}else{up.appendChild(E("span","ns-up-i","📷"));up.appendChild(E("span","ns-up-t","อัปโหลด"))}}
    upFace(cur===PHOTO?phData():"");var fi=E("input");fi.type="file";fi.accept="image/*";fi.hidden=true;
    up.onclick=function(){fi.click()};fi.onchange=function(){var f=fi.files&&fi.files[0];if(!f)return;phFromFile(f).then(function(d){upFace(d);set(PHOTO);if(onPhoto)onPhoto(d);wrap.querySelectorAll(".pe-av").forEach(function(x){x.classList.toggle("on",x===up)})},function(){if(onPhoto)onPhoto(null,"อ่านรูปนี้ไม่ได้ ลองไฟล์ JPG/PNG")});fi.value=""};
    pg.appendChild(up);pg.appendChild(fi);wrap.appendChild(pg);
    [["สัตว์และตัวละคร",ANI()],["คน",HUM]].forEach(function(gr){if(!gr[1].length)return;wrap.appendChild(E("span","ns-avh",gr[0]));var g=E("div","pe-avs ns-avs");
      gr[1].forEach(function(k){var b=E("button","pe-av"+(k===cur?" on":""));b.type="button";var a=k>=100&&window.NSAV?NSAV.get(k):null;b.title=a?a.n:(BANK.TEAM[k]||{}).n||"";b.setAttribute("aria-label",b.title);
        var cv=avCanvas(k);cv.className="pe-cv";b.appendChild(cv);b.onclick=function(){set(k);wrap.querySelectorAll(".pe-av").forEach(function(x){x.classList.toggle("on",x===b)})};g.appendChild(b)});wrap.appendChild(g)});
    pane.appendChild(wrap)}
  function profForm(pane,o){var av=o.av,newPh=null,hadPh=o.av===PHOTO;pane.appendChild(E("span","pe-lab","เลือกรูปโปรไฟล์"));avGrid(pane,av,function(k){av=k},function(d,err){if(d)newPh=d;else if(err){msg.textContent=err}});
    var l=E("label","pe-row");l.appendChild(E("span",null,"ชื่อผู้ใช้"));var nm=E("input");nm.maxLength=24;nm.placeholder="ชื่อเล่นที่เพื่อนเห็นบนกระดาน";if(o.name)nm.value=o.name;l.appendChild(nm);pane.appendChild(l);
    var em=null;if(o.email&&MAILON){var le=E("label","pe-row");le.appendChild(E("span",null,"อีเมล (ส่งรหัสผู้ใช้ให้ ใช้กู้คืนรหัสได้)"));em=E("input");em.type="email";em.autocomplete="email";em.placeholder="name@example.com";le.appendChild(em);pane.appendChild(le)}
    var ck=E("label","ns-ck");var cb=E("input");cb.type="checkbox";cb.checked=o.lb!==false;ck.appendChild(cb);ck.appendChild(E("span",null,"แสดงชื่อบนกระดานคะแนน"));pane.appendChild(ck);
    var msg=E("p","ns-msg","");pane.appendChild(msg);var r=E("div","ns-acts");
    if(o.skip){var skip=E("button","ns-link",o.skipLabel||"ข้ามไปก่อน");skip.type="button";skip.onclick=o.skip;r.appendChild(skip)}
    var go=E("button","btn ns-go",o.btn||"บันทึก");go.type="button";r.appendChild(go);pane.appendChild(r);
    go.onclick=function(){var v=nm.value.replace(/\s+/g," ").trim().slice(0,24);if(!v){msg.textContent="ใส่ชื่อผู้ใช้ก่อนนะ";nm.focus();return}
      var mail=em?em.value.trim():"";if(mail&&!EMRE.test(mail)){msg.textContent="รูปแบบอีเมลไม่ถูกต้อง";em.focus();return}
      go.disabled=true;msg.textContent="";var oldTxt=go.textContent;go.textContent="กำลังตรวจชื่อ…";
      post("name",{name:v}).then(function(j){return j._s},function(){return 0}).then(function(st){
        if(st===409){go.disabled=false;go.textContent=oldTxt;msg.textContent="ชื่อ “"+v+"” มีผู้ใช้ในระบบแล้ว ลองชื่ออื่นนะ";nm.focus();nm.select();return}
        CLASH=false;go.textContent=oldTxt;save()})};
    function save(){var v=nm.value.replace(/\s+/g," ").trim().slice(0,24);var mail=em?em.value.trim():"";
      var wasOn=onBoard();ls("ns_lb",cb.checked?"1":"0");var old={};try{old=BANK.PROF.data||{}}catch(e){}
      var phStep=Promise.resolve(true);
      if(av===PHOTO&&newPh)phStep=post("photo",{data:newPh}).then(function(j){if(j.ok){ls("ns_photo",newPh);phLoad();return true}msg.textContent=j.error==="too_big"?"รูปใหญ่เกินไป ลองรูปอื่น":"อัปโหลดรูปไม่สำเร็จ ลองใหม่อีกครั้ง";return false},function(){msg.textContent="อัปโหลดรูปไม่สำเร็จ (ออฟไลน์?)";return false});
      else if(av!==PHOTO&&(hadPh||phData()))phStep=post("photo",{off:1}).then(function(){ls("ns_photo",null);phLoad();return true},function(){return true});
      else if(av===PHOTO&&!phData()){msg.textContent="เลือกไฟล์รูปก่อน หรือเลือกตัวละครแทน";phStep=Promise.resolve(false)}
      phStep.then(function(ok){if(!ok){go.disabled=false;return}
      Promise.resolve(BANK.profSave({name:v,tag:old.tag||"",av:av,locked:true})).then(function(){
        var pr=cb.checked?lbPush(true):(wasOn?api("lb",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({off:1})}).then(function(){ls("ns_lbsig",null)}).catch(function(){}):Promise.resolve());
        return pr}).then(function(){var mp=mail?mailLink(mail).then(function(j){return{mail:mail,ok:!!j.ok,err:j.error}},function(){return{mail:mail,ok:false}}):Promise.resolve(null);
          return mp}).then(function(mr){try{BANK.render(true)}catch(e){}o.done(mr)})})}
    if(!o.name)setTimeout(function(){try{nm.focus()}catch(e){}},60)}
  function editProfile(){var p=prof();var o=modal();o.w.appendChild(E("h3",null,"แก้ไขโปรไฟล์"));
    profForm(o.w,{name:p?p.name:"",av:p?p.av:(ANI()[0]||1),lb:onBoard(),btn:"บันทึก",skip:o.close,skipLabel:"ยกเลิก",done:o.close});o.m.onclick=function(e){if(e.target===o.m)o.close()}}

  /* ---- first-visit onboarding ---- */
  function onboard(force){if(!window.BANK||!window.NS)return;if(!force&&(prof()||ls("ns_onb")))return;if(document.querySelector(".ns-modal"))return;
    var o=modal();var w=o.w;var an=ANI();var av=an.length?an[Math.floor(Math.random()*an.length)]:1;
    function step1(){w.textContent="";w.appendChild(E("h3",null,"ยินดีต้อนรับสู่ LubDub 🫀"));
      var tabs=E("div","ns-tabs");var t1=E("button","on","ผู้ใช้ใหม่"),t2=E("button",null,"มีรหัสแล้ว");t1.type=t2.type="button";tabs.appendChild(t1);tabs.appendChild(t2);w.appendChild(tabs);
      var pane=E("div");w.appendChild(pane);
      function newUser(){pane.textContent="";t1.className="on";t2.className="";profForm(pane,{av:av,lb:true,email:true,btn:"ถัดไป",skip:function(){ls("ns_onb","skip");o.close()},done:function(mr){ls("ns_onb","done");step2(mr)}})}
      function hasCode(){pane.textContent="";t1.className="";t2.className="on";pane.appendChild(E("p",null,"วางรหัสผู้ใช้จากเครื่องที่เคยใช้ ความคืบหน้าและโปรไฟล์จะถูกดึงมา"));loginForm(pane,null);forgotForm(pane);var old=E("button","ns-link","มีรหัสสำรองจากเวอร์ชัน claude.ai (ขึ้นต้น R2Z:) กดที่นี่");old.type="button";old.onclick=function(){ls("ns_onb","done");o.close();try{BANK.bkPanel()}catch(e){}};pane.appendChild(old);
        var skip=E("button","ns-link","ข้ามไปก่อน");skip.type="button";skip.onclick=function(){ls("ns_onb","skip");o.close()};pane.appendChild(skip)}
      t1.onclick=newUser;t2.onclick=hasCode;newUser()}
    function step2(mr){w.textContent="";var p=prof();var hd=E("div","ns-me");hd.appendChild(avEl(p?p.av:av));hd.appendChild(E("b",null,p?p.name:""));w.appendChild(hd);
      w.appendChild(E("h3",null,"เก็บรหัสผู้ใช้ไว้"));w.appendChild(E("p",null,"รหัสนี้ใช้เข้าสู่ระบบในเครื่องอื่น (มือถือ/iPad) ถ้าล้างเบราว์เซอร์แล้วไม่มีรหัส ความคืบหน้าจะกู้คืนไม่ได้"));codeBlock(w);if(mr){w.appendChild(E("p",mr.ok?"ns-ok":"ns-msg",mr.ok?"ส่งรหัสไปที่ "+mr.mail+" แล้ว ✓ (ถ้าไม่เห็น เช็กใน Spam)":(mr.err==="rate"?"ส่งอีเมลถี่เกินไป ลองใหม่ภายหลัง":"ส่งอีเมลไม่สำเร็จ บันทึกเป็นไฟล์ไว้ก่อนนะ")))}
      var r=E("div","ns-acts");var done=E("button","btn ns-go","เริ่มทำข้อสอบ");done.type="button";done.onclick=o.close;r.appendChild(done);w.appendChild(r)}
    step1()}
  function maybeOnboard(){var n=0;(function tick(){if(!window.BANK||!BANK.PROF){if(n++<20)setTimeout(tick,250);return}setTimeout(function(){onboard(false)},1200)})()}
  document.addEventListener("DOMContentLoaded",maybeOnboard);

  /* ---- what's-new popup "ตอนนี้ในคลังมีอะไรบ้างส์" (user 6 Dec): no counts; NEW = new set, เพิ่มข้อ = more questions in an existing set.
     Shows once per session until the box is ticked; ticking stores WN_VER so it stays hidden until WN_VER changes. Open anytime with #new. ---- */
  var WN_VER="2026-12-13";
  var WN=[["🫀","CVS · RAID209",[["Summative RA56 · RA57 · RA58","n"],["Summative RA59","n"],["RA60 (ข้อที่รุ่นพี่จำมา)","n"],["MOCK EXAM RA60","n"]]],
    ["🩺","ระหว่างเรียน",[["Formative 1 · 2","n"],["TBL"],["Exercise"],["Lab pre/post-test"]]],
    ["🗂️","บัตรคำถาม",[["SAQ / ข้อเขียน","n"]]],
    ["⏳","เร็ว ๆ นี้",[["Renal RAID211"],["Neuro II RAID215"],["Respi RAID216"]]]];
  function wnBrain(){var ns="http://www.w3.org/2000/svg",v=document.createElementNS(ns,"svg");v.setAttribute("viewBox","0 0 16 16");v.setAttribute("shape-rendering","crispEdges");v.setAttribute("class","wn-mascot");v.setAttribute("aria-hidden","true");
    [[4,3,8,6,"#f4a6b8"],[5,2,6,1,"#f4a6b8"],[6,3,1,1,"#c96a86"],[9,3,1,2,"#c96a86"],[5,4,1,1,"#c96a86"],[10,5,1,1,"#c96a86"],[6,6,1,1,"#1d2033"],[9,6,1,1,"#1d2033"],[7,8,2,1,"#c96a86"],[7,9,2,5,"#e88aa2"]].forEach(function(q){var r=document.createElementNS(ns,"rect");r.setAttribute("x",q[0]);r.setAttribute("y",q[1]);r.setAttribute("width",q[2]);r.setAttribute("height",q[3]);r.setAttribute("fill",q[4]);v.appendChild(r)});return v}
  function wnOpen(){if(document.querySelector(".wn-modal"))return;
    var m=E("div","pcmodal wn-modal");var w=E("div","wn");w.setAttribute("role","dialog");w.setAttribute("aria-labelledby","wnh");m.appendChild(w);
    function close(){if(cb.checked)ls("ns_wn",WN_VER);try{sessionStorage.setItem("ns_wn_s",WN_VER)}catch(e){}m.remove();document.removeEventListener("keydown",esc)}
    function esc(e){if(e.key==="Escape")close()}
    var x=E("button","wn-x","×");x.type="button";x.setAttribute("aria-label","ปิด");x.onclick=close;w.appendChild(x);
    var hd=E("div","wn-hd");hd.appendChild(wnBrain());var tt=E("div");tt.appendChild(E("div","wn-k","LubDub · อัปเดต 13 ธ.ค."));
    var h=E("h3");h.id="wnh";h.appendChild(document.createTextNode("ตอนนี้ในคลัง"));h.appendChild(E("br","m"));h.appendChild(document.createTextNode("มีอะไรบ้าง"));h.appendChild(E("em",null,"ส์"));tt.appendChild(h);hd.appendChild(tt);w.appendChild(hd);
    var g=E("div","wn-grid");WN.forEach(function(c){var col=E("div","wn-col");var h4=E("h4");h4.appendChild(E("i",null,c[0]));h4.appendChild(document.createTextNode(c[1]));col.appendChild(h4);
      var ul=E("ul");c[2].forEach(function(it){var li=E("li",it[1]||null,it[0]);if(it[1]==="n")li.appendChild(E("span","wn-tag new","NEW"));if(it[1]==="a")li.appendChild(E("span","wn-tag add","เพิ่มข้อ"));ul.appendChild(li)});col.appendChild(ul);g.appendChild(col)});w.appendChild(g);
    var ft=E("div","wn-foot");var lb=E("label");var cb=E("input");cb.type="checkbox";lb.appendChild(cb);lb.appendChild(document.createTextNode(" ไม่ต้องแสดงจนกว่าจะมีของใหม่"));ft.appendChild(lb);
    var go=E("button","wn-go","เริ่มทำข้อสอบ");go.type="button";go.onclick=close;ft.appendChild(go);w.appendChild(ft);
    m.addEventListener("click",function(e){if(e.target===m)close()});document.addEventListener("keydown",esc);document.body.appendChild(m)}
  function wnMaybe(){if(ls("ns_wn")===WN_VER)return;try{if(sessionStorage.getItem("ns_wn_s")===WN_VER)return}catch(e){}
    var n=0;(function tick(){if(document.querySelector(".ns-modal,.clk,.pcmodal,.ns-arc")){if(n++<150)setTimeout(tick,2000);return}wnOpen()})()}
  function wnHash(){if(location.hash==="#new"){try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}wnOpen()}}
  document.addEventListener("DOMContentLoaded",function(){setTimeout(wnMaybe,2600);wnHash()});window.addEventListener("hashchange",wnHash);

  /* ---- countdown ---- */
  function countdown(){examSync();var now=new Date(Date.now()+7*3600e3);var t=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
    var ex=Date.UTC(EXAM[0],EXAM[1]-1,EXAM[2]);var d=Math.round((ex-t)/864e5);var c=document.getElementById("ns-cd");
    if(d<0){if(c)c.remove();return}
    if(!c){c=E("div","ns-cd");c.id="ns-cd";c.setAttribute("role","status");document.body.appendChild(c)}
    var h=examHrs();c.textContent="";
    if(d<=1&&h>0){c.appendChild(E("b",null,String(h)));c.appendChild(E("span",null,"ชม. ถึง "+EXAM_TXT+" 09:00"))}
    else if(d===0){c.appendChild(E("b",null,"วันนี้สอบ"));c.appendChild(E("span",null,"สู้ ๆ"))}
    else{c.appendChild(E("b",null,String(d)));c.appendChild(E("span",null,"วันถึง "+EXAM_TXT))}
    c.classList.toggle("hot",d<=3)}
  /* hours left until exam start (09:00 Bangkok = 02:00 UTC), rounded up */
  function examHrs(){return Math.ceil((Date.UTC(EXAM[0],EXAM[1]-1,EXAM[2],2)-Date.now())/3600e3)}
  document.addEventListener("DOMContentLoaded",function(){countdown();setInterval(countdown,60000)});window.addEventListener("lb-blk",function(){countdown()});
  /* ---- move the XP-box buttons (หน้าแรก, เหรียญ, ทีมงาน …) to the top-right with the profile badge ---- */
  function topbar(){var h=document.querySelector("header.top");if(!h||h.querySelector(".ns-topbar"))return;var acts=h.querySelector(".xp-acts"),badge=document.getElementById("mebadge");if(!acts)return;
    var bar=E("div","ns-topbar");bar.appendChild(acts);if(badge)bar.appendChild(badge);h.insertBefore(bar,h.firstChild);var xb=h.querySelector(".xpbar");if(xb)xb.classList.add("ns-noacts")}
  document.addEventListener("DOMContentLoaded",topbar);
  /* tap the profile badge (top-right) to edit picture / name */
  document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#mebadge");if(b&&prof())editProfile()});
  document.addEventListener("keydown",function(e){if((e.key==="Enter"||e.key===" ")&&e.target&&e.target.id==="mebadge"&&prof()){e.preventDefault();editProfile()}});
  document.addEventListener("DOMContentLoaded",function(){var b=document.getElementById("mebadge");if(b){b.setAttribute("role","button");b.tabIndex=0;b.title="แตะเพื่อแก้ไขรูปและชื่อ";b.setAttribute("aria-label","แก้ไขโปรไฟล์")}});

  /* ==================== สวนของฉัน · pixel garden (spend XP on seeds; never changes level / leaderboard XP) ==================== */
  var GKEY="ns_game",GW=null,MIN=60000;
  function today(){return new Date(Date.now()+7*3600e3).toISOString().slice(0,10)}
  function gNew(){return{spent:0,free:{},garden:{n:6,plots:[],bag:0,pts:0,u:0}}}
  function gFix(w){if(!w||typeof w!=="object")w=gNew();w.free=w.free||{};var g=w.garden||(w.garden={});g.n=g.n||6;g.plots=g.plots||[];g.bag=g.bag||0;g.pts=g.pts||0;g.u=g.u||0;while(g.plots.length<g.n)g.plots.push(null);return w}
  function gLoad(){if(GW)return GW;try{GW=JSON.parse(ls(GKEY)||"null")}catch(e){}GW=gFix(GW);return GW}
  var gT=null;function gSave(){GW.garden.u=Date.now();ls(GKEY,JSON.stringify(GW));if(!gT)gT=setTimeout(gFlush,15000)}
  function gFlush(){clearTimeout(gT);gT=null;if(!GW)return;var body=JSON.stringify(GW);NS.uid().then(function(u){return api("doc?c="+encodeURIComponent("data/users/"+u)+"&id=game_lb",{method:"PUT",headers:{"content-type":"application/json"},body:body,keepalive:true})}).catch(function(){})}
  document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden"&&gT)gFlush()});
  function gPull(){gLoad();return NS.uid().then(function(u){return api("doc?c="+encodeURIComponent("data/users/"+u)+"&id=game_lb")}).then(function(r){var c=r&&r.data;if(!c||typeof c!=="object")return;c=gFix(c);
      var sp=Math.max(GW.spent||0,c.spent||0);if((c.garden.u||0)>(GW.garden.u||0))GW.garden=c.garden;GW.spent=sp;Object.keys(c.free).forEach(function(k){if((c.free[k]||"")>(GW.free[k]||""))GW.free[k]=c.free[k]});ls(GKEY,JSON.stringify(GW))}).catch(function(){})}
  function xpNow(){try{return BANK.xpCalc().x}catch(e){return 0}}
  function coins(){gLoad();return Math.max(0,xpNow()-(GW.spent||0))}
  function spend(n){if(coins()<n)return false;GW.spent=(GW.spent||0)+n;return true}

  /* plants: cost in XP, minutes per stage (seed→sprout→young→grown), harvest every N minutes, flowers per harvest */
  var PL={
    sun:{n:"ทานตะวัน",c:20,d:[10,30,60],h:120,f:2},
    tul:{n:"ทิวลิป",c:30,d:[20,60,120],h:180,f:3},
    cac:{n:"กระบองเพชร",c:40,d:[30,120,240],h:360,f:5},
    mng:{n:"ต้นมะม่วง",c:60,d:[60,240,480],h:480,f:8},
    sak:{n:"ซากุระ",c:100,d:[120,360,720],h:720,f:14},
    bon:{n:"บอนไซ",c:150,d:[240,720,1440],h:1440,f:28}
  };
  var DE={fen:{n:"รั้วไม้",c:10},mail:{n:"ตู้จดหมาย",c:20},lamp:{n:"โคมไฟ",c:30},bench:{n:"ม้านั่ง",c:40},pond:{n:"บ่อปลา",c:60},cat:{n:"แมวนอนเล่น",c:80}};
  var PLOT_COST=50,PLOT_MAX=12;

  /* ---- 16x16 pixel sprites ---- */
  function tile(fn){var c=document.createElement("canvas");c.width=c.height=16;var g=c.getContext("2d");var r=function(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)};
    r(0,0,16,16,"#8fcf7a");r(0,12,16,4,"#7a5230");r(0,12,16,1,"#5e3f24");r(2,14,2,1,"#5e3f24");r(9,15,3,1,"#5e3f24");r(13,13,1,1,"#5e3f24");r(1,3,1,1,"#a6dc92");r(12,1,1,1,"#a6dc92");r(6,5,1,1,"#a6dc92");fn&&fn(r);return c}
  var G1="#3e8e41",G2="#5fb85a",BR="#7a4a26";
  function spSeed(r){r(5,11,6,2,"#5e3f24");r(7,10,2,1,"#e8cf55")}
  function spSprout(r){r(7,8,1,4,G1);r(5,7,2,1,G2);r(6,8,1,1,G2);r(9,6,2,1,G2);r(8,7,1,1,G2)}
  var SP={
    sun:[function(r){r(7,5,2,7,G1);r(4,8,3,2,G2);r(9,7,3,2,G2);r(6,3,4,2,G2)},function(r){r(7,6,2,6,G1);r(4,9,3,2,G2);r(9,8,3,2,G2);r(4,0,8,6,"#f5c542");r(3,1,1,4,"#f5c542");r(12,1,1,4,"#f5c542");r(6,2,4,2,"#7a4a26")}],
    tul:[function(r){r(7,6,1,6,G1);r(5,8,2,3,G2);r(9,7,2,4,G2)},function(r){r(7,6,1,6,G1);r(5,8,2,3,G2);r(9,7,2,4,G2);r(5,2,6,4,"#e0475b");r(5,1,1,1,"#e0475b");r(7,1,2,1,"#e0475b");r(10,1,1,1,"#e0475b");r(6,3,1,2,"#f07a8a")}],
    cac:[function(r){r(6,6,4,6,"#4caf50");r(7,7,1,4,"#3e8e41")},function(r){r(6,3,4,9,"#4caf50");r(7,4,1,7,"#3e8e41");r(3,6,3,2,"#4caf50");r(3,4,1,3,"#4caf50");r(10,5,3,2,"#4caf50");r(12,3,1,3,"#4caf50");r(7,1,2,2,"#ff8fb1")}],
    mng:[function(r){r(7,7,2,5,BR);r(4,3,8,5,"#4e9a3a");r(5,2,6,1,"#4e9a3a")},function(r){r(7,8,2,4,BR);r(2,1,12,8,"#3f8a32");r(3,0,10,1,"#3f8a32");r(4,3,2,1,"#5fb85a");r(9,2,2,1,"#5fb85a");r(4,6,2,2,"#f29e38");r(9,5,2,2,"#f29e38");r(11,7,1,2,"#f29e38")}],
    sak:[function(r){r(7,6,2,6,BR);r(4,3,8,4,"#f7b6c8");r(5,2,6,1,"#f7b6c8")},function(r){r(7,7,2,5,BR);r(5,9,2,1,BR);r(2,1,12,7,"#f7b6c8");r(3,0,10,1,"#f7b6c8");r(4,2,1,1,"#ffffff");r(9,1,1,1,"#ffffff");r(11,4,1,1,"#ffffff");r(5,5,1,1,"#e88aa2");r(10,6,1,1,"#e88aa2");r(13,10,1,1,"#f7b6c8");r(3,11,1,1,"#f7b6c8")}],
    bon:[function(r){r(4,10,8,2,"#a0522d");r(7,6,2,4,BR);r(5,4,6,3,"#3f8a32")},function(r){r(3,10,10,2,"#a0522d");r(4,12,8,1,"#7a3d20");r(7,7,2,3,BR);r(6,6,2,1,BR);r(9,5,2,1,BR);r(3,3,5,3,"#3f8a32");r(8,2,6,3,"#3f8a32");r(5,1,3,2,"#4e9a3a");r(10,4,1,1,"#5fb85a")}]
  };
  var DS={
    fen:function(r){for(var x=1;x<16;x+=4){r(x,5,2,8,"#c9a27e");r(x,4,2,1,"#e8d2b8")}r(0,7,16,1,"#a07a52");r(0,10,16,1,"#a07a52")},
    mail:function(r){r(7,7,2,5,"#7a4a26");r(4,3,8,5,"#b0304a");r(4,2,7,1,"#b0304a");r(11,3,1,2,"#e0475b");r(5,5,5,1,"#521d2a")},
    lamp:function(r){r(7,4,2,8,"#3b3f52");r(6,11,4,1,"#3b3f52");r(5,1,6,3,"#3b3f52");r(6,2,4,2,"#ffe9a8");r(4,0,8,1,"#3b3f52")},
    bench:function(r){r(2,6,12,2,"#a0703f");r(2,8,12,1,"#7a5230");r(2,9,12,2,"#a0703f");r(3,11,1,2,"#5e3f24");r(12,11,1,2,"#5e3f24")},
    pond:function(r){r(2,6,12,6,"#6bb6e8");r(3,5,10,1,"#6bb6e8");r(3,12,10,1,"#6bb6e8");r(1,7,1,4,"#6bb6e8");r(14,7,1,4,"#6bb6e8");r(4,7,3,1,"#bfe3f7");r(9,9,2,1,"#f29e38");r(11,9,1,1,"#f29e38")},
    cat:function(r){var o="#f28c28";r(3,8,9,4,o);r(10,6,4,4,o);r(10,5,1,1,o);r(13,5,1,1,o);r(11,7,1,1,"#1d2033");r(12,8,1,1,"#f26d85");r(1,10,2,1,o);r(0,9,1,1,o);r(5,8,1,2,"#c9661c");r(7,8,1,2,"#c9661c");r(13,7,1,1,"#1d2033")}
  };
  function stageOf(p,now){var d=PL[p.k].d;return Math.min(p.s,3)}
  function grow(p,now){if(!p||p.dec)return false;var ch=false,d=PL[p.k].d;while(p.s<3&&p.w&&now-p.ts>=d[p.s]*MIN){p.ts+=d[p.s]*MIN;p.s++;p.w=false;ch=true}return ch}
  function sprite(p){return tile(function(r){if(!p)return;if(p.dec){DS[p.k](r);return}if(p.s===0)spSeed(r);else if(p.s===1)spSprout(r);else SP[p.k][p.s===2?0:1](r)})}
  function fmtMin(m){m=Math.max(1,Math.ceil(m));return m>=60?Math.floor(m/60)+" ชม."+(m%60?" "+(m%60)+" น.":""):m+" นาที"}
  function untilHarvest(p,now){var P=PL[p.k];if(p.s>=3)return Math.max(0,P.h-(now-(p.hv||p.ts))/MIN);var m=p.w?Math.max(0,P.d[p.s]-(now-p.ts)/MIN):P.d[p.s];for(var k=p.s+1;k<3;k++)m+=P.d[k];return m+P.h}
  function fmtShort(m){m=Math.max(1,Math.ceil(m));if(m<60)return m+"น.";var h=Math.floor(m/60),r=m%60;if(h>=24){var d=Math.floor(h/24);h=h%24;return d+"วัน"+(h?h+"ชม.":"")}return h+"ชม."+(r?r+"น.":"")}
  function status(p,now){if(p.dec)return{t:DE[p.k].n};var P=PL[p.k];if(p.s<3){if(!p.w)return{t:"ต้องรดน้ำ 💧 · ถ้ารดตอนนี้ เก็บได้ใน "+fmtMin(untilHarvest(p,now)),need:"w"};return{t:"โตขั้นต่อไปใน "+fmtMin(P.d[p.s]-(now-p.ts)/MIN)+" · เก็บได้ใน "+fmtMin(untilHarvest(p,now))}}
    var left=P.h-(now-(p.hv||p.ts))/MIN;return left<=0?{t:"เก็บได้! 🌼",need:"h"}:{t:"เก็บได้อีกครั้งใน "+fmtMin(left)}}

  /* ---------- page shell + animated farm scene ---------- */
  var ARC=null,TICK=null,SEL=-1,FARM=null;
  function arcOpen(){gLoad();if(ARC)ARC.remove();ARC=E("div","ns-arc");ARC.setAttribute("role","dialog");ARC.setAttribute("aria-label","สวนของฉัน");
    var top=E("div","ns-arc-top");var back=E("button","btn ns-arc-x","✕ ปิด");back.type="button";back.onclick=arcClose;top.appendChild(back);
    top.appendChild(E("b","ns-arc-t","🌱 สวนของฉัน"));var cn=E("span","ns-coin");cn.id="ns-coin";top.appendChild(cn);ARC.appendChild(top);
    var body=E("div","ns-arc-b");body.id="ns-arc-b";ARC.appendChild(body);document.body.appendChild(ARC);document.documentElement.classList.add("ns-noscroll");
    garden();gPull().then(function(){if(ARC){farmLayout();garden(true)}});TICK=setInterval(function(){if(ARC)tickGrow()},20000)}
  function arcClose(){clearInterval(TICK);if(FARM){cancelAnimationFrame(FARM.raf);FARM=null}if(ARC){ARC.remove();ARC=null}document.documentElement.classList.remove("ns-noscroll")}
  function coinPaint(bump){var c=document.getElementById("ns-coin");if(c){gLoad();c.textContent="🪙 "+coins().toLocaleString()+" XP · 🌼 "+GW.garden.bag;if(bump){c.classList.remove("bump");void c.offsetWidth;c.classList.add("bump")}}}
  function tickGrow(){var ch=false,now=Date.now();GW.garden.plots.forEach(function(p){if(grow(p,now))ch=true});if(ch){gSave();info()}}
  function gScore(){var G=GW.garden,v=G.pts||0;G.plots.forEach(function(p){if(p&&p.dec)v+=DE[p.k].c});return v}
  var lastPost=0;function postScore(force){var now=Date.now();if(!force&&now-lastPost<20000)return;lastPost=now;post("game/score",{g:"garden_lb",score:gScore()}).catch(function(){})}
  function toast(t){var x=E("div","ns-toast",t);document.body.appendChild(x);setTimeout(function(){x.remove()},1800)}
  function ready(p,now){return p&&!p.dec&&p.s>=3&&now-(p.hv||p.ts)>=PL[p.k].h*MIN}
  function thirsty(p){return p&&!p.dec&&p.s<3&&!p.w}

  /* --- sound (off by default) --- */
  var AC=null;function snd(type){if(ls("ns_snd")!=="1")return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();var t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.connect(g);g.connect(AC.destination);
    var F={pop:[520,880,.12,"square"],water:[300,180,.25,"sine"],dig:[140,90,.15,"triangle"],coin:[880,1320,.18,"square"],buy:[440,660,.15,"triangle"]}[type]||[440,440,.1,"sine"];
    o.type=F[3];o.frequency.setValueAtTime(F[0],t);o.frequency.exponentialRampToValueAtTime(F[1],t+F[2]);g.gain.setValueAtTime(.06,t);g.gain.exponentialRampToValueAtTime(.001,t+F[2]);o.start(t);o.stop(t+F[2]+.02)}catch(e){}}

  /* --- layout --- */
  var FW=176,COLS=4,CW=32,CH=30,FX=22,FY=50;
  function cells(){var G=GW.garden;return G.n+(G.n<PLOT_MAX?1:0)}
  function cellXY(i){return{x:FX+(i%COLS)*CW,y:FY+Math.floor(i/COLS)*CH}}
  function farmLayout(){if(!FARM)return;var rows=Math.ceil(cells()/COLS),H=FY+rows*CH+20;FARM.H=H;var c=FARM.cv;c.width=FW;c.height=H;FARM.bg=bgCanvas(H);fitScale()}
  function fitScale(){if(!FARM)return;var w=FARM.wrap.clientWidth||FW,s=Math.max(1,Math.floor(w/FW));FARM.s=s;FARM.cv.style.width=FW*s+"px";FARM.cv.style.height=FARM.H*s+"px";labels()}
  var SEED=1;function rnd(){SEED=(SEED*16807)%2147483647;return SEED/2147483647}
  function bgCanvas(H){var c=document.createElement("canvas");c.width=FW;c.height=H;var g=c.getContext("2d");var r=function(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)};SEED=7;
    r(0,0,FW,H,"#8fcf7a");for(var k=0;k<260;k++){var x=Math.floor(rnd()*FW),y=Math.floor(rnd()*H);r(x,y,1,1,rnd()<.5?"#a6dc92":"#7fbf69");if(rnd()<.25){r(x,y-1,1,1,"#7fbf69");r(x+1,y,1,1,"#a6dc92")}}
    for(k=0;k<14;k++){x=Math.floor(rnd()*FW);y=FY-6+Math.floor(rnd()*(H-FY));if(x>FX-4&&x<FX+COLS*CW&&y>FY)continue;var fc=["#ffffff","#f5c542","#ff9db0"][k%3];r(x,y,1,1,fc);r(x-1,y,1,1,"#ffffffaa")}
    // path from the door down the left edge
    r(6,38,10,H-38,"#d8c095");for(y=40;y<H;y+=5)r(7+((y/5)%2),y,2,1,"#c4a97a");
    // house
    r(0,0,52,6,"#9c4a35");r(2,6,48,4,"#b5533c");r(4,10,44,4,"#c96a4e");for(x=3;x<50;x+=4)r(x,7,1,7,"#9c4a35");r(0,14,52,1,"#7a3a2a");
    r(4,15,44,20,"#e8d2b8");r(4,15,44,1,"#cdb497");r(8,20,10,8,"#7a5230");r(9,21,8,6,"#8ec5ff");r(12,21,1,6,"#7a5230");r(9,24,8,1,"#7a5230");r(9,21,3,2,"#cfe8ff");
    r(28,21,10,7,"#7a5230");r(29,22,8,5,"#8ec5ff");r(32,22,1,5,"#7a5230");r(29,22,3,2,"#cfe8ff");r(10,26,6,9,"#6b4423");r(10,26,6,1,"#4e3019");r(14,31,1,1,"#e8cf55");r(19,30,2,5,"#7a5230");
    r(4,35,44,2,"#b8a080");r(40,26,6,9,"#a0703f");r(40,26,6,1,"#7a5230");
    // fence
    for(x=54;x<FW;x+=6){r(x,30,2,9,"#c9a27e");r(x,29,2,1,"#e8d2b8")}r(52,32,FW-52,1,"#a07a52");r(52,36,FW-52,1,"#a07a52");
    // big tree top-right
    r(150,22,6,16,"#7a4a26");r(149,36,8,2,"#5e3f24");g.fillStyle="#3f8a32";g.beginPath();g.arc(153,14,15,0,7);g.fill();g.fillStyle="#4e9a3a";g.beginPath();g.arc(149,11,9,0,7);g.fill();g.beginPath();g.arc(159,15,8,0,7);g.fill();
    r(146,8,2,2,"#5fb85a");r(156,12,2,2,"#5fb85a");r(150,17,1,1,"#e0475b");r(158,7,1,1,"#e0475b");
    // little pond corner bottom-right
    r(FW-22,H-12,20,9,"#6bb6e8");r(FW-21,H-13,18,1,"#6bb6e8");r(FW-19,H-10,5,1,"#bfe3f7");r(FW-23,H-10,1,5,"#6bb6e8");
    return c}

  /* --- farmer sprite --- */
  var FC={H:"#e3b965",HD:"#b8893c",B:"#a0522d",S:"#f2c29b",HR:"#6b4423",SH:"#f4efe6",O:"#3b6fd6",OD:"#b0304a",BT:"#5e3f24",E:"#1d2033",CAN:"#8fa3b8",CAND:"#6f8398"};
  function farmer(g,px,py,dir,f,pose){var mir=dir==="left";var r=function(x,y,w,h,col){g.fillStyle=col;g.fillRect(mir?px+16-x-w:px+x,py+y,w,h)};var C=FC,cr=pose==="crouch"?2:0;
    g.fillStyle="rgba(0,0,0,.18)";g.fillRect(px+4,py+15,8,2);
    var side=dir==="left"||dir==="right";
    if(side){r(5,0+cr,6,3,C.H);r(5,2+cr,6,1,C.B);r(4,3+cr,10,1,C.HD);r(6,4+cr,5,4,C.S);r(5,4+cr,2,3,C.HR);r(9,5+cr,1,1,C.E);r(11,6+cr,1,1,C.S);
      r(5,8+cr,6,3,C.SH);r(6,8+cr,4,5-cr,C.O);r(8,9+cr,2,3,C.SH);r(8,12+cr,2,1,C.S);
      if(cr)r(5,13,6,2,C.OD);else if(f%2){r(5,13,2,2,C.OD);r(9,13,2,1,C.OD);r(5,15,2,1,C.BT);r(9,14,2,1,C.BT)}else{r(6,13,2,2,C.OD);r(8,13,2,2,C.OD);r(6,15,2,1,C.BT);r(8,15,2,1,C.BT)}}
    else{var up=dir==="up";r(5,0+cr,6,3,C.H);r(5,2+cr,6,1,C.B);r(3,3+cr,10,1,C.HD);
      if(up){r(5,4+cr,6,4,C.HR);r(4,4+cr,1,2,C.HR);r(11,4+cr,1,2,C.HR)}else{r(5,4+cr,6,4,C.S);r(4,4+cr,1,3,C.HR);r(11,4+cr,1,3,C.HR);r(6,5+cr,1,1,C.E);r(9,5+cr,1,1,C.E);r(6,7+cr,1,1,"#f7a8a8");r(9,7+cr,1,1,"#f7a8a8")}
      r(4,8+cr,8,3,C.SH);if(up){r(5,8+cr,1,3,C.O);r(10,8+cr,1,3,C.O)}else{r(6,8+cr,4,3,C.O);r(5,8+cr,1,2,C.O);r(10,8+cr,1,2,C.O)}r(4,11+cr,8,2-(cr?1:0),C.O);
      if(pose==="crouch"){r(2,6,2,3,C.SH);r(12,6,2,3,C.SH);r(2,5,2,1,C.S);r(12,5,2,1,C.S)}else{r(3,9,1,3,C.SH);r(12,9,1,3,C.SH);r(3,12,1,1,C.S);r(12,12,1,1,C.S)}
      if(cr)r(5,13,6,2,C.OD);else if(f%4===1){r(5,13,2,1,C.OD);r(5,14,2,1,C.BT);r(9,13,2,2,C.OD);r(9,15,2,1,C.BT)}else if(f%4===3){r(5,13,2,2,C.OD);r(5,15,2,1,C.BT);r(9,13,2,1,C.OD);r(9,14,2,1,C.BT)}else{r(5,13,2,2,C.OD);r(9,13,2,2,C.OD);r(5,15,2,1,C.BT);r(9,15,2,1,C.BT)}
      if(pose==="water"){var t=f%2;r(11,2-t,5,3,C.CAN);r(12,1-t,2,1,C.CAND);r(15,0-t*2,2,1,C.CAN);r(16,-1-t*2,1,1,C.CAND);r(12,9,1,1,C.S)}}}

  /* --- the scene object --- */
  function farmMount(host){var wrap=E("div","ns-farm");var cv=E("canvas","ns-farmcv");wrap.appendChild(cv);var lay=E("div","ns-labels");wrap.appendChild(lay);host.appendChild(wrap);
    FARM={wrap:wrap,cv:cv,lay:lay,lt:0,g:cv.getContext("2d"),s:2,H:120,bg:null,t0:performance.now(),last:performance.now(),q:[],busy:{},parts:[],
      man:{x:13,y:44,dir:"down",f:0,ft:0,pose:"idle",task:null,at:0,idle:0},bf:[{x:60,y:60,p:0},{x:120,y:90,p:2}],clouds:[{x:-40,y:70,w:46},{x:90,y:120,w:34}]};
    farmLayout();cv.addEventListener("click",farmClick);window.addEventListener("resize",fitScale);
    var loop=function(now){if(!FARM)return;var dt=Math.min(.05,(now-FARM.last)/1000);FARM.last=now;step(dt,now);draw(now);if(now-FARM.lt>1000){FARM.lt=now;labels()}FARM.raf=requestAnimationFrame(loop)};FARM.raf=requestAnimationFrame(loop)}
  function hourBKK(){var d=new Date(Date.now()+7*3600e3);return d.getUTCHours()+d.getUTCMinutes()/60}
  function farmClick(ev){var b=FARM.cv.getBoundingClientRect(),x=(ev.clientX-b.left)/b.width*FW,y=(ev.clientY-b.top)/b.height*FARM.H;
    var i=Math.floor((x-FX)/CW)+Math.floor((y-FY)/CH)*COLS;if(x<FX||x>=FX+COLS*CW||y<FY||i<0||i>=cells())return;
    if(i===GW.garden.n)return buyPlot();plotTap(i)}
  function buyPlot(){var G=GW.garden;if(!spend(PLOT_COST))return toast("ขยายแปลงใช้ "+PLOT_COST+" XP · XP ยังไม่พอ");G.n++;G.plots.push(null);gSave();snd("buy");coinPaint(true);farmLayout();
    var c=cellXY(G.n-1);for(var k=0;k<14;k++)puff(c.x+16,c.y+19,"#8a5a34");toast("ได้แปลงใหม่ 🌱");info()}
  function enqueue(i,type,apply){if(FARM.busy[i])return false;FARM.busy[i]=type;FARM.q.push({i:i,type:type,apply:apply});return true}
  function spot(i){var c=cellXY(i);return{x:c.x+16,y:c.y+CH+3}}
  function step(dt,now){var m=FARM.man;
    if(!m.task&&FARM.q.length){m.task=FARM.q.shift();m.at=0}
    if(m.task){var tg=spot(m.task.i),dx=tg.x-m.x,dy=tg.y-m.y,d=Math.hypot(dx,dy);
      if(m.at===0&&d>1){var sp=62*dt;if(Math.abs(dx)>1){m.x+=Math.sign(dx)*Math.min(Math.abs(dx),sp);m.dir=dx>0?"right":"left"}else{m.x=tg.x;m.y+=Math.sign(dy)*Math.min(Math.abs(dy),sp);m.dir=dy>0?"down":"up"}m.pose="walk";m.ft+=dt;if(m.ft>.14){m.ft=0;m.f++}}
      else{m.dir="up";m.at+=dt;var T=m.task,dur=T.type==="water"?1.1:T.type==="harvest"?.75:T.type==="remove"?.7:.8;m.pose=T.type==="water"?"water":"crouch";m.ft+=dt;if(m.ft>.18){m.ft=0;m.f++}
        var c=cellXY(T.i);if(T.type==="water"&&Math.random()<.6)drop(m.x+8,m.y-17,c.x+16,c.y+19);if((T.type==="plant"||T.type==="remove")&&Math.random()<.25)puff(c.x+16,c.y+19,"#8a5a34");
        if(m.at>=dur){try{T.apply&&T.apply()}catch(e){}delete FARM.busy[T.i];m.task=null;m.pose="idle";m.idle=0;info();labels()}}}
    else{m.idle+=dt;m.pose=m.walkTo?"walk":"idle";if(m.walkTo){var dx2=m.walkTo.x-m.x,dy2=m.walkTo.y-m.y;if(Math.abs(dx2)+Math.abs(dy2)<1){m.walkTo=null;m.dir="down"}else{var s2=30*dt;if(Math.abs(dx2)>1){m.x+=Math.sign(dx2)*Math.min(Math.abs(dx2),s2);m.dir=dx2>0?"right":"left"}else{m.y+=Math.sign(dy2)*Math.min(Math.abs(dy2),s2);m.dir=dy2>0?"down":"up"}m.ft+=dt;if(m.ft>.18){m.ft=0;m.f++}}}
      else if(m.idle>5){m.idle=0;var rows=Math.ceil(cells()/COLS);m.walkTo=Math.random()<.35?{x:13,y:44}:{x:FX+8+Math.floor(Math.random()*(COLS*CW-16)),y:FY+CH*(1+Math.floor(Math.random()*rows))+3}}}
    FARM.parts=FARM.parts.filter(function(p){p.life-=dt;if(p.type==="item"){p.k=Math.min(1,p.k+dt*1.6);if(p.k>=1){GW.garden&&coinPaint(true);snd("coin");return false}return true}p.vy+=(p.g||0)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.type==="drop"&&p.vy>0&&p.y>=p.ty){splash(p.x,p.ty);return false}return p.life>0});
    FARM.bf.forEach(function(b,k){b.p+=dt;b.x+=Math.cos(b.p*.7+k)*14*dt+6*dt;b.y+=Math.sin(b.p*1.3+k)*10*dt;if(b.x>FW+6)b.x=-6;if(b.y<FY-8)b.y=FY-8;if(b.y>FARM.H-6)b.y=FARM.H-6});
    FARM.clouds.forEach(function(c){c.x+=4*dt;if(c.x>FW+20)c.x=-c.w-20})}
  function drop(x,y,tx,ty){FARM.parts.push({type:"drop",x:x,y:y,vx:(tx-x)*1.4+(Math.random()-.5)*14,vy:-38-Math.random()*12,g:150,ty:ty-3+Math.random()*6,life:2,col:"#6bb6e8"})}
  function splash(x,y){for(var k=0;k<3;k++)FARM.parts.push({type:"px",x:x,y:y,vx:(Math.random()-.5)*30,vy:-15-Math.random()*15,g:120,life:.35,col:"#bfe3f7"})}
  function puff(x,y,col){FARM.parts.push({type:"px",x:x+(Math.random()-.5)*10,y:y,vx:(Math.random()-.5)*24,vy:-18-Math.random()*20,g:70,life:.5+Math.random()*.3,col:col})}
  function sparkleAt(x,y){for(var k=0;k<6;k++)FARM.parts.push({type:"px",x:x,y:y,vx:Math.cos(k)*28,vy:Math.sin(k)*28-10,g:20,life:.5,col:k%2?"#ffe9a8":"#ffffff"})}
  function flyItem(x,y,n){var s=FARM.s,b=FARM.cv.getBoundingClientRect(),cn=document.getElementById("ns-coin"),tx=FW-8,ty=-6;if(cn){var cb=cn.getBoundingClientRect();tx=(cb.left+cb.width-14-b.left)/s;ty=(cb.top+cb.height/2-b.top)/s}
    for(var k=0;k<Math.min(5,n);k++)FARM.parts.push({type:"item",x0:x,y0:y,cx:x+(Math.random()-.5)*30,cy:y-30-Math.random()*20,tx:tx,ty:ty,k:-k*.12,life:9});floatTxt(x,y-8,"+"+n+" 🌼")}
  function floatTxt(x,y,t){var s=FARM.s,el=E("span","ns-float",t);el.style.left=(x*s)+"px";el.style.top=(y*s)+"px";FARM.wrap.appendChild(el);setTimeout(function(){el.remove()},1100)}
  function draw(now){var g=FARM.g,t=(now-FARM.t0)/1000,G=GW.garden,H=FARM.H;g.imageSmoothingEnabled=false;g.drawImage(FARM.bg,0,0);
    var r=function(x,y,w,h,col){g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),w,h)};var nowMs=Date.now();
    for(var i=0;i<cells();i++){var c=cellXY(i),p=G.plots[i],sel=i===SEL;
      if(i===G.n){g.strokeStyle="#ffffffaa";g.setLineDash([2,2]);g.strokeRect(c.x+3.5,c.y+8.5,25,19);g.setLineDash([]);r(c.x+15,c.y+14,2,8,"#ffffffcc");r(c.x+12,c.y+17,8,2,"#ffffffcc");continue}
      if(!p||!p.dec){var wet=p&&p.w&&p.s<3;r(c.x+3,c.y+10,26,18,wet?"#5a3a22":"#8a5a34");r(c.x+3,c.y+10,26,1,wet?"#4a2e1a":"#6e4628");for(var y=c.y+13;y<c.y+27;y+=4)r(c.x+5,y,22,1,wet?"#4a2e1a":"#6e4628");
        if(wet&&(Math.floor(t*2+i)%3===0)){r(c.x+8,c.y+15,1,1,"#9fd0f0");r(c.x+20,c.y+21,1,1,"#9fd0f0")}}
      if(p){var ox=c.x+8,oy=c.y+7,sw=0;if(!p.dec&&p.s>=2)sw=Math.sin(t*1.6+i*1.3)>.55?1:0;
        var rr=function(x,y,w,h,col){g.fillStyle=col;g.fillRect(ox+x+(y<9?sw:0),oy+y,w,h)};
        if(p.dec){var rd=function(x,y,w,h,col){g.fillStyle=col;g.fillRect(c.x+8+x,c.y+8+y,w,h)};DS[p.k](rd);if(p.k==="lamp"&&isNight())glow(c.x+16,c.y+11)}
        else if(p.s===0)spSeed(rr);else if(p.s===1)spSprout(rr);else SP[p.k][p.s===2?0:1](rr);
        if(ready(p,nowMs)){var ph=Math.floor(t*3+i)%4;var sx=c.x+(ph<2?6:24),sy=c.y+(ph%2?5:9);r(sx,sy-1,1,3,"#fff");r(sx-1,sy,3,1,"#fff");r(sx,sy,1,1,"#ffe9a8");if(Math.floor(t*2)%2)r(c.x+27,c.y+3,3,3,"#f5c542")}
        else if(thirsty(p)){var bob=Math.floor(t*2+i)%2;r(c.x+24,c.y+2+bob,5,6,"#ffffff");r(c.x+25,c.y+3+bob,3,4,"#6bb6e8");r(c.x+26,c.y+2+bob,1,1,"#6bb6e8")}}
      if(sel){g.strokeStyle="#ffffff";g.lineWidth=1;g.strokeRect(c.x+1.5,c.y+6.5,29,23)}}
    // butterflies + clouds
    FARM.bf.forEach(function(b,k){var fl=Math.floor(t*8+k)%2;var col=k?"#ff9db0":"#f5c542";r(b.x-1-fl,b.y,1+fl,2,col);r(b.x+1,b.y,1+fl,2,col);r(b.x,b.y,1,2,"#1d2033")});
    // particles
    FARM.parts.forEach(function(p){if(p.type==="item"){if(p.k<0)return;var k=p.k,a=1-k,x=a*a*p.x0+2*a*k*p.cx+k*k*p.tx,y=a*a*p.y0+2*a*k*p.cy+k*k*p.ty;r(x-1,y-2,3,1,"#f5c542");r(x-2,y-1,5,3,"#f5c542");r(x-1,y+2,3,1,"#f5c542");r(x,y,1,1,"#a0522d");return}r(p.x,p.y,1,1,p.col)});
    // farmer
    var m=FARM.man;farmer(g,Math.round(m.x-8),Math.round(m.y-16+(m.pose==="idle"&&Math.floor(t*1.5)%2?1:0)),m.dir,m.f,m.pose);
    // cloud shadows, then time-of-day tint
    g.fillStyle="rgba(29,32,51,.07)";FARM.clouds.forEach(function(c){g.beginPath();g.ellipse(c.x+c.w/2,c.y,c.w/2,6,0,0,7);g.fill()});
    var h=hourBKK();if(h>=17&&h<19){g.fillStyle="rgba(255,140,60,.13)";g.fillRect(0,0,FW,H)}else if(isNight()){g.fillStyle="rgba(20,28,70,.38)";g.fillRect(0,0,FW,H);
      for(var f=0;f<7;f++){var fx=(f*37+Math.sin(t*.6+f)*12+t*3)%FW,fy=FY+((f*29)%(H-FY))+Math.sin(t+f)*6;if(Math.sin(t*3+f*2)>0)r(fx,fy,1,1,"#fff3a0")}
      G.plots.forEach(function(p,i){if(p&&p.dec&&p.k==="lamp"){var c=cellXY(i);glow(c.x+16,c.y+11)}});r(9,21,8,6,"#ffe9a8");r(29,22,8,5,"#ffe9a8")}}
  /* countdown badge under every plant: minutes until it can be harvested */
  function labels(){if(!FARM)return;var L=FARM.lay,s=FARM.s,G=GW.garden,now=Date.now(),off=FARM.cv.offsetLeft+3;L.style.left=off+"px";L.style.width=FW*s+"px";L.style.height=FARM.H*s+"px";L.textContent="";
    G.plots.forEach(function(p,i){if(!p||p.dec||FARM.busy[i])return;var c=cellXY(i),t,cls="ns-lab";if(ready(p,now)){t="เก็บได้!";cls+=" go"}else if(thirsty(p)){t="💧"+fmtShort(untilHarvest(p,now));cls+=" dry"}else t=fmtShort(untilHarvest(p,now));
      var e=E("span",cls,t);e.style.left=((c.x+16)*s)+"px";e.style.top=((c.y+29)*s)+"px";L.appendChild(e)})}
  function isNight(){var h=hourBKK();return h>=19||h<6}
  function glow(x,y){var g=FARM.g,gr=g.createRadialGradient(x,y,1,x,y,16);gr.addColorStop(0,"rgba(255,233,168,.55)");gr.addColorStop(1,"rgba(255,233,168,0)");g.fillStyle=gr;g.fillRect(x-16,y-16,32,32)}

  /* --- actions (the farmer walks over, animates, then the change happens) --- */
  function doWater(i){var p=GW.garden.plots[i];if(!thirsty(p))return false;return enqueue(i,"water",function(){p.w=true;p.ts=Date.now();gSave();snd("water")})}
  function doHarvest(i){var p=GW.garden.plots[i];if(!ready(p,Date.now()))return false;return enqueue(i,"harvest",function(){var f=PL[p.k].f,G=GW.garden;p.hv=Date.now();G.bag+=f;G.pts+=f;gSave();postScore();snd("pop");var c=cellXY(i);sparkleAt(c.x+16,c.y+12);flyItem(c.x+16,c.y+12,f)})}
  function plotTap(i){var G=GW.garden,p=G.plots[i],now=Date.now();if(FARM&&FARM.busy[i])return;
    if(thirsty(p)){doWater(i);SEL=i;return info()}
    if(ready(p,now)){doHarvest(i);SEL=i;return info()}
    SEL=SEL===i?-1:i;info();var pn=document.getElementById("ns-gpanel");if(pn&&SEL>=0)setTimeout(function(){pn.scrollIntoView({block:"nearest",behavior:"smooth"})},30)}
  function waterAll(){var n=0;GW.garden.plots.forEach(function(p,i){if(doWater(i))n++});if(!n)toast("ไม่มีต้นไหนต้องรดน้ำตอนนี้")}
  function harvestAllAnim(){var n=0,now=Date.now();GW.garden.plots.forEach(function(p,i){if(ready(p,now)&&doHarvest(i))n++});if(!n)toast("ยังไม่มีดอกให้เก็บ")}

  /* --- DOM around the scene --- */
  function garden(soft){gLoad();var G=GW.garden,now=Date.now(),ch=false;G.plots.forEach(function(p){if(grow(p,now))ch=true});if(ch)gSave();coinPaint();
    var b=document.getElementById("ns-arc-b");if(!b)return;if(soft&&FARM){info();return}b.textContent="";
    var acts=E("div","ns-gacts");var wa=E("button","btn","💧 รดน้ำทั้งหมด");wa.type="button";wa.onclick=waterAll;var hv=E("button","btn","🧺 เก็บดอกทั้งหมด");hv.type="button";hv.onclick=harvestAllAnim;
    var sd=E("button","btn ns-snd",ls("ns_snd")==="1"?"🔈":"🔇");sd.type="button";sd.title="เปิด/ปิดเสียง";sd.onclick=function(){var on=ls("ns_snd")!=="1";ls("ns_snd",on?"1":"0");sd.textContent=on?"🔈":"🔇";if(on)snd("pop")};
    acts.appendChild(wa);acts.appendChild(hv);acts.appendChild(sd);b.appendChild(acts);farmMount(b);
    var tip=E("p","ns-tip");tip.id="ns-tip";b.appendChild(tip);var pan=E("div","ns-gpanel");pan.id="ns-gpanel";b.appendChild(pan);
    var sc=E("section","ns-gcard");sc.appendChild(E("h4",null,"🏆 สวนสวยที่สุด"));var bx=E("div");sc.appendChild(bx);var me=E("p","ns-mut");me.id="ns-gscore";sc.appendChild(me);b.appendChild(sc);board("garden_lb",bx);
    b.appendChild(E("p","ns-mut ns-foot","ปลูกด้วย XP จากการทำข้อสอบ (เลเวลและคะแนนบนกระดานไม่ลด) · ต้นไม้โตตามเวลาจริง · กลางคืนตามเวลาไทย"));info()}
  function info(){coinPaint();var tip=document.getElementById("ns-tip"),now=Date.now(),G=GW.garden;if(!tip)return;var p=SEL>=0?G.plots[SEL]:null;
    var nt=0,nr=0;G.plots.forEach(function(q){if(thirsty(q))nt++;if(ready(q,now))nr++});
    tip.textContent=SEL>=0?(p?(p.dec?DE[p.k].n:PL[p.k].n)+" · "+status(p,now).t:"แปลงว่าง · เลือกเมล็ดหรือของแต่งด้านล่าง"):(nt||nr?(nt?"💧 รอรดน้ำ "+nt+" ต้น  ":"")+(nr?"🌼 พร้อมเก็บ "+nr+" ต้น":""):"แตะแปลงเพื่อปลูก รดน้ำ หรือเก็บดอก · แตะ + เพื่อขยายแปลง");
    var gs=document.getElementById("ns-gscore");if(gs)gs.textContent="คะแนนสวน = ดอกไม้ที่เคยเก็บทั้งหมด + มูลค่าของแต่งสวน · ของคุณ "+gScore().toLocaleString();
    var pan=document.getElementById("ns-gpanel");if(pan){if(SEL>=0&&SEL<G.plots.length)panel(SEL);else pan.textContent=""}}
  function panel(i){var pan=document.getElementById("ns-gpanel"),G=GW.garden,p=G.plots[i];pan.textContent="";var now=Date.now();
    if(p){var hd=E("div","ns-gph");var cv=sprite(p);cv.className="ns-plotcv sm";hd.appendChild(cv);var tx=E("div");tx.appendChild(E("b",null,p.dec?DE[p.k].n:PL[p.k].n));tx.appendChild(E("div","ns-mut",status(p,now).t));
      if(!p.dec)tx.appendChild(E("div","ns-mut","ออกดอกทุก "+fmtMin(PL[p.k].h)+" ได้ครั้งละ "+PL[p.k].f+" 🌼"));hd.appendChild(tx);pan.appendChild(hd);
      var rm=E("button","ns-link",p.dec?"เก็บของออก (ไม่คืน 🌼)":"ถอนต้นนี้ (ไม่คืน XP)");rm.type="button";rm.onclick=function(){if(!confirmStep(rm))return;enqueue(i,"remove",function(){G.plots[i]=null;gSave();postScore(true);snd("dig")});SEL=-1;info()};pan.appendChild(rm);return}
    pan.appendChild(E("h4",null,"ปลูกอะไรดี"));var free=GW.free.seed!==today();if(free)pan.appendChild(E("p","ns-ok","🎁 วันนี้ได้เมล็ดทานตะวันฟรี 1 เมล็ด"));
    var sh=E("div","ns-shop");Object.keys(PL).forEach(function(k){var P=PL[k],isFree=free&&k==="sun";var it=E("button","ns-item");it.type="button";var cv=tile(function(r){SP[k][1](r)});cv.className="ns-plotcv sm";it.appendChild(cv);
      var tx=E("span");tx.appendChild(E("b",null,P.n));tx.appendChild(E("small",null,isFree?"ฟรีวันนี้":P.c+" XP · โต "+fmtMin(P.d[0]+P.d[1]+P.d[2])));it.appendChild(tx);var ok=isFree||coins()>=P.c;if(!ok)it.disabled=true;
      it.onclick=function(){if(FARM&&FARM.busy[i])return;if(isFree)GW.free.seed=today();else if(!spend(P.c))return toast("XP ไม่พอ");gSave();coinPaint(true);snd("buy");
        enqueue(i,"plant",function(){G.plots[i]={k:k,s:0,ts:Date.now(),w:true,t0:Date.now()};gSave();snd("dig");var c=cellXY(i);for(var q=0;q<8;q++)puff(c.x+16,c.y+19,"#6e4628");floatTxt(c.x+12,c.y+6,"🌱")});SEL=-1;info()};sh.appendChild(it)});pan.appendChild(sh);
    pan.appendChild(E("h4",null,"ของแต่งสวน (ใช้ 🌼)"));var dh=E("div","ns-shop");Object.keys(DE).forEach(function(k){var D=DE[k];var it=E("button","ns-item");it.type="button";var cv=tile(DS[k]);cv.className="ns-plotcv sm";it.appendChild(cv);
      var tx=E("span");tx.appendChild(E("b",null,D.n));tx.appendChild(E("small",null,D.c+" 🌼"));it.appendChild(tx);if(G.bag<D.c)it.disabled=true;
      it.onclick=function(){if(G.bag<D.c||(FARM&&FARM.busy[i]))return;G.bag-=D.c;gSave();coinPaint(true);snd("buy");enqueue(i,"deco",function(){G.plots[i]={dec:1,k:k};gSave();postScore(true);var c=cellXY(i);sparkleAt(c.x+16,c.y+14);floatTxt(c.x+10,c.y+4,"✨")});SEL=-1;info()};dh.appendChild(it)});pan.appendChild(dh)}
  function confirmStep(b){if(b.dataset.c)return true;b.dataset.c="1";b.textContent="แตะอีกครั้งเพื่อยืนยัน";return false}
  function board(g,box){box.textContent="";box.appendChild(E("p","ns-mut","กำลังโหลดอันดับ…"));
    api("game/top?g="+g).then(function(r){box.textContent="";if(!r.top.length){box.appendChild(E("p","ns-mut","ยังไม่มีใครขึ้นอันดับ เป็นคนแรกเลย"));return}
      var ol=E("ol","ns-lbl ns-gb");r.top.slice(0,5).forEach(function(x,i){var li=E("li",x.me?"me":null);li.appendChild(E("span","ns-rk",String(i+1)));
        if(x.ph){var im=E("img","ns-av ns-ph");im.src=x.ph;im.alt="";li.appendChild(im)}else li.appendChild(avEl(x.av));
        var nm=E("span","ns-nm");nm.appendChild(E("b",null,x.nick+(x.me?" (คุณ)":"")));li.appendChild(nm);li.appendChild(E("span","ns-xp",x.best.toLocaleString()+" 🌼"));ol.appendChild(li)});box.appendChild(ol)}).catch(function(){box.textContent=""})}

  /* garden button in the top nav */
  document.addEventListener("DOMContentLoaded",function(){setTimeout(function(){var acts=document.querySelector(".ns-topbar .xp-acts")||document.querySelector(".xp-acts");if(!acts||acts.querySelector(".ns-arcbtn"))return;
    var b=E("button","btn xp-btn ns-arcbtn","🌱 สวนของฉัน");b.type="button";b.onclick=arcOpen;acts.appendChild(b)},0)});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&ARC)arcClose()});

  window.WEBX={pick:pick,dist:dist,home:function(box,s1){var lb=E("section","home-sec ns-lb");box.insertBefore(lb,box.firstChild);lbPanel(lb);trapPanel(box)},onboard:onboard,codeModal:codeModal,editProfile:editProfile,avatar:function(i){if(i===PHOTO)return phCanvas();return i>=100&&window.NSAV?NSAV.draw(i):null}};
  loadStats();setInterval(function(){if(document.visibilityState==="visible")loadStats()},900000);
})();
