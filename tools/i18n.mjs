/*
 * 中英文界面：app.js / index.html 里的中文是“原版”，英文版在发布时由这里自动生成。
 *   - 翻译表：tools/i18n-en.json，格式 [["中文原文","English"], ...]，按长度从长到短替换
 *   - 注释、console 输出、题库匹配用的正则不翻译（先遮住，翻完再还原）
 *   - 翻完后检查：除了注释和保护的行，不能再有中文；有就报错，列出漏翻的地方
 */
import fs from 'node:fs';

export const CJK = /[　-〿㐀-鿿＀-￯]/;
const CJK_G = /[　-〿㐀-鿿＀-￯]/g;

// 这些行里的中文是用来匹配题库内容或旧记录的，翻译了会出错
const PROTECT_LINE = [
  /replace\(\/\[（\(\]句子插入题/,
  /const DIFF_TAG=/,
  /const BT_RE=/,            // 蓝牙设备名匹配（中文系统里设备名带“蓝牙/免提”）
];

export function mask(src) {
  const saved = [];
  const keep = s => { saved.push(s); return `\u0000${saved.length - 1}\u0000`; };
  let out = src.replace(/\/\*[\s\S]*?\*\//g, keep);                       // 块注释
  out = out.split('\n').map(line => {
    if (PROTECT_LINE.some(r => r.test(line)) || /console\.(log|warn|error|info)\(/.test(line)) return keep(line);
    // 行尾注释：// 前面是行首或空白/分号/括号，且不是 URL 里的 //
    return line.replace(/(^|[\s;{}),])(\/\/[^\n]*)$/, (m, a, c) => a + keep(c));
  }).join('\n');
  return { out, saved };
}
export const unmask = (s, saved) => s.replace(/\u0000(\d+)\u0000/g, (m, i) => saved[+i]);

export function loadTable(file) {
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  const seen = new Map();
  for (const [zh, en] of rows) {
    if (typeof zh !== 'string' || typeof en !== 'string') throw new Error('翻译表格式不对：' + JSON.stringify([zh, en]));
    if (seen.has(zh) && seen.get(zh) !== en) throw new Error('同一条中文有两种翻译：' + zh);
    // 英文里直引号 / 反引号个数的奇偶要和中文原文一样，否则会把代码里的字符串截断（英文撇号一律用 ’）
    const q = (t, c) => (t.split(c).length - 1) % 2;
    if (q(en, "'") !== q(zh, "'") || q(en, '`') !== q(zh, '`')) throw new Error('引号数量和原文不一致（英文撇号请用 ’）：' + zh + ' → ' + en);
    seen.set(zh, en);
  }
  return [...seen.entries()].sort((a, b) => b[0].length - a[0].length);
}

export function translate(src, table) {
  const { out, saved } = mask(src);
  let s = out;
  for (const [zh, en] of table) if (s.includes(zh)) s = s.split(zh).join(en);
  return { text: unmask(s, saved), leftovers: leftovers(s) };
}

/* 遮住注释后还剩下的中文片段（= 漏翻） */
export function leftovers(maskedText) {
  const res = [];
  maskedText.split('\n').forEach((line, i) => {
    const plain = line.replace(/\u0000\d+\u0000/g, '');
    if (!CJK.test(plain)) return;
    const segs = plain.match(/[^'"`<>\n]*[　-〿㐀-鿿＀-￯][^'"`<>\n]*/g) || [];
    for (const g of segs) if (g.trim()) res.push({ line: i + 1, seg: g.trim() });
  });
  return res;
}

export function segments(src) {
  const { out } = mask(src);
  return leftovers(out);
}
