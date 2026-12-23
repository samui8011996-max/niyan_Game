// 2027 新年活動（喵神廟詩籤＋羊圈牧場數羊）共用設定和工具
// 兩個活動共用 game_leads 信箱表（一個信箱一筆），折扣碼同一組。

// 活動期間（台灣時間）：2027/1/1 00:00 開跑，元宵 2027/2/20 23:59 結束
// 開跑前也能玩（搶先試玩／內部測試），結束後不再存籤、不再收分數
export const NY_START = Date.UTC(2026, 11, 31, 16, 0, 0);   // = 台灣 2027/1/1 00:00
export const NY_END = Date.UTC(2027, 1, 20, 16, 0, 0);      // = 台灣 2027/2/21 00:00
export const nyClosed = () => Date.now() >= NY_END;
export const nyStarted = () => Date.now() >= NY_START;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });

// 台灣日期 yyyy-mm-dd（每日排行榜用）
export const twDay = (ms = Date.now()) => new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);

// artevorona@gmail.com → ar***
export function mask(email) {
  const local = [...email.split('@')[0]];
  return local.slice(0, local.length <= 2 ? 1 : 2).join('') + '***';
}

export const couponCode = (env) => env.NY_COUPON_CODE || 'MIAO95';

// 讀 POST 內容＋基本檢查（機器人欄位、信箱、同意）。有錯回 { error }
export async function readLeadBody(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return { error: '資料格式錯誤，請重新整理再試一次' };
  }
  if (body.website) return { error: '送出失敗，請再試一次' };   // 隱藏欄位有填 = 機器人
  const email = String(body.email || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) return { error: '請輸入正確的 Email' };
  if (body.consent !== true) return { error: '請勾選同意，才能寄送優惠給你' };
  return { body, email, src: String(body.src || '').slice(0, 60) };
}

// 名單：跟 claim.js 同一張 game_leads（一個信箱一筆）＋ game_plays（每款遊戲一筆，出貨幫手的遊戲名單讀這張）
// 回傳 true = 這個信箱第一次玩這款
export async function saveLead(db, email, game, score, src) {
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO game_leads (email, game, score, src, consent, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, 1, ?5, ?5)
       ON CONFLICT(email) DO UPDATE SET updated_at = excluded.updated_at`
    )
    .bind(email, game, score, src, now)
    .run();
  try {
    const row = await db
      .prepare(
        `INSERT INTO game_plays (email, game, score, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4)
         ON CONFLICT(email, game) DO UPDATE SET score = MAX(score, excluded.score), updated_at = excluded.updated_at
         RETURNING created_at`
      )
      .bind(email, game, score, now)
      .first();
    return row.created_at === now;
  } catch (e) {
    console.error('game_plays failed', e);
    return false;
  }
}

/* ---------- 簽章：抽籤結果先簽名交給前端，送出信箱時再驗，客人改不了籤 ---------- */
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function hmacKey(env) {
  const secret = env.NY_SECRET || env.ADMIN_KEY || 'niyan-dev-secret';
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function sign(env, payload) {
  const data = b64u(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(data));
  return `${data}.${b64u(sig)}`;
}

export async function verify(env, token) {
  const [data, sig] = String(token || '').split('.');
  if (!data || !sig) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env), unb64u(sig), enc.encode(data));
    if (!ok) return null;
    return JSON.parse(new TextDecoder().decode(unb64u(data)));
  } catch {
    return null;
  }
}

/* ---------- 寄信（Brevo）：有設 BREVO_KEY 才寄，沒設就略過，不擋領券 ---------- */
// 環境變數：BREVO_KEY（Secret）、BREVO_SENDER（寄件信箱，要先在 Brevo 驗證）、BREVO_LIST_ID（名單編號，可不設）
export async function brevoAddContact(env, email, attrs = {}) {
  if (!env.BREVO_KEY || !env.BREVO_LIST_ID) return;
  try {
    await fetch('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: { 'api-key': env.BREVO_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ email, attributes: attrs, listIds: [Number(env.BREVO_LIST_ID)], updateEnabled: true }),
    });
  } catch (e) {
    console.error('brevo contact failed', e);
  }
}

export async function brevoSend(env, to, subject, html) {
  if (!env.BREVO_KEY || !env.BREVO_SENDER) return false;
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.BREVO_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: '泥研製所', email: env.BREVO_SENDER },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });
    return res.ok;
  } catch (e) {
    console.error('brevo send failed', e);
    return false;
  }
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
