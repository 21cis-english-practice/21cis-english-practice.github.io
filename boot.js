/* 托福备考题库 · site loader
 * 1. 下载题库 data/bank.json，下载时显示加载页
 * 2. 语言：默认英文，右上角可切换中文；选择记在本浏览器
 *      英文：app.en.js + data/ui.en.json（页头和模板的英文版）；题库里有 xxx_en 字段时用英文
 *      中文：app.js（原版）
 * VER 由 tools/build.mjs 自动更新，用来让浏览器在每次发布后拿到新文件。
 */
(function () {
  'use strict';
  const VER = '18e5625b9f';
  const LANG_KEY = 'toefl_site_lang';

  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  const $ = id => document.getElementById(id);
  const gate = $('siteGate');
  const err = (code) => Object.assign(new Error(code), { code });

  // 以前有口令时留下的设置，用不到了，顺手清掉
  ['toefl_site_pass', 'toefl_site_mode'].forEach(k => ls.del(k));

  /* ---------- 语言 ---------- */
  const LANG = ls.get(LANG_KEY) === 'zh' ? 'zh' : 'en';
  const EN = LANG === 'en';
  const TXT = {
    en: {
      title: 'TOEFL Practice · made by Joe',
      loading: 'Loading the question bank…', retry: 'Try again',
      net: 'Network problem: the question bank did not download. Check your connection and try again.',
      other: 'Something went wrong. Please refresh the page.',
      scriptFail: 'Could not load the page files. Check your connection and try again.',
      safariT: 'Safari users', safari: 'If you do not open this site for 7 days, Safari deletes its saved data, including your practice records. Back up regularly with <b>💾 Backup / Restore</b> at the top right. On a computer, Chrome or Edge is recommended.', gotIt: 'Got it',
      speakSh: (n, s) => `${n} sets · ${s} sentences`, prog: s => `0 / ${s} sentences`,
      switchTo: '中文', switchTitle: '切换到中文'
    },
    zh: {
      title: '托福备考题库 · made by Joe',
      loading: '正在加载题库…', retry: '重试',
      net: '网络有问题，题库没下载下来。请检查网络后重试。',
      other: '出错了，请刷新页面再试。',
      scriptFail: '页面文件加载失败，请检查网络后重试。',
      safariT: 'Safari 用户注意', safari: '超过 7 天没打开本站，Safari 会自动清掉做题记录。请定期点右上角 <b>💾 备份 / 恢复</b> 导出备份；电脑上推荐用 Chrome 或 Edge。', gotIt: '知道了',
      speakSh: (n, s) => `${n} 套 · ${s} 句`, prog: s => `0 / ${s} 句`,
      switchTo: 'EN', switchTitle: 'Switch to English'
    }
  }[LANG];
  document.documentElement.lang = EN ? 'en' : 'zh-CN';
  document.title = TXT.title;

  function setupLangButton() {
    const b = $('shLang');
    if (!b) return;
    b.textContent = TXT.switchTo;
    b.title = TXT.switchTitle;
    b.onclick = () => window.SITE.toggleLang();
  }

  /* 英文模式：题库里带 _en 的字段替换中文字段（目前题库没有，以后加了英文解析会自动用上） */
  function useEnglishFields(o) {
    if (Array.isArray(o)) { o.forEach(useEnglishFields); return o; }
    if (!o || typeof o !== 'object') return o;
    for (const k of Object.keys(o)) {
      if (k.endsWith('_en')) { o[k.slice(0, -3)] = o[k]; delete o[k]; }
      else useEnglishFields(o[k]);
    }
    return o;
  }

  async function getJSON(url) {
    let r;
    try { r = await fetch(url + '?v=' + VER); } catch (e) { throw err('net'); }
    if (!r.ok) throw err('net');
    try { return await r.json(); } catch (e) { throw err('net'); }
  }

  async function applyStaticEnglish() {
    const st = await getJSON('data/ui.en.json');
    if (st.shHead) $('shHead').innerHTML = st.shHead;
    for (const id of Object.keys(st)) {
      const t = id.startsWith('tpl-') && $(id);
      if (t) t.innerHTML = st[id];
    }
  }

  /* 口语模块侧栏顶部原来写死了套数和句数，这里按实际题库改 */
  function patchTemplates(data) {
    const t = $('tpl-speak');
    if (!t) return;
    const n = data.speak.sets.length;
    const s = data.speak.sets.reduce((a, x) => a + x.sentences.length, 0);
    const sh = t.content.querySelector('.sh');
    if (sh) sh.textContent = sh.textContent.replace(/^\s*\d+\s*(套|sets)\s*·\s*\d+\s*(句|sentences)/, TXT.speakSh(n, s));
    t.content.querySelectorAll('.hstats .b').forEach(b => {
      const lab = b.querySelector('span'), num = b.querySelector('b');
      if (!lab || !num || num.id) return;
      const l = lab.textContent.trim();
      if (l === '套题' || l === 'Sets') num.textContent = n;
      if (l === '句子' || l === 'Sentences') num.textContent = s;
    });
    const pt = t.content.querySelector('#progTxt');
    if (pt) pt.textContent = TXT.prog(s);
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
      n.innerHTML = `<b>${TXT.safariT}</b>${TXT.safari}<button type="button">${TXT.gotIt}</button>`;
      n.querySelector('button').onclick = () => n.remove();
      document.body.appendChild(n);
    }, 1200);
  }

  function showError(msg) {
    gate.classList.add('err');
    $('gateMsg').textContent = msg;
  }

  let staticDone = false;
  async function start() {
    gate.classList.remove('err');
    $('gateMsg').textContent = TXT.loading;
    try {
      const [data] = await Promise.all([getJSON('data/bank.json'), EN && !staticDone ? applyStaticEnglish() : null]);
      staticDone = true;
      if (EN) useEnglishFields(data);
      setupLangButton();
      window.SHELL = { data };
      patchTemplates(data);
      const s = document.createElement('script');
      s.src = (EN ? 'app.en.js' : 'app.js') + '?v=' + VER;
      s.onload = () => {
        gate.remove();
        document.body.classList.remove('gated');
        safariNote();
      };
      s.onerror = () => { s.remove(); showError(TXT.scriptFail); };
      document.body.appendChild(s);
    } catch (e) {
      if (e.code !== 'net') console.error(e);
      showError(e.code === 'net' ? TXT.net : TXT.other);
    }
  }

  window.SITE = {
    lang: LANG,
    /* 切换中英文：记住选择后刷新页面 */
    toggleLang() { ls.set(LANG_KEY, EN ? 'zh' : 'en'); location.reload(); }
  };

  $('gateRetry').textContent = TXT.retry;
  $('gateRetry').onclick = start;
  setupLangButton();

  document.body.classList.add('gated');
  try {
    const st = JSON.parse(ls.get('toefl_shell_v1') || 'null');
    const dark = st && st.theme ? st.theme === 'dark' : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.body.classList.add('dark');
  } catch (e) { }
  start();
})();
