// 把 fortune/籤文.txt 轉成 fortune/seed.sql（整張 fortune_fragments 表重建）
// 用法：node fortune/build.mjs
// 已經抽過的籤存的是當時組好的文字（fortune_draws.card），重建籤文不會改到它們。

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const CATS = { 財運: 'wealth', 人際: 'social', 健康: 'health' };
const LEVELS = { 小吉: 1, 吉: 2, 中吉: 3, 大吉: 4, 超吉: 5 };
const KINDS = { 宜: 'yi', 忌: 'ji', 喵神曰: 'say' };

const rows = [];
const errors = [];
let sec = null;

readFileSync(join(here, '籤文.txt'), 'utf8')
  .replace(/^﻿/, '')
  .split(/\r?\n/)
  .forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const m = line.match(/^\[(.+)\]$/);
    if (m) {
      const [a, b] = m[1].trim().split(/\s+/);
      if (KINDS[a] && !b) sec = { kind: KINDS[a] };
      else if (CATS[a] && b === '情境') sec = { kind: 'scene', cat: CATS[a] };
      else if (CATS[a] && LEVELS[b]) sec = { kind: 'result', cat: CATS[a], level: LEVELS[b] };
      else errors.push(`第 ${i + 1} 行：看不懂的分類 ${line}`);
      return;
    }
    if (!sec) return errors.push(`第 ${i + 1} 行：還沒寫分類就有句子`);
    if (sec.kind === 'scene' && !/[，,]$/.test(line)) errors.push(`第 ${i + 1} 行：情境句結尾要用「，」：${line}`);
    if (sec.kind === 'result' && !/[。！？!?]$/.test(line)) errors.push(`第 ${i + 1} 行：結果句結尾要用「。」：${line}`);
    rows.push({ ...sec, text: line.replace(/,$/, '，') });
  });

// 數量檢查：情境 × 結果、宜忌 n 條抽 2 條
const count = (f) => rows.filter(f).length;
const report = [];
for (const [name, cat] of Object.entries(CATS)) {
  const scenes = count((r) => r.kind === 'scene' && r.cat === cat);
  const per = Object.entries(LEVELS).map(([ln, lv]) => [ln, count((r) => r.kind === 'result' && r.cat === cat && r.level === lv)]);
  const results = per.reduce((s, [, n]) => s + n, 0);
  report.push(`${name}：情境 ${scenes} 句 × 結果 ${per.map(([ln, n]) => `${ln}${n}`).join('／')} = ${scenes * results} 種`);
  if (!scenes) errors.push(`${name} 沒有情境句`);
  per.forEach(([ln, n]) => { if (!n) errors.push(`${name} ${ln} 沒有結果句`); });
}
const c2 = (n) => (n * (n - 1)) / 2;
for (const [name, kind] of Object.entries(KINDS)) {
  const n = count((r) => r.kind === kind);
  report.push(kind === 'say' ? `${name}：${n} 句` : `${name}：${n} 條，抽 2 條 = ${c2(n)} 種`);
  if (kind !== 'say' && n < 2) errors.push(`${name} 至少要 2 條`);
  if (kind === 'say' && !n) errors.push('喵神曰 至少要 1 句');
}
const dup = rows.map((r) => r.text).filter((t, i, a) => a.indexOf(t) !== i);
if (dup.length) report.push(`（提醒）重複的句子：${[...new Set(dup)].join('、')}`);

console.log(report.join('\n'));
if (errors.length) {
  console.error('\n有問題，沒有產生 seed.sql：\n' + errors.join('\n'));
  process.exit(1);
}

const q = (v) => (v === undefined || v === null ? 'NULL' : typeof v === 'number' ? v : `'${String(v).replace(/'/g, "''")}'`);
const sql = [
  '-- 自動產生，不要手改：改 fortune/籤文.txt 再跑 node fortune/build.mjs',
  'DELETE FROM fortune_fragments;',
  ...rows.map((r, i) => `INSERT INTO fortune_fragments (id, kind, cat, level, text) VALUES (${i + 1}, ${q(r.kind)}, ${q(r.cat)}, ${q(r.level)}, ${q(r.text)});`),
  '',
].join('\n');
writeFileSync(join(here, 'seed.sql'), sql, 'utf8');
console.log(`\n共 ${rows.length} 句 → fortune/seed.sql`);
