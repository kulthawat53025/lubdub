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
  /* ---- move the XP-box buttons (หน้าแรก, เหรียญ …) to the top-right with the profile badge ---- */
  function topbar(){var h=document.querySelector("header.top");if(!h||h.querySelector(".ns-topbar"))return;var acts=h.querySelector(".xp-acts"),badge=document.getElementById("mebadge");if(!acts)return;
    var bar=E("div","ns-topbar");bar.appendChild(acts);if(badge)bar.appendChild(badge);h.insertBefore(bar,h.firstChild);var xb=h.querySelector(".xpbar");if(xb)xb.classList.add("ns-noacts")}
  document.addEventListener("DOMContentLoaded",topbar);
  /* no profile yet: show a "sign in" chip where the face + nickname badge goes (top-right) */
  function meChip(){var bar=document.querySelector(".ns-topbar");if(!bar)return;var c=document.getElementById("ns-mechip"),has=!!prof();
    if(has){if(c)c.remove();return}if(c)return;c=E("button","mebadge ns-mechip");c.type="button";c.id="ns-mechip";
    c.appendChild(E("span","ns-mechip-ic","👤"));var t=E("div","me-tx");var lb=E("b");lb.appendChild(E("span","ns-mc-full","ตั้งโปรไฟล์ / ใส่รหัส"));lb.appendChild(E("span","ns-mc-short","เข้าสู่ระบบ"));t.appendChild(lb);c.appendChild(t);c.title="ผู้ใช้ใหม่ หรือวางรหัสผู้ใช้เดิม (ใช้รหัสจากเว็บ RAID214 ได้)";
    c.onclick=function(){onboard(true)};bar.appendChild(c)}
  document.addEventListener("DOMContentLoaded",function(){setTimeout(meChip,300);setInterval(meChip,2000)});
  /* tap the profile badge (top-right) to edit picture / name */
  document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#mebadge");if(b&&prof())editProfile()});
  document.addEventListener("keydown",function(e){if((e.key==="Enter"||e.key===" ")&&e.target&&e.target.id==="mebadge"&&prof()){e.preventDefault();editProfile()}});
  document.addEventListener("DOMContentLoaded",function(){var b=document.getElementById("mebadge");if(b){b.setAttribute("role","button");b.tabIndex=0;b.title="แตะเพื่อแก้ไขรูปและชื่อ";b.setAttribute("aria-label","แก้ไขโปรไฟล์")}});


  window.WEBX={pick:pick,dist:dist,home:function(box,s1){var lb=E("section","home-sec ns-lb");box.insertBefore(lb,box.firstChild);lbPanel(lb);trapPanel(box)},onboard:onboard,codeModal:codeModal,editProfile:editProfile,avatar:function(i){if(i===PHOTO)return phCanvas();return i>=100&&window.NSAV?NSAV.draw(i):null}};
  loadStats();setInterval(function(){if(document.visibilityState==="visible")loadStats()},900000);
})();
