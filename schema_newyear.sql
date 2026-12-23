-- 2027 新年活動：喵神廟詩籤＋羊圈牧場數羊
-- 建表：wrangler d1 execute game --remote --file=schema_newyear.sql
-- 籤文另外匯入：node fortune/build.mjs → wrangler d1 execute game --remote --file=fortune/seed.sql

-- 籤文片段（原稿在 fortune/籤文.txt）
CREATE TABLE IF NOT EXISTS fortune_fragments (
  id      INTEGER PRIMARY KEY,
  kind    TEXT NOT NULL,              -- scene 情境｜result 結果｜yi 宜｜ji 忌｜say 喵神曰
  cat     TEXT,                       -- wealth 財運｜social 人際｜health 健康（scene / result 才有）
  level   INTEGER,                    -- 1～5 = 小吉～超吉（result 才有）
  text    TEXT NOT NULL,
  active  INTEGER NOT NULL DEFAULT 1  -- 0 = 先不用（不想刪掉時）
);
CREATE INDEX IF NOT EXISTS idx_fortune_fragments_kind ON fortune_fragments(kind, cat, level);

-- 每個信箱最後一支籤。id = 籤號；印卡後 printed_at 有值，就不能再換籤
CREATE TABLE IF NOT EXISTS fortune_draws (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  email        TEXT NOT NULL UNIQUE,
  grade        INTEGER NOT NULL,        -- 總運 1～5
  star_wealth  INTEGER NOT NULL,
  star_social  INTEGER NOT NULL,
  star_health  INTEGER NOT NULL,
  frags        TEXT NOT NULL,           -- 各段 fragment id（JSON 陣列：財情境,財結果,人情境,人結果,健情境,健結果,宜1,宜2,忌1,忌2,喵神曰）
  card         TEXT NOT NULL,           -- 當下組好的完整籤文（JSON），之後改籤文也不影響已抽的籤
  src          TEXT,
  draws        INTEGER NOT NULL DEFAULT 1,   -- 送出過幾次
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  printed_at   INTEGER,                 -- 印卡時間（出貨幫手按「已印」時填）
  order_no     TEXT                     -- 印卡時對應的官網訂單編號（可不填）
);

-- 數羊：每天每個信箱只留最高分
CREATE TABLE IF NOT EXISTS sheep_daily (
  day         TEXT NOT NULL,            -- 台灣日期 yyyy-mm-dd
  email       TEXT NOT NULL,
  nick        TEXT NOT NULL,            -- 排行榜顯示的打碼信箱
  score       INTEGER NOT NULL,         -- 白×1＋灰×2＋金×5（伺服器算）
  w           INTEGER NOT NULL,         -- 白羊貓隻數
  g           INTEGER NOT NULL,         -- 灰羊貓
  k           INTEGER NOT NULL,         -- 金羊貓
  wrong       INTEGER NOT NULL,         -- 跳錯（數錯）次數
  secs        INTEGER NOT NULL,         -- 遊戲秒數
  plays       INTEGER NOT NULL DEFAULT 1,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,         -- 拿到最高分的時間（同分比早）
  PRIMARY KEY (day, email)
);
CREATE INDEX IF NOT EXISTS idx_sheep_daily_top ON sheep_daily(day, score DESC, updated_at ASC);
