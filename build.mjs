#!/usr/bin/env node
/*
 * 发布前运行：node tools/build.mjs --pass "年级口令"
 *
 * 做三件事：
 *   1. 把 private/bank.json（完整题库，不进 Git）压缩并加密成 data/bank.enc.json
 *   2. 从 app.js 生成 app-demo.js（示例版：独立存储、不显示真题标记）
 *   3. 更新 index.html / boot.js 里的版本号，让浏览器拿到新文件
 *
 * 只改了代码、没改题库时可以不带 --pass：会跳过第 1 步，保留现有的 bank.enc.json。
 * 换口令 = 用新口令重新运行一次。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (...a) => path.join(ROOT, ...a);
const ITER = 300000;

function arg(name) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : undefined;
}
const read = f => fs.readFileSync(P(f), 'utf8');
const write = (f, s) => fs.writeFileSync(P(f), s);
function die(msg) { console.error('✗ ' + msg); process.exit(1); }

/* ---------- 题库结构检查 ---------- */
function checkBank(d, label) {
  const ok = d && Array.isArray(d.fill) && d.read && Array.isArray(d.read.daily) && Array.isArray(d.read.acad)
    && Array.isArray(d.bas) && d.speak && Array.isArray(d.speak.sets) && Array.isArray(d.speak.chapters);
  if (!ok) die(`${label} 结构不对：需要 fill / read.daily / read.acad / bas / speak.sets / speak.chapters`);
  const ids = (arr, name) => {
    const seen = new Set();
    for (const x of arr) { if (seen.has(x.id)) die(`${label} 的 ${name} 里有重复 id：${x.id}`); seen.add(x.id); }
  };
  ids(d.fill, 'fill'); ids(d.read.daily, 'read.daily'); ids(d.read.acad, 'read.acad'); ids(d.bas, 'bas');
  return `填词 ${d.fill.length} · 生活阅读 ${d.read.daily.length} · 学术阅读 ${d.read.acad.length} · 连词成句 ${d.bas.length} · 口语 ${d.speak.sets.length} 套`;
}

/* ---------- 1. 加密完整题库 ---------- */
const pass = arg('pass') ?? process.env.TOEFL_PASS;
if (pass !== undefined) {
  const norm = String(pass).normalize('NFKC').trim();
  // 加密文件是公开的，别人可以离线反复猜口令，所以口令要够长：建议 4 个随机单词 + 数字
  if (norm.length < 12) die('口令太短：至少 12 个字符（建议 4 个随机英文单词 + 几位数字，例如 maple-orbit-cedar-river-4827）');
  if (new Set(norm.toLowerCase()).size < 6) die('口令太简单：不同的字符太少');
  if (!fs.existsSync(P('private/bank.json'))) die('找不到 private/bank.json');
  const raw = read('private/bank.json');
  const bank = JSON.parse(raw);
  console.log('完整题库：' + checkBank(bank, 'private/bank.json'));
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(bank)), { level: 9 });
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(Buffer.from(norm, 'utf8'), salt, ITER, 32, 'sha256');
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(gz), c.final(), c.getAuthTag()]); // WebCrypto 要求 tag 接在密文后面
  const out = { v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, z: 'gzip', salt: salt.toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64') };
  // 自检：解回来必须和原题库一致
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const back = zlib.gunzipSync(Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()])).toString();
  if (back !== JSON.stringify(bank)) die('加密自检失败');
  write('data/bank.enc.json', JSON.stringify(out));
  console.log(`✓ data/bank.enc.json（${(fs.statSync(P('data/bank.enc.json')).size / 1024).toFixed(0)} KB）`);
} else {
  if (!fs.existsSync(P('data/bank.enc.json'))) console.warn('! 没有 --pass，也没有现成的 data/bank.enc.json：完整题库暂时进不去');
  else console.log('· 没带 --pass：保留现有的 data/bank.enc.json');
}

/* ---------- 2. 生成示例版 app-demo.js ---------- */
console.log('示例题库：' + checkBank(JSON.parse(read('data/demo.json')), 'data/demo.json'));
let demo = read('app.js');
function sub(re, to, label) {
  const n = (demo.match(re) || []).length;
  if (!n) die(`生成示例版时没找到「${label}」——app.js 改过的话，请同步修改 tools/build.mjs 里的替换规则`);
  demo = demo.replace(re, to);
}
// 示例版的记录存在 demo: 前缀下，和完整题库互不干扰
sub(/\blocalStorage\.(getItem|setItem|removeItem)\(/g, 'DEMO_STORE.$1(', 'localStorage 调用');
// 首页说明
sub(/<p>填词、阅读、连词成句、口语复述放在一个网站里，[^\n]*?<\/p>/, '<p>这是<b>示例版</b>：四个模块的功能和完整版一模一样，题目是专门写的原创示例题。进度单独保存在本浏览器，不会和完整题库混在一起。</p>', '首页说明');
sub(/<div class="t nv"><b>🌸 \$\{novCount[^\n]*?<\/span><\/div>/, '<div class="t nv"><b>Demo</b><span>示例模式 · 原创示例题</span></div>', '首页真题统计');
sub(/无 11 月真题/g, '原创示例题', '卡片真题标签');
sub(/带 🌸 的是 11 月真题（最新），带 ★ 的是 10 月真题，带 ☾ 的是只在 9 月出现过的题。/, '', '阅读说明里的标记');
sub(/\$\{chip\('nov','🌸 11 月真题'\)\}\$\{chip\('star','★ 10 月真题'\)\}/, '', '填词筛选');
sub(/,\['nov','🌸 11 月真题'\],\['star','★ 10 月真题'\],\['sep','☾ 9 月题'\]/, '', '阅读筛选');
demo = demo.replace(/11 月真题/g, '重点题').replace(/10 月真题/g, '常考题');
demo = `/* 自动生成，不要直接改：改 app.js 后运行 node tools/build.mjs */
const DEMO_STORE={getItem:k=>localStorage.getItem('demo:'+k),setItem:(k,v)=>localStorage.setItem('demo:'+k,v),removeItem:k=>localStorage.removeItem('demo:'+k)};
` + demo;
write('app-demo.js', demo);
console.log('✓ app-demo.js');

/* ---------- 3. 版本号 ---------- */
const h = crypto.createHash('sha256');
for (const f of ['app.js', 'app-demo.js', 'data/demo.json', 'data/bank.enc.json']) {
  if (fs.existsSync(P(f))) h.update(fs.readFileSync(P(f)));
}
h.update(read('index.html').replace(/boot\.js\?v=[^"]*/, ''));
h.update(read('boot.js').replace(/const VER = '[^']*';/, ''));
const ver = h.digest('hex').slice(0, 10);
write('boot.js', read('boot.js').replace(/const VER = '[^']*';/, `const VER = '${ver}';`));
write('index.html', read('index.html').replace(/boot\.js\?v=[^"]*/, `boot.js?v=${ver}`));
console.log(`✓ 版本号 ${ver}`);
console.log('\n下一步：git add -A && git commit -m "update" && git push');
