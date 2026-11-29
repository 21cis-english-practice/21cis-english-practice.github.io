/* 托福备考题库 · site loader
 * 1. 年级口令 → 解密 data/bank.enc.json（AES-GCM，PBKDF2 派生密钥），载入完整题库 + app.js
 * 2. 示例模式 → 载入 data/demo.json + app-demo.js（独立的存储空间，不会和完整题库的记录混在一起）
 * VER 由 tools/build.mjs 自动更新，用来让浏览器在每次发布后拿到新文件。
 */
(function () {
  'use strict';
  const VER = '21082aef01';
  const PASS_KEY = 'toefl_site_pass';
  const MODE_KEY = 'toefl_site_mode';

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  const $ = id => document.getElementById(id);
  const gate = $('siteGate');
  const err = (code) => Object.assign(new Error(code), { code });
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const norm = p => String(p || '').normalize('NFKC').trim();

  async function gunzipText(buf) {
    if (typeof DecompressionStream === 'undefined') throw err('old');
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  }

  async function loadFull(pass) {
    if (!(window.crypto && crypto.subtle)) throw err('old');
    let r;
    try { r = await fetch('data/bank.enc.json?v=' + VER); } catch (e) { throw err('net'); }
    if (!r.ok) throw err('net');
    const e = await r.json();
    const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(pass)), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: b64(e.salt), iterations: e.iter },
      km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let pt;
    try { pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv) }, key, b64(e.ct)); }
    catch (_) { throw err('bad'); }
    return JSON.parse(e.z === 'gzip' ? await gunzipText(pt) : new TextDecoder().decode(pt));
  }

  async function loadDemo() {
    let r;
    try { r = await fetch('data/demo.json?v=' + VER); } catch (e) { throw err('net'); }
    if (!r.ok) throw err('net');
    return r.json();
  }

  /* 口语模块侧栏顶部原来写死了“107 套 · 747 句”，这里按实际题库改 */
  function patchTemplates(data, mode) {
    const t = $('tpl-speak');
    const sh = t && t.content.querySelector('.sh');
    if (!sh) return;
    const n = data.speak.sets.length;
    const s = data.speak.sets.reduce((a, x) => a + x.sentences.length, 0);
    sh.textContent = mode === 'demo'
      ? `${n} 套 · ${s} 句 · 示例题`
      : sh.textContent.replace(/^\s*\d+\s*套\s*·\s*\d+\s*句/, `${n} 套 · ${s} 句`);
    // 口语首页的“套题 / 句子”统计和进度条初始文字
    t.content.querySelectorAll('.hstats .b').forEach(b => {
      const lab = b.querySelector('span'), num = b.querySelector('b');
      if (!lab || !num || num.id) return;
      if (lab.textContent.trim() === '套题') num.textContent = n;
      if (lab.textContent.trim() === '句子') num.textContent = s;
    });
    const pt = t.content.querySelector('#progTxt');
    if (pt) pt.textContent = `0 / ${s} 句`;
  }

  function addDemoPill() {
    const p = document.createElement('div');
    p.className = 'demo-pill';
    p.innerHTML = '示例模式 · Demo <button type="button">输入口令</button>';
    p.querySelector('button').onclick = () => window.SITE.lock();
    document.body.appendChild(p);
  }

  let started = false;
  function start(data, mode) {
    if (started) return;          // 防止“解锁”和“示例版”同时触发，页面被加载两次
    started = true;
    window.SHELL = { data };
    window.SITE.mode = mode;
    patchTemplates(data, mode);
    if (mode === 'demo') document.title = '托福备考题库 · 示例版 Demo · made by Joe';
    const s = document.createElement('script');
    s.src = (mode === 'demo' ? 'app-demo.js' : 'app.js') + '?v=' + VER;
    s.onload = () => {
      gate.remove();
      document.body.classList.remove('gated');
      if (mode === 'demo') addDemoPill();
      safariNote();
    };
    s.onerror = () => showForm('页面文件加载失败，请检查网络后刷新。');
    document.body.appendChild(s);
  }

  /* Safari（Mac 和 iPhone）会在“7 天没打开这个网站”后自动清掉网站数据，做题记录也会没。
     每 7 天提醒一次用 💾 备份；Chrome / Edge 没有这个规则。 */
  function safariNote() {
    const ua = navigator.userAgent;
    const safari = /Safari\//.test(ua) && !/Chrome\/|Chromium|CriOS|Edg\/|EdgiOS|FxiOS|Firefox\//.test(ua);
    if (!safari) return;
    const K = 'toefl_site_safari_note', last = Number(ls.get(K)) || 0;
    if (Date.now() - last < 7 * 864e5) return;
    ls.set(K, String(Date.now()));
    setTimeout(() => {
      const n = document.createElement('div');
      n.className = 'site-note';
      n.innerHTML = '<b>Safari 用户注意</b>超过 7 天没打开本站，Safari 会自动清掉做题记录。请定期点右上角 <b>💾 备份 / 恢复</b> 导出备份；电脑上推荐用 Chrome 或 Edge。<button type="button">知道了</button>';
      n.querySelector('button').onclick = () => n.remove();
      document.body.appendChild(n);
    }, 1200);
  }

  function busy(msg) { gate.classList.add('busy'); $('gateLoadMsg').textContent = msg || '正在加载…'; }
  function showForm(msg, ok) {
    gate.classList.remove('busy');
    const m = $('gateMsg');
    m.textContent = msg || '';
    m.classList.toggle('ok', !!ok);
    $('gateGo').disabled = false;
    $('gateGo').textContent = '进入';
    setTimeout(() => { try { $('gatePass').focus(); } catch (e) { } }, 50);
  }
  function explain(e) {
    if (e.code === 'bad') return '口令不对，再试一次。';
    if (e.code === 'net') return '网络有问题，题库没下载下来，请稍后刷新。';
    if (e.code === 'old') return '浏览器版本太旧，请更新系统，或换用最新的 Chrome / Edge / Safari。';
    console.error(e);
    return '出错了，请刷新页面再试。';
  }

  let working = false;            // 正在解锁 / 打开示例版时，忽略其他按钮
  async function unlock(pass, remember) {
    const data = await loadFull(pass);
    if (started) return;
    if (remember) ls.set(PASS_KEY, norm(pass));
    ls.del(MODE_KEY);
    start(data, 'full');
  }

  async function enterDemo() {
    if (working || started) return;
    working = true;
    busy('正在打开示例版…');
    try {
      const data = await loadDemo();
      ls.set(MODE_KEY, 'demo');
      start(data, 'demo');
    } catch (e) { showForm(explain(e)); }
    finally { working = false; }
  }

  window.SITE = {
    mode: null,
    /* 退出：忘掉口令和模式，回到口令页（做题记录不会删除） */
    lock() { ls.del(PASS_KEY); ls.del(MODE_KEY); location.href = location.pathname; }
  };

  $('gateForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (working || started) return;
    const pass = $('gatePass').value;
    if (!norm(pass)) { showForm('请输入口令。'); return; }
    working = true;
    $('gateGo').disabled = true; $('gateDemo').disabled = true;
    $('gateGo').textContent = '解锁中…';
    $('gateMsg').textContent = '';
    try { await unlock(pass, true); }
    catch (e) { showForm(explain(e)); if (e.code === 'bad') $('gatePass').select(); }
    finally { working = false; $('gateDemo').disabled = false; }
  });
  $('gateDemo').addEventListener('click', enterDemo);

  /* ---- 自动进入 ---- */
  document.body.classList.add('gated');
  try {
    const pre = ls.get(MODE_KEY) === 'demo' ? 'demo:' : '';
    const st = JSON.parse(ls.get(pre + 'toefl_shell_v1') || 'null');
    const dark = st && st.theme ? st.theme === 'dark' : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.body.classList.add('dark');
  } catch (e) { }
  const q = new URLSearchParams(location.search);
  if (q.has('demo')) ls.set(MODE_KEY, 'demo');
  const savedMode = ls.get(MODE_KEY);
  const savedPass = ls.get(PASS_KEY);
  if (savedMode === 'demo') {
    enterDemo();
  } else if (savedPass) {
    busy('正在解锁题库…');
    unlock(savedPass, false).catch(e => {
      if (e.code === 'bad') { ls.del(PASS_KEY); showForm('口令已经更换，请输入新口令。'); }
      else showForm(explain(e));
    });
  } else {
    showForm('');
  }
})();
