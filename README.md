# 泥研製所小遊戲

官網外嵌小遊戲，玩完留下 Email 領 95 折優惠碼。

- 根網址 `/`：聖誕胖胖貓送禮（看煙囪顏色丟紅／綠禮物）
- `/catch/`：招財貓接財氣（接金幣和百元鈔、躲炸彈）

## 檔案

| 路徑 | 用途 |
|---|---|
| `public/index.html` | 聖誕胖胖貓送禮（根網址） |
| `public/catch/index.html` | 招財貓接財氣 |
| `public/assets/` | 素材（招福貓、百元鈔） |
| `functions/api/claim.js` | 收 Email、存進 D1、回傳優惠碼，順便登錄排行榜 |
| `functions/api/scores.js` | 客人讀目前最高分；帶管理密碼可讀完整排行榜（出貨幫手用）；用 Email 更新最高分 |
| `lib/scores.js` | 排行榜共用程式（存分數、目前最高分、完整排行榜） |
| `functions/api/leads.js` | 下載 Email 名單 CSV：`/api/leads?key=管理密碼` |
| `schema.sql` | D1 資料表 `game_leads`（Email 名單）、`game_scores`（排行榜） |
| `wrangler.toml` | Pages 設定：D1 綁定（DB → game）、優惠碼 `COUPON_CODE` |
| `官網嵌入碼_聖誕.html` | 聖誕遊戲，貼到 SHOPLINE「自訂 HTML」 |
| `官網嵌入碼.html` | 招財貓遊戲，貼到 SHOPLINE「自訂 HTML」 |

## 2027 新年活動（泥研新年村）

活動期間台灣時間 2027/1/1 00:00 ～ 2/20 23:59（`lib/newyear.js` 和 `public/newyear/common.js` 的 START／END，兩邊要一起改）。開跑前可以搶先試玩；結束後不再存籤、不再收分數。

| 網址 | 內容 |
|---|---|
| `/newyear/` | 新年村地圖：喵神籤、羊圈牧場、泥研雜貨店（官網）、公告欄、施工中 |
| `/newyear/temple/` | 喵神籤：擲筊 → 搖籤筒 → 籤詩 → 留信箱領 95 折，籤存進 D1 |
| `/newyear/sheep/` | 羊圈牧場數羊：羊貓要跳、商品不能跳，活動總排行（結束時前 3 名得獎） |

| 檔案 | 用途 |
|---|---|
| `functions/api/fortune.js` | GET 抽籤（簽章後交給前端）、POST 存籤＋回傳折扣碼；印卡後鎖住 |
| `functions/api/sheep.js` | GET 今日前 10／昨日前 3；POST 伺服器重算分數、擋不合理分數、每天只留最高分 |
| `lib/newyear.js`、`lib/fortune.js` | 共用設定、名單、簽章、Brevo 寄信；抽籤機率和組句 |
| `fortune/籤文.txt` | 籤文原稿（直接改這個） |
| `fortune/build.mjs` | 籤文 → `fortune/seed.sql`，順便檢查數量和標點 |
| `schema_newyear.sql` | `fortune_fragments`、`fortune_draws`、`sheep_daily` |
| `官網嵌入碼_新年.html` | 貼到 SHOPLINE「自訂 HTML」 |

可調的地方：等級機率在 `lib/fortune.js` 的 `GRADES`；數羊分數、出場比例、速度、獎品文字在 `public/newyear/sheep/index.html` 最上面（分數和門檻要跟 `functions/api/sheep.js` 一起改）；混進羊群的商品名單和連結在 `public/newyear/common.js` 的 `NY.PRODUCTS`。

上線前：

1. 建表：`wrangler d1 execute game --remote --file=schema_newyear.sql`
2. 匯入籤文：`node fortune/build.mjs`，再 `wrangler d1 execute game --remote --file=fortune/seed.sql`（之後改籤文也是這兩步，已抽的籤不受影響）
3. SHOPLINE 建優惠碼 `MIAO95`（95 折、每位會員限用一次），名稱要跟 `wrangler.toml` 的 `NY_COUPON_CODE` 一樣
4. Cloudflare Pages 加 Secret `NY_SECRET`（隨便一串長亂碼，籤的簽章用；沒設會用 `ADMIN_KEY`）
5. 想寄「籤詩＋折扣碼」確認信才要設：`BREVO_KEY`（Secret）、`BREVO_SENDER`（Brevo 驗證過的寄件信箱）、`BREVO_LIST_ID`（名單編號）。沒設就不寄，不影響領碼

印卡在出貨幫手「官網」分頁的「喵神籤小卡」；每日排行在「數羊每日排行」。

## 部署

推到 GitHub `main` 分支，Cloudflare Pages 會自動部署。

- 換優惠碼：改 `wrangler.toml` 的 `COUPON_CODE`，推上去
- 管理密碼 `ADMIN_KEY`：在 Cloudflare 後台 Pages 專案 → Settings → Variables and Secrets 加一個 Secret，不要寫進程式碼
- 第一次上線前建立資料表：`wrangler d1 execute game --remote --file=schema.sql`

## 本機測試

```
wrangler d1 execute game --local --file=schema.sql
wrangler pages dev
```
建 `.dev.vars` 放 `ADMIN_KEY=隨便一組`，就能在本機下載名單。
