/* ================= SHELL ================= */
(function(){
const SHELL=window.SHELL=window.SHELL||{};
const KEYS=['fill','read','bas','speak'];
const STORE_KEYS={fill:'toefl_fill_v2',read:'toefl_reading_v3',bas:'toefl_bas_v2',speak:'toefl_speak_v1'};
const SHELL_KEY='toefl_shell_v1';
const META={
  fill:{name:'Complete the Words',en:'Fill in the Blanks',ic:'✍',desc:T=>`${T.fill} short passages with missing letters, timed; mistake list, quizzes, Anki export.`,unit:'passages',rnd:'randomPassage'},
  read:{name:'Reading',en:'Reading',ic:'📖',desc:T=>`${T.daily} daily-life + ${T.acad} academic passages (${T.read} total), with an explanation for every question and a passage summary.`,unit:'passages',rnd:'randomOne'},
  bas:{name:'Build a Sentence',en:'Build a Sentence',ic:'🧩',desc:T=>`${T.bas} drag-and-drop sentences for grammar and word order, timed; mistakes are saved automatically.`,unit:'questions',rnd:'randomQ'},
  speak:{name:'Listen and Repeat',en:'Listen & Repeat',ic:'🎙',desc:T=>`${T.speak} sets, ${T.sent} sentences: listen → get ready → repeat, with automatic speech scoring; missed sentences are saved.`,unit:'sentences',rnd:'randomSet'}
};
const $=id=>document.getElementById(id);
let state={theme:null,lastTab:'home',scroll:{}};
try{const r=localStorage.getItem(SHELL_KEY);if(r)state=Object.assign(state,JSON.parse(r));}catch(e){}
function saveState(){try{localStorage.setItem(SHELL_KEY,JSON.stringify(state));}catch(e){}}
/* 2026-11 最终版：按要求首次打开时清空以前的做题记录，全新开始（每种打开方式只执行一次，之后的记录正常保留） */
const FRESH='fresh-2026-11-final';
let wiped=false;
let freshDone=null;try{freshDone=localStorage.getItem('toefl_fresh_done');}catch(e){freshDone=FRESH;}   // 存储不可用时什么都不做
if(freshDone!==FRESH){
  try{['toefl_fill_v1','toefl_fill_v2','toefl_reading_v2','toefl_reading_v3','toefl_bas_v1','toefl_bas_v2','toefl_speak_v1'].forEach(k=>{if(localStorage.getItem(k)!=null){localStorage.removeItem(k);wiped=true;}});
    localStorage.setItem('toefl_fresh_done',FRESH);}catch(e){}
  state={theme:state.theme,lastTab:'home',scroll:{}};saveState();
}

/* ---- shadow hosts (must exist before module IIFEs run) ---- */
SHELL.hosts={};SHELL.roots={};
KEYS.forEach(k=>{
  const host=$('host-'+k),tpl=$('tpl-'+k);
  const root=host.attachShadow({mode:'open'});
  root.appendChild(tpl.content.cloneNode(true));
  tpl.remove();
  SHELL.hosts[k]=host;SHELL.roots[k]=root;
});

/* ---- theme proxy: modules call document.body.classList.* -> this ---- */
let booting=true;
function setTheme(dark,persist){
  document.body.classList.toggle('dark',dark);
  KEYS.forEach(k=>SHELL.hosts[k].classList.toggle('dark',dark));
  const b=$('shDark');if(b){b.textContent=dark?'☀':'☾';b.title=dark?'Switch to light':'Switch to dark';}
  if(persist){state.theme=dark?'dark':'light';saveState();}
}
// 模块里的 applyTheme() 只在初始化阶段参与决定主题；boot 之后主题只听外壳的 ☾ 按钮
const dk=on=>{if(booting)setTheme(on,false);return document.body.classList.contains('dark');};
SHELL.themeProxy={
  contains:c=>document.body.classList.contains(c),
  add(c){if(c==='dark')dk(true);else document.body.classList.add(c);},
  remove(c){if(c==='dark')dk(false);else document.body.classList.remove(c);},
  toggle(c,force){const on=force===undefined?!document.body.classList.contains(c):!!force;if(c==='dark')return dk(on);document.body.classList.toggle(c,on);return on;}
};
SHELL.toggleDark=()=>setTheme(!document.body.classList.contains('dark'),true);

/* ---- navigation ---- */
let cur=null;
function mod(k){return window['M_'+k];}
SHELL.current=()=>cur;
SHELL.show=function(key,opts){
  opts=opts||{};
  if(!KEYS.includes(key))key='home';
  if(cur===key){if(key==='home')renderHome();window.scrollTo(0,0);return;}
  closeDialog();
  if(cur&&cur!=='home'){const M=mod(cur);M.active=false;state.scroll[cur]=window.scrollY;try{M.onLeave&&M.onLeave();}catch(e){console.warn(e);}document.body.style.overflow='';}
  if(cur==='home')state.scroll.home=window.scrollY;
  cur=key;
  $('sh-home').classList.toggle('on',key==='home');
  KEYS.forEach(k=>SHELL.hosts[k].classList.toggle('on',k===key));
  document.querySelectorAll('#shTabs .sh-tab').forEach(t=>t.classList.toggle('on',t.dataset.key===key));
  document.body.dataset.tab=key;
  if(key==='home')renderHome();
  else{const M=mod(key);M.active=true;try{M.onEnter&&M.onEnter();}catch(e){console.warn(e);}}
  state.lastTab=key;saveState();
  const y=opts.top?0:(state.scroll[key]||0);
  requestAnimationFrame(()=>window.scrollTo(0,y));
};

/* ---- home dashboard ---- */
function pct(a,b){return b?Math.round(a/b*100):0;}
function decCount(k){
  const d=SHELL.data;
  if(k==='fill')return d.fill.filter(p=>p.dec).length;
  if(k==='read')return d.read.daily.filter(p=>p.dec).length+d.read.acad.filter(p=>p.dec).length;
  if(k==='speak')return d.speak.sets.filter(s=>s.dec).length;
  return 0;
}
function novCount(k){
  const d=SHELL.data;
  if(k==='fill')return d.fill.filter(p=>p.nov).length;
  if(k==='read')return d.read.daily.filter(p=>p.nov).length+d.read.acad.filter(p=>p.nov).length;
  if(k==='speak')return d.speak.sets.filter(s=>s.nov).length;
  return 0;
}
function starCount(k){
  const d=SHELL.data;
  if(k==='fill')return d.fill.filter(p=>p.star).length;
  if(k==='read')return d.read.daily.filter(p=>p.star).length+d.read.acad.filter(p=>p.star).length;
  if(k==='speak')return d.speak.sets.filter(s=>s.star).length;
  return 0;
}
function totals(){
  const d=SHELL.data;
  return {fill:d.fill.length,read:d.read.daily.length+d.read.acad.length,bas:d.bas.length,speak:d.speak.sets.length,
    sent:d.speak.sets.reduce((s,x)=>s+x.sentences.length,0),daily:d.read.daily.length,acad:d.read.acad.length};
}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function renderHome(){
  const T=totals();
  let doneAll=0,totAll=0,wrongAll=0;
  const cards=KEYS.map(k=>{
    const m=META[k];let s={done:0,total:0,wrong:0,label:m.unit};
    try{s=mod(k).stats();}catch(e){console.warn('stats',k,e);}
    doneAll+=s.done;totAll+=s.total;wrongAll+=s.wrong;
    const p=pct(s.done,s.total),dc=decCount(k),nc=novCount(k),oc=starCount(k);
    const left=s.total-s.done;
    return `<div class="mcard" data-key="${k}">
      <div class="top"><div class="ic">${m.ic}</div><div class="tt"><h3>${m.name}</h3></div></div>
      <div class="desc">${mod(k).broken?'<span style="color:var(--bad);font-weight:700">This module failed to load (refresh the page; if it still fails, tell Joe)</span>':m.desc(T)}</div>
      <div class="meta">${dc?`<span class="newc dc">❄️ Dec. ${dc} ${k==='speak'?'sets':m.unit}</span>`:'<span class="newc none">No Dec. items</span>'}${nc?`<span class="newc nv">🌸 Nov. ${nc}</span>`:''}${oc?`<span class="newc">★ Oct. ${oc}</span>`:''}</div>
      <div class="bar"><i style="width:${p}%"></i></div>
      <div class="stat"><span>Done <b>${s.done}</b> / ${s.total} ${s.label} · ${p}%</span><span>${s.wrong?`<span class="w">${s.wrong} mistakes</span>`:'<span style="color:var(--ok);font-weight:700">No mistakes left</span>'}</span></div>
      <div class="btns">
        <button class="mbtn p" onclick="SHELL.resume('${k}',${left>0?'false':'true'})">${left>0?(s.done>0?'Continue':'Start'):'Random'}</button>
        <button class="mbtn" onclick="SHELL.show('${k}',{top:true})">Open</button>
      </div></div>`;
  }).join('');
  $('sh-home').innerHTML=`
  <section class="hero"><span class="orb o1"></span><span class="orb o2"></span>
    <span class="kick">TOEFL · four-in-one practice</span>
    <h1>TOEFL Practice</h1>
    <span class="by">made by Joe</span>
    <p>Complete the Words, Reading, Build a Sentence and Listen and Repeat in one site; progress is saved in this browser. Items marked  <b style="color:#bfe3ff">❄️</b>  are from the  <b style="color:#bfe3ff">Dec. set</b> (newest, practice first); <b style="color:#ffb3c6">🌸</b> = Nov. set, <b style="color:#ffe27a">★</b> = Oct. set, <b style="color:#c8cdf2">☾</b> = reading passages that appeared only in September.</p>
    <div class="total">
      <div class="t"><b>${T.fill}</b><span>Complete the Words · passages</span></div>
      <div class="t"><b>${T.read}</b><span>Reading · passages (${T.daily} daily + ${T.acad} academic)</span></div>
      <div class="t"><b>${T.bas}</b><span>Build a Sentence · items</span></div>
      <div class="t"><b>${T.speak}</b><span>Speaking · sets (${T.sent} sentences)</span></div>
      <div class="t dc"><b>❄️ ${decCount('fill')+decCount('read')+decCount('speak')}</b><span>Dec. set (words ${decCount('fill')} · reading ${decCount('read')} · speaking ${decCount('speak')})</span></div>
      <div class="t"><b>${pct(doneAll,totAll)}%</b><span>Overall progress · ${wrongAll} mistakes</span></div>
    </div>
  </section>
  <div class="sec">Four modules <span class="cnt">Use the buttons on each card; every module has its own mistake list and settings</span></div>
  <div class="cards">${cards}</div>
  <div class="sec">How it works</div>
  <div class="panel">
    <b>Where are my records saved?</b>All progress and mistakes are stored in this browser (localStorage). They do not sync to other browsers or computers and are lost if you clear site data, so regularly use  <b>💾 Backup / Restore</b>  at the top right to export one backup file with all four modules; restore it in one step.<br>
    <b>New device or browser: </b>records do not sync. Export a backup with 💾 on the old device, then import it on the new one. Records from the old HTML file or launcher move over the same way.<br>
    <b>Speaking: </b>the first time you press “Start” in the speaking module, the browser asks for microphone permission once; allow it and it is remembered. Use  <b>🔊 Sound check</b>  first to make sure speakers, microphone and speech recognition work. For speech scoring use Chrome or Edge on a computer; Safari on iPhone / iPad also works but is less reliable.<br>
    <b>Shortcuts: </b>each module’s shortcuts (Enter to check / next, Space in speaking) only work inside that module.
    <div class="row"><button class="mbtn" style="flex:none" onclick="SHELL.openBackup()">💾 Back up all records now</button><button class="mbtn" style="flex:none" onclick="SHELL.audioCheck()">🔊 Sound check</button></div>
  </div>
  <div class="foot">Progress and mistakes are saved in this browser<br>made by Joe</div>`;
}
SHELL.resume=function(k,random){
  SHELL.show(k,{top:true});
  requestAnimationFrame(()=>{try{const M=mod(k);if(random&&M[META[k].rnd])M[META[k].rnd](k==='read'?(Math.random()<0.6?'daily':'acad'):undefined);else M.resume();}catch(e){console.warn(e);}});
};
SHELL.audioCheck=function(){
  SHELL.show('speak');
  requestAnimationFrame(()=>{try{mod('speak').openAudio();}catch(e){console.warn(e);}});
};

/* ---- dialog / toast ---- */
let toastT=null;
SHELL.toast=function(m){const t=$('shToast');t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),2200);};
SHELL.modalOpen=()=>$('shModal').classList.contains('show');
function closeDialog(){$('shModal').classList.remove('show');$('shBox').innerHTML='';}
SHELL.closeDialog=closeDialog;
function dialog(html){$('shBox').innerHTML=html;$('shModal').classList.add('show');const f=$('shBox').querySelector('button,input');if(f)setTimeout(()=>f.focus(),30);}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&SHELL.modalOpen()){e.preventDefault();closeDialog();}});

/* ---- combined backup / restore ---- */
function download(name,content){
  try{const b=new Blob([content],{type:'application/json;charset=utf-8'});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove();},800);return true;}
  catch(e){SHELL.toast('Export failed. Try another browser (Chrome / Edge).');return false;}
}
function stamp(){const d=new Date();return `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;}
SHELL.openBackup=function(){
  const sizes=KEYS.map(k=>{let n=0;try{const v=localStorage.getItem(STORE_KEYS[k]);n=v?v.length:0;}catch(e){}return `<span class="mbtn" style="flex:none;cursor:default;font-weight:600;color:var(--sub)">${META[k].ic} ${META[k].name}: ${n?'has records':'empty'}</span>`;}).join('');
  dialog(`<h3>💾 Back up / restore all records</h3>
    <p>Export one file with the progress, mistakes and settings of all four modules. Restore accepts this file and the older per-module backup files.</p>
    <div class="row left" style="margin:0 0 14px">${sizes}</div>
    <div class="row left">
      <button class="mbtn p" style="flex:none" onclick="SHELL.exportAll()">⬇ Export backup</button>
      <label class="mbtn">⬆ Restore from file<input type="file" accept=".json,application/json" style="display:none" onchange="SHELL.importFile(this)"></label>
      <span style="flex:1"></span>
      <button class="mbtn" style="flex:none" onclick="SHELL.closeDialog()">Close</button>
    </div>`);
};
SHELL.exportAll=function(){
  const stores={};let n=0;
  KEYS.forEach(k=>{try{const v=localStorage.getItem(STORE_KEYS[k]);if(v){stores[STORE_KEYS[k]]=JSON.parse(v);n++;}}catch(e){}});
  try{const v=localStorage.getItem(SHELL_KEY);if(v)stores[SHELL_KEY]=JSON.parse(v);}catch(e){}
  const out={app:'toefl-all',version:1,exportedAt:new Date().toISOString(),stores};
  if(download(`TOEFL-practice-backup-${stamp()}.json`,JSON.stringify(out))){closeDialog();SHELL.toast(`Backup exported (${n} modules with records)`);}
};
SHELL.importFile=function(inp){
  const f=inp.files&&inp.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{
    let o;try{o=JSON.parse(String(r.result).replace(/^﻿/,''));}catch(e){SHELL.toast('Cannot read this file; it is not a JSON backup');return;}
    if(!o||typeof o!=='object'){SHELL.toast('Unrecognized file');return;}
    if(o.app==='toefl-all'&&o.stores){
      const have=KEYS.filter(k=>o.stores[STORE_KEYS[k]]);
      dialog(`<h3>Restore backup</h3><p>Exported on ${esc((o.exportedAt||'').replace('T',' ').slice(0,16)||'unknown date')}. Contains: <b>${have.map(k=>META[k].name).join(', ')||'(empty)'}</b>.<br>Restoring will <b>replace</b> the current records of these modules (modules not in the file are not affected). The page refreshes when done.</p>
        <div class="row"><button class="mbtn" style="flex:none" onclick="SHELL.closeDialog()">Cancel</button><button class="mbtn p" style="flex:none" onclick="SHELL.applyAll()">Restore</button></div>`);
      SHELL._pending=o;return;
    }
    if(o.app==='toefl-reading'&&o.progress){closeDialog();SHELL.show('read');requestAnimationFrame(()=>{try{mod('read').mergeRecords(o);}catch(e){SHELL.toast('Restore failed');}});return;}
    if(o.app==='toefl-speaking'&&o.done){closeDialog();SHELL.show('speak');requestAnimationFrame(()=>{try{mod('speak').importRecords({files:[f],value:''});}catch(e){SHELL.toast('Restore failed');}});return;}
    if(o.progress||o.wrong){
      // 填词 / 连词成句 的旧备份格式相同，需要用户指定
      const w=Object.values(o.wrong||{})[0];const guess=w?(w.pid!=null?'fill':'bas'):null;
      SHELL._pending=o;
      dialog(`<h3>Which module is this backup for?</h3><p>Single-module backups of Complete the Words and Build a Sentence look the same. Choose the module to restore into${guess?` (it looks like <b>${META[guess].name}</b> records)`:''}. This replaces that module’s current records.</p>
        <div class="row"><button class="mbtn" style="flex:none" onclick="SHELL.closeDialog()">Cancel</button><button class="mbtn ${guess==='fill'?'p':''}" style="flex:none" onclick="SHELL.applyOne('fill')">✍ Complete the Words</button><button class="mbtn ${guess==='bas'?'p':''}" style="flex:none" onclick="SHELL.applyOne('bas')">🧩 Build a Sentence</button></div>`);
      return;
    }
    SHELL.toast('Unrecognized file. Choose a backup exported from this site.');
  };
  r.readAsText(f);inp.value='';
};
SHELL.applyAll=function(){
  const o=SHELL._pending;if(!o)return;
  try{for(const k in o.stores){if(Object.values(STORE_KEYS).includes(k))localStorage.setItem(k,JSON.stringify(o.stores[k]));}
    if(o.stores[SHELL_KEY]&&o.stores[SHELL_KEY].theme){state.theme=o.stores[SHELL_KEY].theme;saveState();}}
  catch(e){SHELL.toast('Could not save (the browser may be blocking storage)');return;}
  SHELL._pending=null;$('shBox').innerHTML='<h3>Restored</h3><p>Refreshing…</p>';setTimeout(()=>location.reload(),500);
};
SHELL.applyOne=function(k){
  const o=SHELL._pending;if(!o)return;
  const mem={progress:o.progress||{},wrong:o.wrong||{},settings:o.settings||{}};
  try{localStorage.setItem(STORE_KEYS[k],JSON.stringify(mem));}catch(e){SHELL.toast('Could not save');return;}
  SHELL._pending=null;state.lastTab=k;saveState();$('shBox').innerHTML='<h3>Restored</h3><p>Refreshing…</p>';setTimeout(()=>location.reload(),500);
};

/* ---- boot (after module IIFEs) ---- */
function syncHeadH(){const h=Math.round($('shHead').getBoundingClientRect().height);if(h)document.documentElement.style.setProperty('--shell-h',h+'px');}
SHELL.boot=function(){
  syncHeadH();try{new ResizeObserver(syncHeadH).observe($('shHead'));}catch(e){window.addEventListener('resize',syncHeadH);}
  const T=totals();
  $('cnt-fill').textContent=T.fill;$('cnt-read').textContent=T.read;$('cnt-bas').textContent=T.bas;$('cnt-speak').textContent=T.speak;
  if(state.theme)setTheme(state.theme==='dark',false);
  else setTheme(!!(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches),true);
  booting=false;
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}   // 请求“持久存储”：浏览器清理空间时不会自动删掉做题记录
  state.scroll={};
  SHELL.show(KEYS.includes(state.lastTab)?state.lastTab:'home',{top:true});
  if(wiped)setTimeout(()=>SHELL.toast('Old records cleared; starting fresh'),600);
};
})();


/* ================= MODULE fill ================= */
window.M_fill={active:false};
try{(function(ROOT__,MOD,HOST){

const DATA=SHELL.data.fill;
const TOTAL_BLANKS=DATA.reduce((s,d)=>s+d.blanks.length,0);

const KEY='toefl_fill_v2';
let mem={progress:{},wrong:{}};
function load(){try{const r=localStorage.getItem(KEY);if(r)mem=JSON.parse(r);}catch(e){}
  if(!mem||typeof mem!=='object')mem={};
  if(!mem.progress)mem.progress={};if(!mem.wrong)mem.wrong={};
  mem.settings=Object.assign({timerMode:'countdown',duration:180,dark:false},mem.settings||{});clean();}
/* 恢复的备份可能来自旧版本、题库更新前，或被人改过：只保留题库里还存在的篇目和空，
   单词一律从题库重新取，计数一律转成数字（防止坏数据导致错题库打不开，也防止被塞进网页代码） */
function clean(){
  const num=x=>{x=Number(x);return isFinite(x)&&x>=0?Math.floor(x):0;};
  if(!mem.progress||typeof mem.progress!=='object')mem.progress={};
  if(!mem.wrong||typeof mem.wrong!=='object')mem.wrong={};
  const P={};
  for(const k in mem.progress){const d=byId(Number(k)),p=mem.progress[k];if(!d||!p||typeof p!=='object')continue;
    const s={};if(p.solved&&typeof p.solved==='object')for(const i in p.solved){const n=Number(i);if(Number.isInteger(n)&&d.blanks[n]&&p.solved[i])s[n]=true;}
    P[d.id]={solved:s,total:d.blanks.length};if(p.revealed)P[d.id].revealed=true;}
  mem.progress=P;
  const W={};
  for(const k in mem.wrong){const w=mem.wrong[k];if(!w||typeof w!=='object')continue;
    const d=byId(Number(w.pid)),i=Number(w.idx),bl=d&&Number.isInteger(i)?d.blanks[i]:null;if(!bl)continue;
    W[wKey(d.id,i)]={pid:d.id,idx:i,prefix:bl.prefix,answer:bl.answer,wrong:num(w.wrong),correct:num(w.correct),mastered:!!w.mastered,ts:num(w.ts)};}
  mem.wrong=W;
  const st=mem.settings;if(!['countdown','stopwatch'].includes(st.timerMode))st.timerMode='countdown';
  st.duration=Math.min(3600,Math.max(10,num(st.duration)||180));st.dark=!!st.dark;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(mem));}catch(e){}}
load();

const app=ROOT__.getElementById('app');
let view='home',curId=1,draft={},reviewQueue=[],reviewPos=0,gridFilter='all';

function byId(id){return DATA[id-1];}
function passageScore(id){const p=mem.progress[id];if(!p||!p.solved)return{done:0,total:byId(id).blanks.length};
  return{done:Object.keys(p.solved).length,total:byId(id).blanks.length};}
function status(id){const s=passageScore(id);if(s.done>=s.total&&s.done>0)return'done';if(s.done>0)return'partial';return'none';}
function wrongEntries(){return Object.values(mem.wrong);}
function activeWrong(){return wrongEntries().filter(w=>!w.mastered);}
function norm(s){return(s||'').trim().toLowerCase();}
function escapeHtml(s){return(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function toast(m){const t=ROOT__.getElementById('toast');t.textContent=m;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),1700);}
function setTab(v){ROOT__.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view===v));}
function updateHeader(){
  let done=0;for(let i=1;i<=DATA.length;i++)done+=passageScore(i).done;
  const pct=TOTAL_BLANKS?Math.round(done/TOTAL_BLANKS*100):0;
  ROOT__.getElementById('progFill').style.width=pct+'%';
  ROOT__.getElementById('progTxt').textContent=`Progress ${done} / ${TOTAL_BLANKS} blanks · ${pct}%`;
  const n=activeWrong().length,b=ROOT__.getElementById('wbBadge');
  b.textContent=n;b.classList.toggle('zero',n===0);
}
function go(v){view=v;if(v==='home')renderHome();else renderWrong();window.scrollTo(0,0);}
function confetti(){const cs=['#ffe27a','#3b5bdb','#1c9c6b','#e0464f','#b8860b','#5c7cfa','#ff9f43'];
  for(let i=0;i<90;i++){const d=document.createElement('div');d.className='confetti';
    d.style.left=Math.random()*100+'vw';d.style.background=cs[i%cs.length];
    const sz=6+Math.random()*7;d.style.width=sz+'px';d.style.height=sz*(.5+Math.random())+'px';
    d.style.animationDelay=(Math.random()*.35)+'s';d.style.animationDuration=(2+Math.random()*1.4)+'s';
    d.style.transform='rotate('+Math.random()*360+'deg)';ROOT__.appendChild(d);
    setTimeout(()=>d.remove(),3600);}
}
/* theme */
function applyTheme(){const dark=!!(mem.settings&&mem.settings.dark);SHELL.themeProxy.toggle('dark',dark);
  const b=ROOT__.getElementById('darkBtn');if(b)b.textContent=dark?'☀':'☾';}
function toggleDark(){mem.settings.dark=!mem.settings.dark;save();applyTheme();}
function setSetting(k,v){mem.settings[k]=v;save();renderHome();}
function setCustomDur(){const v=Math.max(1,Math.min(60,parseInt(ROOT__.getElementById('cusMin').value)||3));
  mem.settings.timerMode='countdown';mem.settings.duration=v*60;save();renderHome();toast('Countdown set to  '+v+' min');}
/* timer */
let timerHandle=null,timeLeft=0;
function stopTimer(){if(timerHandle){clearInterval(timerHandle);timerHandle=null;}}
function fmt(s){s=Math.max(0,s|0);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function startTimer(){
  stopTimer();const el=ROOT__.getElementById('timer');if(!el)return;
  const mode=(mem.settings&&mem.settings.timerMode)||'countdown';
  if(mode==='off'){el.style.display='none';return;}
  const s=passageScore(curId);
  if(s.done>=s.total&&s.total>0){el.className='timer done';el.textContent='✓ Done';return;}
  if(mem.progress[curId]&&mem.progress[curId].revealed){el.className='timer done';el.textContent='Answers shown';return;}
  if(mode==='stopwatch'){let t=0;el.className='timer';el.textContent='⏱ '+fmt(t);
    timerHandle=setInterval(()=>{t++;el.textContent='⏱ '+fmt(t);},1000);}
  else{timeLeft=(mem.settings&&mem.settings.duration)||180;el.className='timer';el.textContent='⏳ '+fmt(timeLeft);
    timerHandle=setInterval(()=>{timeLeft--;el.textContent='⏳ '+fmt(timeLeft);el.classList.toggle('urgent',timeLeft<=30);
      if(timeLeft<=0){stopTimer();el.className='timer over';el.textContent='⏰ Time’s up';toast('Time’s up! Checked automatically');checkPassage(true);}},1000);}
}

/* ---------- HOME ---------- */
function randomPassage(){openPassage(1+Math.floor(Math.random()*DATA.length));}
function continueUnfinished(){for(let i=1;i<=DATA.length;i++){if(status(i)!=='done'){openPassage(i);return;}}toast('All done 🎉');}
function setFilter(f){gridFilter=f;renderHome();}
function renderHome(){
  setTab('home');stopTimer();const st=mem.settings;
  let done=0,dp=0;for(let i=1;i<=DATA.length;i++){const s=passageScore(i);done+=s.done;if(status(i)==='done')dp++;}
  const counts={all:DATA.length,none:0,partial:0,done:0,dec:DATA.filter(p=>p.dec).length,nov:DATA.filter(p=>p.nov).length,star:DATA.filter(p=>p.star).length};
  for(let i=1;i<=DATA.length;i++)counts[status(i)]++;
  let cells='';
  for(let i=1;i<=DATA.length;i++){
    const st=status(i);if(gridFilter==='dec'?!byId(i).dec:gridFilter==='nov'?!byId(i).nov:gridFilter==='star'?!byId(i).star:(gridFilter!=='all'&&st!==gridFilter))continue;
    let cls='cnav'+(st==='done'?' done':st==='partial'?' partial':'');
    const s=passageScore(i),sub=st==='done'?'✓ Done':st==='partial'?s.done+'/'+s.total:byId(i).blanks.length+' blanks';
    const P_=byId(i),ttl=[P_.dec?'Dec. set':'',P_.nov?'Nov. set':'',P_.star?'Oct. set':''].filter(Boolean).join(' · ');
    cells+=`<div class="${cls}${P_.star?' star':''}${P_.nov?' nov':''}${P_.dec?' dec':''}" onclick="M_fill.openPassage(${i})" title="${ttl}">${P_.dec||P_.nov?`<i class="mk l">${P_.dec?'❄️':''}${P_.nov?'🌸':''}</i>`:''}${P_.star?'<i class="mk r">★</i>':''}<div class="n">${i}</div><div class="s">${sub}</div></div>`;
  }
  if(!cells)cells=`<div style="grid-column:1/-1;color:var(--sub);padding:24px;text-align:center">No passages in this category</div>`;
  const chip=(f,label)=>`<button class="chip ${gridFilter===f?'active':''}" onclick="M_fill.setFilter('${f}')">${label} ${counts[f]}</button>`;
  app.innerHTML=`
   <div class="hero">
     <span class="orb o1"></span><span class="orb o2"></span><span class="orb o3"></span>
     <span class="tagp">TOEFL READING · COMPLETE THE WORDS</span>
     <h1>Complete the Words</h1>
     <div class="by">made by Joe</div>
     <p class="sub">Matches the real “Complete the Words” task: each missing letter has its own box. Words you get wrong go to Mistakes automatically.</p>
     <div class="hstats">
       <div class="s"><b>${DATA.length}</b><span>passages</span></div>
       <div class="s"><b>${TOTAL_BLANKS}</b><span>Blanks</span></div>
       <div class="s"><b>${done}</b><span>Correct</span></div>
       <div class="s"><b>${dp}</b><span>Passages done</span></div>
     </div>
     <div class="hbtns">
       <button class="hbtn y" onclick="M_fill.continueUnfinished()">▶ Continue</button>
       <button class="hbtn g2" onclick="M_fill.chooseQuiz()">🎲 Random quiz</button>
       <button class="hbtn g2" onclick="M_fill.randomPassage()">🔀 Random passage</button>
     </div>
   </div>
   <div class="section-title" id="gridTop">Part 1 · Complete the Words</div>
   <div class="filters">${chip('all','All')}${chip('none','Not started')}${chip('partial','In progress')}${chip('done','Done')}${chip('dec','❄️ Dec. set')}${chip('nov','🌸 Nov. set')}${chip('star','★ Oct. set')}</div>
   <div class="grid">${cells}</div>
   <div class="databox">
     <div class="db-t">⏱ Practice settings</div>
     <div class="db-s">The timer at the top of each passage uses this; when the countdown ends, answers are checked automatically.</div>
     <div class="db-btns" style="margin-bottom:10px">
       <span style="align-self:center;color:var(--sub);font-size:13px">Timer</span>
       ${[['countdown','Countdown'],['stopwatch','Stopwatch'],['off','Close']].map(m=>`<button class="chip ${st.timerMode===m[0]?'active':''}" onclick="M_fill.setSetting('timerMode','${m[0]}')">${m[1]}</button>`).join('')}
     </div>
     <div class="db-btns" ${st.timerMode==='countdown'?'':'style="display:none"'}>
       <span style="align-self:center;color:var(--sub);font-size:13px">Length</span>
       ${[180,300,600].map(s=>`<button class="chip ${st.duration===s?'active':''}" onclick="M_fill.setSetting('duration',${s})">${s/60} min</button>`).join('')}
       <span style="display:inline-flex;align-items:center;gap:5px">Custom <input id="cusMin" type="number" min="1" max="60" value="${Math.round(st.duration/60)}" class="setnum"> min <button class="mini" onclick="M_fill.setCustomDur()">Set</button></span>
     </div>
   </div>
   <div class="databox">
     <div class="db-t">📦 Backup</div>
     <div class="db-s">Progress and mistakes live only in this browser. Export a backup before switching computers or clearing data, then import it on the new device.</div>
     <div class="db-btns">
       <button class="mini" onclick="M_fill.exportBackup()">Export backup</button>
       <button class="mini" onclick="M_fill.importBackup()">Import backup</button>
     </div>
   </div>
   <div class="foot">Progress and mistakes are saved in this browser<br><span class="n">made by Joe</span></div>`;
}

/* ---------- PASSAGE ---------- */
function openPassage(id){curId=id;draft={};view='passage';renderPassage();window.scrollTo(0,0);}
function renderPassage(){
  const d=byId(curId),prog=mem.progress[curId]||{},solved=prog.solved||{},revealed=prog.revealed;
  let bi=-1,html='';
  d.parts.forEach(part=>{
    if(part.type==='text'){html+=escapeHtml(part.value);return;}
    bi++;const idx=bi,suf=part.suffix||'';
    const isSolved=!!solved[idx];
    let cls='blank'+(isSolved?' correct':(revealed?' reveal':''));
    let cellsHtml='';
    for(let k=0;k<suf.length;k++){
      let val='',ro='';
      if(isSolved||revealed){val=suf[k];ro='readonly';}
      else if(draft[idx]!=null){val=draft[idx][k]||'';}
      cellsHtml+=`<input class="cell" data-i="${idx}" data-k="${k}" maxlength="1" value="${escapeHtml(val)}" ${ro} autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">`;
    }
    html+=`<span class="${cls}" data-i="${idx}"><span class="pfx">${escapeHtml(part.prefix)}</span><span class="cells">${cellsHtml}</span><span class="note"></span></span>`;
  });
  const s=passageScore(curId);
  app.innerHTML=`<div class="card">
    <div class="pbar">
      <span class="idx"># ${curId} / ${DATA.length} passages${d.dec?' <span class="st dc" title="Dec. set">❄️</span>':''}${d.nov?' <span class="st nv" title="Nov. set">🌸</span>':''}${d.star?' <span class="st" title="Oct. set" style="color:#f0a500">★</span>':''}</span>
      <button class="navbtn" onclick="M_fill.go('home')">← List</button>
      <span class="timer" id="timer"></span>
      <span class="sp"></span>
      <button class="navbtn" onclick="M_fill.openPassage(${curId-1})" ${curId<=1?'disabled':''}>Previous</button>
      <button class="navbtn" onclick="M_fill.openPassage(${curId+1})" ${curId>=DATA.length?'disabled':''}>Next</button>
    </div>
    <div class="ptitle">Fill in the missing letters in the paragraph.<span class="u"></span></div>
    <div class="para" id="para">${html}</div>
    <div class="actions">
      <button class="btn primary" onclick="M_fill.checkPassage()">Check answers</button>
      <button class="btn ghost" onclick="M_fill.revealPassage()">Show answers</button>
      <button class="btn ghost" onclick="M_fill.resetPassage()">Redo</button>
      <span class="result" id="pres">${s.done?`Correct ${s.done}/${s.total}`:''}</span>
    </div>
    <div class="hint">Each box = one missing letter. This passage has  <b>${d.blanks.length}</b>  blanks. Typing moves to the next box, Backspace goes back, Enter checks.</div>
  </div>`;
  bindCells(checkPassage,true);
  const first=app.querySelector('.para .cell:not([readonly])');if(first)first.focus();
  startTimer();
}
function bindCells(onEnter,trackDraft){
  const cells=[...app.querySelectorAll('.cell:not([readonly])')];
  const updraft=(inp)=>{if(!trackDraft)return;const i=inp.dataset.i;
    const g=[...app.querySelectorAll('.cell[data-i="'+i+'"]')];draft[+i]=g.map(c=>c.value).join('');};
  cells.forEach(inp=>{
    inp.addEventListener('input',()=>{
      inp.value=inp.value.replace(/[^A-Za-z]/g,'').slice(-1);updraft(inp);
      if(inp.value){const j=cells.indexOf(inp);if(j<cells.length-1)cells[j+1].focus();}
    });
    inp.addEventListener('keydown',e=>{
      const j=cells.indexOf(inp);
      if(e.key==='Backspace'&&inp.value===''){if(j>0){cells[j-1].focus();cells[j-1].value='';updraft(cells[j-1]);e.preventDefault();}}
      else if(e.key==='ArrowLeft'){if(j>0){cells[j-1].focus();e.preventDefault();}}
      else if(e.key==='ArrowRight'){if(j<cells.length-1){cells[j+1].focus();e.preventDefault();}}
      else if(e.key==='Enter'){e.preventDefault();const empt=cells.find(c=>!c.value);if(empt&&empt!==inp)empt.focus();else onEnter();}
    });
    inp.addEventListener('focus',()=>inp.closest('.blank').classList.add('focus'));
    inp.addEventListener('blur',()=>inp.closest('.blank').classList.remove('focus'));
  });
}
function checkPassage(force){
  const d=byId(curId),prog=mem.progress[curId]||(mem.progress[curId]={solved:{}});
  if(!prog.solved)prog.solved={};
  const spans=[...app.querySelectorAll('.para .blank')];
  // 只处理尚未判定的空（correct/wrong/reveal 都算已判定，跳过，避免重复读取已写入的答案）
  const editable=spans.filter(sp=>!sp.classList.contains('correct')&&!sp.classList.contains('wrong')&&!sp.classList.contains('reveal'));
  const anyFilled=editable.some(sp=>[...sp.querySelectorAll('.cell')].some(c=>c.value.trim()!==''));
  if(!force&&editable.length&&!anyFilled){ROOT__.getElementById('pres').textContent='Fill in some letters first';toast('Fill in some letters first');return;}
  let graded=0;
  editable.forEach(span=>{
    const idx=+span.dataset.i,blank=d.blanks[idx];
    const cs=[...span.querySelectorAll('.cell')],typed=cs.map(c=>c.value).join('');
    span.querySelector('.note').textContent='';graded++;
    cs.forEach((c,k)=>{c.value=blank.suffix[k];c.readOnly=true;});  // 显示正确答案并锁定
    if(typed.trim()!==''&&norm(typed)===norm(blank.suffix)){
      span.classList.add('correct');prog.solved[idx]=true;bumpWrong(curId,idx,blank,'correct');
    }else{
      span.classList.add('wrong');
      span.querySelector('.note').textContent=typed.trim()?('You wrote:'+typed):'blank';
      bumpWrong(curId,idx,blank,'wrong');   // 没填也算错、进错题库
    }
  });
  prog.total=d.blanks.length;save();updateHeader();stopTimer();
  const s=passageScore(curId),res=ROOT__.getElementById('pres'),allCorrect=s.done>=s.total;
  res.className='result '+(allCorrect?'g':'b');
  res.textContent=`Correct ${s.done}/${s.total}`+(allCorrect?' · all correct 🎉':'');
  if(allCorrect&&graded>0){toast('Passage complete, all correct!');confetti();}
}
function revealPassage(){const prog=mem.progress[curId]||(mem.progress[curId]={solved:{}});prog.revealed=true;save();renderPassage();ROOT__.getElementById('pres').textContent='Answers shown (not counted)';}
function resetPassage(){if(mem.progress[curId]){delete mem.progress[curId];save();}draft={};renderPassage();updateHeader();toast('Answers cleared');}

/* ---------- WRONG BANK ---------- */
function wKey(pid,idx){return pid+':'+idx;}
function bumpWrong(pid,idx,blank,kind){const k=wKey(pid,idx);
  if(kind==='wrong'){const e=mem.wrong[k]||(mem.wrong[k]={pid,idx,prefix:blank.prefix,answer:blank.answer,wrong:0,correct:0,mastered:false});e.wrong++;e.mastered=false;e.ts=Date.now();}
  else{const e=mem.wrong[k];if(e){e.correct++;if(e.correct>=2)e.mastered=true;}}
  save();}
function solveBlank(pid,idx){const p=mem.progress[pid]||(mem.progress[pid]={solved:{}});if(!p.solved)p.solved={};p.solved[idx]=true;p.total=byId(pid).blanks.length;}
function contextSnippet(pid,idx){const d=byId(pid);let bi=-1,out='';
  d.parts.forEach(p=>{if(p.type==='text')out+=p.value;else{bi++;out+=bi===idx?'['+p.answer+']':p.answer;}});
  const m=out.indexOf('['),a=Math.max(0,out.lastIndexOf('.',m)+1);let b=out.indexOf('.',m);b=b<0?out.length:b+1;
  return out.slice(a,b).trim();}
function renderWrong(){
  setTab('wrong');view='wrong';stopTimer();
  const all=wrongEntries(),act=all.filter(w=>!w.mastered),mas=all.filter(w=>w.mastered);
  const totalWrong=all.reduce((s,w)=>s+w.wrong,0);
  if(all.length===0){app.innerHTML=`<div class="empty"><div class="big">🗂️</div>No mistakes yet.<br>Words you get wrong in practice will appear here.<div class="foot" style="margin-top:24px"><span class="n">made by Joe</span></div></div>`;updateHeader();return;}
  const sorted=[...act].sort((a,b)=>b.ts-a.ts).concat([...mas].sort((a,b)=>b.ts-a.ts));
  let items='';
  sorted.forEach(w=>{
    const ctx=contextSnippet(w.pid,w.idx).replace('['+w.answer+']','<b>'+w.answer+'</b>');
    items+=`<div class="witem ${w.mastered?'mastered':''}">
      <div class="word"><span class="p">${w.prefix}</span>${w.answer.slice(w.prefix.length)}</div>
      <div class="meta"><span class="tag">Passage ${w.pid}</span><span class="tag w">wrong ${w.wrong}</span><span class="tag c">right ${w.correct}</span>${w.mastered?'<span class="tag c">Mastered</span>':''}</div>
      <div class="sp">
        <button class="mini" onclick="M_fill.openPassage(${w.pid})">Open passage</button>
        ${w.mastered?`<button class="mini" onclick="M_fill.unmaster('${M_fill.wKey(w.pid,w.idx)}')">Add back</button>`:`<button class="mini" onclick="M_fill.master('${M_fill.wKey(w.pid,w.idx)}')">Mastered</button>`}
        <button class="mini danger" onclick="M_fill.delWord('${M_fill.wKey(w.pid,w.idx)}')">Delete</button>
      </div>
      <div class="ctx">${ctx}</div></div>`;
  });
  app.innerHTML=`
    <div class="wb-head"><h2>Mistakes</h2>
      <div class="sp">
        <button class="btn primary" onclick="M_fill.startReview()" ${act.length?'':'disabled style=opacity:.5'}>Start review (${act.length})</button>
        <button class="btn ghost" onclick="M_fill.exportCSV()">Export CSV</button>
        <button class="btn ghost" onclick="M_fill.exportAnki()">Export Anki</button>
        <button class="btn ghost" onclick="M_fill.clearWrong()">Clear</button>
      </div></div>
    <div class="stat">
      <div class="box"><div class="v">${act.length}</div><div class="k">Words to review</div></div>
      <div class="box"><div class="v">${mas.length}</div><div class="k">Mastered</div></div>
      <div class="box"><div class="v">${totalWrong}</div><div class="k">Total misses</div></div>
    </div>
    <div class="hint" style="margin:12px 4px 0">Review: spell the word again in context. Get it right twice and it is marked “Mastered”.</div>
    <div class="wlist">${items}</div>
    <div class="foot"><span class="n">made by Joe</span></div>`;
  updateHeader();
}
function master(k){if(mem.wrong[k]){mem.wrong[k].mastered=true;mem.wrong[k].correct=Math.max(2,mem.wrong[k].correct);save();renderWrong();}}
function unmaster(k){if(mem.wrong[k]){mem.wrong[k].mastered=false;mem.wrong[k].correct=0;save();renderWrong();}}
function delWord(k){delete mem.wrong[k];save();renderWrong();}
function clearWrong(){if(confirm('Clear the whole mistake list? This cannot be undone.')){mem.wrong={};save();renderWrong();}}

/* ---------- EXPORT / BACKUP ---------- */
function download(name,content,type){
  try{const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=name;ROOT__.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},600);toast('Created  '+name);
  }catch(e){toast('Export failed. Try another browser (Chrome / Edge).');}
}
function csvCell(v){v=String(v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
function exportCSV(){
  const es=wrongEntries().sort((a,b)=>a.pid-b.pid||a.idx-b.idx);
  if(!es.length){toast('No mistakes');return;}
  const rows=[['Word','Prefix','Missing part','Passage','Times wrong','Times right','Status','Context']];
  es.forEach(w=>{const ex=contextSnippet(w.pid,w.idx).replace(/[\[\]]/g,'');
    rows.push([w.answer,w.prefix,w.answer.slice(w.prefix.length),'#'+w.pid,w.wrong,w.correct,w.mastered?'Mastered':'To review',ex]);});
  const csv='\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
  download('TOEFL-mistakes.csv',csv,'text/csv;charset=utf-8');
}
function exportAnki(){
  const es=wrongEntries().sort((a,b)=>a.pid-b.pid||a.idx-b.idx);
  if(!es.length){toast('No mistakes');return;}
  const lines=['#separator:tab','#html:false','#columns:Front\tBack\tTags','#tags column:3'];
  es.forEach(w=>{
    const sent=contextSnippet(w.pid,w.idx);
    const blanked=sent.replace('['+w.answer+']',w.prefix+'_'.repeat(w.answer.length-w.prefix.length));
    const front=(blanked+'   (Complete the Words)').replace(/[\t\n\r]/g,' ');
    const back=w.answer.replace(/[\t\n\r]/g,' ');
    lines.push(front+'\t'+back+'\tTOEFL Complete the Words · #'+w.pid+'');
  });
  download('TOEFL-mistakes_anki.txt',lines.join('\n'),'text/plain;charset=utf-8');
}
function exportBackup(){download('TOEFL-complete-the-words_backup.json',JSON.stringify(mem),'application/json;charset=utf-8');}
function importBackup(){
  const inp=document.createElement('input');inp.type='file';inp.accept='.json,application/json';
  inp.onchange=()=>{const f=inp.files&&inp.files[0];if(!f)return;const r=new FileReader();
    r.onload=()=>{try{const o=JSON.parse(r.result);
      if(!o||typeof o!=='object'||(!o.progress&&!o.wrong))throw 0;
      if(confirm('Importing replaces your current progress and mistakes. Continue?')){mem={progress:o.progress||{},wrong:o.wrong||{},settings:Object.assign({timerMode:'countdown',duration:180,dark:false},o.settings||{})};clean();save();applyTheme();updateHeader();go('home');toast('Backup restored');}
    }catch(e){toast('Unrecognized file. Choose a backup exported from this site.');}};
    r.readAsText(f);};
  inp.click();
}

/* ---------- DRILL：错题复习 & 乱序抽考 ---------- */
let drillQueue=[],drillPos=0,drillKind='review',drillScore=0;
function startReview(){drillQueue=activeWrong().sort((a,b)=>b.wrong-a.wrong||b.ts-a.ts);
  if(!drillQueue.length){toast('No words to review');return;}
  drillKind='review';drillPos=0;drillScore=0;view='drill';renderDrill();window.scrollTo(0,0);}
function chooseQuiz(){view='quizpick';setTab('home');stopTimer();
  app.innerHTML=`<div class="card"><div class="ptitle">🎲 Random quiz<span class="u"></span></div>
    <p style="text-align:center;color:var(--sub);margin:12px 0 18px">Pick random blanks from all ${DATA.length} passages and mix them into one quiz (wrong answers go to Mistakes). How many?</p>
    <div class="filters" style="justify-content:center">
      ${[10,20,30,50].map(n=>`<button class="chip" onclick="M_fill.startQuiz(${n})">${n} questions</button>`).join('')}
      <button class="chip" onclick="M_fill.startQuiz(${TOTAL_BLANKS})">All ${TOTAL_BLANKS}</button>
    </div>
    <div class="actions"><button class="btn ghost" onclick="M_fill.go('home')">← Back</button></div></div>`;}
function startQuiz(n){
  const pool=[];DATA.forEach(d=>d.blanks.forEach((b,i)=>pool.push({pid:d.id,idx:i,prefix:b.prefix,answer:b.answer,suffix:b.suffix})));
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  drillQueue=pool.slice(0,Math.min(n,pool.length));drillKind='quiz';drillPos=0;drillScore=0;view='drill';renderDrill();window.scrollTo(0,0);}
function renderDrill(){
  stopTimer();
  if(drillPos>=drillQueue.length){
    const total=drillQueue.length;
    app.innerHTML=`<div class="card"><div class="empty"><div class="big">🎉</div>
      ${drillKind==='quiz'?`Quiz complete! Correct:  <b>${drillScore}</b> / ${total}`:'Review complete!'}<br>
      <div style="margin-top:18px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        ${drillKind==='quiz'?`<button class="btn primary" onclick="M_fill.chooseQuiz()">Again</button><button class="btn ghost" onclick="M_fill.go('home')">Back to start</button>`:`<button class="btn primary" onclick="M_fill.renderWrong()">Back to mistakes</button>`}
      </div></div></div>`;confetti();return;}
  const w=drillQueue[drillPos],d=byId(w.pid),suf=w.answer.slice(w.prefix.length);let bi=-1,html='';
  d.parts.forEach(p=>{
    if(p.type==='text'){html+=escapeHtml(p.value);return;}
    bi++;
    if(bi===w.idx){let cs='';for(let k=0;k<suf.length;k++)cs+=`<input class="cell" data-i="rv" data-k="${k}" maxlength="1" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">`;
      html+=`<span class="blank" id="rvblank"><span class="pfx">${escapeHtml(w.prefix)}</span><span class="cells">${cs}</span><span class="note"></span></span>`;}
    else html+='<span style="color:var(--sub)">'+escapeHtml(p.answer)+'</span>';
  });
  const label=drillKind==='quiz'?'Quiz':'Review';
  app.innerHTML=`<div class="card">
    <div class="rv-top"><span class="idx" style="font-size:13px;font-weight:700;color:#fff;background:linear-gradient(135deg,var(--brand),var(--brand-2));padding:5px 12px;border-radius:8px">${label}</span>
      <span class="cnt">${drillPos+1} / ${drillQueue.length} · passage ${w.pid}${drillKind==='quiz'?' · correct  '+drillScore:''}</span>
      <span class="sp" style="margin-left:auto"></span>
      <button class="navbtn" onclick="${drillKind==='quiz'?"M_fill.go('home')":'M_fill.renderWrong()'}">Exit</button></div>
    <div class="para">${html}</div>
    <div class="actions">
      <button class="btn primary" id="rvcheck" onclick="M_fill.checkDrill()">Check</button>
      <button class="btn ghost" onclick="M_fill.nextDrill()">Skip / next</button>
      <span class="result" id="rvres"></span>
    </div></div>`;
  bindCells(checkDrill,false);
  const f=app.querySelector('#rvblank .cell');if(f)f.focus();
}
function checkDrill(){
  const w=drillQueue[drillPos],span=ROOT__.getElementById('rvblank'),suf=w.answer.slice(w.prefix.length);
  if(!span)return;
  if(span.classList.contains('correct')||span.classList.contains('wrong')){nextDrill();return;}
  const res=ROOT__.getElementById('rvres'),btn=ROOT__.getElementById('rvcheck');
  const cs=[...span.querySelectorAll('.cell')],typed=cs.map(c=>c.value).join('');
  if(typed.trim()===''){toast('Spell the word first');return;}
  span.querySelector('.note').textContent='';
  cs.forEach((c,k)=>{c.value=suf[k];c.readOnly=true;});
  if(norm(typed)===norm(suf)){
    span.classList.add('correct');drillScore++;
    solveBlank(w.pid,w.idx);bumpWrong(w.pid,w.idx,w,'correct');save();
    const e=mem.wrong[wKey(w.pid,w.idx)];
    res.className='result g';res.textContent=(e&&e.mastered)?'Correct · mastered 🎉':'Correct ✓';
  }else{
    span.classList.add('wrong');span.querySelector('.note').textContent='You wrote:'+typed;
    bumpWrong(w.pid,w.idx,w,'wrong');
    res.className='result b';res.textContent='Answer: '+w.answer;
  }
  btn.textContent='Next';btn.onclick=nextDrill;updateHeader();
}
function nextDrill(){drillPos++;renderDrill();}

ROOT__.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>go(t.dataset.view)));
applyTheme();renderHome();updateHeader();

Object.assign(MOD,{activeWrong,applyTheme,bindCells,bumpWrong,byId,checkDrill,checkPassage,chooseQuiz,clearWrong,confetti,contextSnippet,continueUnfinished,csvCell,delWord,download,escapeHtml,exportAnki,exportBackup,exportCSV,fmt,go,importBackup,load,master,nextDrill,norm,openPassage,passageScore,randomPassage,renderDrill,renderHome,renderPassage,renderWrong,resetPassage,revealPassage,save,setCustomDur,setFilter,setSetting,setTab,solveBlank,startQuiz,startReview,startTimer,status,stopTimer,toast,toggleDark,unmaster,updateHeader,wKey,wrongEntries});MOD.getMem=()=>mem;MOD.__eval=s=>eval(s);let __run=false,__left=0;MOD.onLeave=()=>{__run=!!timerHandle;__left=timeLeft;stopTimer();};MOD.onEnter=()=>{if(__run&&view==='passage'){startTimer();if(timerHandle&&(mem.settings&&mem.settings.timerMode)!=='stopwatch'&&__left>0){timeLeft=__left;const el=ROOT__.getElementById('timer');if(el)el.textContent='⏳ '+fmt(timeLeft);}}__run=false;};MOD.stats=()=>{let d=0;for(let i=1;i<=DATA.length;i++)if(status(i)==='done')d++;return{done:d,total:DATA.length,wrong:activeWrong().length,label:'passages'};};MOD.resume=()=>continueUnfinished();
})(SHELL.roots.fill,window.M_fill,SHELL.hosts.fill);}catch(e){console.error('module fill failed',e);window.M_fill.broken=e;}

/* ================= MODULE read ================= */
window.M_read={active:false};
try{(function(ROOT__,MOD,HOST){

const DATA=SHELL.data.read;
const ALL=[...DATA.daily.map(p=>Object.assign(p,{part:'daily'})),...DATA.acad.map(p=>Object.assign(p,{part:'acad'}))];
const BYID={};ALL.forEach(p=>BYID[p.id]=p);
const TOTAL_Q=ALL.reduce((s,p)=>s+p.questions.length,0);
const KEY='toefl_reading_v3';const OLD_KEYS=['toefl_reading_v2'];
let mem={progress:{},wrong:{},settings:{}};
function load(){try{const r=localStorage.getItem(KEY);if(r)mem=JSON.parse(r);}catch(e){}
  if(!mem.progress)mem.progress={};if(!mem.wrong)mem.wrong={};
  for(const k in mem.progress)if(!mem.progress[k]||!mem.progress[k].done)delete mem.progress[k]; // 旧版本留下的未完成草稿一律清掉
  const prefDark=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;
  mem.settings=Object.assign({timerMode:'countdown',secDaily:70,secAcad:100,hideTime:false,dark:prefDark},mem.settings||{});}
let saveWarned=false;
function save(){try{localStorage.setItem(KEY,JSON.stringify(mem));}catch(e){if(!saveWarned){saveWarned=true;setTimeout(()=>toast('⚠ The browser is blocking storage (private mode?). Use “Back up” to save your records manually.'),600);}}}
// 用当前答案重新判分：旧版本记录恢复后，成绩与现在的标准答案保持一致
function regrade(){
  const num=x=>{x=Number(x);return isFinite(x)&&x>=0?Math.floor(x):0;};
  if(!mem.progress||typeof mem.progress!=='object')mem.progress={};
  if(!mem.wrong||typeof mem.wrong!=='object')mem.wrong={};
  for(const id in mem.progress){const r=mem.progress[id],p=BYID[id];
    if(!p||!r||typeof r!=='object'||!r.done){delete mem.progress[id];continue;}
    if(!r.answers||typeof r.answers!=='object')r.answers={};
    // 答案只能是 A–D，句子选择题只能是一句普通文字；其余（坏数据 / 网页代码）丢掉
    const A={};for(const i in r.answers){const q=p.questions[Number(i)],a=r.answers[i];if(!q)continue;
      if(q.type==='select'){if(typeof a==='string'&&a.length<=2000&&!/[<>]/.test(a))A[Number(i)]=a;}
      else if(typeof a==='string'&&/^[ABCD]$/.test(a))A[Number(i)]=a;}
    r.answers=A;r.ts=num(r.ts);r.time=num(r.time);
    const right=p.questions.map((q,i)=>{const a=r.answers[i];if(a===undefined||a===null)return false;return q.type==='select'?norm(a)===norm(q.ans):a===q.ans;});
    r.graded={score:right.filter(Boolean).length,right};r.score=r.graded.score;r.total=p.questions.length;if(typeof r.time!=='number')r.time=0;}
  const W={};
  for(const k in mem.wrong){const w=mem.wrong[k];if(!w||typeof w!=='object')continue;const p=BYID[w.pid],qi=Number(w.qi);
    const q=p&&Number.isInteger(qi)?p.questions[qi]:null;if(!q)continue;
    let last=typeof w.last==='string'?w.last:'(no answer)';
    if(q.type==='select'){if(/[<>]/.test(last)||last.length>2000)last='(no answer)';}else if(!/^[ABCD]$/.test(last))last='(no answer)';
    W[p.id+':'+qi]={pid:p.id,qi,wrong:num(w.wrong),correct:num(w.correct),mastered:!!w.mastered,last,ts:num(w.ts)};}
  mem.wrong=W;
  const st=mem.settings||(mem.settings={});if(!['countdown','stopwatch'].includes(st.timerMode))st.timerMode='countdown';
  st.secDaily=Math.min(600,Math.max(20,num(st.secDaily)||70));st.secAcad=Math.min(600,Math.max(20,num(st.secAcad)||100));st.hideTime=!!st.hideTime;st.dark=!!st.dark;}
load();regrade();save();
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();}catch(e){}
// 同一电脑开了两个标签页时，互相同步记录，避免后保存的覆盖先保存的
window.addEventListener('storage',e=>{if(e.key!==KEY||!e.newValue)return;const set=mem.settings;load();regrade();mem.settings=set;if(!ex){view==='home'?renderHome():renderWrong();}else updateHeader();});
const app=ROOT__.getElementById('app');
let view='home',filter={daily:'all',acad:'all'};

/* ---------- utils ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function toast(m){const t=ROOT__.getElementById('toast');t.textContent=m;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),1900);}
function fmt(s){s=Math.max(0,s|0);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function norm(s){return String(s||'').replace(/\s+/g,' ').replace(/[“”]/g,'"').replace(/[‘’]/g,"'").trim();}
function setTab(v){ROOT__.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view===v));}
function status(p){const r=mem.progress[p.id];return r&&r.done?'done':'none';}
function activeWrong(){return Object.values(mem.wrong).filter(w=>!w.mastered);}
function updateHeader(){
  let done=0;ALL.forEach(p=>{const r=mem.progress[p.id];if(r&&r.done)done+=p.questions.length;});
  const pct=TOTAL_Q?Math.round(done/TOTAL_Q*100):0;
  ROOT__.getElementById('progFill').style.width=pct+'%';
  ROOT__.getElementById('progTxt').textContent=`Progress ${done} / ${TOTAL_Q} questions · ${pct}%`;
  const n=activeWrong().length,b=ROOT__.getElementById('wbBadge');b.textContent=n;b.classList.toggle('zero',n===0);
}
function applyTheme(){const dark=!!mem.settings.dark;SHELL.themeProxy.toggle('dark',dark);const b=ROOT__.getElementById('darkBtn');if(b)b.textContent=dark?'☀':'☾';}
function toggleDark(){mem.settings.dark=!mem.settings.dark;save();applyTheme();}
function confetti(){const cs=['#ffe27a','#3b5bdb','#1c9c6b','#e0464f','#b8860b','#5c7cfa','#ff9f43'];
  for(let i=0;i<80;i++){const d=document.createElement('div');d.className='confetti';d.style.left=Math.random()*100+'vw';d.style.background=cs[i%cs.length];
    const sz=6+Math.random()*7;d.style.width=sz+'px';d.style.height=sz*(.5+Math.random())+'px';d.style.animationDelay=(Math.random()*.35)+'s';d.style.animationDuration=(2+Math.random()*1.4)+'s';ROOT__.appendChild(d);setTimeout(()=>d.remove(),3600);}}
function go(v){view=v;setTab(v);if(v==='home')renderHome();else renderWrong();window.scrollTo(0,0);}
ROOT__.querySelectorAll('.tab').forEach(t=>t.onclick=()=>go(t.dataset.view));
function srcLabel(p){const a=[];if(p.dec)a.push('Dec. #'+p.dec);if(p.nov)a.push('Nov. #'+p.nov);if(p.star&&p.src&&p.src.oct)a.push('Oct. #'+p.src.oct);return a;}
function sepOnly(p){return !p.dec&&!p.nov&&!p.star;}
function markHtml(p){return (p.dec?'<span class="st dc" title="Dec. set">❄️</span>':'')+(p.nov?'<span class="st nv" title="Nov. set">🌸</span>':'')+(p.star?'<span class="st" title="Oct. set">★</span>':'')+(sepOnly(p)?'<span class="st mo" title="Only in the September set">☾</span>':'');}
function markTxt(p){return (p.dec?' ❄️':'')+(p.nov?' 🌸':'')+(p.star?' ★':'')+(sepOnly(p)?' ☾':'');}
function kindName(k){return({email:'Email',notice:'Notice',poster:'Poster',article:'Article',webpage:'Web page',chat:'Message',review:'Review',schedule:'Schedule',form:'Table',syllabus:'Syllabus',course:'Course description',flyer:'Flyer',ad:'Ad',announcement:'Announcement',receipt:'Receipt',other:'Other'})[k]||k;}

/* ---------- home ---------- */
function renderHome(){
  const dDone=DATA.daily.filter(p=>status(p)==='done').length,aDone=DATA.acad.filter(p=>status(p)==='done').length;
  const stars=ALL.filter(p=>p.star).length;
  app.innerHTML=`<div class="hero"><div class="orb o1"></div><div class="orb o2"></div>
    <span class="tagp">TOEFL READING · DAILY LIFE + ACADEMIC</span>
    <h1>TOEFL Reading</h1><div class="by">made by Joe</div>
    <div class="sub">Passage on the left, questions on the right, with a countdown, like the real test. Practice daily-life and academic reading separately; questions you miss go to Mistakes. ❄️ = Dec. set (newest), 🌸 = Nov. set, ★ = Oct. set, ☾ = only in September.</div>
    <div class="hstats">
      <div class="s"><b>${DATA.daily.length}</b><span>Daily life</span></div>
      <div class="s"><b>${DATA.acad.length}</b><span>Academic</span></div>
      <div class="s"><b>${TOTAL_Q}</b><span>Questions</span></div>
      <div class="s"><b>${dDone+aDone}</b><span>Passages done</span></div>
    </div>
    <div class="hbtns">
      <button class="hbtn y" onclick="M_read.continueUnfinished()">▶ Continue</button>
      <button class="hbtn g2" onclick="M_read.randomOne('daily')">🎲 Random daily-life passage</button>
      <button class="hbtn g2" onclick="M_read.randomOne('acad')">🎲 Random academic passage</button>
      <button class="hbtn g2" onclick="M_read.mockSet()">📝 Mock set (2 daily + 1 academic)</button>
    </div></div>
    <div class="settings">
      <b>⏱ Timer</b>
      <button class="mini ${mem.settings.timerMode==='countdown'?'on':''}" onclick="M_read.setSetting('timerMode','countdown')">Countdown</button>
      <button class="mini ${mem.settings.timerMode==='stopwatch'?'on':''}" onclick="M_read.setSetting('timerMode','stopwatch')">Stopwatch</button>
      <span>Daily life, per question <input type="number" id="secD" min="20" max="600" value="${mem.settings.secDaily}" onchange="M_read.setNum('secDaily',this.value)"> s</span>
      <span>Academic, per question <input type="number" id="secA" min="20" max="600" value="${mem.settings.secAcad}" onchange="M_read.setNum('secAcad',this.value)"> s</span>
      <button class="mini ${mem.settings.hideTime?'on':''}" onclick="M_read.setSetting('hideTime',${!mem.settings.hideTime})">${mem.settings.hideTime?'🙈 Time hidden':'👁 Show time'}</button>
      <span class="sep"></span>
      <span title="Progress is saved in this browser automatically and survives a restart">💾 Auto-saved</span>
      <span class="sep" style="margin-left:auto"></span>
      <button class="mini" onclick="M_read.exportRecords()" title="Export your records and mistakes to a file you can import on another computer or browser">📤 Back up</button>
      ${oldRecord()?`<button class="mini" onclick="M_read.recoverOld()" title="Recover records saved by the older version on this computer">↩ Recover old records</button>`:''}<label class="mini" title="Import a backup file you saved before" style="cursor:pointer">📥 Restore<input type="file" accept=".json,application/json" style="display:none" onchange="M_read.importRecords(this)"></label>
      <button class="mini" onclick="M_read.askReset()" title="Clear all records and mistakes">🗑 Clear records</button>
    </div>
    ${sectionHtml('daily','Part 1 · Read in Daily Life',DATA.daily)}
    ${sectionHtml('acad','Part 2 · Read an Academic Passage',DATA.acad)}
    <div class="foot">Progress and mistakes are saved in this browser<br><span class="n">made by Joe</span></div>`;
  updateHeader();
}
function sectionHtml(part,title,list){
  const f=filter[part];
  const counts={all:list.length,none:0,partial:0,done:0,dec:list.filter(p=>p.dec).length,nov:list.filter(p=>p.nov).length,star:list.filter(p=>p.star).length,sep:list.filter(sepOnly).length};
  list.forEach(p=>counts[status(p)]++);
  const shown=list.filter(p=>f==='all'||(f==='dec'?p.dec:f==='nov'?p.nov:f==='star'?p.star:f==='sep'?sepOnly(p):status(p)===f));
  const chips=[['all','All'],['none','Not started'],['done','Done'],['dec','❄️ Dec. set'],['nov','🌸 Nov. set'],['star','★ Oct. set'],['sep','☾ Sept. only']].map(([k,l])=>`<button class="chip ${f===k?'active':''}" onclick="M_read.setFilter('${part}','${k}')">${l} ${counts[k]}</button>`).join('');
  const cards=shown.map(p=>{
    const st=status(p),r=mem.progress[p.id]||{};
    const score=st==='done'?`<span class="score">${r.score}/${p.questions.length}</span>`:(st==='partial'?`<span class="score">In progress</span>`:'');
    const tt=part==='daily'?`<div class="tt">${esc(p.title)}</div>`:`<div class="tt">${esc(p.title)}</div>`;
    const meta=`<div class="meta"><span>${p.questions.length} questions</span>${part==='daily'?`<span class="src">${kindName(p.kind)}</span>`:''}${srcLabel(p).map(s=>`<span class="src">${s}</span>`).join('')}</div>`;
    return `<button class="cnav ${st}" onclick="M_read.openPassage('${p.id}')"><div class="no">${part==='daily'?'D':'A'}${p.id.slice(1)}${markHtml(p)}</div>${tt}${meta}${score}</button>`;}).join('');
  return `<div class="section-title">${title}<span class="cnt">${list.length} passages</span></div><div class="filters">${chips}</div><div class="grid ${part}">${cards||'<div class="empty">No passages match</div>'}</div>`;
}
function setFilter(part,k){filter[part]=k;renderHome();}
function setSetting(k,v){mem.settings[k]=v;save();renderHome();}
function askReset(){
  const box=document.createElement('div');box.className='confirm';
  box.innerHTML=`<div class="cbox"><h3>Clear all records?</h3><p>This deletes the answers for every passage and the mistake list. Timer settings are kept. This cannot be undone.</p><div class="row"><button class="ebtn" id="rNo">Cancel</button><button class="ebtn primary" id="rYes" style="background:var(--bad);box-shadow:none">Clear</button></div></div>`;
  ROOT__.appendChild(box);box.querySelector('#rNo').onclick=()=>box.remove();
  box.querySelector('#rYes').onclick=()=>{mem.progress={};mem.wrong={};save();box.remove();renderHome();toast('Records cleared');};
}
function exportRecords(){
  const blob=new Blob([JSON.stringify({app:'toefl-reading',version:2,exportedAt:new Date().toISOString(),progress:mem.progress,wrong:mem.wrong,settings:mem.settings})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);const d=new Date();a.download=`TOEFL-reading-records-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}.json`;ROOT__.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);toast('Records exported');
}
function importRecords(inp){
  const f=inp.files&&inp.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{let o;try{o=JSON.parse(String(r.result).replace(/^\uFEFF/,''));if(!o||o.app!=='toefl-reading'||typeof o.progress!=='object')throw 0;}
    catch(e){toast('This is not a records file from this site');inp.value='';return;}
    mergeRecords(o);inp.value='';};
  r.readAsText(f);
}
function oldRecord(){for(const k of OLD_KEYS){try{const r=localStorage.getItem(k);if(r){const o=JSON.parse(r);if(o&&o.progress&&Object.values(o.progress).some(x=>x&&x.done))return o;}}catch(e){}}return null;}
function recoverOld(){const o=oldRecord();if(!o){toast('No old records found');return;}mergeRecords(Object.assign({app:'toefl-reading'},o));}
function mergeRecords(o){{
    // 合并：同一篇两边都有时保留较新的一次；错题记录同理
    let n=0;for(const id in o.progress){const a=o.progress[id],b=mem.progress[id];if(!a||!a.done||!BYID[id])continue;if(!b||(a.ts||0)>=(b.ts||0)){mem.progress[id]=a;n++;}}
    for(const k in (o.wrong||{})){const a=o.wrong[k],b=mem.wrong[k];if(!a)continue;if(!b||(a.ts||0)>=(b.ts||0))mem.wrong[k]=a;}
    regrade();save();view==='home'?renderHome():renderWrong();
    toast(`Records restored: ${Object.keys(o.progress).filter(id=>o.progress[id]&&o.progress[id].done).length} passages. Open a finished passage to see explanations`);
  }}
function setNum(k,v){v=Math.max(20,Math.min(600,parseInt(v)||60));mem.settings[k]=v;save();toast('Saved');}
function continueUnfinished(){const p=ALL.find(p=>status(p)==='none');if(p)openPassage(p.id);else toast('All done 🎉');}
function randomOne(part){const list=(part==='daily'?DATA.daily:DATA.acad);const pool=list.filter(p=>status(p)!=='done');const arr=pool.length?pool:list;openPassage(arr[Math.floor(Math.random()*arr.length)].id);}
function mockSet(){const pick=(l,n)=>{const pool=l.filter(p=>status(p)!=='done');const a=(pool.length>=n?pool:l).slice().sort(()=>Math.random()-.5).slice(0,n);return a;};
  queue=[...pick(DATA.daily,2),...pick(DATA.acad,1)].map(p=>p.id);openPassage(queue.shift());toast('Mock set: 2 daily-life + 1 academic passage');}
let queue=[];

/* ---------- exam ---------- */
let ex=null;   // current exam state
let timerH=null;
function openPassage(id,opts){if(ROOT__.querySelector('.confirm'))ROOT__.querySelectorAll('.confirm').forEach(x=>x.remove());
  const p=BYID[id];if(!p)return;
  const saved=mem.progress[id];
  const review=!!(saved&&saved.done)&&!(opts&&opts.redo);
  ex={p,qi:0,answers:review?Object.assign({},saved.answers):{},review,startedAt:Date.now(),left:0,elapsed:0,submitted:review};
  if(review){ex.graded=saved.graded;ex.elapsed=saved.time||0;}
  const per=p.part==='daily'?mem.settings.secDaily:mem.settings.secAcad;
  ex.total=per*p.questions.length;
  ex.left=Math.max(0,ex.total-ex.elapsed);
  renderExam(opts&&opts.dir);
  if(!review)startTimer();
}
let homeScroll=0;
function closeExam(){queue=[];stopTimer();discardDraft();ex=null;const root=ROOT__.getElementById('examRoot');const el=root.querySelector('.exam');
  document.body.style.overflow='';if(view==='home')renderHome();else renderWrong();window.scrollTo(0,homeScroll);
  if(el&&!matchMedia('(prefers-reduced-motion: reduce)').matches){el.classList.add('closing');setTimeout(()=>{if(!ex)root.innerHTML='';},180);}else root.innerHTML='';}
// 离开做题页面（退出 / 上一篇 / 下一篇 / Esc）都会丢弃未提交的作答与计时，下次打开从 0 开始
function discardDraft(){if(!ex)return;const r=mem.progress[ex.p.id];if(r&&!r.done){delete mem.progress[ex.p.id];save();}}
function startTimer(){stopTimer();let last=Date.now();
  timerH=setInterval(()=>{const now=Date.now();const dt=Math.min(2,(now-last)/1000);last=now;ex.elapsed+=dt;
    if(mem.settings.timerMode==='countdown'){ex.left=Math.max(0,ex.total-ex.elapsed);if(ex.left<=0){stopTimer();toast('Time’s up, submitted automatically');submitExam(true);return;}}
    paintTimer();},250);}
function stopTimer(){if(timerH){clearInterval(timerH);timerH=null;}}
function paintTimer(){const t=ROOT__.getElementById('timer');if(!t)return;
  if(ex.viewOnly){t.textContent='Explanation';t.className='timer done';return;}
  if(mem.settings.hideTime&&!ex.submitted){t.textContent='••:••';t.className='timer';return;}
  if(ex.submitted){t.textContent=fmt(ex.elapsed);t.className='timer done';return;}
  if(mem.settings.timerMode==='countdown'){t.textContent=fmt(ex.left);t.className='timer'+(ex.left<=60?' urgent':'');}
  else{t.textContent=fmt(ex.elapsed);t.className='timer';}}
function toggleHide(){mem.settings.hideTime=!mem.settings.hideTime;save();paintTimer();const b=ROOT__.getElementById('hideBtn');if(b)b.textContent=mem.settings.hideTime?'👁 Show time':'🙈 Hide time';}

function renderExam(dir){
  const p=ex.p,root=ROOT__.getElementById('examRoot');const again=!!root.querySelector('.exam:not(.closing)');
  if(!again)homeScroll=window.scrollY;mobShow='q';
  document.body.style.overflow='hidden';
  if((ROOT__.activeElement||document.activeElement)&&(ROOT__.activeElement||document.activeElement).blur)(ROOT__.activeElement||document.activeElement).blur();
  root.innerHTML=`<div class="exam${again?' again':''}" tabindex="-1" style="--dx:${dir<0?'-14px':'14px'}">
    <div class="ebar">
      <span class="sec">${p.part==='daily'?'Daily life':'Academic'}</span>
      <span class="qn" id="qn"></span>
      <span class="ttl">${p.part==='daily'?'D':'A'}${p.id.slice(1)}${markTxt(p)} · ${esc(p.title)}</span>
      <button class="ebtn exit" onclick="M_read.closeExam()" title="Exit (Esc)">✕ Exit</button>
      <span class="sp"></span>
      <button class="ebtn mobtog" onclick="M_read.toggleMob()" id="mobBtn">📄 Passage/questions</button>
      <span class="timer" id="timer">00:00</span>
      <button class="ebtn" id="hideBtn" onclick="M_read.toggleHide()">${mem.settings.hideTime?'👁 Show time':'🙈 Hide time'}</button>
    </div>
    <div class="eprog"><i id="eprogFill"></i></div>
    <div class="ebody">
      <div class="pane left" id="paneL"></div>
      <div class="pane right" id="paneR"></div>
    </div></div>`;
  renderPassagePane();renderQuestionPane();paintTimer();
  const exEl=root.querySelector('.exam');if(exEl)exEl.focus({preventScroll:true});
}
let mobShow='q';
window.addEventListener('resize',()=>{if(window.innerWidth>860){const L=ROOT__.getElementById('paneL'),R=ROOT__.getElementById('paneR');if(L){L.style.display='';L.style.maxHeight='';}if(R)R.style.display='';}});
function toggleMob(){mobShow=mobShow==='q'?'p':'q';const L=ROOT__.getElementById('paneL'),R=ROOT__.getElementById('paneR');
  if(window.innerWidth<=860){L.style.display=mobShow==='p'?'block':'none';R.style.display=mobShow==='q'?'block':'none';L.style.maxHeight=mobShow==='p'?'none':'';}}

/* ----- passage pane ----- */
function splitSentences(t){
  // split on sentence end followed by space + capital/quote/bracket; keep delimiters
  const out=[];let buf='';const re=/([.!?]["”’)]?)(\s+)(?=[A-Z"“(\[])/g;let last=0,m;
  while((m=re.exec(t))){out.push(t.slice(last,m.index+m[1].length));last=m.index+m[1].length+m[2].length;}
  out.push(t.slice(last));return out.filter(s=>s.trim());
}
function renderPassagePane(){
  const p=ex.p,L=ROOT__.getElementById('paneL');const q=p.questions[ex.qi];const keepScroll=L.scrollTop;L._restore=keepScroll;
  if(p.part==='daily'){if(!L.dataset.rendered){L.innerHTML=`<div class="pinstr">${esc(p.title)}</div>`+renderDoc(p);L.dataset.rendered='1';}dailyWordHl(L,q);return;}
  const insertMode=q.type==='insert',selectMode=q.type==='select';
  const chosen=ex.answers[ex.qi];
  let html=`<div class="ptitle">${esc(p.title)}</div>`;
  p.paras.forEach((para,pi)=>{
    let inner='';
    if(selectMode&&pi===q.para){
      const sents=splitSentences(para.replace(/\s*\[\[\d\]\]\s*/g,' '));
      inner=sents.map(s=>{let cls='sent';const ns=norm(s);
        if(ex.submitted){if(ns===norm(q.ans))cls+=' right';else if(chosen&&ns===norm(chosen))cls+=' wrongsel';}
        else if(chosen&&ns===norm(chosen))cls+=' chosen';
        return `<span class="${cls}" data-s="${esc(s)}">${esc(s)}</span>`;}).join(' ');
    }else{
      let t=para;
      // insertion tokens
      t=t.replace(/\s*\[\[(\d)\]\]\s*/g,(m,k)=>` \u0000${k}\u0000 `);
      let e=esc(t);
      if(q.hl&&!insertMode){const h=esc(q.hl);if(e.includes(h))e=e.replace(h,`<span class="hlspan">${h}</span>`);}
      if(q.type==='mc'&&/closest in meaning/.test(q.stem)){const m=q.stem.match(/[“"']([^”"']+)[”"']/);if(m){const w=esc(m[1]);const re=new RegExp('(^|[^A-Za-z])('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')(?![A-Za-z])');if(re.test(e))e=e.replace(re,'$1<span class="wordhl">$2</span>');}}
      e=e.replace(/ ?\u0000(\d)\u0000 ?/g,(m,k)=>{
        const letter='ABCD'[k-1];
        if(insertMode){
          if(ex.submitted){if(letter===q.ans)return ` <span class="ins-ok">${esc(q.sentence)}</span> `;if(letter===chosen)return ` <span class="ins-prev" style="text-decoration:line-through;opacity:.7">${esc(q.sentence)}</span> `;return ' ';}
          if(chosen===letter)return ` <span class="ins-prev">${esc(q.sentence)}</span><span class="sq chosen" data-k="${letter}" title="Click to remove"></span> `;
          return ` <span class="sq" data-k="${letter}" title="Insert here"></span> `;}
        return ' ';});
      inner=e.replace(/\s{2,}/g,' ').trim();
    }
    html+=`<p class="para${insertMode?' insert-mode':''}${selectMode&&pi===q.para?' select-mode':''}"><span class="pn">${pi+1}</span>${inner}</p>`;
  });
  if(p.warn)html+=`<div class="pinstr" style="text-align:left;margin-top:18px;color:var(--bad)">⚠ ${esc(p.warn)}</div>`;
  L.innerHTML=html;L.scrollTop=keepScroll;
  if(!ex.submitted){
    L.querySelectorAll('.sq').forEach(s=>s.onclick=()=>{setAnswer(s.dataset.k===chosen?undefined:s.dataset.k);});
    L.querySelectorAll('.sent').forEach(s=>s.onclick=()=>{setAnswer(norm(s.dataset.s)===norm(chosen)?undefined:s.dataset.s);});
  }
}
function dailyWordHl(L,q){
  L.querySelectorAll('.wordhl').forEach(s=>s.replaceWith(document.createTextNode(s.textContent)));L.normalize();
  if(!q||q.type!=='mc'||!/closest in meaning/.test(q.stem))return;
  const m=q.stem.match(/[“"']([^”"']+)[”"']/);if(!m)return;
  const re=new RegExp('(^|[^A-Za-z])('+m[1].trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')(?![A-Za-z])');
  const walker=document.createTreeWalker(L,NodeFilter.SHOW_TEXT);let n;
  while((n=walker.nextNode())){const mm=n.nodeValue.match(re);if(mm){const after=n.splitText(mm.index+mm[1].length);after.splitText(mm[2].length);const span=document.createElement('span');span.className='wordhl';span.textContent=after.nodeValue;after.replaceWith(span);return;}}
}
function renderDoc(p){
  const k=p.kind;const B=p.blocks;
  let body='';let kvs=[];let list=null;let hN=0;
  // 行首 "Label:" 加粗（只针对短标签，避免误伤普通句子）
  const lab=v=>{const m=String(v).match(/^(\p{Lu}[\p{L}0-9'’&\/ .()-]{0,32}?:)(\s)/u);return m&&!/[.!?]\s/.test(m[1])?`<span class="lb">${esc(m[1])}</span>${m[2]}${esc(v.slice(m[0].length))}`:esc(v);};
  const cell=c=>esc(c).replace(/\*\*(.+?)\*\*/g,'<span class="ct">$1</span>').replace(/\*(.+?)\*/g,'<span class="ci">$1</span>').replace(/\n/g,'<br>');
  const flush=()=>{if(list){body+=`<${list.tag}>${list.items.map(it=>`<li>${it.h}${it.sub.length?`<ul>${it.sub.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}</li>`).join('')}</${list.tag}>`;list=null;}if(kvs.length){body+=`<div class="kvs">${kvs.join('')}</div>`;kvs=[];}};
  let firstWho=null;const whoIdx={};const whoCols=['#3b5bdb','#1c9c6b','#c2410c','#7c3aed','#0e7490','#be185d'];
  B.forEach(b=>{
    if(b.t==='li'&&list&&list.tag==='ol'&&list.items.length){list.items[list.items.length-1].sub.push(lab(b.v));return;}  // 编号小标题下的圆点项 → 嵌套
    if(b.t==='li'||b.t==='num'){const tag=b.t==='li'?'ul':'ol';if(!list||list.tag!==tag){flush();list={tag,items:[]};}list.items.push({h:lab(b.v),sub:[]});return;}
    if(b.t==='kv'){if(k==='webpage'&&b.k.toUpperCase()==='URL')return;if(list)flush();kvs.push(`<div class="kv"><b>${esc(b.k)}:</b><span>${esc(b.v)}</span></div>`);return;}
    flush();
    if(b.t==='h'){body+=hN++===0?`<div class="h">${esc(b.v)}</div>`:`<div class="h2">${esc(b.v)}</div>`;}
    else if(b.t==='sub')body+=`<div class="sub">${esc(b.v)}</div>`;
    else if(b.t==='p')body+=`<p class="p">${lab(b.v)}</p>`;
    else if(b.t==='hr')body+=`<hr>`;
    else if(b.t==='note')body+=`<div class="note">${esc(b.v)}</div>`;
    else if(b.t==='sig')body+=`<div class="dsig">${esc(b.v)}</div>`;
    else if(b.t==='icon')body+=`<div class="icon">${esc(b.v)}</div>`;
    else if(b.t==='table'){body+='<table>'+b.rows.map((r,i)=>'<tr>'+r.map(c=>(b.head&&i===0)?`<th>${cell(c)}</th>`:`<td>${cell(c)}</td>`).join('')+'</tr>').join('')+'</table>';}
    else if(b.t==='msg'){if(firstWho===null)firstWho=b.who;if(!(b.who in whoIdx))whoIdx[b.who]=Object.keys(whoIdx).length;const side=b.who===firstWho?'':' right';const col=whoCols[whoIdx[b.who]%whoCols.length];body+=`<div class="msg${side}"><div class="who" style="color:${col}">${esc(b.who)}${b.time?`<span>${esc(b.time)}</span>`:''}</div><div class="bub"${side?` style="background:${col};border-color:transparent"`:''}>${esc(b.v)}</div></div>`;}
  });
  flush();
  if(k==='webpage'&&B.some(b=>b.t==='kv'&&b.k.toUpperCase()==='URL')){const url=(B.find(b=>b.t==='kv'&&b.k.toUpperCase()==='URL')||{}).v||'';
    return `<div class="doc webpage"><div class="chrome"><span class="dot"></span><span class="dot"></span><span class="dot"></span><span class="url">${esc(url)}</span></div><div class="inner">${body}</div></div>`;}
  return `<div class="doc ${k==='webpage'?'article':esc(k)}">${body}</div>`;
}

/* ----- question pane ----- */
function renderQuestionPane(){
  const p=ex.p,R=ROOT__.getElementById('paneR');const n=p.questions.length,q=p.questions[ex.qi];
  ROOT__.getElementById('qn').textContent=`Question ${ex.qi+1} of ${n}`;
  const ep=ROOT__.getElementById('eprogFill');if(ep)ep.style.width=(ex.submitted?100:Object.keys(ex.answers).length/n*100)+'%';
  const dots=p.questions.map((qq,i)=>{let c='qdot';if(ex.submitted&&!ex.viewOnly){c+=isRight(i)?' ok':' bad';}else if(ex.answers[i]!==undefined)c+=' answered';if(i===ex.qi)c+=' cur';return `<button class="${c}" onclick="M_read.gotoQ(${i})">${i+1}</button>`;}).join('');
  let top='';
  if(ex.submitted){const g=ex.graded,tm=mem.progress[p.id]&&mem.progress[p.id].time;
    top=`<div class="result">${ex.viewOnly?`<div class="rtxt"><b>Answers and explanations</b><br>You have not answered this passage yet; the correct answers and explanations are shown directly</div>`:`<div class="big">${g.score}<small> / ${n}</small></div><div class="rtxt"><b>${g.score===n?'All correct 🎉':g.score>=n*0.6?'Nice work, keep going':'Read the passage again; missed questions were added to Mistakes'}</b><br>Time ${fmt(tm||ex.elapsed)} · click a question number to see its explanation</div>`}
      <div class="sp" style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap"><button class="ebtn" onclick="M_read.prevPassage()">← Previous</button><button class="ebtn" onclick="M_read.redo()">↻ Redo</button><button class="ebtn primary" onclick="M_read.nextPassage()">Next passage →</button></div>
      ${p.summary?`<details class="summ" ${ex.hideSumm?'':'open'} ontoggle="M_read.toggleSumm(this.open)"><summary>📖 Summary</summary><div class="stxt">${xt(p.summary)}</div></details>`:''}</div>`;}
  const chosen=ex.answers[ex.qi];
  let body=`<div class="qhead"><span class="qno">Question ${ex.qi+1}</span>${q.tag?`<span class="qtag">${esc(q.tag)}</span>`:''}${q.type==='insert'?'<span class="qtag">Insert a sentence</span>':''}${q.type==='select'?'<span class="qtag">Select a sentence</span>':''}${ex.submitted?'':`<span class="pnav"><button class="ebtn sm" onclick="M_read.askNav(-1)" title="Leave this passage and go back (answers and time are cleared)">← Previous</button><button class="ebtn sm" onclick="M_read.askNav(1)" title="Leave this passage and start the next one (answers and time are cleared)">Skip to next →</button></span>`}</div>`;
  if(q.type==='insert'){
    body+=`<div class="stem">${esc(q.stem.replace(/[（(]句子插入题[）)]/,'').replace(/以下句子最适合插入.*?[?？]\s*"?.*$/,'').trim()||'Look at the four squares [■] that indicate where the following sentence could be added to the passage. Where would the sentence best fit?')}<span class="sentbox">${esc(q.sentence)}</span></div>`;
    body+=`<div class="opts">${'ABCD'.split('').map(l=>optHtml(l,`Insert at square ${l} ■`,chosen,q.ans)).join('')}</div>`;
    body+=`<div class="hintbox">Click a black square ■ in the passage to preview, or choose a position here. Shortcuts:  <span class="kbd">1</span>–<span class="kbd">4</span> choose position, <span class="kbd">←</span><span class="kbd">→</span> change question.</div>`;
  }else if(q.type==='select'){
    body+=`<div class="stem">${esc(q.stem)}</div>`;
    body+=`<div class="hintbox">Click a sentence in paragraph ${q.para+1} on the left as your answer.</div>`;
    if(chosen)body+=`<div class="selshow"><b>Your choice: </b>${esc(chosen)}</div>`;
    if(ex.submitted)body+=`<div class="selshow" style="border-color:var(--ok)"><b>Answer: </b>${esc(q.ans)}</div>`;
  }else{
    body+=`<div class="stem">${esc(q.stem)}${q.hl?`<span class="sentbox">${esc(q.hl)}</span>`:''}</div>`;
    body+=`<div class="opts">${q.opts.map((o,i)=>optHtml('ABCD'[i],o,chosen,q.ans)).join('')}</div>`;
    if(!ex.submitted&&ex.qi===0)body+=`<div class="hintbox">Shortcuts: <span class="kbd">1</span>–<span class="kbd">4</span> choose answer, <span class="kbd">←</span><span class="kbd">→</span> change question, <span class="kbd">Enter</span> submit, <span class="kbd">Esc</span> exit.</div>`;
  }
  if(ex.submitted&&ex.viewOnly){body+=`<div class="verdict ok">Answer: ${q.type!=='select'?q.ans:'see the green sentence on the left'}</div>`;body+=explHtml(q,undefined);}
  else if(ex.submitted){const ok=isRight(ex.qi);body+=`<div class="verdict ${ok?'ok':'bad'}">${ok?'✓ Correct':'✗ Incorrect'}${q.type!=='select'?` · answer ${q.ans}`:''}${chosen===undefined?' · you did not answer':''}</div>`;body+=explHtml(q,chosen);}
  const answered=Object.keys(ex.answers).length;
  const foot=ex.submitted
    ?`<div class="qfoot"><button class="ebtn" onclick="M_read.gotoQ(${ex.qi-1})" ${ex.qi<=0?'disabled':''}>← Previous</button><button class="ebtn" onclick="M_read.gotoQ(${ex.qi+1})" ${ex.qi>=n-1?'disabled':''}>Next →</button></div>`
    :`<div class="qfoot"><button class="ebtn" onclick="M_read.gotoQ(${ex.qi-1})" ${ex.qi<=0?'disabled':''}>← Previous</button><button class="ebtn" onclick="M_read.gotoQ(${ex.qi+1})" ${ex.qi>=n-1?'disabled':''}>Next →</button><span class="sp"></span><span style="font-size:13px;color:var(--sub)">Answered ${answered}/${n}</span><button class="ebtn primary${answered===n?' ready':''}" onclick="M_read.askSubmit()">${answered===n?'✓ Submit':'Submit'}</button></div>`;
  const swap=R.dataset.qi!==String(ex.qi)||R.dataset.sub!==String(ex.submitted);const keep=R.scrollTop;
  R.innerHTML=top+`<div class="qnav">${dots}</div><div class="qcard${swap?' swap':''}">${body}${foot}</div>`;
  if(!ex.submitted)R.querySelectorAll('.opt').forEach(b=>b.onclick=()=>setAnswer(b.dataset.l===chosen?undefined:b.dataset.l));
  R.scrollTop=swap?0:keep;R.dataset.qi=String(ex.qi);R.dataset.sub=String(ex.submitted);
}
function xt(s){return esc(s||'').replace(/\[\[(\d)\]\]/g,(m,k)=>`<b class="mk">■${'ABCD'[k-1]||k}</b>`);}
function explHtml(q,chosen){
  if(!q.expl&&!q.optx)return'';
  let h=`<div class="expl"><div class="xh">💡 Explanation</div>${q.expl?`<div class="xmain">${xt(q.expl)}</div>`:''}`;
  if(q.optx){
    if(q.type==='select'){h+=`<div class="xopts"><div class="xo right"><span class="xl">✓</span><div>${xt(q.optx.A)}</div></div></div>`;}
    else{h+=`<div class="xh sub">Each option</div><div class="xopts">`+'ABCD'.split('').filter(l=>q.optx[l]).map(l=>{const cls=l===q.ans?'right':(l===chosen?'wrong':'');return `<div class="xo ${cls}"><span class="xl">${l}</span><div>${xt(q.optx[l])}</div></div>`;}).join('')+`</div>`;}
  }
  return h+`</div>`;
}
function optHtml(l,text,chosen,ans){let cls='opt';
  if(ex.submitted){if(l===ans)cls+=' right';else if(l===chosen)cls+=' wrong';else cls+=' dim';}
  else if(l===chosen)cls+=' sel';
  return `<button class="${cls}" data-l="${l}"><span class="l">${l}</span><span>${esc(text)}</span></button>`;}
function setAnswer(v){if(ex.submitted)return;if(v===undefined)delete ex.answers[ex.qi];else ex.answers[ex.qi]=v;renderPassagePane();renderQuestionPane();}
function gotoQ(i){if(i<0||i>=ex.p.questions.length)return;ex.qi=i;renderPassagePane();renderQuestionPane();if(window.innerWidth<=860&&mobShow==='p')toggleMob();}
function isRight(i){const q=ex.p.questions[i],a=ex.answers[i];if(a===undefined)return false;if(q.type==='select')return norm(a)===norm(q.ans);return a===q.ans;}
function askSubmit(){if(!ex||ex.submitted)return;const n=ex.p.questions.length,miss=n-Object.keys(ex.answers).length;
  if(!miss){submitExam(false);return;}
  const root=ROOT__.getElementById('examRoot');const box=document.createElement('div');box.className='confirm';
  box.innerHTML=`<div class="cbox"><h3>${miss} questions not answered</h3><p>Unanswered questions count as wrong. Submit now, or go back?</p><div class="row"><button class="ebtn" id="cNo">Go back</button><button class="ebtn primary" id="cYes">Submit now</button></div></div>`;
  root.appendChild(box);box.querySelector('#cNo').onclick=()=>box.remove();box.querySelector('#cYes').onclick=()=>{box.remove();submitExam(false);};box.querySelector('#cYes').focus();box.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();box.remove();}};}
function submitExam(auto){
  stopTimer();ROOT__.querySelectorAll('.confirm').forEach(x=>x.remove());const p=ex.p,n=p.questions.length;
  const right=p.questions.map((q,i)=>isRight(i));const score=right.filter(Boolean).length;
  ex.submitted=true;ex.graded={score,right};
  mem.progress[p.id]={done:true,answers:ex.answers,graded:ex.graded,score,total:n,time:Math.round(ex.elapsed),ts:Date.now()};
  p.questions.forEach((q,i)=>{const k=p.id+':'+i;
    if(!right[i]){const e=mem.wrong[k]||(mem.wrong[k]={pid:p.id,qi:i,wrong:0,correct:0,mastered:false});e.wrong++;e.mastered=false;e.last=ex.answers[i]===undefined?'(no answer)':(q.type==='select'?ex.answers[i]:ex.answers[i]);e.ts=Date.now();}
    else{const e=mem.wrong[k];if(e){e.correct++;if(e.correct>=2)e.mastered=true;}}});
  save();updateHeader();
  ex.qi=right.indexOf(false)>=0?right.indexOf(false):0;
  renderPassagePane();renderQuestionPane();paintTimer();
  if(score===n){confetti();toast('All correct!');}else if(!auto)toast(`Score ${score}/${n}`);
}
function toggleSumm(open){if(ex)ex.hideSumm=!open;}
function redo(){const id=ex.p.id;stopTimer();openPassage(id,{redo:true});}
/* 上一篇 / 下一篇：相邻的一篇。目标已完成 -> 显示答案与解析；未完成 -> 从 0 开始重新计时 */
function adjId(dir){
  if(dir>0&&queue.length)return queue.shift();
  const list=ex.p.part==='daily'?DATA.daily:DATA.acad;const i=list.findIndex(x=>x.id===ex.p.id);
  const t=list[i+dir];return t?t.id:null;
}
function askNav(dir){
  if(!ex)return;
  if(ex.submitted||!Object.keys(ex.answers).length&&ex.elapsed<3){navPassage(dir);return;}
  const root=ROOT__.getElementById('examRoot');const box=document.createElement('div');box.className='confirm';
  const lab=dir>0?'Next':'Previous';
  box.innerHTML=`<div class="cbox"><h3>${dir>0?'Skip to the next passage?':'Go back to the previous passage?'}</h3><p>Your answers and time for this passage are cleared; it starts over next time.</p><div class="row"><button class="ebtn" id="sNo">Stay</button><button class="ebtn primary" id="sYes">${dir>0?'Skip to next':'Go back'}</button></div></div>`;
  root.appendChild(box);box.querySelector('#sNo').onclick=()=>box.remove();box.querySelector('#sYes').onclick=()=>{box.remove();navPassage(dir);};box.querySelector('#sYes').focus();
  box.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();box.remove();}};
}
function navPassage(dir){
  if(!ex)return;stopTimer();const was=ex.submitted;const nid=adjId(dir);
  discardDraft();
  if(!nid){toast(dir>0?'This is the last passage in this part':'This is the first passage');if(was){closeExam();}else{startTimer();}return;}
  ex=null;
  openPassage(nid,{dir});
  if(!was)toast(dir>0?'Skipped; answers cleared':'Went back; answers cleared');
}
function askSkip(){askNav(1);}
function nextPassage(){navPassage(1);}
function prevPassage(){navPassage(-1);}
document.addEventListener('visibilitychange',()=>{if(!MOD.active)return;if(!ex||ex.submitted)return;if(document.hidden)stopTimer();else startTimer();});
document.addEventListener('keydown',e=>{if(!MOD.active||SHELL.modalOpen())return;
  if(!ex)return;
  if(ROOT__.querySelector('.confirm'))return;
  if(ex.submitted){if(e.key==='Escape')closeExam();else if(e.key==='ArrowRight')gotoQ(ex.qi+1);else if(e.key==='ArrowLeft')gotoQ(ex.qi-1);return;}
  if(e.key==='Escape')closeExam();
  else if(e.key==='ArrowRight')gotoQ(ex.qi+1);
  else if(e.key==='ArrowLeft')gotoQ(ex.qi-1);
  else if(/^[1-4]$/.test(e.key)&&ex.p.questions[ex.qi].type!=='select'&&!e.metaKey&&!e.ctrlKey){setAnswer('ABCD'[+e.key-1]);}
  else if(e.key==='Enter'&&!ROOT__.querySelector('.confirm')){const a=(ROOT__.activeElement||document.activeElement);if(a&&a.tagName==='BUTTON'&&a.closest('.exam'))return;e.preventDefault();askSubmit();}
});

/* ---------- wrong bank ---------- */
function renderWrong(){
  const act=activeWrong(),mas=Object.values(mem.wrong).filter(w=>w.mastered);
  const groups={};act.forEach(w=>{(groups[w.pid]=groups[w.pid]||[]).push(w);});
  const order=Object.keys(groups).sort((a,b)=>Math.max(...groups[b].map(w=>w.ts))-Math.max(...groups[a].map(w=>w.ts)));
  let html=`<div class="section-title">Mistakes<span class="cnt">${act.length} to review · ${mas.length} mastered</span><span class="sp">${act.length?`<button class="mini" onclick="M_read.redoAllWrong()">▶ Redo all passages with mistakes</button>`:''}${mas.length?`<button class="mini" onclick="M_read.clearMastered()">Clear mastered</button>`:''}</span></div>`;
  if(!act.length)html+=`<div class="empty">No mistakes yet. Questions you miss appear here; answer one right twice more to master it.</div>`;
  order.forEach(pid=>{const p=BYID[pid];if(!p)return;
    html+=`<div class="wcard"><div class="wh"><b>${p.part==='daily'?'D':'A'}${pid.slice(1)}${markTxt(p)} · ${esc(p.title)}</b><span class="k">${p.part==='daily'?'Daily life':'Academic'}</span><span class="k">${groups[pid].length} wrong</span><span style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap"><button class="mini" onclick="M_read.openReview('${pid}',${Math.min(...groups[pid].map(w=>w.qi))})">💡 Explanations</button><button class="mini" onclick="M_read.openPassage('${pid}',{redo:true})">Redo</button><button class="mini" onclick="M_read.masterPassage('${pid}')">Mark mastered</button></span></div>`;
    groups[pid].sort((a,b)=>a.qi-b.qi).forEach(w=>{const q=p.questions[w.qi];
      const ansTxt=q.type==='select'?'(a sentence from the passage)'+esc(q.ans).slice(0,90)+'…':q.type==='insert'?`Position ${q.ans}`:`${q.ans}. ${esc(q.opts['ABCD'.indexOf(q.ans)]||'')}`;
      const lastTxt=w.last===undefined?'':(q.type==='mc'?`${esc(w.last)}${q.opts['ABCD'.indexOf(w.last)]?'. '+esc(q.opts['ABCD'.indexOf(w.last)]):''}`:esc(String(w.last)).slice(0,60));
      html+=`<div class="witem"><div class="ws">Question ${w.qi+1} · ${esc(q.type==='insert'?'Insert: '+q.sentence:q.stem)}</div><div class="wa">Your answer: <span class="no">${lastTxt||'—'}</span>  | Correct: <span class="yes">${ansTxt}</span><span class="cnt">wrong ${w.wrong} · right ${w.correct}</span></div><details class="wx"><summary>💡 Show explanation</summary>${explHtml(q,q.type==='mc'||q.type==='insert'?w.last:undefined)}</details></div>`;});
    html+=`</div>`;});
  if(mas.length){html+=`<div class="section-title" style="margin-top:30px">Mastered<span class="cnt">${mas.length} questions</span></div>`;
    mas.sort((a,b)=>b.ts-a.ts).forEach(w=>{const p=BYID[w.pid];if(!p)return;const q=p.questions[w.qi];html+=`<div class="wcard" style="opacity:.75"><div class="wh"><b>${p.part==='daily'?'D':'A'}${w.pid.slice(1)} · ${esc(p.title)}</b><span class="k">Question ${w.qi+1}</span><span class="k">Mastered</span></div><div style="font-size:14px;color:var(--sub)">${esc(q.type==='insert'?q.sentence:q.stem)}</div></div>`;});}
  html+=`<div class="foot"><span class="n">made by Joe</span></div>`;
  app.innerHTML=html;updateHeader();
}
// 从错题库打开：做过的篇目显示上次作答+解析；没有保存记录的篇目（例如只剩错题记录）直接显示答案和解析
function openReview(pid,qi){const r=mem.progress[pid];
  if(r&&r.done){openPassage(pid);}
  else{const p=BYID[pid];if(!p)return;const right=p.questions.map(()=>false);
    ex={p,qi:0,answers:{},review:true,submitted:true,graded:{score:0,right},elapsed:0,left:0,total:0,viewOnly:true};renderExam();}
  if(ex&&qi>0)gotoQ(qi);}
function redoAllWrong(){const ids=[...new Set(activeWrong().sort((a,b)=>b.ts-a.ts).map(w=>w.pid))];if(!ids.length)return;queue=ids.slice(1);openPassage(ids[0],{redo:true});}
function masterPassage(pid){Object.values(mem.wrong).forEach(w=>{if(w.pid===pid)w.mastered=true;});save();renderWrong();toast('Marked mastered');}
function clearMastered(){Object.keys(mem.wrong).forEach(k=>{if(mem.wrong[k].mastered)delete mem.wrong[k];});save();renderWrong();}

/* ---------- boot ---------- */
applyTheme();renderHome();

Object.assign(MOD,{activeWrong,adjId,applyTheme,askNav,askReset,askSkip,askSubmit,clearMastered,closeExam,confetti,continueUnfinished,dailyWordHl,discardDraft,esc,explHtml,exportRecords,fmt,go,gotoQ,importRecords,isRight,kindName,load,masterPassage,mergeRecords,mockSet,navPassage,nextPassage,norm,oldRecord,openPassage,openReview,optHtml,paintTimer,prevPassage,randomOne,recoverOld,redo,redoAllWrong,regrade,renderDoc,renderExam,renderHome,renderPassagePane,renderQuestionPane,renderWrong,save,sectionHtml,setAnswer,setFilter,setNum,setSetting,setTab,splitSentences,srcLabel,startTimer,status,stopTimer,submitExam,toast,toggleDark,toggleHide,toggleMob,toggleSumm,updateHeader,xt});MOD.getMem=()=>mem;MOD.__eval=s=>eval(s);MOD.onLeave=()=>{if(ex&&!ex.submitted)stopTimer();document.body.style.overflow='';};MOD.onEnter=()=>{if(ex){document.body.style.overflow='hidden';if(!ex.submitted)startTimer();}};MOD.stats=()=>{let done=0;ALL.forEach(p=>{const r=mem.progress[p.id];if(r&&r.done)done++;});return{done,total:ALL.length,wrong:activeWrong().length,label:'passages'};};MOD.resume=()=>continueUnfinished();
})(SHELL.roots.read,window.M_read,SHELL.hosts.read);}catch(e){console.error('module read failed',e);window.M_read.broken=e;}

/* ================= MODULE bas ================= */
window.M_bas={active:false};
try{(function(ROOT__,MOD,HOST){

const DATA=SHELL.data.bas;
const N=DATA.length;

/* storage */
const KEY='toefl_bas_v2';
let mem={progress:{},wrong:{},settings:{}};
function load(){try{const r=localStorage.getItem(KEY);if(r)mem=JSON.parse(r);
    else{const old=localStorage.getItem('toefl_bas_v1');if(old){const o=JSON.parse(old);mem={progress:{},wrong:{},settings:o.settings||{}};}}}catch(e){}
  if(!mem||typeof mem!=='object')mem={};
  if(!mem.progress)mem.progress={};if(!mem.wrong)mem.wrong={};
  mem.settings=Object.assign({timerMode:'countdown',duration:120,dark:false},mem.settings||{});clean();}
/* 同填词：只保留题库里还存在的题，答案和考点从题库重新取，计数转成数字 */
function clean(){
  const num=x=>{x=Number(x);return isFinite(x)&&x>=0?Math.floor(x):0;};
  if(!mem.progress||typeof mem.progress!=='object')mem.progress={};
  if(!mem.wrong||typeof mem.wrong!=='object')mem.wrong={};
  const P={};
  for(const k in mem.progress){const it=byId(Number(k)),p=mem.progress[k];if(!it||!p||typeof p!=='object')continue;P[it.id]={tried:!!p.tried,solved:!!p.solved};}
  mem.progress=P;
  const W={};
  for(const k in mem.wrong){const w=mem.wrong[k];if(!w||typeof w!=='object')continue;const it=byId(Number(w.id));if(!it)continue;
    W[it.id]={id:it.id,answer:it.answer,point:it.point,wrong:num(w.wrong),correct:num(w.correct),mastered:!!w.mastered,ts:num(w.ts)};}
  mem.wrong=W;
  const st=mem.settings;if(!['countdown','stopwatch'].includes(st.timerMode))st.timerMode='countdown';
  st.duration=Math.min(3600,Math.max(10,num(st.duration)||120));st.dark=!!st.dark;}
function save(){try{localStorage.setItem(KEY,JSON.stringify(mem));}catch(e){}}
load();

const app=ROOT__.getElementById('app');
let view='home',curId=1,gridFilter='all';
let placed=[],bankShuffle=[],checked=false;         // practice state
let drillQueue=[],drillPos=0,drillKind='review',drillScore=0;

/* helpers */
function byId(id){return DATA[id-1];}
function nslots(item){return item.slotOrder.length;}
function pStatus(id){const p=mem.progress[id];if(p&&p.solved)return'done';if(p&&p.tried)return'partial';return'none';}
function norm(s){return (s||'').trim().toLowerCase().replace(/[.,?!:;]+$/,'');}
function escapeHtml(s){return(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
function toast(m){const t=ROOT__.getElementById('toast');t.textContent=m;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),1700);}
function setTab(v){ROOT__.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active',t.dataset.view===v));}
function go(v){view=v;stopTimer();if(v==='home')renderHome();else renderWrong();window.scrollTo(0,0);}
function wrongEntries(){return Object.values(mem.wrong);}
function activeWrong(){return wrongEntries().filter(w=>!w.mastered);}
function updateHeader(){
  let done=0;for(let i=1;i<=N;i++)if(pStatus(i)==='done')done++;
  const pct=Math.round(done/N*100);
  ROOT__.getElementById('progFill').style.width=pct+'%';
  ROOT__.getElementById('progTxt').textContent=`Done ${done} / ${N} sentences · ${pct}%`;
  const n=activeWrong().length,b=ROOT__.getElementById('wbBadge');
  b.textContent=n;b.classList.toggle('zero',n===0);
}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function confetti(){const cs=['#ffe27a','#3b5bdb','#1c9c6b','#e0464f','#5c7cfa','#ff9f43'];
  for(let i=0;i<80;i++){const d=document.createElement('div');d.className='confetti';d.style.left=Math.random()*100+'vw';
    d.style.background=cs[i%cs.length];const s=6+Math.random()*7;d.style.width=s+'px';d.style.height=s*(.5+Math.random())+'px';
    d.style.animationDelay=(Math.random()*.35)+'s';d.style.transform='rotate('+Math.random()*360+'deg)';
    ROOT__.appendChild(d);setTimeout(()=>d.remove(),3400);}}
/* theme */
function applyTheme(){const d=!!mem.settings.dark;SHELL.themeProxy.toggle('dark',d);const b=ROOT__.getElementById('darkBtn');if(b)b.textContent=d?'☀':'☾';}
function toggleDark(){mem.settings.dark=!mem.settings.dark;save();applyTheme();}
function setSetting(k,v){mem.settings[k]=v;save();renderHome();}
function setCustomDur(){const v=Math.max(1,Math.min(30,parseInt(ROOT__.getElementById('cusMin').value)||2));mem.settings.timerMode='countdown';mem.settings.duration=v*60;save();renderHome();toast('Countdown set to  '+v+' min');}
/* timer */
let timerHandle=null,timeLeft=0;
function stopTimer(){if(timerHandle){clearInterval(timerHandle);timerHandle=null;}}
function fmt(s){s=Math.max(0,s|0);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function startTimer(){
  stopTimer();const el=ROOT__.getElementById('timer');if(!el)return;
  const mode=mem.settings.timerMode;
  if(mode==='off'){el.style.display='none';return;}
  if(pStatus(curId)==='done'){el.className='timer done';el.textContent='✓ Done';return;}
  if(mode==='stopwatch'){let t=0;el.className='timer';el.textContent='⏱ '+fmt(t);timerHandle=setInterval(()=>{t++;el.textContent='⏱ '+fmt(t);},1000);}
  else{timeLeft=mem.settings.duration||120;el.className='timer';el.textContent='⏳ '+fmt(timeLeft);
    timerHandle=setInterval(()=>{timeLeft--;el.textContent='⏳ '+fmt(timeLeft);el.classList.toggle('urgent',timeLeft<=20);
      if(timeLeft<=0){stopTimer();el.className='timer over';el.textContent='⏰ Time’s up';toast('Time’s up! Checked automatically');checkAnswer(true);}},1000);}
}

/* ---------- HOME ---------- */
function randomQ(){openQ(1+Math.floor(Math.random()*N));}
function continueUnfinished(){for(let i=1;i<=N;i++)if(pStatus(i)!=='done'){openQ(i);return;}toast('All done 🎉');}
function setFilter(f){gridFilter=f;renderHome();}
function renderHome(){
  setTab('home');stopTimer();const st=mem.settings;
  let done=0;for(let i=1;i<=N;i++)if(pStatus(i)==='done')done++;
  const counts={all:N,none:0,partial:0,done:0};for(let i=1;i<=N;i++)counts[pStatus(i)]++;
  let cells='';
  for(let i=1;i<=N;i++){const s=pStatus(i);if(gridFilter!=='all'&&s!==gridFilter)continue;
    let cls='cnav'+(s==='done'?' done':s==='partial'?' partial':'');
    const sub=s==='done'?'Done':s==='partial'?'To fix':nslots(byId(i))+' blanks';
    cells+=`<div class="${cls}" onclick="M_bas.openQ(${i})"><div class="n">${i}</div><div class="s">${sub}</div></div>`;}
  if(!cells)cells=`<div style="grid-column:1/-1;color:var(--sub);padding:24px;text-align:center">No items in this category</div>`;
  const chip=(f,l)=>`<button class="chipf ${gridFilter===f?'active':''}" onclick="M_bas.setFilter('${f}')">${l} ${counts[f]}</button>`;
  app.innerHTML=`
   <div class="hero"><span class="orb o1"></span><span class="orb o2"></span>
     <span class="tagp">TOEFL WRITING · BUILD A SENTENCE</span>
     <h1>Build a Sentence</h1>
     <div class="by">made by Joe</div>
     <p class="sub">Put the shuffled word chips into the blanks to form a correct sentence. The chips include <strong>distractors</strong>, so some words are not used. Sentences you get wrong go to Mistakes with the grammar point and an explanation.</p>
     <div class="hstats">
       <div class="s"><b>${N}</b><span>sentences</span></div>
       <div class="s"><b>${done}</b><span>Done</span></div>
       <div class="s"><b>${counts.partial}</b><span>To fix</span></div>
     </div>
     <div class="hbtns">
       <button class="hbtn y" onclick="M_bas.continueUnfinished()">▶ Continue</button>
       <button class="hbtn g2" onclick="M_bas.chooseQuiz()">🎲 Random quiz</button>
       <button class="hbtn g2" onclick="M_bas.randomQ()">🔀 Random sentence</button>
     </div>
   </div>
   <div class="section-title">${DATA.length} sentences · one at a time</div>
   <div class="filters">${chip('all','All')}${chip('none','Not started')}${chip('partial','To fix')}${chip('done','Done')}</div>
   <div class="grid">${cells}</div>
   <div class="databox">
     <div class="db-t">⏱ Practice settings</div>
     <div class="db-s">The timer at the top uses this; when the countdown ends, the answer is checked automatically.</div>
     <div class="db-btns" style="margin-bottom:10px">
       <span style="color:var(--sub);font-size:13px">Timer</span>
       ${[['countdown','Countdown'],['stopwatch','Stopwatch'],['off','Close']].map(m=>`<button class="chipf ${st.timerMode===m[0]?'active':''}" onclick="M_bas.setSetting('timerMode','${m[0]}')">${m[1]}</button>`).join('')}
     </div>
     <div class="db-btns" ${st.timerMode==='countdown'?'':'style="display:none"'}>
       <span style="color:var(--sub);font-size:13px">Length</span>
       ${[90,120,180].map(s=>`<button class="chipf ${st.duration===s?'active':''}" onclick="M_bas.setSetting('duration',${s})">${s/60===1.5?'1.5':s/60} min</button>`).join('')}
       <span>Custom <input id="cusMin" type="number" min="1" max="30" value="${Math.round(st.duration/60)}" class="setnum"> min <button class="mini" onclick="M_bas.setCustomDur()">Set</button></span>
     </div>
   </div>
   <div class="databox">
     <div class="db-t">📦 Backup</div>
     <div class="db-s">Progress and mistakes live only in this browser. Export a backup before switching devices or clearing data, then import it on the new device.</div>
     <div class="db-btns"><button class="mini" onclick="M_bas.exportBackup()">Export backup</button><button class="mini" onclick="M_bas.importBackup()">Import backup</button><button class="mini danger" onclick="M_bas.resetProgress()">Reset all progress</button></div>
   </div>
   <div class="foot">Progress and mistakes are saved in this browser<br><span class="n">made by Joe</span></div>`;
}

/* ---------- PRACTICE (builder) ---------- */
function openQ(id){curId=id;placed=new Array(nslots(byId(id))).fill(null);bankShuffle=shuffle(byId(id).chips.map((_,i)=>i));checked=false;selectedChip=null;drag=null;view='practice';renderQ();window.scrollTo(0,0);}
let selectedChip=null,lastPlacedK=-1;
function sentenceHTML(item,showState){
  let html='',k=-1;
  item.tokens.forEach(tk=>{
    if(tk.t==='fix'){html+='<span class="fx">'+escapeHtml(tk.s)+'</span> ';return;}
    k++;const ki=k;const ci=placed[ki];
    let cls='slot',txt='&nbsp;';
    if(ci!=null){cls+=' filled';txt=escapeHtml(item.chips[ci]);if(ki===lastPlacedK)cls+=' pop';}
    if(showState&&ci!=null){cls+= (norm(item.chips[ci])===norm(item.chips[item.slotOrder[ki]]))?' correct':' wrong';}
    if(showState&&ci==null){cls+=' wrong hollow';txt='empty';}
    html+=`<span class="${cls}" data-k="${ki}">${txt}</span> `;
  });
  return html;
}
function bankHTML(item){
  return bankShuffle.map(ci=>{
    const used=placed.includes(ci);
    return `<button class="chip ${used?'hidden':''} ${selectedChip===ci?'selected':''}" data-ci="${ci}">${escapeHtml(item.chips[ci])}</button>`;
  }).join('');
}
/* ---- placement primitives (any order) ---- */
function placeAt(k,ci){            // put chip ci into slot k; previous occupant returns to bank
  if(checked)return;
  const prev=placed.indexOf(ci); if(prev>=0)placed[prev]=null;   // chip can only live in one slot
  placed[k]=ci;lastPlacedK=k;
}
function swapSlots(a,b){ if(checked||a===b)return; const t=placed[a];placed[a]=placed[b];placed[b]=t;lastPlacedK=b; }
function removeAt(k){ if(checked)return; placed[k]=null;lastPlacedK=-1; }
/* ---- drag & drop (pointer events: mouse + touch) ---- */
let drag=null;
function startDrag(e,ci,from,k,src){
  if(checked||ci==null)return;
  if(e.button!==undefined&&e.button!==0)return;
  e.preventDefault();
  const item=byId(curId),r=src.getBoundingClientRect();
  const ghost=document.createElement('div');ghost.className='chip drag-ghost';ghost.textContent=item.chips[ci];
  ghost.style.minWidth=r.width+'px';ghost.style.left=r.left+'px';ghost.style.top=r.top+'px';
  ROOT__.appendChild(ghost);
  drag={ci,from,k,ghost,src,sx:e.clientX,sy:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,moved:false};
  try{src.setPointerCapture(e.pointerId);}catch(_){}
  document.addEventListener('pointermove',onDragMove);
  document.addEventListener('pointerup',onDragEnd);
  document.addEventListener('pointercancel',onDragEnd);
}
function targetAt(x,y){
  const el=ROOT__.elementFromPoint(x,y);
  if(!el||!el.closest)return {};
  return {slot:el.closest('#sent .slot'),bank:el.closest('#bank')};
}
function onDragMove(e){
  if(!drag)return;
  if(!drag.moved){ if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<6)return; drag.moved=true;drag.ghost.style.display='block';drag.src.classList.add('dragging'); }
  drag.ghost.style.left=(e.clientX-drag.ox)+'px';drag.ghost.style.top=(e.clientY-drag.oy)+'px';
  const t=targetAt(e.clientX,e.clientY);
  ROOT__.querySelectorAll('#sent .slot.over').forEach(s=>s.classList.remove('over'));
  if(t.slot)t.slot.classList.add('over');
  const bank=ROOT__.getElementById('bank');if(bank)bank.classList.toggle('over',!!t.bank&&drag.from==='slot');
}
function onDragEnd(e){
  if(!drag)return;
  document.removeEventListener('pointermove',onDragMove);document.removeEventListener('pointerup',onDragEnd);document.removeEventListener('pointercancel',onDragEnd);
  const d=drag;drag=null;d.ghost.remove();d.src.classList.remove('dragging');
  ROOT__.querySelectorAll('.over').forEach(s=>s.classList.remove('over'));
  if(e.type==='pointercancel'){refresh(false);return;}  // interrupted (e.g. system gesture): abort
  if(!d.moved){onTap(d);return;}                       // a tap, not a drag
  const t=targetAt(e.clientX,e.clientY);
  if(t.slot){const k=+t.slot.dataset.k; if(d.from==='bank')placeAt(k,d.ci); else swapSlots(d.k,k);}
  else if(d.from==='slot'){removeAt(d.k);}             // dragged out of the sentence -> back to bank
  selectedChip=null;refresh(false);
}
/* ---- tap fallback: tap a chip to select it, then tap a slot ---- */
function onTap(d){
  if(checked)return;
  if(d.from==='bank'){selectedChip=(selectedChip===d.ci)?null:d.ci;}
  else{ if(selectedChip!=null){placeAt(d.k,selectedChip);selectedChip=null;} else removeAt(d.k); }
  refresh(false);
}
function onEmptySlot(k){ if(checked||selectedChip==null)return; placeAt(k,selectedChip);selectedChip=null;refresh(false); }
function bindDrag(){
  ROOT__.querySelectorAll('#bank .chip').forEach(el=>el.addEventListener('pointerdown',e=>startDrag(e,+el.dataset.ci,'bank',-1,el)));
  ROOT__.querySelectorAll('#sent .slot').forEach(el=>{const k=+el.dataset.k;
    if(el.classList.contains('filled'))el.addEventListener('pointerdown',e=>startDrag(e,placed[k],'slot',k,el));
    else el.addEventListener('click',()=>onEmptySlot(k));});
}
function renderQ(){
  const item=byId(curId);
  app.innerHTML=`<div class="card">
    <div class="pbar">
      <span class="idx">Sentence ${curId} / ${N}</span>
      <button class="navbtn" onclick="M_bas.go('home')">← List</button>
      <span class="timer" id="timer"></span>
      <span class="sp"></span>
      <button class="navbtn" onclick="M_bas.openQ(${curId-1})" ${curId<=1?'disabled':''}>Previous</button>
      <button class="navbtn" onclick="M_bas.openQ(${curId+1})" ${curId>=N?'disabled':''}>Next</button>
    </div>
    <div class="prompt"><span class="q">Prompt</span><span class="t">${escapeHtml(item.prompt)}</span></div>
    <div class="sentence" id="sent"></div>
    <div class="bank-head"><span>Word chips · drag into blanks</span><span id="bankCnt"></span></div>
    <div class="bank" id="bank"></div>
    <div class="actions">
      <button class="btn primary" onclick="M_bas.checkAnswer()">Check answers</button>
      <button class="btn ghost" id="redoBtn" onclick="M_bas.openQ(${curId})" style="display:none" title="Clear the chips and try again">↻ Redo</button>
      <button class="btn ghost" id="nextBtn" onclick="M_bas.openQ(${curId+1})" ${curId>=N?'disabled':''}>Next →</button>
      <span class="result" id="pres"></span>
    </div>
    <div class="ana" id="ana">${anaHTML(item)}</div>
    <div class="hint">Drag a chip <b>into any blank</b> (any order, you can fill the last one first); drag between blanks to swap; drag back or click a filled blank to remove it. You can also click a chip and then a blank. There may be more chips than blanks (distractors). You can check with blanks empty; empty blanks count as wrong.<b>Enter</b> = check / next.</div>
  </div>`;
  refresh(false);
  startTimer();
}
function answerLineHTML(item){
  let k=-1,h='<span class="ck">✓</span>';
  item.tokens.forEach(tk=>{ if(tk.t==='fix'){h+=escapeHtml(tk.s)+' ';} else {k++;h+='<span class="pill">'+escapeHtml(item.chips[item.slotOrder[k]])+'</span> ';} });
  return h;
}
function anaHTML(item){
  return `<div class="ans-line">${answerLineHTML(item)}</div>
    <div class="row"><span class="lab k">Grammar point</span>${escapeHtml(item.point)}</div>
    <div class="row"><span class="lab">Explanation</span>${escapeHtml(item.expl)}</div>`;
}
function refresh(showState){
  const item=byId(curId);
  ROOT__.getElementById('sent').innerHTML=sentenceHTML(item,showState);
  ROOT__.getElementById('bank').innerHTML=bankHTML(item);
  const cnt=ROOT__.getElementById('bankCnt');if(cnt){const used=placed.filter(x=>x!=null).length;cnt.innerHTML=`Placed  <b>${used}</b> / ${placed.length} blanks · ${item.chips.length} chips`;}
  lastPlacedK=-1;
  if(!checked)bindDrag();
}
function checkAnswer(force){
  const item=byId(curId);
  if(checked)return;
  checked=true;stopTimer();selectedChip=null;
  let ok=true;
  placed.forEach((ci,k)=>{ if(ci==null || norm(item.chips[ci])!==norm(item.chips[item.slotOrder[k]])) ok=false; });
  refresh(true);
  const prog=mem.progress[curId]||(mem.progress[curId]={});
  prog.tried=true;
  const res=ROOT__.getElementById('pres');
  if(ok){prog.solved=true;res.className='result g';res.textContent='All correct 🎉';bumpWrong(curId,'correct');confetti();}
  else{prog.solved=false;res.className='result b';res.textContent='Not quite. Compare with the answer below';bumpWrong(curId,'wrong');}
  save();updateHeader();
  ROOT__.getElementById('ana').classList.add('show');
  const nb=ROOT__.getElementById('nextBtn');if(nb)nb.style.display='inline-block';const rb=ROOT__.getElementById('redoBtn');if(rb)rb.style.display='inline-block';
  const t=ROOT__.getElementById('timer');if(t&&mem.settings.timerMode!=='off'){t.className='timer '+(ok?'done':'over');t.textContent=ok?'✓ Done':'✗ To fix';}
}

/* ---------- WRONG BANK ---------- */
function bumpWrong(id,kind){
  const k=String(id),item=byId(id);
  if(kind==='wrong'){const e=mem.wrong[k]||(mem.wrong[k]={id,answer:item.answer,point:item.point,wrong:0,correct:0,mastered:false});e.wrong++;e.mastered=false;e.ts=Date.now();}
  else{const e=mem.wrong[k];if(e){e.correct++;if(e.correct>=2)e.mastered=true;}}
  save();
}
function renderWrong(){
  setTab('wrong');view='wrong';stopTimer();
  const all=wrongEntries(),act=all.filter(w=>!w.mastered),mas=all.filter(w=>w.mastered);
  const totalWrong=all.reduce((s,w)=>s+w.wrong,0);
  if(!all.length){app.innerHTML=`<div class="empty"><div class="big">🗂️</div>No mistakes yet.<br>Sentences you get wrong in practice will appear here.</div>`;updateHeader();return;}
  const sorted=[...act].sort((a,b)=>b.ts-a.ts).concat([...mas].sort((a,b)=>b.ts-a.ts));
  let items='';
  sorted.forEach(w=>{items+=`<div class="witem ${w.mastered?'mastered':''}">
    <div class="top">
      <div class="sent">${escapeHtml(w.answer)}</div>
      <div class="meta"><span class="tag">Sentence ${w.id}</span><span class="tag w">wrong ${w.wrong}</span><span class="tag c">right ${w.correct}</span>${w.mastered?'<span class="tag c">Mastered</span>':''}</div>
    </div>
    <div style="font-size:12px;color:var(--sub);margin-top:6px"><b style="color:var(--gold-2)">Grammar point</b> ${escapeHtml(w.point||'')}</div>
    <div class="acts">
      <button class="mini" onclick="M_bas.openQ(${w.id})">Open item</button>
      ${w.mastered?`<button class="mini" onclick="M_bas.unmaster('${w.id}')">Add back</button>`:`<button class="mini" onclick="M_bas.master('${w.id}')">Mastered</button>`}
      <button class="mini danger" onclick="M_bas.delWord('${w.id}')">Delete</button>
    </div></div>`;});
  app.innerHTML=`
    <div class="wb-head"><h2>Mistakes</h2>
      <div class="sp">
        <button class="btn primary" onclick="M_bas.startReview()" ${act.length?'':'disabled style=opacity:.5'}>Start review (${act.length})</button>
        <button class="btn ghost" onclick="M_bas.exportCSV()">Export CSV</button>
        <button class="btn ghost" onclick="M_bas.exportAnki()">Export Anki</button>
        <button class="btn ghost" onclick="M_bas.clearWrong()">Clear</button>
      </div></div>
    <div class="stat">
      <div class="box"><div class="v">${act.length}</div><div class="k">To review</div></div>
      <div class="box"><div class="v">${mas.length}</div><div class="k">Mastered</div></div>
      <div class="box"><div class="v">${totalWrong}</div><div class="k">Total misses</div></div>
    </div>
    <div class="hint" style="margin:12px 4px 0">Review: build the sentence again. Get it right twice and it is marked “Mastered”.</div>
    <div class="wlist">${items}</div>
    <div class="foot"><span class="n">made by Joe</span></div>`;
  updateHeader();
}
function master(id){const e=mem.wrong[id];if(e){e.mastered=true;e.correct=Math.max(2,e.correct);save();renderWrong();}}
function unmaster(id){const e=mem.wrong[id];if(e){e.mastered=false;e.correct=0;save();renderWrong();}}
function delWord(id){delete mem.wrong[id];save();renderWrong();}
function clearWrong(){if(confirm('Clear the whole mistake list? This cannot be undone.')){mem.wrong={};save();renderWrong();}}

/* ---------- DRILL: review & quiz ---------- */
function startReview(){if(!activeWrong().length){toast('Nothing to review');return;}
  drillQueue=activeWrong().sort((a,b)=>b.wrong-a.wrong||b.ts-a.ts).map(w=>w.id);drillKind='review';drillPos=0;drillScore=0;view='drill';renderDrill();window.scrollTo(0,0);}
function chooseQuiz(){view='quizpick';setTab('home');stopTimer();
  app.innerHTML=`<div class="card"><div class="pbar"><span class="idx">Random quiz</span><button class="navbtn" onclick="M_bas.go('home')">← Back</button></div>
    <p style="text-align:center;color:var(--sub);margin:8px 0 18px">Pick random sentences from all ${N} and mix them into one quiz (wrong answers go to Mistakes). How many?</p>
    <div class="filters" style="justify-content:center">
      ${[10,20,30,50].map(n=>`<button class="chipf" onclick="M_bas.startQuiz(${n})">${n} sentences</button>`).join('')}
      <button class="chipf" onclick="M_bas.startQuiz(${N})">All ${N}</button>
    </div></div>`;}
function startQuiz(n){drillQueue=shuffle(DATA.map(d=>d.id)).slice(0,Math.min(n,N));drillKind='quiz';drillPos=0;drillScore=0;view='drill';renderDrill();window.scrollTo(0,0);}
function renderDrill(){
  stopTimer();
  if(drillPos>=drillQueue.length){
    const tot=drillQueue.length;
    app.innerHTML=`<div class="card"><div class="empty"><div class="big">🎉</div>
      ${drillKind==='quiz'?`Quiz complete! Correct:  <b>${drillScore}</b> / ${tot}`:'Review complete!'}
      <div style="margin-top:18px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
        ${drillKind==='quiz'?`<button class="btn primary" onclick="M_bas.chooseQuiz()">Again</button><button class="btn ghost" onclick="M_bas.go('home')">Back to start</button>`:`<button class="btn primary" onclick="M_bas.renderWrong()">Back to mistakes</button>`}
      </div></div></div>`;confetti();return;}
  const id=drillQueue[drillPos];curId=id;const item=byId(id);
  placed=new Array(nslots(item)).fill(null);bankShuffle=shuffle(item.chips.map((_,i)=>i));checked=false;selectedChip=null;drag=null;
  const label=drillKind==='quiz'?'Quiz':'Review';
  app.innerHTML=`<div class="card">
    <div class="pbar"><span class="idx">${label}</span>
      <span class="meta" style="font-size:13px;color:var(--sub);font-weight:600">${drillPos+1} / ${drillQueue.length} · sentence ${id}${drillKind==='quiz'?' · correct  '+drillScore:''}</span>
      <span class="sp" style="margin-left:auto"></span>
      <button class="navbtn" onclick="${drillKind==='quiz'?"M_bas.go('home')":'M_bas.renderWrong()'}">Exit</button></div>
    <div class="prompt"><span class="q">Prompt</span><span class="t">${escapeHtml(item.prompt)}</span></div>
    <div class="sentence" id="sent"></div>
    <div class="bank-head"><span>Word chips · drag into blanks</span><span id="bankCnt"></span></div>
    <div class="bank" id="bank"></div>
    <div class="actions">
      <button class="btn primary" id="dcheck" onclick="M_bas.checkDrill()">Check</button>
      <button class="btn ghost" id="dredo" onclick="M_bas.redoDrill()" style="display:none" title="Clear the chips and try again">↻ Redo</button>
      <span class="result" id="pres"></span>
    </div>
    <div class="ana" id="ana">${anaHTML(item)}</div>
    <div class="hint">Drag chips into any blank in any order; drag back to remove.</div>
  </div>`;
  refresh(false);
}
function checkDrill(){
  const btn=ROOT__.getElementById('dcheck');
  if(btn.dataset.done==='1'){nextDrill();return;}
  const item=byId(curId);
  checked=true;selectedChip=null;let ok=true;
  placed.forEach((ci,k)=>{if(ci==null||norm(item.chips[ci])!==norm(item.chips[item.slotOrder[k]]))ok=false;});
  refresh(true);
  const res=ROOT__.getElementById('pres');
  const prog=mem.progress[curId]||(mem.progress[curId]={});prog.tried=true;
  if(ok){drillScore++;prog.solved=true;bumpWrong(curId,'correct');res.className='result g';res.textContent='Correct ✓';}
  else{prog.solved=false;bumpWrong(curId,'wrong');res.className='result b';res.textContent='Not quite. Compare with the answer';}
  save();updateHeader();ROOT__.getElementById('ana').classList.add('show');
  btn.dataset.done='1';btn.textContent='Next';drillLastOk=ok;const rb=ROOT__.getElementById('dredo');if(rb)rb.style.display='inline-block';
}
function nextDrill(){drillPos++;renderDrill();}
let drillLastOk=false;
function redoDrill(){if(drillLastOk)drillScore--;drillLastOk=false;renderDrill();}

/* ---------- EXPORT / BACKUP ---------- */
function download(name,content,type){try{const b=new Blob([content],{type});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;ROOT__.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(u);a.remove();},600);toast('Created  '+name);}catch(e){toast('Export failed. Try another browser (Chrome / Edge).');}}
function csvCell(v){v=String(v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
function exportCSV(){const es=wrongEntries().sort((a,b)=>a.id-b.id);if(!es.length){toast('No mistakes');return;}
  const rows=[['Item','Correct sentence','Grammar point','Times wrong','Times right','Status','Prompt']];
  es.forEach(w=>{const it=byId(w.id);rows.push([w.id,w.answer,w.point,w.wrong,w.correct,w.mastered?'Mastered':'To review',it.prompt]);});
  download('BAS-mistakes.csv','﻿'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');}
function exportAnki(){const es=wrongEntries().sort((a,b)=>a.id-b.id);if(!es.length){toast('No mistakes');return;}
  const lines=['#separator:tab','#html:false','#columns:Front\tBack\tTags','#tags column:3'];
  es.forEach(w=>{const it=byId(w.id);
    const front=('Prompt: '+it.prompt+'  | Chips: '+it.chips.join(' / ')).replace(/[\t\n\r]/g,' ');
    const back=(w.answer+'  ——  '+w.point).replace(/[\t\n\r]/g,' ');
    lines.push(front+'\t'+back+'\tTOEFL Build a Sentence · #'+w.id+'');});
  download('BAS-mistakes_anki.txt',lines.join('\n'),'text/plain;charset=utf-8');}
function resetProgress(){if(confirm('Reset all progress (mistakes are kept)?')){mem.progress={};save();updateHeader();renderHome();toast('Progress reset');}}
function exportBackup(){download('BAS_backup.json',JSON.stringify(mem),'application/json;charset=utf-8');}
function importBackup(){const inp=document.createElement('input');inp.type='file';inp.accept='.json,application/json';
  inp.onchange=()=>{const f=inp.files&&inp.files[0];if(!f)return;const r=new FileReader();
    r.onload=()=>{try{const o=JSON.parse(r.result);if(!o||typeof o!=='object'||(!o.progress&&!o.wrong))throw 0;
      if(confirm('Importing replaces your current progress and mistakes. Continue?')){mem={progress:o.progress||{},wrong:o.wrong||{},settings:Object.assign({timerMode:'countdown',duration:120,dark:false},o.settings||{})};clean();save();applyTheme();updateHeader();go('home');toast('Backup restored');}
    }catch(e){toast('Unrecognized file. Choose a backup exported from this site.');}};r.readAsText(f);};inp.click();}

/* keyboard: Enter = 检查 / 下一题 */
document.addEventListener('keydown',e=>{if(!MOD.active||SHELL.modalOpen())return;
  if(e.key!=='Enter'||/INPUT|TEXTAREA|SELECT/.test((((e.composedPath&&e.composedPath()[0])||e.target)||{}).tagName||''))return;
  if(view==='practice'){ if(!checked)checkAnswer(); else if(curId<N)openQ(curId+1); }
  else if(view==='drill'){ checkDrill(); }
});
/* init */
ROOT__.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>go(t.dataset.view)));
applyTheme();renderHome();updateHeader();

Object.assign(MOD,{activeWrong,anaHTML,answerLineHTML,applyTheme,bankHTML,bindDrag,bumpWrong,byId,checkAnswer,checkDrill,chooseQuiz,clearWrong,confetti,continueUnfinished,csvCell,delWord,download,escapeHtml,exportAnki,exportBackup,exportCSV,fmt,go,importBackup,load,master,nextDrill,norm,nslots,onDragEnd,onDragMove,onEmptySlot,onTap,openQ,pStatus,placeAt,randomQ,redoDrill,refresh,removeAt,renderDrill,renderHome,renderQ,renderWrong,resetProgress,save,sentenceHTML,setCustomDur,setFilter,setSetting,setTab,shuffle,startDrag,startQuiz,startReview,startTimer,stopTimer,swapSlots,targetAt,toast,toggleDark,unmaster,updateHeader,wrongEntries});MOD.getMem=()=>mem;MOD.__eval=s=>eval(s);let __run=false,__left=0;MOD.onLeave=()=>{__run=!!timerHandle;__left=timeLeft;stopTimer();};MOD.onEnter=()=>{if(__run&&view==='practice'&&!checked){startTimer();if(timerHandle&&mem.settings.timerMode!=='stopwatch'&&__left>0){timeLeft=__left;const el=ROOT__.getElementById('timer');if(el)el.textContent='⏳ '+fmt(timeLeft);}}__run=false;};MOD.stats=()=>{let d=0;for(let i=1;i<=DATA.length;i++)if(pStatus(i)==='done')d++;return{done:d,total:DATA.length,wrong:activeWrong().length,label:'questions'};};MOD.resume=()=>continueUnfinished();
})(SHELL.roots.bas,window.M_bas,SHELL.hosts.bas);}catch(e){console.error('module bas failed',e);window.M_bas.broken=e;}

/* ================= MODULE speak ================= */
window.M_speak={active:false};
try{(function(ROOT__,MOD,HOST){

const DATA=SHELL.data.speak;
/* ======================= 托福口语跟读复述 v3 · made by Joe ======================= */
const KEY='toefl_speak_v1';
const FLAT=[];DATA.sets.forEach(s=>s.sentences.forEach((_,i)=>FLAT.push({num:s.num,idx:i})));
const TOTAL=FLAT.length;
const $=id=>ROOT__.getElementById(id);

/* ---------- 平台配置（Mac / Windows） ---------- */
const BUILD=(/Mac|iPhone|iPad|iPod/i.test((navigator.userAgentData&&navigator.userAgentData.platform)||navigator.platform||navigator.userAgent))?'mac':'win';   // 'mac' | 'win' —— 发错文件也没关系，下面会按真实系统自动切换
const OS=(()=>{const p=((navigator.userAgentData&&navigator.userAgentData.platform)||navigator.platform||'')+' '+navigator.userAgent;
  return /Mac|iPhone|iPad|iPod/i.test(p)?'mac':/Win/i.test(p)?'win':'other';})();
const PF=OS==='other'?BUILD:OS;       // 实际使用的配置
const BROWSER=(()=>{const u=navigator.userAgent;if(/Edg\//.test(u))return'edge';if(/OPR\//.test(u))return'opera';if(/Firefox\//.test(u))return'firefox';if(/Chrome\//.test(u))return'chrome';if(/Safari\//.test(u))return'safari';return'other';})();
const PROFILE={
  mac:{name:'Mac',startTimeout:3000,browserTip:'Use Chrome or Edge (in mainland China Chrome cannot reach Google for speech recognition, so use Edge; Safari is unreliable, and Firefox cannot score).'},
  win:{name:'Windows',startTimeout:4000,browserTip:'Edge is recommended: it has high-quality “Natural” English voices, and its speech recognition uses Microsoft servers, which work in China (Chrome needs Google).'}
}[PF==='mac'?'mac':'win'];

/* ---------- 存储 ---------- */
let mem={settings:{dark:false,score:false,auto:true,hide:false,rate:1.0,voiceURI:''},done:{},bank:{},vfail:{}};
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function load(){try{const r=localStorage.getItem(KEY);if(r){const o=JSON.parse(r);if(isObj(o)){if(isObj(o.settings))Object.assign(mem.settings,o.settings);mem.done=isObj(o.done)?o.done:mem.done;mem.bank=isObj(o.bank)?o.bank:mem.bank;if(isObj(o.vfail))mem.vfail=o.vfail;}}}catch(e){}
  mem.settings=mem.settings||{};mem.done=mem.done||{};mem.bank=mem.bank||{};mem.vfail=mem.vfail||{};cleanMem();}
/* 恢复的备份可能来自旧版本或被人改过：只保留题库里还存在的句子；原句和标题从题库重新取；
   计数转成数字；错词标注（diff）只接受本程序自己生成的那几种标签，否则丢掉（错题库会显示原句） */
const DIFF_TAG=/^<(?:\/span|em|\/em|span class="w (?:ok|om|sb|in|in rep)"(?: title="(?:重复|多读|漏读|读错|词尾读错|Repeated|Extra|Missed|Wrong|Wrong ending)")?)>$/;
function safeDiff(h){if(typeof h!=='string'||h.length>20000)return false;
  for(const p of h.split(/(<[^<>]*>)/)){if(!p)continue;if(p[0]==='<'&&p[p.length-1]==='>'){if(!DIFF_TAG.test(p))return false;}else if(/[<>]/.test(p))return false;}return true;}
function cleanMem(){
  const num=x=>{x=Number(x);return isFinite(x)&&x>=0?x:0;},int=x=>Math.floor(num(x));
  const D={};for(const k in mem.done){const m=/^(\d+)-(\d+)$/.exec(k);if(!m||!mem.done[k])continue;const st=getSet(+m[1]);if(st&&st.sentences[+m[2]]!=null)D[k]=1;}mem.done=D;
  const TIERS=['perfect','minor','moderate','severe'];const B={};
  for(const k in mem.bank){const a=mem.bank[k];if(!isObj(a))continue;const n=Number(a.num),i=Number(a.idx),st=getSet(n);
    if(!st||!Number.isInteger(i)||st.sentences[i]==null||k!==n+'-'+i)continue;
    const e={num:n,idx:i,title:st.title,sentence:st.sentences[i],wrong:int(a.wrong),correct:int(a.correct),
      tier:TIERS.includes(a.tier)?a.tier:'moderate',score:Math.min(100,Math.round(num(a.score))),
      heard:typeof a.heard==='string'?a.heard.slice(0,2000):'',mastered:!!a.mastered,ts:num(a.ts)};
    if(a.lastScore!=null)e.lastScore=Math.min(100,Math.round(num(a.lastScore)));
    if(a.band!=null&&Number.isInteger(Number(a.band))&&a.band>=0&&a.band<=5)e.band=Number(a.band);
    if(isObj(a.counts))e.counts={om:int(a.counts.om),sb:int(a.counts.sb),extra:int(a.counts.extra),rep:int(a.counts.rep)};
    if(safeDiff(a.diff))e.diff=a.diff;
    B[k]=e;}
  mem.bank=B;
  const V={};if(isObj(mem.vfail))for(const k in mem.vfail){if(typeof k==='string'&&k.length<300)V[k]=num(mem.vfail[k]);}mem.vfail=V;
  const o=mem.settings;['dark','score','auto','hide'].forEach(k=>{if(k in o)o[k]=!!o[k];});
  if(o.rate!=null){const r=Number(o.rate);o.rate=isFinite(r)&&r>=0.5&&r<=2?r:1.0;}
  if(o.voiceURI!=null&&(typeof o.voiceURI!=='string'||o.voiceURI.length>300))o.voiceURI='';}
let saveWarned=false;
function save(){try{localStorage.setItem(KEY,JSON.stringify(mem));}catch(e){if(!saveWarned){saveWarned=true;showWarn('The browser is blocking storage (private mode?). Use “Back up” in Mistakes to save your records manually.');}}}
load();
let opt=mem.settings;
if(opt.rate==null)opt.rate=1.0;if(opt.voiceURI==null)opt.voiceURI='';if(opt.auto==null)opt.auto=true;

/* ---------- 运行状态 ---------- */
let voice=null,queue=[],qpos=0,mode='set';
let state='idle',timerId=null,restId=null,micStream=null,audioCtx=null,warmed=false,warming=false;
let cyc=0;              // 每一轮「朗读→复述→打分」的编号；切句/停止时 +1，旧回调一律作废
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const TTS=('speechSynthesis' in window)&&('SpeechSynthesisUtterance' in window);
const REST_SECS=3;

/* ---------- 朗读声音：按音质排序 + 记住哪个声音出过问题 ---------- */
const NOVELTY=/\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Kathy|Ralph|Grandma|Grandpa|Rocko|Sandy|Shelley|Flo|Eddy|Reed)\b/i;
let badVoices=new Set();
function enVoices(){if(!TTS)return[];try{return speechSynthesis.getVoices().filter(v=>/^en([-_]|$)/i.test(v.lang)&&!NOVELTY.test(v.name));}catch(e){return[];}}
function voiceScore(v){
  const n=v.name,u=v.voiceURI||'';let s=0;
  if(/en[-_]US/i.test(v.lang))s+=15;else if(/en[-_](GB|CA|AU|IE|NZ)/i.test(v.lang))s+=5;
  // 不按系统分支：Mac 上的 Edge 也有 Natural 声音，Windows 上也可能装了别的高音质声音
  if(/\(Premium\)|premium/i.test(n+u))s+=70;else if(/Natural/i.test(n))s+=70;else if(/\(Enhanced\)|enhanced/i.test(n+u))s+=60;
  if(/Samantha|Ava|Zoe|Evan|Allison|Tom|Nathan|Susan|Joelle|Noelle/i.test(n))s+=40;else if(/\bAlex\b/.test(n))s+=35;
  if(/Google US English/i.test(n))s+=45;else if(/Google/i.test(n))s+=30;
  if(/Microsoft (Zira|David|Mark)/i.test(n))s+=35;
  if(/Microsoft Ana\b/i.test(n))s-=30;   // Edge 的儿童声音，不适合托福听力
  if(v.localService)s+=8;
  const f=mem.vfail[v.voiceURI];if(f&&Date.now()-f<7200000)s-=200;   // 2 小时内启动失败过的声音排到最后
  return s;
}
function voiceLabel(v){const q=voiceScore(v);return (/(Premium|Natural)/i.test(v.name)?'★ High quality · ':/(Enhanced)/i.test(v.name)?'High quality · ':'')+(v.localService?'local':'online');}
function pickVoice(){
  const vs=enVoices().filter(v=>!badVoices.has(v.voiceURI));
  if(opt.voiceURI){const f=vs.find(v=>v.voiceURI===opt.voiceURI);if(f){voice=f;fillVoiceSel();return;}}
  voice=vs.slice().sort((a,b)=>voiceScore(b)-voiceScore(a))[0]||null;
  fillVoiceSel();
}
if(TTS){try{speechSynthesis.addEventListener('voiceschanged',pickVoice);}catch(e){try{speechSynthesis.onvoiceschanged=pickVoice;}catch(e2){}}pickVoice();setTimeout(()=>{if(!voice)pickVoice();},800);}

/* ---------- 目录 ---------- */
function buildNav(){
  const nav=$('nav');nav.innerHTML='';
  DATA.chapters.forEach((c,ci)=>{
    const sets=DATA.sets.filter(s=>s.ch===ci);
    const ch=document.createElement('div');ch.className='chap'+(ci===0?' open':'');
    const h=document.createElement('button');h.className='chap-h';
    h.innerHTML=`<span>Chapter ${ci+1} · ${c.en}</span><span class="cn"></span><span class="chev">▶</span>`;
    h.onclick=()=>ch.classList.toggle('open');
    const list=document.createElement('div');list.className='chap-list';
    sets.forEach(s=>{
      const b=document.createElement('button');b.className='topic';b.dataset.num=s.num;
      b.innerHTML=`<span class="n">${s.num}</span><span class="tt">${escapeHtml(s.title)}${s.dec?' <span class="st dc" title="Dec. set">❄️</span>':''}${s.nov?' <span class="st nv" title="Nov. set">🌸</span>':''}${s.star?' <span class="st" title="Oct. set">★</span>':''}</span><span class="dot" data-dot="${s.num}"></span>`;
      b.onclick=()=>{selectSet(s.num);if(window.innerWidth<=860)toggleSide(false);};
      list.appendChild(b);
    });
    ch.appendChild(h);ch.appendChild(list);nav.appendChild(ch);
  });
  refreshDots();
}
function refreshDots(){
  DATA.sets.forEach(s=>{
    const dot=ROOT__.querySelector(`[data-dot="${s.num}"]`);if(!dot)return;
    const total=s.sentences.length;let d=0;
    for(let i=0;i<total;i++)if(mem.done[s.num+'-'+i])d++;
    dot.className='dot'+(d===0?'':d>=total?' done':' partial');dot.title=`${d}/${total} done`;
  });
  renderSDots();
}

/* ---------- 选择 / 队列 ---------- */
function getSet(num){return DATA.sets.find(s=>s.num===num);}
function sentenceOf(item){return getSet(item.num).sentences[item.idx];}
function titleOf(item){return getSet(item.num).title;}
function selectSet(num,startIdx){
  stopAll();mode='set';const s=getSet(num);
  queue=s.sentences.map((_,i)=>({num,idx:i}));qpos=Math.min(Math.max(0,startIdx||0),queue.length-1);
  ROOT__.querySelectorAll('.topic').forEach(t=>t.classList.toggle('active',+t.dataset.num===num));
  const act=ROOT__.querySelector('.topic.active');
  if(act){const ch=act.closest('.chap');if(ch)ch.classList.add('open');try{act.scrollIntoView({block:'nearest',behavior:'smooth'});}catch(e){}}
  $('rvBanner').style.display='none';
  openLive(`${escapeHtml(s.title)}${s.dec?' <span class="st dc" title="Dec. set">❄️</span>':''}${s.nov?' <span class="st nv" title="Nov. set">🌸</span>':''}${s.star?' <span class="st" title="Oct. set">★</span>':''} <small>Set ${num} · ${s.sentences.length} sentences</small>`);
  loadSentence(true);
}
function continuePractice(){
  for(const s of DATA.sets){for(let i=0;i<s.sentences.length;i++){if(!mem.done[s.num+'-'+i]){selectSet(s.num,i);return;}}}
  selectSet(1);
}
function randomSet(){selectSet(DATA.sets[Math.floor(Math.random()*DATA.sets.length)].num);}
function openLive(titleHtml){
  const wasHero=$('hero').style.display!=='none';
  $('hero').style.display='none';$('liveArea').style.display='block';$('tTitle').innerHTML=titleHtml;
  const la=$('liveArea');la.classList.remove('fadein');void la.offsetWidth;la.classList.add('fadein');
  if(wasHero)window.scrollTo({top:0});
}
function goHome(){stopAll();$('liveArea').style.display='none';$('hero').style.display='block';queue=[];
  ROOT__.querySelectorAll('.topic').forEach(t=>t.classList.remove('active'));refreshProgress();switchTab('practice');}

/* ---------- 错题复习 ---------- */
function startReview(){
  const items=bankArr().filter(e=>!e.mastered&&getSet(e.num).sentences[e.idx]!=null).map(e=>({num:e.num,idx:e.idx}));
  if(!items.length){switchTab('bank');toast('No mistakes yet. Practice a few sets first');return;}
  switchTab('practice');stopAll();
  shuffle(items);queue=items;qpos=0;mode='review';
  ROOT__.querySelectorAll('.topic').forEach(t=>t.classList.remove('active'));
  if(!opt.score&&SR){opt.score=true;syncChips();save();}
  if(opt.score)warmupMic();
  $('rvBanner').style.display='inline-block';
  openLive(`Mistake review <small>${items.length} sentences · shuffled</small>`);
  loadSentence(true);
}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}}

/* ---------- 句子流程 ---------- */
/* 复述时间与真实考试一致：Listen & Repeat 7 句，第 1–2 句 8 秒、第 3–5 句 10 秒、第 6–7 句 12 秒（复习模式按句长）*/
const TOEFL_SECS=[8,8,10,10,10,12,12];
function respSeconds(txt,idx){
  if(mode==='set'&&idx!=null)return TOEFL_SECS[Math.min(idx,TOEFL_SECS.length-1)];
  const w=txt.trim().split(/\s+/).length;return Math.min(12,Math.max(8,Math.round(w*0.55)+3));
}
function nextSetNum(){if(mode!=='set'||!queue.length)return null;const i=DATA.sets.findIndex(s=>s.num===queue[0].num);return DATA.sets[i+1]?DATA.sets[i+1].num:null;}
function inCycle(){return['listen','prep','speak','finishing','rest'].includes(state);}
function setSteps(s){ROOT__.querySelectorAll('#steps [data-s]').forEach(el=>{
  const order=['listen','prep','speak','result'];const a=order.indexOf(s),b=order.indexOf(el.dataset.s);
  el.className=b<a?'past':b===a?'cur':'';});}
function loadSentence(fresh){
  cyc++;ttsCancel();clearTimers();stopLevelMeter();closeWindow();dropRecording();state='idle';
  if(!queue.length)return;
  $('btnDone').style.display='none';
  const item=queue[qpos],s=sentenceOf(item);
  $('counter').textContent=`Sentence ${qpos+1} / ${queue.length}`+(mode==='review'?` · set ${item.num} ${titleOf(item)}`:'');
  const sent=$('sent');
  sent.innerHTML=escapeHtml(s);sent.className='sentence'+(opt.hide?' hidden':'');
  sent.classList.remove('swap');void sent.offsetWidth;sent.classList.add('swap');
  $('hint').textContent=opt.hide?'Text hidden; it appears after you repeat':'Click “Play and repeat” or press Space to start';
  $('timerwrap').style.display='none';
  $('scoreBox').classList.remove('show');
  setPhase('idle','Get ready');setSteps('');
  setMain('play');
  $('btnReplay').disabled=false;
  $('btnMine').style.display='none';
  $('btnPrev').disabled=qpos===0;
  const last=qpos>=queue.length-1,ns=nextSetNum();
  $('btnNext').disabled=last&&!ns;
  $('btnNext').textContent=last&&ns?'Next set →':'Next →';
  $('btnMark').style.display=opt.score?'none':'inline-flex';
  renderSDots();
}
function renderSDots(){
  const box=$('sdots');if(!box)return;if(!queue.length){box.innerHTML='';return;}
  box.innerHTML=queue.map((it,i)=>{const k=it.num+'-'+it.idx,b=mem.bank[k];
    const c=(i===qpos?'cur ':'')+(b&&!b.mastered?'bad':mem.done[k]?'done':'');
    return `<button class="sd ${c}" onclick="M_speak.jumpTo(${i})" title="Sentence ${i+1}">${i+1}</button>`;}).join('');
}
function jumpTo(i){if(i===qpos)return;qpos=i;loadSentence();}
function setPhase(cls,txt){$('phase').className='phase '+cls;$('phaseTxt').textContent=txt;}
function setMain(kind){const b=$('btnMain');b.disabled=false;
  if(kind==='stop'){b.innerHTML='■ Stop';b.classList.add('stop');}
  else{b.innerHTML=kind==='again'?'↻ Try again':'▶ Play and repeat';b.classList.remove('stop');}}
function mainAction(){unlockAudio();if(inCycle())stopCycle();else startCycle();}
function stopCycle(){loadSentence();toast('Stopped');}

function startCycle(){
  if(!queue.length)return;
  clearTimers();closeWindow();const t=++cyc;
  unlockAudio();
  if(opt.score&&!warmed&&!warming)warmupMic();
  else if(opt.score&&warmed&&micNeedsRefresh)refreshMic();
  else if(opt.score&&warmed&&!recogOn)startRecog();   // 识别器断了：趁朗读阶段接上（如果弹授权框，此时点允许不影响复述）
  const s=sentenceOf(queue[qpos]);
  $('scoreBox').classList.remove('show');$('btnMine').style.display='none';
  $('sent').innerHTML=escapeHtml(s);$('sent').className='sentence'+(opt.hide?' hidden':'');
  setMain('stop');$('btnReplay').disabled=true;
  state='listen';setPhase('listen','Listening…');setSteps('listen');hideAudioAlert();
  $('hint').textContent='Listen carefully to the pronunciation and intonation';
  speak(s,ok=>{
    if(t!==cyc||state!=='listen')return;
    if(!ok){noSound();return;}
    state='prep';setPhase('prep','Get ready…');setSteps('prep');
    $('hint').textContent='Repeat in a moment';
    if(!FILE_MODE&&opt.score&&warmed&&SR){stopRecog();startRecog();}   // 网页托管（启动器）模式：每句在“哔”前新开一个识别会话——会话从复述开始计时，不会在你说话中途因“长时间无语音”而结束；朗读回声也不会进入会话。本地文件模式保持单会话（否则会反复弹授权框）
    const t1=Date.now();
    const waitEcho=()=>{   // 等识别器把朗读回声那一段定稿再哔（最多再等 1.3s），减少回声被算成学生多读
      if(t!==cyc||state!=='prep')return;
      const it=recogItems,last=it[it.length-1],waited=Date.now()-t1;
      if(recogStarting&&!recogOn&&waited<4000){setTimeout(waitEcho,100);return;}   // 新识别会话还没开始监听：最多再等约 3 秒再哔，免得开头几个词没录进去
      const settled=(!recogOn&&!recogStarting)||(recogOn&&(!last||last.final));
      if(settled||waited>1300)startSpeak(s,t);else setTimeout(waitEcho,100);
    };
    setTimeout(waitEcho,900);
  });
}
/* 朗读失败（自动重试 + 换声音后仍然没声音）：停在这里，不再“无声地”进入录音 */
function noSound(){
  cyc++;clearTimers();closeWindow();state='idle';setPhase('bad','No sound');setSteps('');
  $('sent').classList.remove('hidden');
  setMain('play');$('btnReplay').disabled=false;
  if(ttsBlocked){ttsBlocked=false;setPhase('bad','Click to start');$('hint').textContent='The browser blocked automatic audio (it needs a click first). Click “▶ Play and repeat” or press Space to continue.';return;}
  $('hint').textContent=TTS?'No audio came out (it retried and switched voices automatically). You can repeat from the text, or use the tips above to fix it.':'This browser cannot read text aloud.'+PROFILE.browserTip;
  showAudioAlert();
}
function startSpeak(s,t){
  state='speak';setPhase('speak','Repeat now');setSteps('speak');
  const secs=respSeconds(s,queue[qpos].idx);
  $('tphase').textContent=opt.score&&warmed?'Repeating (recording)':'Time to repeat';
  $('ttext').textContent=`${secs} s`;
  $('timerwrap').style.display='flex';
  $('ring').style.setProperty('--p','0');$('ringNum').textContent=secs;
  $('hint').textContent=opt.score&&warmed?'After the beep, repeat the whole sentence into the microphone; press Enter when done':'Repeat the sentence out loud; press Enter when done';
  $('btnDone').style.display='inline-flex';
  beep(()=>{
    if(t!==cyc||state!=='speak')return;
    if(opt.score&&warmed){openWindow();startLevelMeter();startRecording();}
    runTimer(secs,t);
  });
}
function runTimer(secs,t){
  const ring=$('ring'),num=$('ringNum');
  ring.style.setProperty('--rc','var(--bad)');num.textContent=secs;
  const t0=Date.now();clearTimers();
  timerId=setInterval(()=>{
    if(t!==cyc){clearInterval(timerId);timerId=null;return;}
    const el=(Date.now()-t0)/1000,rem=Math.max(0,secs-el);
    ring.style.setProperty('--p',(el/secs*100).toFixed(1));
    num.textContent=Math.ceil(rem);
    if(rem<=0){clearInterval(timerId);timerId=null;finishSpeak(t);}
  },80);
}
function doneEarly(){if(state!=='speak'||!timerId)return;clearTimers();finishSpeak(cyc);}
function finishSpeak(t){
  $('sent').classList.remove('hidden');$('btnDone').style.display='none';
  markDone(queue[qpos]);
  if(opt.score&&warmed&&win){
    state='finishing';setPhase('done','Recognizing…');setSteps('result');
    $('tphase').textContent='Recognizing';$('ttext').textContent='One moment';
    $('hint').textContent='Recognizing your speech…';
    const target=sentenceOf(queue[qpos]);
    // 多录 0.6 秒给最后一个词留余量，然后等识别器给出最终结果
    setTimeout(()=>{if(t!==cyc)return;const fl=stopLevelMeter();stopRecording();
      collectWindow(res=>{if(t!==cyc)return;res.fluency=fl;scoreNow(target,res,t);});},600);
  }else{
    stopLevelMeter();stopRecording();closeWindow();
    state='done';setPhase('done','Done');setSteps('result');
    $('timerwrap').style.display='none';
    $('hint').textContent=opt.score&&!warmed?'The microphone was not ready, so this sentence was not scored.':(opt.score?'Speech recognition did not connect (if a microphone prompt appeared, click Allow), so this sentence was not scored.':'');
    setMain('again');$('btnReplay').disabled=false;
    if(opt.auto)scheduleNext(t);
  }
}

/* ---------- 下一句倒计时 ---------- */
function scheduleNext(t){
  if(qpos>=queue.length-1){
    const ns=nextSetNum();
    setPhase('done','Set complete 🎉');
    $('hint').textContent=ns?'Click “Next set →” to continue.':(mode==='review'?'Review complete.':'All '+DATA.sets.length+' sets completed 🎉');
    return;
  }
  let left=REST_SECS;state='rest';
  setPhase('rest','Wait…');setMain('stop');
  $('timerwrap').style.display='flex';$('tphase').textContent='Next sentence coming';
  const ring=$('ring'),num=$('ringNum');ring.style.setProperty('--rc','var(--brand)');
  const upd=()=>{num.textContent=left;ring.style.setProperty('--p',((REST_SECS-left)/REST_SECS*100).toFixed(0));$('ttext').textContent=`Next sentence in ${left} s (Space to stop)`;};
  upd();
  restId=setInterval(()=>{
    if(t!==cyc){clearInterval(restId);restId=null;return;}
    left--;
    if(left<=0){clearInterval(restId);restId=null;go(1);const c=cyc;setTimeout(()=>{if(c!==cyc||state!=='idle')return;if(document.hidden){pausedByHide=true;return;}startCycle();},250);}
    else upd();
  },1000);
}

/* ---------- 朗读（TTS）：启动检测 + 自动重试 + 自动换声音 + 在线声音保活 ---------- */
let curUtter=null,speakSeq=0,keepAlive=null,lastCancel=0,ttsBlocked=false;
function cancelSynth(){lastCancel=Date.now();try{speechSynthesis.cancel();}catch(e){}}
function ttsCancel(){speakSeq++;curUtter=null;clearInterval(keepAlive);if(!TTS)return;try{if(speechSynthesis.speaking||speechSynthesis.pending)cancelSynth();}catch(e){}}
function currentRate(){const v=parseFloat($('rate').value);return isFinite(v)&&v>0?v:1;}
function speak(txt,done){
  const seq=++speakSeq;clearInterval(keepAlive);
  if(!TTS){done&&done(false);return;}
  const synth=speechSynthesis;const rate=currentRate();
  const est=Math.max(2000,(txt.split(/\s+/).length/(2.4*rate))*1000+1500);
  let fired=false,attempt=0,soft=0,wd=null,hard=null;ttsBlocked=false;
  const fire=ok=>{if(fired)return;fired=true;clearTimeout(wd);clearTimeout(hard);clearInterval(keepAlive);if(seq===speakSeq)curUtter=null;if(seq===speakSeq&&done)done(ok);};
  const retry=()=>{
    if(fired||seq!==speakSeq)return;
    curUtter=null;   // 先解绑旧 utterance，它之后的 onstart/onend/onerror 一律忽略（避免双重 retry）
    clearTimeout(wd);clearTimeout(hard);clearInterval(keepAlive);attempt++;
    if((attempt===2||attempt===3)&&voice){ // 同一个声音两次没反应：记下来，优先换成“本地”声音（不依赖网络）
      badVoices.add(voice.voiceURI);mem.vfail[voice.voiceURI]=Date.now();save();
      const was=voice.name;const pool=enVoices().filter(x=>!badVoices.has(x.voiceURI)).sort((x,y)=>(y.localService-x.localService)||(voiceScore(y)-voiceScore(x)));
      voice=pool[0]||null;fillVoiceSel();
      if(voice)toast('Voice “'+was+'” did not respond; switched to “'+voice.name+'”');}
    if(attempt>=4||(attempt>=2&&!voice)){fire(false);return;}
    cancelSynth();
    setTimeout(attemptSpeak,250);
  };
  const attemptSpeak=()=>{
    if(fired||seq!==speakSeq)return;
    if(!voice)pickVoice();
    const u=new SpeechSynthesisUtterance(txt);curUtter=u;   // 保持引用，防止 Chrome 回收后不触发 onend
    if(voice){u.voice=voice;u.lang=voice.lang;}else u.lang='en-US';
    u.rate=rate;u.pitch=1;u.volume=1;
    let started=false;
    u.onstart=()=>{if(u!==curUtter||fired)return;started=true;clearTimeout(wd);
      hard=setTimeout(()=>fire(true),est*1.5+2000);
      // Chrome 在线声音超过约 15 秒会被截断：定时 pause/resume 保活（本地声音不需要）
      if(voice&&/Google/i.test(voice.name)){keepAlive=setInterval(()=>{try{if(synth.speaking&&!synth.paused){synth.pause();synth.resume();}}catch(e){}},9000);}};
    u.onend=()=>{if(u!==curUtter)return;if(!started){retry();return;}fire(true);};
    u.onerror=e=>{if(u!==curUtter)return;const er=e&&e.error;
      if(er==='not-allowed'){ttsBlocked=true;fire(false);return;}
      if((er==='interrupted'||er==='canceled')&&soft<4&&!started){soft++;curUtter=null;clearTimeout(wd);clearTimeout(hard);clearInterval(keepAlive);setTimeout(attemptSpeak,600);return;}   // 被外部打断（授权弹框等）：同一个声音稍后重读，不算声音坏了
      if((er==='interrupted'||er==='canceled')&&started&&soft<4){soft++;curUtter=null;clearTimeout(wd);clearTimeout(hard);clearInterval(keepAlive);setTimeout(attemptSpeak,600);return;}
      retry();};   // 自己的 cancel 都已先把 curUtter 置空，能走到这里的 interrupted/canceled 是外部打断：重读本句
    try{if(synth.paused)synth.resume();}catch(e){}
    try{synth.speak(u);}catch(e){retry();return;}
    wd=setTimeout(()=>{if(!started)retry();},attempt===0?((voice&&!voice.localService)?Math.max(PROFILE.startTimeout,6000):PROFILE.startTimeout):3000);   // 在线声音第一次要建连/下载，给 6 秒
  };
  let busy=false;try{busy=synth.speaking||synth.pending;}catch(e){}
  if(busy)cancelSynth();
  const gap=150-(Date.now()-lastCancel);          // cancel 之后至少隔 150ms 再说，避免 Chrome 把新句子吞掉
  if(gap>0)setTimeout(attemptSpeak,gap);else attemptSpeak();
}
function replay(){
  if(inCycle()||!queue.length)return;unlockAudio();
  speak(sentenceOf(queue[qpos]),ok=>{if(!ok){toast('No sound. Use “🔊 Sound check” at the top right');showAudioAlert();}});
}

/* ---------- 提示音 ---------- */
function ensureCtx(){
  try{if(!audioCtx||audioCtx.state==='closed')audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state!=='running')audioCtx.resume().catch(()=>{});}catch(e){audioCtx=null;}
  return audioCtx;
}
function unlockAudio(){ensureCtx();}
function beep(cb){
  let called=false;const go=()=>{if(called)return;called=true;cb&&cb();};
  const ctx=ensureCtx();
  if(!ctx){setTimeout(go,60);return;}
  const play=()=>{try{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.type='sine';o.frequency.value=880;o.connect(g);g.connect(ctx.destination);
      const t=ctx.currentTime+0.01;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.28,t+0.02);
      g.gain.exponentialRampToValueAtTime(0.001,t+0.22);o.start(t);o.stop(t+0.25);
    }catch(e){}setTimeout(go,300);};
  if(ctx.state==='running')play();else ctx.resume().then(play,()=>setTimeout(go,60));
  setTimeout(go,1200);
}

/* ---------- 麦克风 ---------- */
/* 只在「语音打分」开启时占用麦克风；关闭打分立即释放。
   采集参数：不开回声消除（避免系统进入“通话模式”压低其他声音），开降噪和自动增益（录音回放更清楚）。 */
const MIC_CONSTRAINTS={audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:true,channelCount:1}};
const BT_RE=/airpods|bluetooth|hands-?free|headset|buds|beats|bose|jabra|jbl|soundcore|sony (wh|wf)|wf-1000|wh-1000|powerbeats|galaxy buds|freebuds|enco|shokz|openrun|edifier|soundpeats|haylou|免提|蓝牙/i;
let micLabel='',micNeedsRefresh=false,btWarned=false;
async function getMic(){
  try{return await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS);}
  catch(e1){if(e1&&(e1.name==='NotAllowedError'||e1.name==='SecurityError'||e1.name==='NotFoundError'))throw e1;return await navigator.mediaDevices.getUserMedia({audio:true});}
}
function attachMic(stream){
  micStream=stream;const tr=stream.getAudioTracks()[0];micLabel=tr?tr.label:'';
  stream.getAudioTracks().forEach(x=>x.addEventListener('ended',()=>{if(micStream===stream){micNeedsRefresh=true;
    showWarn('The microphone disconnected (headphones unplugged or Bluetooth dropped). It reconnects at the next sentence.');}}));
  setupAnalyser();
  if(BT_RE.test(micLabel)&&!btWarned){btWarned=true;
    showWarn(`You are using a Bluetooth headset microphone (${micLabel}). This switches the headset to “call mode”, so the audio gets quiet, muffled, or silent. Set the system “Input” to the built-in microphone, or use wired headphones.`);}
}
async function warmupMic(){
  if(warmed||warming)return warmed;
  if(!SR){showWarn('This browser does not support speech scoring.'+PROFILE.browserTip);opt.score=false;syncChips();save();return false;}
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){showWarn('This browser cannot use the microphone.'+PROFILE.browserTip);opt.score=false;syncChips();save();return false;}
  warming=true;
  let stream;
  try{stream=await getMic();}
  catch(e){warming=false;
    showWarn(micErrMsg(e)+'; speech scoring is off.');
    opt.score=false;syncChips();save();return false;}
  if(!opt.score||warmed){warming=false;try{stream.getTracks().forEach(t=>t.stop());}catch(e){}return warmed;}
  attachMic(stream);warmed=true;warming=false;micNeedsRefresh=false;
  startRecog();
  toast('🎙 Microphone ready');
  return true;
}
async function refreshMic(){
  micNeedsRefresh=false;let s;
  try{s=await getMic();}
  catch(e){
    if(e&&e.name==='NotAllowedError'){shutdownMic();syncChips();save();showWarn('Microphone blocked; speech scoring is off.'+micHelp());}
    else{micNeedsRefresh=true;showWarn('Microphone reconnect failed ('+micErrMsg(e)+'); this sentence is not scored, trying again next sentence.');}
    return;}
  if(!opt.score||!warmed){try{s.getTracks().forEach(t=>t.stop());}catch(e){}return;}
  stopRecog();if(micStream){try{micStream.getTracks().forEach(t=>t.stop());}catch(e){}}if(micSrc){try{micSrc.disconnect();}catch(e){}}
  attachMic(s);startRecog();
}
function micErrMsg(e){const n=e&&e.name;
  if(n==='NotFoundError'||n==='OverconstrainedError')return'No microphone found';
  if(n==='NotReadableError'||n==='AbortError')return'The microphone is in use by another app or cannot start (close other apps using it, or choose another input in the system sound settings)';
  return'Microphone blocked'+(FILE_MODE?' (local files opened by double-click are often blocked: use  '+(PF==='mac'?'Start-Mac.command':'Start-Windows.bat')+'  in the folder)':micHelp());}
function micHelp(){const bn=BROWSER==='edge'?'Edge':BROWSER==='safari'?'Safari':BROWSER==='firefox'?'Firefox':'Chrome';return PF==='mac'?' (Mac: System Settings → Privacy & Security → Microphone, turn on  '+bn+'; then allow the microphone with the icon left of the address bar)':' (Windows: Settings → Privacy & security → Microphone, turn on “Let desktop apps access your microphone”; then allow the microphone with the icon left of the address bar)';}
if(navigator.mediaDevices&&navigator.mediaDevices.addEventListener){try{navigator.mediaDevices.addEventListener('devicechange',()=>{
  // 只有当前麦克风真的失效了才重新申请（重新申请在本地文件下会再弹一次授权框）
  if(warmed&&micStream&&micStream.getAudioTracks().every(t=>t.readyState==='ended'||t.muted))micNeedsRefresh=true;});}catch(e){}}

let analyser=null,levelData=null,levelRAF=null,micSrc=null;
function setupAnalyser(){
  if(!micStream)return;
  try{const ctx=ensureCtx();if(!ctx)return;
    micSrc=ctx.createMediaStreamSource(micStream);analyser=ctx.createAnalyser();analyser.fftSize=256;
    levelData=new Uint8Array(analyser.frequencyBinCount);micSrc.connect(analyser);
  }catch(e){analyser=null;}
}
function levelPct(an,buf){an.getByteFrequencyData(buf);let sum=0;for(let i=0;i<buf.length;i++)sum+=buf[i];return Math.min(100,Math.round(sum/buf.length/90*100));}
let flu=null;   // 流畅度采样：{t0,frames:[[t,level]]}
function startLevelMeter(){
  const box=$('micLevel'),fill=$('mbarFill');
  if(!analyser){box.style.display='none';flu=null;return;}
  box.style.display='flex';cancelAnimationFrame(levelRAF);
  flu={t0:performance.now(),frames:[]};
  const loop=()=>{const p=levelPct(analyser,levelData);fill.style.width=p+'%';if(flu)flu.frames.push([performance.now()-flu.t0,p]);levelRAF=requestAnimationFrame(loop);};loop();
}
function stopLevelMeter(){if(levelRAF){cancelAnimationFrame(levelRAF);levelRAF=null;}const b=$('micLevel');if(b)b.style.display='none';const f=flu;flu=null;return f?fluencyOf(f):null;}
/* 开口延迟 / 说话时长 / 停顿次数 / 是否被时间截断 —— 对应 ETS 对“犹豫、停顿、没说完”的扣分点 */
function fluencyOf(f){
  const fr=f.frames;if(fr.length<10)return null;
  const early=fr.filter(x=>x[0]<250).map(x=>x[1]).sort((a,b)=>a-b);const floor=early.length?early[Math.floor(early.length/2)]:4;
  const thr=Math.max(9,floor*1.8+5);
  let onset=null,last=null,pauses=0,gap=0,prevVoiced=null;
  for(const [t,l] of fr){const v=l>=thr;
    if(v){if(onset==null)onset=t;if(prevVoiced!=null&&t-prevVoiced>600&&onset!=null)pauses++;prevVoiced=t;last=t;}}
  if(onset==null)return{silent:true};
  const total=fr[fr.length-1][0];
  return{silent:false,onset:onset/1000,dur:(last-onset)/1000,pauses,cut:total-last<350&&total>1000};
}

/* ---------- 语音识别：整个练习只开一个识别器 ----------
   浏览器对“本地 HTML 文件”不记住麦克风授权：每 new 一个识别器就会弹一次「使用麦克风」。
   所以整个练习只开一个连续识别器，只在它自己断掉时（长时间安静 / 网络）才重新连，
   而且只在“朗读阶段”或空闲时重连，绝不在你说话的时候重连（那会弹框吃掉你的话）。
   每一句只取“哔”声之后新出现的识别结果，喇叭里的朗读回声不会算成你说的话。 */
let recog=null,recogOn=false,recogStarting=false,recogItems=[],recogGen=0,restartLog=[],useLocal=false,trackMode=false,promptTipShown=false,recogStartedAt=0,lastRecogErr='',recogStartWd=null;
const FILE_MODE=location.protocol==='file:';   // 本地文件：每次重连都可能弹授权框 → 只在朗读阶段“按需”重连；网页托管时可随时重连
let win=null,silentRuns=0;   // 当前复述窗口 {base, echo, gen, dead}
function startRecog(countIt){
  if(!SR||!warmed||recogOn||recogStarting||!opt.score)return;
  if(countIt){const now=Date.now();restartLog=restartLog.filter(x=>now-x<30000);   // 只统计识别器自己断开后的重连，不统计切模块/换句时的主动重连
    if(restartLog.length>=6){showWarn('Speech recognition keeps failing to connect (probably the network). Scoring pauses for 30 s, then tries again.');return;}
    restartLog.push(now);}
  let r;try{r=new SR();}catch(e){return;}
  const gen=++recogGen;recog=r;recogItems=[];
  r.lang='en-US';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;
  if(useLocal){try{r.processLocally=true;}catch(e){}}
  r.onstart=()=>{if(r!==recog)return;clearTimeout(recogStartWd);recogStarting=false;recogOn=true;};
  r.onresult=e=>{if(r!==recog)return;const items=[];
    for(let i=0;i<e.results.length;i++){const x=e.results[i];const a=x[0]||{};items.push({text:a.transcript||'',final:!!x.isFinal,conf:a.confidence});}
    recogItems=items;};
  r.onerror=e=>{if(r!==recog)return;const er=e.error;lastRecogErr=er||'';
    if(trackMode&&Date.now()-recogStartedAt<2500&&er!=='network'&&er!=='no-speech'&&er!=='aborted'){trackMode=false;return;}   // 传轨道的方式不被支持：改用普通方式
    if(er==='not-allowed'||er==='service-not-allowed'){showWarn(FILE_MODE?'The browser does not allow speech recognition for local files opened by double-click; speech scoring is off. Close this page and use  '+(PF==='mac'?'Start-Mac.command':'Start-Windows.bat')+'  in the folder (you allow the microphone only once).':'Microphone / speech recognition blocked; speech scoring is off.'+micHelp()+(BROWSER==='safari'?' (Safari also needs: System Settings → Keyboard → turn on “Dictation”)':''),20000);shutdownMic();syncChips();save();}
    else if(er==='audio-capture'){if(trackMode){trackMode=false;}else{showWarn('The microphone is in use or unavailable; scoring is paused.');micNeedsRefresh=true;}}
    else if(er==='network'){tryLocalFallback();}
    else if(er==='aborted'){/* 我们自己停的 */}
  };
  r.onend=()=>{if(r!==recog)return;clearTimeout(recogStartWd);recogStarting=false;recogOn=false;
    const quiet=lastRecogErr==='no-speech';lastRecogErr='';   // no-speech = 一段时间没听到声音后的正常结束，不是“断线”
    if(!quiet&&win&&win.gen===gen&&(state==='speak'||(state==='finishing'&&windowText().pending)))win.dead=true;   // 说话时断了：这一句不能瞎判
    if(quiet&&win&&win.gen===gen)win.quiet=true;
    if(!opt.score||!warmed)return;
    if(state==='speak'||state==='finishing')return;      // 不在说话时重连
    if(FILE_MODE&&state!=='listen'&&state!=='prep')return; // 本地文件：等下一句朗读时再连，避免空闲时反复弹框
    setTimeout(()=>{if(recog===r&&!recogOn&&opt.score&&warmed&&state!=='speak'&&state!=='finishing')startRecog(!quiet);},quiet?0:250);
  };
  recogStartedAt=Date.now();recogStarting=true;
  try{
    const tr=trackMode&&micStream&&micStream.getAudioTracks()[0];
    if(tr)r.start(tr);else r.start();     // 新版 Chrome 可直接复用已授权的麦克风轨道（可减少弹框）；旧版会忽略参数
  }catch(e){try{r.start();}catch(e2){recogStarting=false;recog=null;return;}}
  clearTimeout(recogStartWd);recogStartWd=setTimeout(()=>{if(recog===r&&recogStarting&&!recogOn){try{r.onend=null;r.abort();}catch(e){}recog=null;recogStarting=false;}},8000);   // 看门狗：start() 后既无 onstart 也无 onend，8 秒后放弃这次，下次能再连
  if(location.protocol==='file:'&&!promptTipShown){promptTipShown=true;setTimeout(()=>{if(recogOn)return;toast('If a microphone prompt appears, click “Allow”');},700);}
}
function stopRecog(){const r=recog;recog=null;recogOn=false;recogStarting=false;recogItems=[];clearTimeout(recogStartWd);if(r){try{r.onend=null;r.abort();}catch(e){}}}
function openWindow(){
  if(!recogOn){
    if(recogStarting&&recog){win={base:0,echo:'',gen:recogGen,dead:false};return;}   // 会话正在启动（还没 onstart）：照样开窗口，结果到了就能接住
    win=null;return;}
  const items=recogItems;let base=items.length,echo='';
  if(items.length&&!items[items.length-1].final){base=items.length-1;echo=items[items.length-1].text;}   // 正在进行中的那段（多半是朗读回声）：记下来以便剔除
  win={base,echo,gen:recogGen,dead:false};
}
function closeWindow(){win=null;}
function windowText(){
  if(!win)return{text:'',conf:null,pending:false};
  const items=recogItems.slice(win.base);
  if(!items.length)return{text:'',conf:null,pending:false};
  let first=items[0].text;
  if(win.echo){const a=win.echo.trim().split(/\s+/),b=first.trim().split(/\s+/);let k=0;while(k<a.length&&k<b.length&&a[k].toLowerCase()===b[k].toLowerCase())k++;first=b.slice(k).join(' ');}
  const text=[first,...items.slice(1).map(x=>x.text)].join(' ').replace(/\s+/g,' ').trim();
  const cs=items.filter(x=>x.final&&typeof x.conf==='number'&&x.conf>0).map(x=>x.conf);
  return{text,conf:cs.length?cs.reduce((s,c)=>s+c,0)/cs.length:null,pending:!items[items.length-1].final};
}
/* 结束一句：最多等 1.5 秒让最后一段变成最终结果（不关识别器，关了再开就会弹授权框） */
function collectWindow(cb){
  const W=win;if(!W){cb({text:'',conf:null,err:'none'});return;}
  const t0=Date.now();
  const tick=()=>{
    if(win!==W){cb({text:'',conf:null,err:'cancel'});return;}
    const r=windowText();
    if(W.dead){win=null;cb({text:r.text,conf:r.conf,err:'dead'});return;}
    if(!r.pending||Date.now()-t0>1500){win=null;cb({text:r.text,conf:r.conf,err:r.text?null:((recogOn||W.quiet)?'silent':'off')});return;}
    setTimeout(tick,100);};
  setTimeout(tick,150);
}
let localTried=false;
async function tryLocalFallback(){
  if(useLocal||localTried)return;localTried=true;
  try{if(SR.available){const st=await SR.available({langs:['en-US'],processLocally:true});
      if(st==='available'){useLocal=true;toast('Network unstable; switched to on-device recognition');return;}}}catch(e){}
  toast('Speech recognition needs the internet; scoring may fail on a weak connection');
}

/* ---------- 打分 ---------- */
/* ================= 复述打分引擎（逐词对齐 + 误差分类） =================
   参考专业“朗读评测”的做法：把识别文本和原句逐词对齐，
   分出 漏读(omission) / 读错(substitution) / 多读(insertion) / 重复(repetition)。
   只对“同音、拼写变体、连字符拆合、数字写法”这类**识别器写法差异**做等价处理，
   不对任何真实的语言差异放水（单复数、时态、缩写展开、冠词都算错）。 */
const SCORER=(()=>{
  const ONES=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
  const TENS=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
  function num2w(n){
    if(n<20)return ONES[n];
    if(n<100)return TENS[Math.floor(n/10)]+(n%10?' '+ONES[n%10]:'');
    if(n<1000)return ONES[Math.floor(n/100)]+' hundred'+(n%100?' '+num2w(n%100):'');
    if(n<10000&&n%1000===0)return ONES[n/1000]+' thousand';
    return String(n);
  }
  const ORD={one:'first',two:'second',three:'third',five:'fifth',eight:'eighth',nine:'ninth',twelve:'twelfth'};
  function ord2w(n){const w=num2w(n);if(/^\d+$/.test(w))return w+'th';const p=w.split(' ');let l=p.pop();l=ORD[l]||(/y$/.test(l)?l.replace(/y$/,'ieth'):l+'th');p.push(l);return p.join(' ');}
  // 发音完全相同、识别器只是“拼法选错”的词 —— 视为相同
  const HOMO=[['to','too','two'],['for','four'],['there','their','theyre'],['your','youre'],['whose','whos'],['by','buy','bye'],['no','know'],['right','write','rite'],['here','hear'],['new','knew'],['one','won'],['our','hour'],['see','sea'],['would','wood'],['where','wear','ware'],['weather','whether'],['which','witch'],['week','weak'],['meet','meat'],['piece','peace'],['sale','sail'],['mail','male'],['fair','fare'],['pair','pear','pare'],['break','brake'],['role','roll'],['course','coarse'],['allowed','aloud'],['board','bored'],['passed','past'],['threw','through'],['flour','flower'],['principal','principle'],['stationary','stationery'],['site','sight','cite'],['weigh','way'],['wait','weight'],['tail','tale'],['plain','plane'],['steal','steel'],['dear','deer'],['hole','whole'],['night','knight'],['not','knot'],['ate','eight'],['i','eye'],['be','bee'],['so','sew','sow'],['rows','rose'],['sole','soul'],['sun','son'],['some','sum'],['tea','tee'],['thrown','throne'],['toe','tow'],['wail','whale'],['waist','waste'],['way','weigh'],['wood','would'],['air','heir'],['aisle','isle'],['ball','bawl'],['band','banned'],['bare','bear'],['be','bee'],['berry','bury'],['blew','blue'],['cell','sell'],['cent','scent','sent'],['cereal','serial'],['check','cheque'],['chews','choose'],['close','clothes'],['council','counsel'],['days','daze'],['dew','due'],['die','dye'],['find','fined'],['flew','flu','flue'],['for','fore'],['guessed','guest'],['heal','heel'],['heard','herd'],['hi','high'],['him','hymn'],['hoarse','horse'],['in','inn'],['knew','new'],['knot','not'],['lessen','lesson'],['made','maid'],['medal','meddle'],['might','mite'],['mined','mind'],['missed','mist'],['morning','mourning'],['none','nun'],['oh','owe'],['pail','pale'],['pain','pane'],['patience','patients'],['pause','paws'],['peak','peek'],['plain','plane'],['poll','pole'],['pray','prey'],['presence','presents'],['rain','reign','rein'],['raise','rays'],['read','reed'],['real','reel'],['ring','wring'],['road','rode'],['root','route'],['scene','seen'],['seam','seem'],['seas','sees','seize'],['side','sighed'],['sight','site'],['stair','stare'],['stake','steak'],['suite','sweet'],['tacks','tax'],['tide','tied'],['toad','towed'],['vain','vein'],['wade','weighed'],['war','wore'],['warn','worn'],['wave','waive'],['weak','week'],['whine','wine'],['yolk','yoke'],['ok','okay'],['alright','allright']];
  const CANON={};HOMO.forEach(g=>{const k=CANON[g[0]]||g[0];g.forEach(w=>{if(!CANON[w])CANON[w]=k;});});
  // 英式 / 美式拼写（显式列表 + 两条对称规则）
  const UKUS={colour:'color',colours:'colors',coloured:'colored',colourful:'colorful',favourite:'favorite',favourites:'favorites',favour:'favor',honour:'honor',labour:'labor',neighbour:'neighbor',neighbours:'neighbors',neighbourhood:'neighborhood',behaviour:'behavior',flavour:'flavor',flavours:'flavors',humour:'humor',harbour:'harbor',centre:'center',centres:'centers',theatre:'theater',theatres:'theaters',metre:'meter',metres:'meters',kilometre:'kilometer',kilometres:'kilometers',litre:'liter',litres:'liters',fibre:'fiber',catalogue:'catalog',catalogues:'catalogs',dialogue:'dialog',programme:'program',programmes:'programs',travelled:'traveled',travelling:'traveling',traveller:'traveler',travellers:'travelers',cancelled:'canceled',cancelling:'canceling',labelled:'labeled',labelling:'labeling',modelling:'modeling',jewellery:'jewelry',grey:'gray',tyre:'tire',tyres:'tires',defence:'defense',licence:'license',offence:'offense',practise:'practice',enrol:'enroll',enrolment:'enrollment',fulfil:'fulfill',aluminium:'aluminum',mould:'mold',plough:'plow',pyjamas:'pajamas',cosy:'cozy',sceptical:'skeptical',storey:'story',storeys:'stories',towards:'towards'};
  function spell(w){
    if(UKUS[w])return UKUS[w];
    let m=w.match(/^(\w{3,})is(e|es|ed|ing|ation|ations)$/);if(m)return m[1]+'iz'+m[2];
    return w;
  }
  const FILLERS=new Set(['uh','um','umm','uhm','uhh','er','erm','hmm','hm','mm','mmm','ah','eh']);
  const UNITS=[[/\bkm\/h\b|\bkph\b/g,' kilometers per hour '],[/\bkm\b/g,' kilometers '],[/\bmins?\b/g,' minutes '],[/\bhrs?\b/g,' hours '],[/\bsecs?\b/g,' seconds ']];
  // 统一写法：小写、弯引号、符号、数字、范围、单位
  function prep(s,isHeard){
    s=String(s||'').toLowerCase().replace(/[’‘`´]/g,"'").replace(/[“”]/g,'"');
    s=s.replace(/°\s*c\b/g,' degrees celsius ').replace(/°\s*f\b/g,' degrees fahrenheit ').replace(/°/g,' degrees ')
       .replace(/%/g,' percent ').replace(/&/g,' and ').replace(/\$(\d+)/g,'$1 dollars ');
    s=s.replace(/(\d),(?=\d{3}\b)/g,'$1');                                   // 1,500 → 1500
    s=s.replace(/(\d+)\s*[-–—]\s*(\d+)/g,'$1 to $2');UNITS.forEach(([re,r])=>{s=s.replace(re,r);});   // 范围、单位：原句和识别文本同样处理
    s=s.replace(/(\d+)(st|nd|rd|th)\b/g,(m,d)=>' '+ord2w(parseInt(d,10))+' ');   // 2nd → second
    s=s.replace(/\d+/g,m=>' '+num2w(parseInt(m,10))+' ');
    return s;
  }
  // 一个词 → 若干“比对单元”（连字符拆开、撇号去掉）
  function units(tok,isHeard){
    return prep(tok,isHeard).replace(/'/g,'').split(/[^a-z0-9]+/).filter(Boolean);
  }
  function key(w){const c=CANON[w]||w;return spell(c);}
  function same(a,b){return a===b||key(a)===key(b);}
  // 只差词尾（-s/-es/-ed/-d/-ing）的读错，给出更具体的提示
  function endingOnly(t,h){
    const strip=w=>w.replace(/(ies|es|s|ed|d|ing)$/,'');
    return t!==h&&strip(t)===strip(h)&&strip(t).length>=3;
  }

  function lev(a,b){const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let p=Array.from({length:n+1},(_,j)=>j);
    for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c;}return p[n];}
  function sim(a,b){return 1-lev(a,b)/Math.max(a.length,b.length,1);}
  /* 逐词对齐（加权编辑距离，允许 2↔1 拆合：wi fi ↔ wifi、check out ↔ checkout） */
  function align(T,H){
    const n=T.length,m=H.length,INF=1e9;
    const D=Array.from({length:n+1},()=>new Float64Array(m+1).fill(INF)),P=Array.from({length:n+1},()=>new Array(m+1));
    D[0][0]=0;
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const c=D[i][j];if(c===INF)continue;
      const upd=(ii,jj,cost,op)=>{if(ii<=n&&jj<=m&&c+cost<D[ii][jj]-1e-9){D[ii][jj]=c+cost;P[ii][jj]=[i,j,op];}};
      if(i<n&&j<m){const eq=same(T[i],H[j]);upd(i+1,j+1,eq?0:1+0.3*(1-sim(T[i],H[j])),eq?'ok':'sub');}
      if(i<n)upd(i+1,j,1.0,'del');
      if(j<m)upd(i,j+1,1.0+0.001*(m-j)/m,'ins');   // 同分时把“多出来的词”判在后面
      if(i+1<n&&j<m&&same(T[i]+T[i+1],H[j]))upd(i+2,j+1,0,'mergeT');
      if(i<n&&j+1<m&&same(T[i],H[j]+H[j+1]))upd(i+1,j+2,0,'mergeH');
    }
    const ops=[];let i=n,j=m;
    while(i>0||j>0){const [pi,pj,op]=P[i][j];ops.push({op,ti:pi,tj:i,hi:pj,hj:j});i=pi;j=pj;}
    return ops.reverse();
  }

  /* 主函数：target 原句，heard 识别结果 → 分数与逐词标注 */
  function score(target,heard){
    const disp=target.split(/\s+/).filter(Boolean);
    const T=[],back=[];disp.forEach((tok,k)=>units(tok,false).forEach(u=>{T.push(u);back.push(k);}));
    const H=[];String(heard||'').split(/\s+/).forEach(tok=>units(tok,true).forEach(u=>{if(!FILLERS.has(u))H.push(u);}));
    const ops=align(T,H);
    const st=disp.map(()=>({ok:0,tot:0,heard:[]}));back.forEach(k=>st[k].tot++);
    const ins=[];     // {before: 显示词下标, word, rep}
    let lastK=-1;
    ops.forEach(o=>{
      if(o.op==='ok'||o.op==='mergeT'||o.op==='mergeH'){for(let t=o.ti;t<o.tj;t++){st[back[t]].ok++;lastK=back[t];}}
      else if(o.op==='sub'){const k=back[o.ti];st[k].heard.push(H[o.hi]);lastK=k;}
      else if(o.op==='del'){lastK=back[o.ti];}
      else if(o.op==='ins'){const w=H[o.hi];const prevH=o.hi>0?H[o.hi-1]:null,nextH=H[o.hi+1];
        ins.push({after:lastK,word:w,rep:(prevH!=null&&same(prevH,w))||(nextH!=null&&same(nextH,w))});}
    });
    const words=disp.map((tok,k)=>{const s=st[k];
      if(s.tot===0)return{tok,st:'ok'};                    // 纯标点之类
      if(s.ok===s.tot)return{tok,st:'ok'};
      if(s.heard.length===0)return{tok,st:'om'};  // 整词漏读，或连字符词只读了一半
      const tn=units(tok,false).join(''),hn=s.heard.join('');
      return{tok,st:'sb',heard:s.heard.join(' '),ending:endingOnly(tn,hn)};
    });
    const N=disp.filter((t,k)=>st[k].tot>0).length;
    const om=words.filter(w=>w.st==='om').length,sb=words.filter(w=>w.st==='sb').length;
    const rep=ins.filter(x=>x.rep).length,extra=ins.length-rep;
    const errors=om+sb+extra+rep*0.5;
    const pct=N?Math.max(0,Math.round((N-errors)/N*100)):0;
    const perfect=om===0&&sb===0&&extra===0&&rep===0;
    return{pct:perfect?100:Math.min(pct,99),perfect,N,om,sb,extra,rep,words,ins,H,T};
  }
  return{score,units,same,num2w};
})();


function tierOf(r){return r.perfect?'perfect':r.pct>=85?'minor':r.pct>=60?'moderate':'severe';}
/* 对照 ETS 官方 Listen & Repeat 评分表（0–5 分）：5 完全一致 / 4 轻微改动不影响意思 / 3 意思大体在但不准确 / 2 大段缺失或错误 / 1 只有几个词 / 0 没有 */
function etsBand(r){if(!r||!r.N)return 0;if(r.perfect)return 5;const hit=r.words.filter(w=>w.st==='ok').length;if(hit===0)return 0;if(hit<=2&&hit/r.N<0.35)return 1;if(r.pct>=85)return 4;if(r.pct>=60)return 3;return 2;}
function fluencyHtml(f){
  if(!f||f.silent)return'';
  const tips=[];
  if(f.onset>2)tips.push('Slow start ('+f.onset.toFixed(1)+'  s); start speaking right after the beep');
  if(f.pauses>=2)tips.push('Paused  '+f.pauses+'  times; try to say it in one go');
  if(f.cut)tips.push('Still talking at the time limit; speak a little faster');
  return `<span class="fl">start ${f.onset.toFixed(1)}s</span><span class="fl">speaking ${f.dur.toFixed(1)}s</span><span class="fl">${f.pauses} pauses</span>`+(tips.length?`<span class="fltip">${tips.join('; ')}</span>`:'<span class="fltip ok">Good pace</span>');
}
function tierLabel(t){return {perfect:'Perfect',minor:'Minor errors',moderate:'Several errors',severe:'Major errors'}[t]||'Several errors';}
function renderDiff(r){
  const insAt={};r.ins.forEach(x=>{(insAt[x.after]=insAt[x.after]||[]).push(x);});
  const pill=x=>`<span class="w in${x.rep?' rep':''}" title="${x.rep?'Repeated':'Extra'}">+${escapeHtml(x.word)}</span>`;
  let h=(insAt[-1]||[]).map(pill).join(' ');
  r.words.forEach((w,k)=>{
    if(h)h+=' ';
    if(w.st==='ok')h+=`<span class="w ok">${escapeHtml(w.tok)}</span>`;
    else if(w.st==='om')h+=`<span class="w om" title="Missed">${escapeHtml(w.tok)}</span>`;
    else h+=`<span class="w sb" title="${w.ending?'Wrong ending':'Wrong'}">${escapeHtml(w.tok)}<em>${escapeHtml(w.heard)}</em></span>`;
    if(insAt[k])h+=' '+insAt[k].map(pill).join(' ');
  });
  return h;
}
function countsHtml(r){
  if(r.perfect)return'<span class="ec ok">✓ Nothing missed, wrong, or extra</span>';
  const a=[];if(r.om)a.push(`<span class="ec om">Missed ${r.om}</span>`);if(r.sb)a.push(`<span class="ec sb">Wrong ${r.sb}</span>`);
  if(r.extra)a.push(`<span class="ec in">Extra ${r.extra}</span>`);if(r.rep)a.push(`<span class="ec in">Repeated ${r.rep}</span>`);return a.join('');
}
function tipFor(r){
  if(r.perfect)return'Great! You repeated it word for word.';
  const endings=r.words.filter(w=>w.st==='sb'&&w.ending).length;
  const parts=[];
  if(r.om)parts.push('Some words were missed (red strike-through). Try remembering the sentence in chunks');
  if(r.sb)parts.push(endings?'Some words were wrong;  '+endings+'  of them at the word ending (-s / -ed / -ing)':'Some words were wrong (orange; the small text is what was heard)');
  if(r.extra)parts.push('You added words that are not in the sentence (gray +). Repeat it exactly, without extra words');
  if(r.rep)parts.push('You repeated or corrected yourself; try to say it in one go');
  return parts.join('; ')+'.';
}
function scoreNow(target,res,t){
  if(t!==cyc)return;
  state='done';setSteps('result');$('timerwrap').style.display='none';
  const box=$('scoreBox');box.classList.add('show');
  setMain('again');$('btnReplay').disabled=false;
  const heard=(res&&res.text)||'';
  $('hint').textContent='';
  $('fluency').innerHTML='';
  if(!heard.trim()&&res&&res.err==='silent'&&res.fluency&&!res.fluency.silent){silentRuns++;if(silentRuns>=2){silentRuns=0;stopRecog();toast('The recognizer stopped responding; it reconnects at the next sentence');}}
  else silentRuns=0;
  if(!heard.trim()||(res&&res.err==='dead')){
    setPhase('done',res&&res.err==='dead'?'Recognition interrupted':'Didn’t catch that');
    $('pct').textContent='—';$('sRing').style.setProperty('--p',0);$('sRing').className='sring';
    $('heard').textContent=heard.trim()?heard:'(nothing recognized)';
    $('tierTag').className='tiertag';$('tierTag').textContent='Not scored';$('eCounts').innerHTML='';
    $('scoreTip').textContent=res&&res.err==='dead'?'Speech recognition disconnected while you were speaking (network or browser). To avoid a wrong score, this sentence was not scored. Click “Try again”.':
      res&&res.err==='off'?'Speech recognition did not connect (if a microphone prompt appeared, click Allow). Not scored; click “Try again”.':
      res&&res.fluency&&!res.fluency.silent?'The microphone picked up sound, but no English words were recognized. Speak more clearly and closer to the microphone. Not scored and not added to Mistakes.':
      'Your voice was not recognized. Move closer to the microphone and say the whole sentence after the beep. Not scored and not added to Mistakes.';
    $('legend').style.display='none';
    ensureRecog();
    return;
  }
  const r=SCORER.score(target,heard);const tier=tierOf(r);
  setPhase('done','Done');
  $('pct').textContent=r.pct;$('sRing').className='sring '+tier;$('sRing').style.setProperty('--p',r.pct);
  $('heard').textContent=heard;
  $('sent').innerHTML=renderDiff(r);$('sent').className='sentence graded';
  const band=etsBand(r);
  $('tierTag').className='tiertag '+tier;$('tierTag').textContent=tierLabel(tier)+' · about ETS '+band+'/5';
  $('eCounts').innerHTML=countsHtml(r);
  $('fluency').innerHTML=fluencyHtml(res.fluency);
  let tip=tipFor(r);
  if(res.conf!=null&&res.conf<0.6&&!r.perfect)tip+=' The recognizer was not very sure about your pronunciation. Click “🎧 My recording” to check that you spoke clearly.';
  $('scoreTip').textContent=tip;
  $('legend').style.display=r.perfect?'none':'flex';
  recordResult(queue[qpos],r,heard,target);
  ensureRecog();
  if(opt.auto)scheduleNext(t);
}
/* 说完之后如果识别器已经断了，马上趁空闲重连（授权框这时弹出来最不碍事） */
function ensureRecog(){if(FILE_MODE)return;setTimeout(()=>{if(opt.score&&warmed&&!recogOn&&state!=='speak'&&state!=='finishing')startRecog();},300);}

/* ---------- 录音回放 ---------- */
let mediaRec=null,recChunks=[],lastRecURL=null,mineAudio=null;
function pickMime(){if(!window.MediaRecorder||!MediaRecorder.isTypeSupported)return'';for(const m of['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'])if(MediaRecorder.isTypeSupported(m))return m;return'';}
function startRecording(){
  if(!micStream||!window.MediaRecorder)return;
  try{recChunks=[];const mt=pickMime();const r=new MediaRecorder(micStream,mt?{mimeType:mt,audioBitsPerSecond:128000}:undefined);mediaRec=r;
    r.ondataavailable=e=>{if(e.data&&e.data.size)recChunks.push(e.data);};
    r.onstop=()=>{if(r!==mediaRec||!recChunks.length)return;
      if(lastRecURL)URL.revokeObjectURL(lastRecURL);
      lastRecURL=URL.createObjectURL(new Blob(recChunks,{type:r.mimeType||mt||'audio/webm'}));
      if(state!=='listen'&&state!=='prep'&&state!=='speak')$('btnMine').style.display='inline-flex';};
    r.start();
  }catch(e){mediaRec=null;}
}
function stopRecording(){try{if(mediaRec&&mediaRec.state!=='inactive')mediaRec.stop();}catch(e){}}
function dropRecording(){const r=mediaRec;mediaRec=null;try{if(r&&r.state!=='inactive')r.stop();}catch(e){}if(lastRecURL){try{URL.revokeObjectURL(lastRecURL);}catch(e){}lastRecURL=null;}}
function playMine(){
  if(!lastRecURL)return;
  if(state==='rest'){clearTimers();state='done';setPhase('done','Done');setMain('again');$('timerwrap').style.display='none';$('hint').textContent='Auto-next paused; press Space or “Next →” to continue.';}
  else if(inCycle())return;
  try{if(mineAudio)mineAudio.pause();}catch(e){}ttsCancel();
  mineAudio=new Audio(lastRecURL);mineAudio.play().catch(()=>toast('Cannot play the recording'));
}

/* ---------- 错题库 ---------- */
function recordResult(item,r,heard,sentence){
  const key=item.num+'-'+item.idx;const tier=tierOf(r);
  if(tier==='perfect'){
    if(mem.bank[key]){const e=mem.bank[key];e.correct=(e.correct||0)+1;e.lastScore=100;if(e.correct>=2){e.mastered=true;toast('Correct twice in a row; marked mastered ✓');}}
  }else{
    const e=mem.bank[key]||{num:item.num,idx:item.idx,title:titleOf(item),sentence,wrong:0,correct:0};
    e.wrong=(e.wrong||0)+1;e.correct=0;e.score=r.pct;e.tier=tier;e.heard=heard;e.sentence=sentence;e.title=titleOf(item);
    e.diff=renderDiff(r);e.counts={om:r.om,sb:r.sb,extra:r.extra,rep:r.rep};e.band=etsBand(r);
    e.mastered=false;e.ts=Date.now();mem.bank[key]=e;
  }
  save();updateBankUI();refreshProgress();renderSDots();
}
function manualWrong(){
  const item=queue[qpos],key=item.num+'-'+item.idx;
  const e=mem.bank[key]||{num:item.num,idx:item.idx,title:titleOf(item),sentence:sentenceOf(item),wrong:0,correct:0};
  e.wrong=(e.wrong||0)+1;e.tier=e.tier||'moderate';e.score=e.score!=null?e.score:0;e.heard=e.heard||'(marked manually)';e.mastered=false;e.ts=Date.now();
  mem.bank[key]=e;save();updateBankUI();refreshProgress();renderSDots();toast('Added to Mistakes');
}
let filter='all';
function setFilter(f){filter=f;ROOT__.querySelectorAll('.fchip').forEach(c=>c.classList.toggle('on',c.dataset.f===f));renderBank();}
function bankArr(){return Object.values(mem.bank).filter(e=>e&&getSet(e.num)&&getSet(e.num).sentences[e.idx]!=null);}
function updateBankUI(){
  const arr=bankArr();const wait=arr.filter(e=>!e.mastered).length,mast=arr.filter(e=>e.mastered).length;
  $('stWait').textContent=wait;$('stMaster').textContent=mast;$('stTotal').textContent=arr.reduce((s,e)=>s+(e.wrong||0),0);
  $('reviewCnt').textContent='('+wait+')';
  const bdg=$('bankBdg');if(wait>0){bdg.style.display='inline-block';bdg.textContent=wait;}else bdg.style.display='none';
  if($('bankView').style.display!=='none')renderBank();
}
function renderBank(){
  const list=$('bankList');
  let arr=bankArr().sort((a,b)=>(b.ts||0)-(a.ts||0));
  if(filter==='mastered')arr=arr.filter(e=>e.mastered);
  else if(filter!=='all')arr=arr.filter(e=>!e.mastered&&e.tier===filter);
  else arr=arr.filter(e=>!e.mastered);
  if(!arr.length){list.innerHTML='<div class="empty"><div class="big">🎉 Nothing here</div>'+(filter==='mastered'?'No mastered sentences yet.':'No mistakes in this category. Practice with speech scoring on, and sentences you get wrong will appear here.')+'</div>';return;}
  list.innerHTML=arr.map(e=>{
    const key=e.num+'-'+e.idx;const sc=e.score!=null?e.score:0;const c=e.counts;
    const cnt=c?[c.om?`Missed ${c.om}`:'',c.sb?`Wrong ${c.sb}`:'',c.extra?`Extra ${c.extra}`:'',c.rep?`Repeated ${c.rep}`:''].filter(Boolean).join(' · '):'';
    return `<div class="witem ${e.tier||'moderate'}">
      <div class="wtop">
        <span class="wtag">Set ${e.num} · ${escapeHtml(e.title||'')}</span>
        <span class="tiertag ${e.tier||'moderate'}">${tierLabel(e.tier)}${e.band!=null?' · ETS '+e.band+'/5':''}</span>
        <span class="wsc" style="color:${sc>=80?'var(--amber)':sc>=50?'var(--orange)':'var(--bad)'}">${sc} pts</span>
        ${cnt?`<span class="wtag">${cnt}</span>`:''}
        <span class="wtag">wrong ${e.wrong||0} · streak ${e.correct||0}/2</span>
        <span class="wact">
          <button class="btn sm" onclick="M_speak.sayOne(${e.num},${e.idx})" title="Hear the sentence">🔊</button>
          <button class="btn sm primary" onclick="M_speak.practiceOne(${e.num},${e.idx})">Practice</button>
          <button class="btn sm" onclick="M_speak.masterOne('${key}')">Mastered</button>
          <button class="btn sm" onclick="M_speak.delOne('${key}')">Delete</button>
        </span>
      </div>
      <div class="sent2 graded">${e.diff||escapeHtml(e.sentence||'')}</div>
      <div class="heard2">Heard: ${escapeHtml(e.heard||'—')}</div>
    </div>`;
  }).join('');
}
function sayOne(num,idx){unlockAudio();if(inCycle())loadSentence();speak(getSet(num).sentences[idx],ok=>{if(!ok)toast('No sound. Use “🔊 Sound check” at the top right');});}
function practiceOne(num,idx){switchTab('practice');selectSet(num,idx);}
function masterOne(key){if(mem.bank[key]){mem.bank[key].mastered=true;save();updateBankUI();refreshProgress();renderSDots();toast('Marked mastered');}}
function delOne(key){delete mem.bank[key];save();updateBankUI();refreshProgress();renderSDots();toast('Deleted');}
function clearBank(){if(confirm('Clear the whole mistake list? This cannot be undone.')){mem.bank={};save();updateBankUI();renderBank();refreshProgress();renderSDots();toast('Mistakes cleared');}}

/* ---------- 导出 / 备份 ---------- */
function download(name,content,type){
  try{const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=name;ROOT__.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},800);toast('Created  '+name);
  }catch(e){toast('Export failed');}
}
function csvCell(v){v=String(v==null?'':v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
function exportCSV(){
  const es=bankArr().sort((a,b)=>a.num-b.num||a.idx-b.idx);if(!es.length){toast('No mistakes');return;}
  const rows=[['Set','Topic','Sentences','Heard','Score','Error level','Missed','Wrong','Extra','Misses','Status']];
  es.forEach(e=>{const c=e.counts||{};rows.push([e.num,e.title,e.sentence,e.heard||'',(e.score!=null?e.score:0),tierLabel(e.tier||'moderate'),c.om||0,c.sb||0,(c.extra||0)+(c.rep||0),e.wrong||0,e.mastered?'Mastered':'To review']);});
  download('TOEFL-speaking-mistakes.csv','﻿'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
function exportAnki(){
  const es=bankArr().sort((a,b)=>a.num-b.num||a.idx-b.idx);if(!es.length){toast('No mistakes');return;}
  const lines=['#separator:tab','#html:false','#columns:Front\tBack\tTags'];
  es.forEach(e=>{lines.push(('Listen and repeat: set '+e.num+' · '+e.title).replace(/[\t\n\r]/g,' ')+'\t'+String(e.sentence||'').replace(/[\t\n\r]/g,' ')+'\tTOEFL Speaking · '+tierLabel(e.tier||'moderate'));});
  download('TOEFL-speaking-mistakes_anki.txt',lines.join('\n'),'text/plain;charset=utf-8');
}
function exportRecords(){
  const d=new Date(),ds=`${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
  download(`TOEFL-speaking-records-${ds}.json`,JSON.stringify({app:'toefl-speaking',version:3,exportedAt:d.toISOString(),done:mem.done,bank:mem.bank}),'application/json');
}
function importRecords(inp){
  const f=inp.files&&inp.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{let o;try{o=JSON.parse(String(r.result).replace(/^﻿/,''));if(!o||o.app!=='toefl-speaking'||typeof o.done!=='object')throw 0;}
    catch(e){toast('This is not a speaking records file');inp.value='';return;}
    for(const k in o.done){const [n,i]=k.split('-').map(Number);if(getSet(n)&&getSet(n).sentences[i]!=null)mem.done[k]=1;}
    const TIERS=new Set(['perfect','minor','moderate','severe']);
    for(const k in (o.bank||{})){const a=o.bank[k],b=mem.bank[k];if(!isObj(a)||!getSet(a.num)||getSet(a.num).sentences[a.idx]==null||k!==a.num+'-'+a.idx)continue;if(!TIERS.has(a.tier))a.tier='moderate';delete a.diff;if(!b||(a.ts||0)>=(b.ts||0))mem.bank[k]=a;}
    cleanMem();save();refreshDots();refreshProgress();updateBankUI();renderBank();inp.value='';
    toast(`Records restored: ${Object.keys(mem.done).length} sentences practiced · ${bankArr().filter(e=>!e.mastered).length} mistakes`);};
  r.readAsText(f);
}

/* ---------- 翻句 / 进度 ---------- */
function go(d){
  const n=qpos+d;
  if(n>=queue.length&&d>0){const ns=nextSetNum();if(ns){selectSet(ns);toast('Starting set '+ns);}return;}
  if(n<0||n>=queue.length)return;qpos=n;loadSentence();
}
function redoSet(){
  if(mode==='review'){startReview();return;}
  const num=queue[0].num;
  if(!confirm('Redo this set? Its progress is cleared (the dots turn white again) and it starts from sentence 1. Mistakes are not affected.'))return;
  getSet(num).sentences.forEach((_,i)=>{delete mem.done[num+'-'+i];});
  save();refreshDots();refreshProgress();stopAll();qpos=0;loadSentence();
  toast('Set reset; starting from sentence 1 (mistakes kept)');
}
function markDone(item){mem.done[item.num+'-'+item.idx]=1;save();refreshDots();refreshProgress();}
function refreshProgress(){
  const done=Object.keys(mem.done).filter(k=>{const [n,i]=k.split('-').map(Number);return getSet(n)&&getSet(n).sentences[i]!=null;}).length;
  $('progFill').style.width=Math.min(100,done/TOTAL*100)+'%';
  $('progTxt').textContent=`${done} / ${TOTAL} sentences`;
  $('hDone').textContent=done;$('hWrong').textContent=bankArr().filter(e=>!e.mastered).length;
}

/* ---------- 选项 / 标签页 / 主题 ---------- */
function toggleScore(){
  unlockAudio();
  if(!opt.score){if(!SR){showWarn('This browser does not support speech scoring.'+PROFILE.browserTip);return;}opt.score=true;warmupMic();}
  else{if(inCycle())loadSentence();shutdownMic();toast('Speech scoring off; microphone released');}
  syncChips();save();if(queue.length)$('btnMark').style.display=opt.score?'none':'inline-flex';
}
function toggleAuto(){opt.auto=!opt.auto;syncChips();save();}
function toggleHide(){opt.hide=!opt.hide;syncChips();save();
  if(!queue.length)return;
  if(state==='idle')loadSentence();
  else if(state==='listen'||state==='prep'||state==='speak')$('sent').classList.toggle('hidden',opt.hide);
}
function syncChips(){$('chScore').classList.toggle('on',!!opt.score);$('chAuto').classList.toggle('on',!!opt.auto);$('chHide').classList.toggle('on',!!opt.hide);}
function switchTab(t){
  if(t==='bank'&&inCycle())loadSentence();
  $('tabP').classList.toggle('on',t==='practice');$('tabB').classList.toggle('on',t==='bank');
  const pv=$('practiceView'),bv=$('bankView');
  pv.style.display=t==='practice'?'flex':'none';bv.style.display=t==='bank'?'flex':'none';
  const el=t==='bank'?bv:pv;el.classList.remove('fadein');void el.offsetWidth;el.classList.add('fadein');
  if(t==='bank')renderBank();
}
function toggleDark(){opt.dark=!opt.dark;applyTheme();save();}
function applyTheme(){SHELL.themeProxy.toggle('dark',!!opt.dark);$('darkBtn').textContent=opt.dark?'☀':'☾';}
function rateLbl(){const v=currentRate();$('rateVal').textContent=v.toFixed(2)+'x';opt.rate=v;save();}

/* ---------- 声音自检 ---------- */
function fillVoiceSel(){
  const sel=$('voiceSel');if(!sel)return;
  const vs=enVoices().sort((a,b)=>voiceScore(b)-voiceScore(a));
  sel.innerHTML=`<option value="">Automatic (recommended)${voice&&!opt.voiceURI?' · now: '+escapeHtml(voice.name):''}</option>`+
    vs.map(v=>`<option value="${escapeHtml(v.voiceURI)}"${opt.voiceURI===v.voiceURI?' selected':''}>${escapeHtml(v.name)} (${escapeHtml(v.lang)}) · ${voiceLabel(v)}${badVoices.has(v.voiceURI)?' · ⚠ no sound just now':(mem.vfail[v.voiceURI]&&Date.now()-mem.vfail[v.voiceURI]<7200000?' · ⚠ failed recently':'')}</option>`).join('');
  $('voiceInfo').textContent=vs.length?`${vs.length} English voices, sorted by quality. ★ = high quality; “local” voices do not need the network and are the most reliable; “online” voices sound good but need the network (switched automatically if silent).`:(TTS?'The voice list has not loaded yet; wait a second and open this again.':'This browser cannot read text aloud.'+PROFILE.browserTip);
}
function setVoice(uri){opt.voiceURI=uri;badVoices.delete(uri);if(uri)delete mem.vfail[uri];save();pickVoice();$('vStatus').textContent='';}
function testVoice(){
  unlockAudio();const st=$('vStatus');st.className='vst';st.textContent='Playing…';
  speak('This is a sound check. If you can hear me clearly, everything is working.',ok=>{
    st.className='vst '+(ok?'ok':'bad');
    st.textContent=ok?'✓ Done. If you heard it, audio works; if it sounds poor, pick a ★ voice above.':'✗ No sound. The voice was switched; click Test again. If it still fails, see the list below.';
    fillVoiceSel();});
}
function testBeep(){beep(()=>{});$('bStatus').textContent='You should hear a beep';}
let micTestStream=null,micTestRAF=null,micTestTimer=null,micTestSrc=null;
async function testMic(){
  unlockAudio();const st=$('mStatus'),fill=$('tMicFill');st.className='vst';st.textContent='Speak into the microphone…';
  stopMicTest();
  let stream=micStream,temp=false;
  try{if(!stream){stream=await getMic();temp=true;}}
  catch(e){st.className='vst bad';st.textContent='✗ Cannot use the microphone: '+(e&&e.name==='NotFoundError'?'No microphone found':'blocked'+micHelp());return;}
  const lbl=(stream.getAudioTracks()[0]||{}).label||'';
  const ctx=ensureCtx();if(!ctx){st.textContent='The browser cannot analyze audio';return;}
  micTestSrc=ctx.createMediaStreamSource(stream);const an=ctx.createAnalyser();an.fftSize=256;micTestSrc.connect(an);
  const buf=new Uint8Array(an.frequencyBinCount);let peak=0;
  const loop=()=>{const p=levelPct(an,buf);peak=Math.max(peak,p);fill.style.width=p+'%';micTestRAF=requestAnimationFrame(loop);};loop();
  micTestStream=temp?stream:null;
  micTestTimer=setTimeout(()=>{stopMicTest();
    const bt=BT_RE.test(lbl);
    st.className='vst '+(peak>12&&!bt?'ok':'bad');
    st.textContent=(peak>12?'✓ The microphone hears you':'✗ Almost no sound: check the input device in system settings and make sure it is not muted')+(lbl?` (microphone: ${lbl})`:'')+(bt?' ⚠ This is a Bluetooth headset microphone, which makes audio worse. Use the built-in microphone instead.':'');},5000);
}
function stopMicTest(){if(micTestRAF){cancelAnimationFrame(micTestRAF);micTestRAF=null;}clearTimeout(micTestTimer);
  if(micTestSrc){try{micTestSrc.disconnect();}catch(e){}micTestSrc=null;}
  if(micTestStream){try{micTestStream.getTracks().forEach(t=>t.stop());}catch(e){}micTestStream=null;}const f=$('tMicFill');if(f)f.style.width='0%';}
let srTest=null,srTestTimer=null;
function testSR(){
  unlockAudio();const st=$('rStatus');st.className='vst';
  if(!SR){st.className='vst bad';st.textContent='✗ This browser does not support speech recognition. Use Chrome / Edge.';return;}
  stopSRTest();stopRecog();   // 先停掉练习用的识别器，避免两个同时抢麦克风
  st.textContent='Listening… say an English sentence (for example: Welcome to our campus tour)';
  let r;try{r=new SR();}catch(e){st.className='vst bad';st.textContent='✗ Cannot start the recognizer';return;}
  srTest=r;r.lang='en-US';r.continuous=true;r.interimResults=true;let heard='',err='';
  r.onresult=e=>{let s='';for(let i=0;i<e.results.length;i++)s+=e.results[i][0].transcript+' ';heard=s.trim();st.textContent='Heard: '+heard;};
  r.onerror=e=>{err=e.error;};
  r.onend=()=>{if(srTest!==r)return;srTest=null;clearTimeout(srTestTimer);
    if(heard){st.className='vst ok';st.textContent='✓ Speech recognition works. Heard: '+heard;}
    else{st.className='vst bad';st.textContent=err==='not-allowed'||err==='service-not-allowed'?'✗ Microphone blocked.'+micHelp():err==='network'?'✗ Speech recognition cannot reach its server.'+(BROWSER==='edge'?'Edge uses Microsoft servers; check your internet connection.':'Chrome’s speech recognition needs Google’s servers, which usually cannot be reached from mainland China: use Edge (Microsoft servers), or try again with a proxy.'):err==='audio-capture'?'✗ The microphone is in use by another app or unavailable.':err==='no-speech'?'✗ No speech heard: make sure the system input is the microphone you are using, move closer and speak up.':'✗ No English recognized ('+(err||'no error')+'). Check the system input device and that the microphone is not muted.';}
    if(opt.score&&warmed)setTimeout(startRecog,300);};
  try{r.start();}catch(e){st.className='vst bad';st.textContent='✗ Failed to start: '+e.message;srTest=null;return;}
  srTestTimer=setTimeout(()=>{try{r.stop();}catch(e){}},7000);
}
function stopSRTest(){clearTimeout(srTestTimer);if(srTest){const r=srTest;srTest=null;try{r.onend=null;r.abort();}catch(e){}}}
function openAudio(){if(inCycle())loadSentence();pickVoice();fillVoiceSel();['vStatus','bStatus','mStatus','rStatus'].forEach(i=>{$(i).textContent='';$(i).className='vst';});$('audioModal').classList.add('show');}
function closeAudio(){stopMicTest();stopSRTest();$('audioModal').classList.remove('show');}
function showAudioAlert(){$('audioAlert').classList.add('show');}
function hideAudioAlert(){$('audioAlert').classList.remove('show');}

/* ---------- 其他 ---------- */
function clearTimers(){if(timerId){clearInterval(timerId);timerId=null;}if(restId){clearInterval(restId);restId=null;}}
function stopAll(){cyc++;ttsCancel();clearTimers();stopLevelMeter();closeWindow();dropRecording();state='idle';try{if(mineAudio)mineAudio.pause();}catch(e){}}
function shutdownMic(){opt.score=false;warmed=false;warming=false;stopLevelMeter();closeWindow();stopRecog();stopRecording();
  if(micSrc){try{micSrc.disconnect();}catch(e){}micSrc=null;}analyser=null;
  if(micStream){try{micStream.getTracks().forEach(t=>t.stop());}catch(e){}micStream=null;}}
function toggleSide(v){$('side').classList.toggle('open',v);$('backdrop').classList.toggle('show',v);}
let warnId=null;function showWarn(m,ms){const w=$('warn');w.textContent=m;w.classList.add('show');clearTimeout(warnId);warnId=setTimeout(()=>w.classList.remove('show'),ms||12000);}
let toastId=null;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toastId);toastId=setTimeout(()=>t.classList.remove('show'),2400);}
function escapeHtml(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

/* 切到别的窗口/标签页：暂停当前这一句 */
let pausedByHide=false;
document.addEventListener('visibilitychange',()=>{if(!MOD.active)return;
  if(document.hidden){if(inCycle()){pausedByHide=true;loadSentence();}}
  else{try{if(TTS&&speechSynthesis.paused)speechSynthesis.resume();}catch(e){}if(audioCtx&&audioCtx.state==='suspended'){try{audioCtx.resume();}catch(e){}}
    if(pausedByHide){pausedByHide=false;toast('You switched away, so this sentence is paused. Press Space to continue');}}
});
/* 两个标签页同时开：记录互相同步，不互相覆盖 */
window.addEventListener('storage',e=>{if(e.key!==KEY||!e.newValue)return;
  try{const o=JSON.parse(e.newValue);if(!isObj(o))return;Object.assign(mem.done,isObj(o.done)?o.done:{});for(const k in (isObj(o.bank)?o.bank:{})){const a=o.bank[k],b=mem.bank[k];if(isObj(a)&&(!b||(a.ts||0)>=(b.ts||0)))mem.bank[k]=a;}Object.assign(mem.vfail,isObj(o.vfail)?o.vfail:{});refreshDots();refreshProgress();updateBankUI();}catch(err){}});
/* 快捷键 */
document.addEventListener('keydown',e=>{if(!MOD.active||SHELL.modalOpen())return;
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const tgt=(e.composedPath&&e.composedPath()[0])||e.target;
  const tag=(tgt&&tgt.tagName)||'';
  if(/INPUT|SELECT|TEXTAREA/.test(tag)||(tgt&&tgt.isContentEditable))return;
  if($('audioModal').classList.contains('show')){if(e.key==='Escape')closeAudio();return;}
  if(e.key==='Escape'&&$('side').classList.contains('open')){toggleSide(false);return;}
  if($('liveArea').style.display==='none'||$('practiceView').style.display==='none')return;
  if(e.code==='Space'||e.key===' '){e.preventDefault();if(tgt&&tgt.blur)tgt.blur();mainAction();}
  else if(e.key==='Enter'){if(state==='speak'){e.preventDefault();doneEarly();}}
  else if(e.key==='r'||e.key==='R'){replay();}
  else if(e.key==='m'||e.key==='M'){playMine();}
  else if(e.key==='ArrowRight'){if(!$('btnNext').disabled)go(1);}
  else if(e.key==='ArrowLeft'){if(!$('btnPrev').disabled)go(-1);}
});

/* ---------- 启动 ---------- */
buildNav();syncChips();applyTheme();updateBankUI();refreshProgress();
$('rate').value=opt.rate;rateLbl();
$('restLbl').textContent=REST_SECS;
$('osTag').textContent=(PF==='mac'?'Mac':'Windows');
function hideFileTip(){$('fileTip').classList.remove('show');try{sessionStorage.setItem('toefl_filetip_hide','1');}catch(e){}}
(function(){const ft=$('fileTip');if(!ft)return;ft.querySelectorAll(PF==='mac'?'.k-win':'.k-mac').forEach(x=>x.remove());
  let hid=false;try{hid=sessionStorage.getItem('toefl_filetip_hide')==='1';}catch(e){}
  if(FILE_MODE&&!hid)ft.classList.add('show');})();
ROOT__.querySelectorAll('.tip-mac').forEach(el=>el.style.display=PF==='mac'?'':'none');
ROOT__.querySelectorAll('.tip-win').forEach(el=>el.style.display=PF==='mac'?'none':'');
if(false){}
else if(!TTS)showWarn('This browser cannot read text aloud.'+PROFILE.browserTip);
else if(!SR)showWarn('This browser does not support speech recognition, so “Speech scoring” is unavailable (listening and the repeat timer still work).'+PROFILE.browserTip);
else if(BROWSER==='safari')showWarn('Safari’s speech recognition is not very reliable.'+PROFILE.browserTip);
window.addEventListener('pagehide',()=>{const keep=opt.score;stopAll();shutdownMic();opt.score=keep;});

Object.assign(MOD,{hideFileTip,applyTheme,attachMic,bankArr,beep,buildNav,cancelSynth,clearBank,clearTimers,closeAudio,closeWindow,collectWindow,continuePractice,countsHtml,csvCell,currentRate,delOne,doneEarly,download,dropRecording,enVoices,ensureCtx,ensureRecog,escapeHtml,etsBand,exportAnki,exportCSV,exportRecords,fillVoiceSel,finishSpeak,fluencyHtml,fluencyOf,getMic,getSet,go,goHome,hideAudioAlert,importRecords,inCycle,jumpTo,levelPct,load,loadSentence,mainAction,manualWrong,markDone,masterOne,micErrMsg,micHelp,nextSetNum,noSound,openAudio,openLive,openWindow,pickMime,pickVoice,playMine,practiceOne,randomSet,rateLbl,recordResult,redoSet,refreshDots,refreshMic,refreshProgress,renderBank,renderDiff,renderSDots,replay,respSeconds,runTimer,save,sayOne,scheduleNext,scoreNow,selectSet,sentenceOf,setFilter,setMain,setPhase,setSteps,setVoice,setupAnalyser,showAudioAlert,shuffle,shutdownMic,speak,startCycle,startLevelMeter,startRecog,startRecording,startReview,startSpeak,stopAll,stopCycle,stopLevelMeter,stopMicTest,stopRecog,stopRecording,stopSRTest,switchTab,syncChips,testBeep,testMic,testSR,testVoice,tierLabel,tierOf,tipFor,titleOf,toggleAuto,toggleDark,toggleHide,toggleScore,toggleSide,tryLocalFallback,ttsCancel,unlockAudio,updateBankUI,voiceLabel,voiceScore,warmupMic,windowText});MOD.getMem=()=>mem;MOD.__eval=s=>eval(s);MOD.onLeave=()=>{if(inCycle())loadSentence();else{try{ttsCancel();}catch(e){}}try{if(mineAudio)mineAudio.pause();}catch(e){}stopMicTest&&stopMicTest();stopSRTest&&stopSRTest();stopRecog();if(!FILE_MODE&&warmed){const keep=opt.score;shutdownMic();opt.score=keep;}};MOD.onEnter=()=>{if(!FILE_MODE&&opt.score&&!warmed&&SR&&navigator.mediaDevices)warmupMic();else if(opt.score&&warmed&&!FILE_MODE)setTimeout(startRecog,200);};MOD.stats=()=>{const done=Object.keys(mem.done).filter(k=>{const [n,i]=k.split('-').map(Number);return getSet(n)&&getSet(n).sentences[i]!=null;}).length;return{done,total:TOTAL,wrong:bankArr().filter(e=>!e.mastered).length,label:'sentences'};};MOD.resume=()=>continuePractice();MOD.openAudio=openAudio;
})(SHELL.roots.speak,window.M_speak,SHELL.hosts.speak);}catch(e){console.error('module speak failed',e);window.M_speak.broken=e;}

SHELL.boot();
