// 首頁 / 的換季開關：台灣時間 2027/1/1 00:00 起，進 / 的人自動轉去新年村 /newyear/（網址參數照帶，例如 ?src=shopline）。
// 在那之前照常顯示聖誕遊戲。之後還想玩聖誕版：網址加 ?xmas=1。
// 官網嵌入碼、分享連結（/share → /?vs=…）都指向 /，所以一起跟著換。

const SWITCH_AT = Date.parse('2027-01-01T00:00:00+08:00');

export function onRequest(context) {
  const url = new URL(context.request.url);
  if (Date.now() < SWITCH_AT || url.searchParams.has('xmas')) return context.next();

  const to = new URL('/newyear/', url.origin);
  to.search = url.search;
  return new Response(null, {
    status: 302,
    headers: { Location: to.toString(), 'Cache-Control': 'no-store' },
  });
}
