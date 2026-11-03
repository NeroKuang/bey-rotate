# Vultr SP Host 部署指南

正式託管改走共用 **Vultr Tokyo VPS**（Docker Compose + Caddy），**不再使用 Zeabur**。

本機開發仍用根目錄 `docker compose` + `npm run dev`（見 [README.md](../README.md)）。

## 前置

1. SSH 金鑰與主機慣例見本機 skill `vultr-sp-host`（勿把 host 密碼／`.env.prod` 寫進本 repo）。
2. 在 VPS 上為本專案規劃獨立 Compose 目錄（建議 `/opt/bey-rotate/`），內含：
   - `beyrotate`（本 repo `Dockerfile`）
   - `postgres`
   - `redis`（搜尋快取）
   - 圖片：沿用既有 MinIO／物件儲存，或掛到主機既有 S3 相容服務
3. 公開網域經 Caddy 反代至容器 `PORT`（映像預設聽取 `PORT`，Zeabur 時代常用 8080）。

## 必要環境變數（範例）

於 VPS 上的 `.env`（**勿 commit**；本機可用 `.env.vultr.local` 對遠端 DB 做一次性 `db push`）：

```env
DATABASE_URL=postgresql://USER:PASS@postgres:5432/beyrotate

AUTH_SECRET=<openssl rand -base64 32>
AUTH_URL=https://你的網域
NEXTAUTH_SECRET=<同上或與 AUTH_SECRET 相同>
NEXTAUTH_URL=https://你的網域
NEXT_PUBLIC_SITE_URL=https://你的網域

ADMIN_EMAILS=你的@email.com

# 若走 S3／MinIO
S3_ENDPOINT=http://minio:9000
S3_PUBLIC_URL=https://你的物件公開網域
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_REGION=us-east-1

CRON_SECRET=<隨機字串>
RUN_DB_PUSH=1
```

首次 schema 同步後把 **`RUN_DB_PUSH` 改為 `0`**。

## 建置與啟動（概要）

```bash
# 在 VPS 專案目錄
docker compose build
docker compose up -d

# 首次（或 schema 變更後）
docker compose exec beyrotate npm run db:seed
docker compose exec beyrotate npm run sync:catalog
```

本機若要對遠端 DB 推 schema（謹慎）：

```bash
cp .env.vultr.local.example .env.vultr.local   # 填遠端 DATABASE_URL
npm run db:push:vultr
```

## 定期任務

VPS 用系統 cron／Compose 排程打（需 `CRON_SECRET`）：

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
  "https://你的網域/api/cron/sync-catalog"

curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
  "https://你的網域/api/cron/expire-listings"

curl -fsS -H "Authorization: Bearer $CRON_SECRET" \
  "https://你的網域/api/cron/cleanup-images"
```

## 常見問題

| 問題 | 處理 |
|------|------|
| 502 / 無法啟動 | 確認 Caddy 上游 port、容器 `PORT`、`DATABASE_URL` 可連 |
| 登入後跳轉錯誤 | `AUTH_URL`／`NEXTAUTH_URL`／`NEXT_PUBLIC_SITE_URL` 必須是對外 HTTPS 網域 |
| 圖片無法顯示 | 檢查 `S3_PUBLIC_URL` 與 bucket 權限 |
| Schema 未建立 | 暫設 `RUN_DB_PUSH=1` 重啟一次，成功後改回 `0` |
