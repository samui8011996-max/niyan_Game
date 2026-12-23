// 喵神廟詩籤：從 D1 的 fortune_fragments 組出一支籤
// 籤文原稿在 fortune/籤文.txt，跑 node fortune/build.mjs 轉成 fortune/seed.sql 再匯進 D1

// 五個等級（1～5 顆星）和抽中機率（%），加起來要 100
export const GRADES = [
  { level: 1, name: '小吉', weight: 15 },
  { level: 2, name: '吉', weight: 30 },
  { level: 3, name: '中吉', weight: 30 },
  { level: 4, name: '大吉', weight: 20 },
  { level: 5, name: '超吉', weight: 5 },
];
export const CATS = [
  { key: 'wealth', name: '財運' },
  { key: 'social', name: '人際' },
  { key: 'health', name: '健康' },
];
export const gradeName = (lv) => (GRADES.find((g) => g.level === lv) || GRADES[0]).name;

// 同一個 Worker 執行個體裡快取 5 分鐘，不用每抽一次就讀整張表
let cache = null;
let cacheAt = 0;

export async function loadFragments(db) {
  if (cache && Date.now() - cacheAt < 5 * 60 * 1000) return cache;
  const { results } = await db
    .prepare('SELECT id, kind, cat, level, text FROM fortune_fragments WHERE active = 1')
    .all();
  const byId = new Map();
  const pools = {};
  const add = (key, row) => (pools[key] = pools[key] || []).push(row);
  for (const r of results) {
    byId.set(r.id, r);
    if (r.kind === 'scene') add(`scene:${r.cat}`, r);
    else if (r.kind === 'result') add(`result:${r.cat}:${r.level}`, r);
    else add(r.kind, r);   // yi / ji / say
  }
  cache = { byId, pools };
  cacheAt = Date.now();
  return cache;
}

const rand = (n) => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
};
const pick = (arr) => arr[rand(arr.length)];
function pickN(arr, n) {
  const copy = [...arr];
  const out = [];
  while (out.length < n && copy.length) out.push(copy.splice(rand(copy.length), 1)[0]);
  return out;
}

function pickGrade() {
  const total = GRADES.reduce((s, g) => s + g.weight, 0);
  let r = rand(total);
  for (const g of GRADES) {
    if (r < g.weight) return g.level;
    r -= g.weight;
  }
  return 3;
}

// 某個等級的結果句沒寫到時，往旁邊的等級找
function resultPool(pools, cat, level) {
  for (const d of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
    const p = pools[`result:${cat}:${level + d}`];
    if (p && p.length) return p;
  }
  return [];
}

// 抽一支籤 → { grade, stars:[財,人,健], f:[fragment id…] }（只有編號，給前端前先簽章）
export function drawFortune(frags) {
  const { pools } = frags;
  const grade = pickGrade();
  const stars = [];
  const f = [];
  for (const c of CATS) {
    const s = Math.max(1, Math.min(5, grade + rand(3) - 1));   // 總運上下 1 顆內浮動
    stars.push(s);
    const scene = pick(pools[`scene:${c.key}`] || [{ id: 0 }]);
    const rp = resultPool(pools, c.key, s);
    const result = pick(rp.length ? rp : [{ id: 0 }]);
    f.push(scene.id, result.id);
  }
  const yi = pickN(pools.yi || [], 2);
  const ji = pickN(pools.ji || [], 2);
  const say = pick(pools.say || [{ id: 0 }]);
  f.push(...yi.map((r) => r.id), ...ji.map((r) => r.id), say.id);
  return { grade, stars, f };
}

// 編號 → 可以顯示／印卡的文字
export function composeCard(frags, d) {
  const t = (id) => (frags.byId.get(id) || {}).text || '';
  const f = d.f || [];
  return {
    grade: d.grade,
    gradeName: gradeName(d.grade),
    lines: CATS.map((c, i) => ({
      key: c.key,
      name: c.name,
      stars: d.stars[i],
      text: t(f[i * 2]) + t(f[i * 2 + 1]),
    })),
    yi: [t(f[6]), t(f[7])].filter(Boolean),
    ji: [t(f[8]), t(f[9])].filter(Boolean),
    say: t(f[10]),
  };
}
