#!/usr/bin/env node
/*
 * 发布前运行：node tools/build.mjs
 *
 * 做三件事：
 *   1. 检查 private/bank.json（完整题库的工作副本）并写成网站用的 data/bank.json
 *   2. 生成英文版：app.en.js、data/ui.en.json（翻译表 tools/i18n-en.json；有漏翻会报错并列出来）
 *   3. 更新 index.html / boot.js 里的版本号，让浏览器拿到新文件
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadTable, translate } from './i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (...a) => path.join(ROOT, ...a);
const read = f => fs.readFileSync(P(f), 'utf8');
const write = (f, s) => fs.writeFileSync(P(f), s);
function die(msg) { console.error('✗ ' + msg); process.exit(1); }

/* ---------- 1. 题库 ---------- */
function checkBank(d) {
  const ok = d && Array.isArray(d.fill) && d.read && Array.isArray(d.read.daily) && Array.isArray(d.read.acad)
    && Array.isArray(d.bas) && d.speak && Array.isArray(d.speak.sets) && Array.isArray(d.speak.chapters);
  if (!ok) die('题库结构不对：需要 fill / read.daily / read.acad / bas / speak.sets / speak.chapters');
  const ids = (arr, name) => {
    const seen = new Set();
    for (const x of arr) { if (seen.has(x.id)) die(`题库 ${name} 里有重复 id：${x.id}`); seen.add(x.id); }
  };
  ids(d.fill, 'fill'); ids(d.read.daily, 'read.daily'); ids(d.read.acad, 'read.acad'); ids(d.bas, 'bas');
  return `填词 ${d.fill.length} · 生活阅读 ${d.read.daily.length} · 学术阅读 ${d.read.acad.length} · 连词成句 ${d.bas.length} · 口语 ${d.speak.sets.length} 套`;
}
const src = fs.existsSync(P('private/bank.json')) ? 'private/bank.json' : 'data/bank.json';
if (!fs.existsSync(P(src))) die('找不到题库：private/bank.json 或 data/bank.json');
const bank = JSON.parse(read(src));
console.log('题库：' + checkBank(bank));
write('data/bank.json', JSON.stringify(bank));
console.log(`✓ data/bank.json（${(fs.statSync(P('data/bank.json')).size / 1024).toFixed(0)} KB）`);

/* ---------- 2. 英文版 ---------- */
const table = loadTable(P('tools/i18n-en.json'));
function toEnglish(text, label) {
  const { text: out, leftovers } = translate(text, table);
  if (leftovers.length) {
    console.error(`✗ ${label} 还有 ${leftovers.length} 处中文没有翻译（加到 tools/i18n-en.json）：`);
    for (const l of leftovers.slice(0, 40)) console.error(`   ${l.line}: ${l.seg}`);
    process.exit(1);
  }
  return out;
}
write('app.en.js', toEnglish(read('app.js'), 'app.js'));
// 页头和四个模块的 <template> 在 index.html 里，英文模式下由 boot.js 换成这里的英文版
const html = read('index.html');
const statics = {};
const head = html.match(/<div class="sh-head" id="shHead">([\s\S]*?)\n<\/div>\n/);
if (!head) die('index.html 里找不到页头 #shHead');
statics.shHead = toEnglish(head[1] + '\n', '页头');
for (const m of html.matchAll(/<template id="(tpl-[a-z]+)"[^>]*>([\s\S]*?)<\/template>/g)) statics[m[1]] = toEnglish(m[2], m[1]);
if (Object.keys(statics).length !== 5) die('index.html 里的模板数量不对：' + Object.keys(statics).join(','));
write('data/ui.en.json', JSON.stringify(statics));
console.log('✓ 英文版 app.en.js · data/ui.en.json');

/* ---------- 3. 版本号 ---------- */
const h = crypto.createHash('sha256');
for (const f of ['app.js', 'app.en.js', 'data/ui.en.json', 'data/bank.json']) h.update(fs.readFileSync(P(f)));
h.update(read('index.html').replace(/boot\.js\?v=[^"]*/, ''));
h.update(read('boot.js').replace(/const VER = '[^']*';/, ''));
const ver = h.digest('hex').slice(0, 10);
write('boot.js', read('boot.js').replace(/const VER = '[^']*';/, `const VER = '${ver}';`));
write('index.html', read('index.html').replace(/boot\.js\?v=[^"]*/, `boot.js?v=${ver}`));
console.log(`✓ 版本号 ${ver}`);
console.log('\n下一步：git add -A && git commit -m "update" && git push');
