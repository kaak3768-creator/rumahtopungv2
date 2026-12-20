/* Pilihan wilayah Indonesia: Provinsi > Kota/Kabupaten > Kecamatan.
   - Daftar bisa digulir dan bisa dicari (ketik sebagian nama).
   - Kota/kabupaten dan kecamatan menyesuaikan pilihan di atasnya.
   - Sumber data (berurutan): folder assets/wilayah/ (kalau sudah diunduh, lihat unduh-wilayah.js),
     lalu beberapa server publik emsifa. Hasil disimpan di browser agar cepat dan tetap jalan.
   - Bila semua sumber gagal, kolom berubah jadi ketik manual. */
var WIL=(function(){
var REMOTE=["https://emsifa.github.io/api-wilayah-indonesia/api/","https://www.emsifa.com/api-wilayah-indonesia/api/","https://cdn.jsdelivr.net/gh/emsifa/api-wilayah-indonesia@gh-pages/api/"],
BASE=["Aceh","Sumatera Utara","Sumatera Barat","Riau","Jambi","Sumatera Selatan","Bengkulu","Lampung","Kepulauan Bangka Belitung","Kepulauan Riau","DKI Jakarta","Jawa Barat","Jawa Tengah","DI Yogyakarta","Jawa Timur","Banten","Bali","Nusa Tenggara Barat","Nusa Tenggara Timur","Kalimantan Barat","Kalimantan Tengah","Kalimantan Selatan","Kalimantan Timur","Kalimantan Utara","Sulawesi Utara","Sulawesi Tengah","Sulawesi Selatan","Sulawesi Tenggara","Gorontalo","Sulawesi Barat","Maluku","Maluku Utara","Papua Barat","Papua Barat Daya","Papua","Papua Selatan","Papua Tengah","Papua Pegunungan"],
LV=[["prov","Provinsi","provinsi"],["kota","Kota / Kabupaten","kota atau kabupaten"],["kec","Kecamatan","kecamatan"]],
NX={prov:"kota",kota:"kec"},
PATH={prov:function(){return"provinces"},kota:function(p){return"regencies/"+p},kec:function(p){return"districts/"+p}},
C={};

function E(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function nice(s){return String(s).toLowerCase().replace(/(^|[\s.\-\/(])([a-z])/g,function(m,a,b){return a+b.toUpperCase()}).replace(/\b(Dki|Di|Ntb|Ntt)\b/g,function(x){return x.toUpperCase()})}
function norm(d){if(d&&!Array.isArray(d)&&d.data)d=d.data;return d.map(function(x){return{id:String(x.id!=null?x.id:x.code),n:nice(x.name)}})}
function getJSON(u){var c=window.AbortController?new AbortController():null,t=setTimeout(function(){if(c)c.abort()},9000);
 return fetch(u,c?{signal:c.signal}:{}).then(function(r){clearTimeout(t);if(!r.ok)throw 0;return r.json()}).then(function(d){var a=d&&!Array.isArray(d)&&d.data?d.data:d;if(!Array.isArray(a)||!a.length)throw 0;return d},function(e){clearTimeout(t);throw e})}
function any(ps){return new Promise(function(ok,no){var n=ps.length;ps.forEach(function(p){p.then(ok,function(){if(--n===0)no()})})})}
function fetchPath(p){var f=p+".json";return getJSON("assets/wilayah/"+f).catch(function(){return any(REMOTE.map(function(b){return getJSON(b+f)}))})}
function load(path){
 if(C[path])return Promise.resolve(C[path]);
 try{var c=JSON.parse(localStorage.getItem("tp_wil:"+path));if(c&&c.length)return Promise.resolve(C[path]=c)}catch(e){}
 return fetchPath(path).then(function(d){var l=norm(d);if(/^districts\//.test(path))l.sort(function(a,b){return a.n.localeCompare(b.n,"id")});C[path]=l;try{localStorage.setItem("tp_wil:"+path,JSON.stringify(l))}catch(e){}return l})}

function find(list,v){v=String(v||"").trim().toLowerCase();if(!v)return null;return list.filter(function(x){return x.n.toLowerCase()===v})[0]||null}

function mount(box,v,pre){
 v=v||{};pre=pre||"w";
 box.innerHTML=LV.map(function(l){var id=pre+"-"+l[0];return'<div class="cb" data-k="'+l[0]+'"><label for="'+id+'">'+l[1]+'</label><div class="cbw"><input id="'+id+'" type="text" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="'+id+'-l" autocomplete="off" spellcheck="false"><ul class="cbl" id="'+id+'-l" role="listbox" hidden></ul></div><p class="hint cbh" hidden></p></div>'}).join("");
 var S={};
 LV.forEach(function(l){var k=l[0],d=box.querySelector('[data-k="'+k+'"]');S[k]={k:k,lab:l[2],inp:d.querySelector("input"),ul:d.querySelector("ul"),hint:d.querySelector(".cbh"),items:[],sel:null,free:false,mode:"off",hi:-1}});
 box._s=S;

 function setMode(k,m){var s=S[k];s.mode=m;s.inp.disabled=(m==="off"||m==="load");s.hint.hidden=m!=="free";
  s.inp.placeholder=m==="off"?"Pilih "+LV[k==="kota"?0:1][2]+" dulu":m==="load"?"Memuat daftar...":m==="free"?"Ketik nama "+s.lab:"Ketik untuk mencari atau pilih "+s.lab;
  if(m==="free")s.hint.textContent="Daftar belum bisa dimuat, silakan ketik nama "+s.lab+" secara manual.";}
 function close(k){var s=S[k];s.ul.hidden=true;s.inp.setAttribute("aria-expanded","false");s.hi=-1}
 function resetBelow(k){var x=NX[k];while(x){var s=S[x];s.sel=null;s.free=false;s.items=[];s.inp.value="";close(x);setMode(x,"off");x=NX[x]}}
 function setFree(k,want){var s=S[k];s.items=[];s.sel=null;setMode(k,"free");s.inp.value=want||"";s.free=!!want;
  if(NX[k]){resetBelow(k);setFree(NX[k],v[NX[k]])}}
 function pick(k,it,init){var s=S[k];s.sel=it;s.free=false;s.inp.value=it.n;close(k);
  var nk=NX[k];if(!nk)return Promise.resolve();
  if(!it.id){resetBelow(k);return Promise.resolve(setFree(nk,init?v[nk]:""))}
  return loadLevel(nk,it.id,init?v[nk]:"",init)}
 function loadLevel(k,pid,want,init){var s=S[k];s.items=[];s.sel=null;s.free=false;s.inp.value="";resetBelow(k);setMode(k,"load");
  return load(PATH[k](pid)).then(function(l){
    if(k==="prov"){var have={};l.forEach(function(x){have[x.n]=1});BASE.forEach(function(n){if(!have[n]&&/^Papua /.test(n))l=l.concat([{id:"",n:n}])})}
    s.items=l;setMode(k,"list");
    if(want){var m=find(l,want);if(m)return pick(k,m,init);s.inp.value=want;s.free=true}
  },function(){
    if(k==="prov"){s.items=BASE.map(function(n){return{id:"",n:n}});setMode(k,"list");if(want){var m=find(s.items,want);if(m)return pick(k,m,init);s.inp.value=want;s.free=true}}
    else setFree(k,want)})}

 function render(k,all){var s=S[k],q=all?"":s.inp.value.trim().toLowerCase(),l=s.items;
  if(q){l=l.filter(function(x){return x.n.toLowerCase().indexOf(q)>-1}).sort(function(a,b){var A=a.n.toLowerCase().indexOf(q)===0?0:1,B=b.n.toLowerCase().indexOf(q)===0?0:1;return A-B})}
  s.shown=l;s.hi=-1;
  s.ul.innerHTML=l.length?l.map(function(x,i){return'<li role="option" data-i="'+i+'"'+(s.sel&&s.sel.n===x.n?' class="sel" aria-selected="true"':'')+'>'+E(x.n)+'</li>'}).join(""):'<li class="none">Tidak ditemukan. Periksa ejaan Anda.</li>';
  s.ul.hidden=false;s.inp.setAttribute("aria-expanded","true");
  var cur=s.ul.querySelector(".sel");if(cur&&all)s.ul.scrollTop=Math.max(0,cur.offsetTop-60)}
 function move(k,d){var s=S[k],n=(s.shown||[]).length;if(!n)return;s.hi=(s.hi+d+n)%n;[].forEach.call(s.ul.children,function(li,i){li.classList.toggle("on",i===s.hi)});var el=s.ul.children[s.hi];if(el){var t=el.offsetTop,b=t+el.offsetHeight;if(t<s.ul.scrollTop)s.ul.scrollTop=t;else if(b>s.ul.scrollTop+s.ul.clientHeight)s.ul.scrollTop=b-s.ul.clientHeight}}

 LV.forEach(function(l){var k=l[0],s=S[k];
  s.inp.addEventListener("focus",function(){if(s.mode==="list")render(k,true)});
  s.inp.addEventListener("click",function(){if(s.mode==="list"&&s.ul.hidden)render(k,true)});
  s.inp.addEventListener("input",function(){
    if(s.mode==="free"){s.free=true;return}
    if(s.sel){s.sel=null;resetBelow(k)}
    s.free=false;if(s.mode==="list")render(k,false)});
  s.inp.addEventListener("keydown",function(e){
    if(s.mode!=="list")return;
    if(e.key==="ArrowDown"){e.preventDefault();if(s.ul.hidden)render(k,true);move(k,1)}
    else if(e.key==="ArrowUp"){e.preventDefault();if(!s.ul.hidden)move(k,-1)}
    else if(e.key==="Enter"){if(!s.ul.hidden){e.preventDefault();var it=s.hi>-1?s.shown[s.hi]:(s.shown&&s.shown.length===1?s.shown[0]:find(s.items,s.inp.value));if(it)pick(k,it)}}
    else if(e.key==="Escape"){close(k)}});
  s.inp.addEventListener("blur",function(){setTimeout(function(){
    if(s.mode!=="list"){close(k);return}
    close(k);if(s.sel)return;
    var m=find(s.items,s.inp.value);
    if(m)pick(k,m);else if(!s.free)s.inp.value=""},150)});
  s.ul.addEventListener("mousedown",function(e){e.preventDefault();var li=e.target.closest("li[data-i]");if(li&&s.shown){var it=s.shown[+li.dataset.i];if(it)pick(k,it)}});
 });

 setMode("kota","off");setMode("kec","off");
 loadLevel("prov","",v.prov,true);
}
function get(box){var o={};LV.forEach(function(l){var k=l[0],s=box._s&&box._s[k];o[k]=!s?"":s.sel?s.sel.n:(s.mode==="free"||s.free)?s.inp.value.trim():""});return o}
return{mount:mount,get:get}})();
