// 喵神廟詩籤
// GET  /api/fortune                                → 抽一支籤：{ card, token }（token 是簽過名的籤，送信箱時帶回來）
// POST /api/fortune { email, consent, token, src } → 存下這支籤（同一個信箱只留最後一支，印卡後鎖住），回傳 95 折碼
//
// 資料表：fortune_fragments（籤文）、fortune_draws（每個信箱最後一支籤），見 schema_newyear.sql

import { json, readLeadBody, saveLead, sign, verify, couponCode, nyClosed, nyStarted, brevoAddContact, brevoSend, esc } from '../../lib/newyear.js';
import { loadFragments, drawFortune, composeCard } from '../../lib/fortune.js';

const TOKEN_AGE = 24 * 3600 * 1000;   // 抽到的籤 24 小時內要送出

export async function onRequestGet({ env }) {
  if (nyClosed()) return json({ ok: false, closed: true, error: '新年活動已經結束囉，謝謝大家來求籤！' });
  let frags;
  try {
    frags = await loadFragments(env.DB);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: '喵神正在整理籤筒，請稍後再試' }, 500);
  }
  if (!frags.byId.size) return json({ ok: false, error: '籤筒還是空的（籤文還沒匯入）' }, 500);
  const d = drawFortune(frags);
  const token = await sign(env, { ...d, t: Date.now() });
  return json({ ok: true, card: composeCard(frags, d), token, started: nyStarted() });
}

export async function onRequestPost({ request, env }) {
  if (nyClosed()) return json({ ok: false, closed: true, error: '新年活動已經結束囉，謝謝大家來求籤！' }, 400);
  const r = await readLeadBody(request);
  if (r.error) return json({ ok: false, error: r.error }, 400);
  const { body, email, src } = r;

  const d = await verify(env, body.token);
  if (!d || !Array.isArray(d.f) || Date.now() - d.t > TOKEN_AGE) {
    return json({ ok: false, error: '這支籤過期了，請重新求一支' }, 400);
  }
  const frags = await loadFragments(env.DB);
  const card = composeCard(frags, d);
  const now = Date.now();

  // 同一個信箱只留一支：沒印卡前，再送就換成新的籤；印卡後（printed_at 有值）就不再換
  await env.DB.prepare(
    `INSERT INTO fortune_draws (email, grade, star_wealth, star_social, star_health, frags, card, src, draws, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1, ?9, ?9)
     ON CONFLICT(email) DO UPDATE SET
       grade = excluded.grade, star_wealth = excluded.star_wealth, star_social = excluded.star_social,
       star_health = excluded.star_health, frags = excluded.frags, card = excluded.card,
       draws = draws + 1, updated_at = excluded.updated_at
     WHERE fortune_draws.printed_at IS NULL`
  )
    .bind(email, d.grade, d.stars[0], d.stars[1], d.stars[2], JSON.stringify(d.f), JSON.stringify(card), src, now)
    .run();

  const row = await env.DB.prepare('SELECT id, card, printed_at FROM fortune_draws WHERE email = ?1').bind(email).first();
  const locked = !!row.printed_at;
  const saved = locked ? JSON.parse(row.card) : card;
  const isNew = await saveLead(env.DB, email, 'temple', d.grade, src);
  const code = couponCode(env);

  await brevoAddContact(env, email, { SOURCE: 'temple' });
  const mailed = locked ? false : await brevoSend(env, email, `喵神廟第 ${row.id} 號籤：${saved.gradeName}｜泥研製所`, mailHtml(row.id, saved, code));

  return json({ ok: true, no: row.id, card: saved, locked, code, isNew, mailed });
}

const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

function mailHtml(no, c, code) {
  const line = (l) => `<tr><td style="padding:6px 0;color:#8B603A;white-space:nowrap;vertical-align:top">${esc(l.name)} <span style="color:#C9A15B">${stars(l.stars)}</span></td><td style="padding:6px 0 6px 12px">${esc(l.text)}</td></tr>`;
  return `<div style="max-width:520px;margin:0 auto;padding:24px;background:#FFFDF8;color:#4A3F35;font-family:'PingFang TC','Microsoft JhengHei',sans-serif;line-height:1.7">
<p style="margin:0;color:#757575;font-size:13px">喵神廟　第 ${no} 號籤</p>
<h1 style="margin:4px 0 12px;font-size:28px;color:#B3302E;letter-spacing:4px">${esc(c.gradeName)} <span style="font-size:18px;color:#C9A15B">${stars(c.grade)}</span></h1>
<table style="width:100%;border-collapse:collapse;font-size:15px">${c.lines.map(line).join('')}</table>
<p style="margin:12px 0 0"><b style="color:#4F7A5A">宜</b>　${c.yi.map(esc).join('、')}<br><b style="color:#B3302E">忌</b>　${c.ji.map(esc).join('、')}</p>
<p style="margin:12px 0;padding:10px 14px;background:#EFEDE9;border-radius:10px">喵神曰：${esc(c.say)}</p>
<p style="margin:18px 0 6px">你的泥研製所官網 95 折碼</p>
<p style="margin:0;font-size:26px;letter-spacing:4px;font-weight:700;color:#8B603A">${esc(code)}</p>
<p style="margin:6px 0 18px;font-size:13px;color:#757575">每位會員限用一次。想換一支籤，隨時可以回喵神廟重抽。</p>
<p style="margin:0"><a href="https://www.niyan-cement.com/" style="color:#8B603A">前往泥研製所官網</a></p>
</div>`;
}
