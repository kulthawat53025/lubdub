/* LubDub web shim: stands in for the claude.ai artifact runtime (user, db, downloads) using /api + D1 */
(function(){
  var KK="ns_key",mem=null;
  function getKey(){var k=null;try{k=localStorage.getItem(KK)}catch(e){}if(!k)k=mem;
    if(!k||!/^[0-9a-f]{32}$/.test(k)){var a=new Uint8Array(16);crypto.getRandomValues(a);k=Array.prototype.map.call(a,function(b){return("0"+b.toString(16)).slice(-2)}).join("");try{localStorage.setItem(KK,k)}catch(e){}mem=k}
    return k}
  var uidP=null;
  function uid(){return uidP||(uidP=crypto.subtle.digest("SHA-256",new TextEncoder().encode(getKey())).then(function(h){return Array.prototype.slice.call(new Uint8Array(h),0,12).map(function(b){return("0"+b.toString(16)).slice(-2)}).join("")}))}
  function api(path,opt){opt=opt||{};opt.headers=Object.assign({"x-key":getKey()},opt.headers||{});
    return fetch("/api/"+path,opt).then(function(r){if(!r.ok)throw{code:"http_"+r.status};return r.json()})}
  var NS=window.NS={getKey:getKey,uid:uid,api:api,setKey:function(k){k=String(k||"").toLowerCase().replace(/[^0-9a-f]/g,"");if(!/^[0-9a-f]{32}$/.test(k))return false;try{localStorage.setItem(KK,k)}catch(e){mem=k}uidP=null;return true}};
  var userNS={id:uid,isOwner:function(){try{return Promise.resolve(localStorage.getItem("ns_owner")==="1")}catch(e){return Promise.resolve(false)}},
    me:function(){var n="";try{n=localStorage.getItem("ns_nick")||""}catch(e){}return Promise.resolve({name:n})},
    can:function(){return Promise.resolve(true)},canEdit:function(){return false}};
  function coll(path){return{
    get:function(){return api("docs?c="+encodeURIComponent(path)).then(function(r){return{docs:r.docs.map(function(d){return{id:d.id,data:function(){return d.data}}})}})},
    doc:function(id){return{
      set:function(obj){return api("doc?c="+encodeURIComponent(path)+"&id="+encodeURIComponent(id),{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify(obj)})},
      get:function(){return api("doc?c="+encodeURIComponent(path)+"&id="+encodeURIComponent(id)).then(function(r){return{exists:!!r.data,data:function(){return r.data}}})}}}}}
  var dbNS={collection:coll,doc:function(p){var i=p.lastIndexOf("/");return coll(p.slice(0,i)).doc(p.slice(i+1))}};
  var dlNS={save:function(o){return new Promise(function(res){var u=URL.createObjectURL(o.data),a=document.createElement("a");a.href=u;a.download=o.filename||"file";document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u)},1500);res()})}};
  var dbOK=null;
  var pingP=null;function ping(){return pingP||(pingP=fetch("/api/ping").then(function(r){return r.ok?r.json():null}).catch(function(){return null}))}NS.ping=ping;
  function dbReady(){return dbOK||(dbOK=ping().then(function(o){return !!(o&&o.ok)}))}
  window.claude={use:function(name){
    if(name==="user")return Promise.resolve(userNS);
    if(name==="db")return dbReady().then(function(ok){return ok?dbNS:null});
    if(name==="downloads")return Promise.resolve(dlNS);
    return Promise.resolve(null)}};
})();
