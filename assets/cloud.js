/* Lapisan penghubung ke Supabase.
   Website tetap memakai objek DB di memori, tetapi:
   - saat dibuka, isinya diambil dari Supabase (terapis, produk, kelas, artikel, pengaturan,
     dan untuk admin juga pesanan, pesan, pendaftaran terapis);
   - setiap perubahan (saveDB) dikirim ke Supabase;
   - login/daftar memakai Supabase Auth, bukan localStorage.
   Bila assets/supabase-config.js belum diisi, website berjalan seperti dulu (mode lokal). */
(function(){
var cfg=window.TP_SUPABASE_CONFIG||{};
window.TP_CLOUD=!!(cfg.url&&cfg.anonKey&&String(cfg.url).indexOf("YOUR_PROJECT")<0);
if(!window.TP_CLOUD){window.TP_READY=Promise.resolve();return}

var CL=window.TPCloud&&window.TPCloud.client,CUR=null,IS_ADMIN=false,snap={},snapSet="",chain=Promise.resolve(),shown={};
var COLL=["therapists","products","courses","articles","orders","msgs"],
TBL={therapists:"therapists",products:"products",courses:"courses",articles:"articles",orders:"orders",msgs:"contact_messages"},
S1={v:"verified",r:"review",x:"rejected",p:"pending"},S2={verified:"v",review:"r",rejected:"x",pending:"p"},
O1={Baru:"new",Diproses:"processing",Selesai:"done"},O2={"new":"Baru",processing:"Diproses",done:"Selesai"};

/* ---------- pesan kecil di layar ---------- */
function toast(msg,bad){
 if(shown[msg])return;shown[msg]=1;setTimeout(function(){delete shown[msg]},6000);
 var d=document.createElement("div");d.setAttribute("role","status");
 d.style.cssText="position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9999;max-width:92vw;padding:12px 18px;border-radius:12px;font:600 .95rem system-ui,sans-serif;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.25);background:"+(bad?"#b3261e":"#146048");
 d.textContent=msg;document.body.appendChild(d);setTimeout(function(){d.remove()},bad?9000:3500)}
window.tpToast=toast;
function errMsg(e){var m=(e&&e.message)||String(e||"");
 if(/column .* does not exist|relation .* does not exist|schema cache/i.test(m))return"Database belum siap. Jalankan SUPABASE_UPDATE.sql di Supabase (lihat SUPABASE_SETUP.md).";
 if(/row-level security|permission denied|not allowed/i.test(m))return"Ditolak server: akun ini tidak punya izin untuk perubahan itu.";
 if(/fetch|network|failed to/i.test(m))return"Koneksi ke server gagal. Periksa internet lalu coba lagi.";
 return"Gagal menyimpan ke server: "+m}

/* ---------- id unik (uuid) ---------- */
window.uid=function(){
 if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();
 return"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==="x"?r:(r&3|8)).toString(16)})};

/* ---------- pemetaan baris database <-> objek DB ---------- */
var M={
therapists:{
 from:function(r){var t={id:r.id,n:r.name,prov:r.prov||"",kota:r.kota||"",kec:r.kec||"",y:r.experience_years||0,s:r.specialties||[],d:r.description||"",p:r.photo_url||"",w:r.whatsapp,st:S2[r.status]||"r"};
  if(!t.prov&&!t.kota&&r.area)t.kec=r.area;return t},
 to:function(x){return{id:x.id,name:x.n,area:loc(x)||x.n,prov:x.prov||null,kota:x.kota||null,kec:x.kec||null,experience_years:Math.max(0,Math.min(60,+x.y||0)),specialties:x.s||[],description:x.d||null,photo_url:x.p||null,whatsapp:x.w,status:S1[x.st]||"review"}}},
products:{
 from:function(r){return{id:r.id,name:r.name,size:r.size||"",price:r.price,old:r.previous_price||0,desc:r.description||"",img:r.image_url||"",imgs:r.image_urls||[],stock:r.stock_status==="sold_out"?"habis":"ada"}},
 to:function(x){return{id:x.id,name:x.name,size:x.size||null,price:x.price||0,previous_price:x.old?x.old:null,description:x.desc||null,image_url:x.img||null,image_urls:x.imgs||[],stock_status:x.stock==="habis"?"sold_out":"available"}}},
courses:{
 from:function(r){return{id:r.id,title:r.title,level:r.level||"",dur:r.duration||"",price:r.price||0,mods:r.modules||[],desc:r.description||""}},
 to:function(x){return{id:x.id,title:x.title,level:x.level||null,duration:x.dur||null,price:x.price||0,modules:x.mods||[],description:x.desc||null}}},
articles:{
 from:function(r){return{id:r.id,cat:r.category,title:r.title,intro:r.intro||"",body:r.body||""}},
 to:function(x){return{id:x.id,category:x.cat||"Umum",title:x.title,intro:x.intro||null,body:x.body||null}}},
orders:{
 from:function(r){return{id:r.id,date:r.created_at,name:r.customer_name,contact:r.contact||"",items:r.items||[],total:r.total||0,status:O2[r.status]||"Baru"}},
 to:function(x){return{id:x.id,customer_name:x.name||"Tamu",contact:x.contact||null,items:x.items||[],total:x.total||0,status:O1[x.status]||"new"}}},
msgs:{
 from:function(r){return{id:r.id,date:r.created_at,name:r.name||"Pengunjung",topic:r.topic||"",text:r.message,status:O2[r.status]||"Baru"}},
 to:function(x){return{id:x.id,name:x.name||null,topic:x.topic||null,message:x.text,status:O1[x.status]||"new"}}}};

/* ---------- ambil data dari Supabase ---------- */
function derive(){
 T=DB.therapists;WA=DB.settings.wa||WA;
 PROD=DB.products.map(function(p){return[p.name,p.size,money(p.price),p.desc,p.img,p.old,p.stock,p.imgs||[]]});
 COURSE=DB.courses.map(function(c){return[c.title,c.level,c.dur,money(c.price),c.mods,c.desc||""]});
 ART=DB.articles.map(function(a){return[a.cat,a.title,a.intro,a.body]})}
function take(){snap={};COLL.forEach(function(k){snap[k]={};(DB[k]||[]).forEach(function(r){snap[k][r.id]=JSON.stringify(r)})});snapSet=JSON.stringify(DB.settings)}
function q(t,o){var x=CL.from(t).select("*");if(o)x=x.order(o[0],{ascending:o[1]});return x}
function hydrate(){
 if(!CL)return Promise.reject(new Error("Library Supabase gagal dimuat"));
 var jobs=[q("therapists",["created_at",true]),q("products",["created_at",true]),q("courses",["created_at",true]),q("articles",["created_at",true]),CL.from("site_settings").select("*").eq("id",1).maybeSingle()];
 if(IS_ADMIN)jobs.push(q("orders",["created_at",false]),q("contact_messages",["created_at",false]),q("admin_users"));
 return Promise.all(jobs).then(function(r){
  r.forEach(function(x){if(x.error)throw x.error});
  DB.therapists=r[0].data.map(M.therapists.from);
  DB.products=r[1].data.map(M.products.from);
  DB.courses=r[2].data.map(M.courses.from);
  DB.articles=r[3].data.map(M.articles.from);
  var s=r[4].data;
  DB.settings=s?{brand:s.brand||"Rumah Topung",wa:s.whatsapp||WA,hours:s.service_hours||"",pdisc:s.pdisc!=null?+s.pdisc:10,pfee:s.pfee!=null?+s.pfee:500000}:{brand:"Rumah Topung",wa:WA,hours:"",pdisc:10,pfee:500000};
  DB.orders=IS_ADMIN?r[5].data.map(M.orders.from):[];
  DB.msgs=IS_ADMIN?r[6].data.map(M.msgs.from):[];
  DB.users=IS_ADMIN?r[7].data.map(function(a){return{id:a.user_id,name:a.email,user:"",email:a.email,role:"admin"}}):[];
  derive();take()})}

/* ---------- login ---------- */
function loadProfile(user){
 return CL.from("user_profiles").select("*").eq("user_id",user.id).maybeSingle().then(function(p){
  var row=p.data;
  if(row||!(user.user_metadata&&user.user_metadata.username))return row;
  var m=user.user_metadata;
  return CL.from("user_profiles").insert({user_id:user.id,username:m.username,display_name:m.username,phone:m.phone||null,city:m.city||null}).then(function(){return{username:m.username,display_name:m.username,phone:m.phone||null,city:m.city||null}},function(){return null})
 }).then(function(row){
  return window.TPCloud.isAdmin().catch(function(){return false}).then(function(adm){
   IS_ADMIN=!!adm;
   CUR={id:user.id,name:(row&&row.display_name)||String(user.email||"").split("@")[0],user:row?row.username:"",email:user.email||"",phone:row?row.phone:"",city:row?row.city:"",role:adm?"admin":"user"};
   return CUR})})}
window.me=function(){return CUR};
window.logout=function(){CUR=null;var was=IS_ADMIN;IS_ADMIN=false;try{CL.auth.signOut()}catch(e){}
 if(was){DB.orders=[];DB.msgs=[];DB.users=[];DB.therapists=DB.therapists.filter(function(t){return t.st==="v"});derive();take()}};
window.cloudLogin=function(id,pw){
 var em=id.indexOf("@")>-1?Promise.resolve(id):CL.rpc("login_email_for_username",{p_username:id}).then(function(r){return r.data||""});
 return em.then(function(email){
  if(!email)return null;
  return CL.auth.signInWithPassword({email:email,password:pw}).then(function(r){
   if(r.error)throw r.error;
   return loadProfile(r.data.user).then(function(u){return IS_ADMIN?hydrate().then(function(){return u}):u})})})};
window.cloudSignup=function(un,email,pw,ph,ct){
 return CL.rpc("login_email_for_username",{p_username:un}).then(function(r){
  if(r.data)throw new Error("username");
  return CL.auth.signUp({email:email,password:pw,options:{data:{username:un,phone:ph,city:ct}}})}).then(function(r){
  if(r.error)throw r.error;
  var u=r.data.user;
  if(u&&u.identities&&u.identities.length===0)throw new Error("email");
  if(r.data.session)return loadProfile(r.data.user);
  return{pending:true}})};

/* ---------- kirim perubahan ke Supabase ---------- */
function up(dataUrl,folder){
 return fetch(dataUrl).then(function(x){return x.blob()}).then(function(b){
  var path=folder+"/"+window.uid()+".jpg",st=CL.storage.from("site-images");
  return st.upload(path,b,{contentType:"image/jpeg",cacheControl:"31536000"}).then(function(r){if(r.error)throw r.error;return st.getPublicUrl(path).data.publicUrl})})}
function isData(u){return/^data:/.test(u||"")}
function prep(k,r){var ps=[];
 if(k==="therapists"&&isData(r.p))ps.push(up(r.p,"therapists").then(function(u){r.p=u}));
 if(k==="products"){if(isData(r.img))ps.push(up(r.img,"products").then(function(u){r.img=u}));(r.imgs||[]).forEach(function(x,i){if(isData(x))ps.push(up(x,"products").then(function(u){r.imgs[i]=u}))})}
 return Promise.all(ps).then(function(){snap[k][r.id]=JSON.stringify(r)})}
function chk(r){if(r&&r.error)throw r.error}
function run(o){
 var t=TBL[o.k];
 if(o.op==="del")return CL.from(t).delete().eq("id",o.id).then(chk);
 return prep(o.k,o.r).then(function(){
  var row=M[o.k].to(o.r);
  if(o.op==="ins"&&!IS_ADMIN)return CL.from(t).insert(row).then(chk);
  return CL.from(t).upsert(row,{onConflict:"id"}).then(chk)})}
function runSet(s){return CL.from("site_settings").upsert({id:1,brand:s.brand,whatsapp:s.wa,service_hours:s.hours,pdisc:s.pdisc,pfee:s.pfee,updated_at:new Date().toISOString()},{onConflict:"id"}).then(chk)}

window.saveDB=function(){
 var ops=[],pub={therapists:1,orders:1,msgs:1};
 COLL.forEach(function(k){
  var cur={};
  (DB[k]||[]).forEach(function(r){cur[r.id]=1;
   if(snap[k][r.id]===undefined){if(IS_ADMIN||pub[k])ops.push({k:k,op:"ins",r:r})}
   else if(IS_ADMIN&&snap[k][r.id]!==JSON.stringify(r))ops.push({k:k,op:"upd",r:r})});
  if(IS_ADMIN)Object.keys(snap[k]).forEach(function(id){if(!cur[id])ops.push({k:k,op:"del",id:id})})});
 var setChanged=IS_ADMIN&&JSON.stringify(DB.settings)!==snapSet;
 /* catat keadaan sekarang supaya perubahan yang sama tidak dikirim dua kali */
 ops.forEach(function(o){if(o.op==="del")delete snap[o.k][o.id];else snap[o.k][o.r.id]=JSON.stringify(o.r)});
 snapSet=JSON.stringify(DB.settings);
 ops.forEach(function(o){chain=chain.then(function(){return run(o)}).then(function(){if(o.op!=="del"&&!IS_ADMIN&&o.k==="therapists")toast("Pendaftaran tersimpan di server.")},function(e){toast(errMsg(e),true);console.error(e)})});
 if(setChanged){var s=DB.settings;chain=chain.then(function(){return runSet(s)}).then(function(){toast("Pengaturan tersimpan.")},function(e){toast(errMsg(e),true);console.error(e)})}
 return true};

/* ---------- mulai ---------- */
DB.users=[];DB.therapists=[];DB.orders=[];DB.msgs=[];
window.TP_READY=(CL?window.TPCloud.getSession().then(function(s){return s?loadProfile(s.user):null}).catch(function(){return null}):Promise.resolve(null))
 .then(function(){return hydrate()})
 .catch(function(e){console.error(e);toast(errMsg(e),true);DB.therapists=[];DB.orders=[];DB.msgs=[];DB.users=[];derive();take()});
})();
