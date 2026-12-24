// 羊圈牧場數羊
// GET  /api/sheep                       → 今天前 10 名（打碼信箱＋分數）、昨天前 3 名
// POST /api/sheep { email, consent, w, g, k, y(元寶), wrong, secs, src }
//      → 伺服器自己算分（白×1＋灰×2＋金×5），不合理的分數直接丟掉；同一個信箱每天只留最高分
//        回傳今天排名、有沒有拿到今天的抽獎券、95 折碼
//
// 資料表：sheep_daily（見 schema_newyear.sql）

import { json, readLeadBody, saveLead, couponCode, nyClosed, nyStarted, twDay, mask, brevoAddContact } from '../../lib/newyear.js';

const SHEEP_POINTS = { w: 1, g: 2, k: 5 };
const YUANBAO_POINTS = 3;   // 抱元寶的羊貓多加幾分（前端 YB.pts 一起改）
const TICKET_SCORE = 60;   // 當天任一局過這個分數 = 1 張抽獎券（每人每天最多 1 張）
const PER_SEC = 3;                // 每秒最多數幾隻羊（遊戲本身不可能更快）

function sheepScore(b) {
  const n = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
  const secs = n(b.secs, 3600);
  const w = n(b.w, 100000), g = n(b.g, 100000), k = n(b.k, 100000), y = n(b.y, 100000), wrong = n(b.wrong, 100);
  const total = w + g + k;
  if (wrong > 3) return null;                                   // 3 條命，跳錯不可能超過 3 次
  if (total > secs * PER_SEC + 3) return null;                  // 數太快
  if (k > Math.ceil(total * 0.1) + 1) return null;              // 金羊貓太多（正常約 3%）
  if (y > Math.ceil((w + g) * 0.3) + 2) return null;            // 元寶太多（正常約 15%）
  return { w, g, k, wrong, secs, score: w * SHEEP_POINTS.w + g * SHEEP_POINTS.g + k * SHEEP_POINTS.k + y * YUANBAO_POINTS };
}

async function top(db, day, n) {
  const { results } = await db
    .prepare('SELECT nick, score FROM sheep_daily WHERE day = ?1 ORDER BY score DESC, updated_at ASC LIMIT ?2')
    .bind(day, n)
    .all();
  return results;
}

export async function onRequestGet({ env }) {
  const today = twDay();
  const yesterday = twDay(Date.now() - 86400000);
  return json({
    ok: true,
    day: today,
    top: await top(env.DB, today, 10),
    yesterday: { day: yesterday, top: await top(env.DB, yesterday, 3) },
    ticketScore: TICKET_SCORE,
    closed: nyClosed(),
    started: nyStarted(),
  });
}

export async function onRequestPost({ request, env }) {
  const r = await readLeadBody(request);
  if (r.error) return json({ ok: false, error: r.error }, 400);
  const { body, email, src } = r;

  const s = sheepScore(body);
  const code = couponCode(env);
  const isNew = await saveLead(env.DB, email, 'sheep', s ? s.score : 0, src);
  await brevoAddContact(env, email, { SOURCE: 'sheep' });

  // 分數怪怪的：照樣給折扣碼，只是不上榜
  if (!s) return json({ ok: true, code, isNew, counted: false });
  if (nyClosed()) return json({ ok: true, code, isNew, counted: false, closed: true, score: s.score });

  const day = twDay();
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO sheep_daily (day, email, nick, score, w, g, k, wrong, secs, plays, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 1, ?10, ?10)
     ON CONFLICT(day, email) DO UPDATE SET
       plays = plays + 1,
       w = CASE WHEN excluded.score > score THEN excluded.w ELSE w END,
       g = CASE WHEN excluded.score > score THEN excluded.g ELSE g END,
       k = CASE WHEN excluded.score > score THEN excluded.k ELSE k END,
       wrong = CASE WHEN excluded.score > score THEN excluded.wrong ELSE wrong END,
       secs = CASE WHEN excluded.score > score THEN excluded.secs ELSE secs END,
       updated_at = CASE WHEN excluded.score > score THEN excluded.updated_at ELSE updated_at END,
       score = MAX(score, excluded.score)`
  )
    .bind(day, email, mask(email), s.score, s.w, s.g, s.k, s.wrong, s.secs, now)
    .run();

  const mine = await env.DB.prepare('SELECT score, updated_at FROM sheep_daily WHERE day = ?1 AND email = ?2').bind(day, email).first();
  // 排名：分數比我高的，或同分但比我早拿到的
  const ahead = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM sheep_daily WHERE day = ?1 AND (score > ?2 OR (score = ?2 AND updated_at < ?3))'
  )
    .bind(day, mine.score, mine.updated_at)
    .first();

  return json({
    ok: true,
    code,
    isNew,
    counted: true,
    score: s.score,
    best: mine.score,
    rank: ahead.n + 1,
    ticket: mine.score >= TICKET_SCORE,
    ticketScore: TICKET_SCORE,
    top: await top(env.DB, day, 10),
  });
}
