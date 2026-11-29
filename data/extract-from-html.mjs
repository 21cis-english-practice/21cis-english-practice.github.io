#!/usr/bin/env node
/*
 * 把旧版“单文件 HTML”（TOEFL-All.html）里的题库取出来，存成 private/bank.json
 *   node tools/extract-from-html.mjs 路径/TOEFL-All.html
 * 然后照常运行：node tools/build.mjs --pass "年级口令"
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
if (!src) { console.error('用法：node tools/extract-from-html.mjs TOEFL-All.html'); process.exit(1); }

const html = fs.readFileSync(src, 'utf8');
const line = html.split('\n').find(l => l.startsWith('window.SHELL={data:'));
if (!line) { console.error('✗ 没找到 window.SHELL={data:…} 这一行，HTML 格式可能变了'); process.exit(1); }
const json = line.slice('window.SHELL={data:'.length).replace(/\}\s*;\s*$/, '');
const data = JSON.parse(json);
fs.mkdirSync(path.join(ROOT, 'private'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'private/bank.json'), JSON.stringify(data));
console.log(`✓ private/bank.json：填词 ${data.fill.length} · 生活阅读 ${data.read.daily.length} · 学术阅读 ${data.read.acad.length} · 连词成句 ${data.bas.length} · 口语 ${data.speak.sets.length} 套`);
