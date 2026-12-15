# BeyRotate 場邊戰績驗收

登入版從首頁「場邊戰績」進入 `/field-score`。沿用 NextAuth Email 與密碼、Prisma `CatalogPart` 和帳號驗證。兩個沒有商城個人檔案的已驗證測試帳號都能使用，互相看不到戰績。新模型 `FieldBook` 以帳號為鍵保存資料及版本。

## 手機操作

圖片來自 Chromium 在手機尺寸下操作私人測試版的實際截圖，全部使用測試資料。登入版另以本機 Next.js standalone、Prisma 及臨時 PostgreSQL 測試，不使用正式服務或資料。兩版共用計分、配置、戰績、圖片及介面程式。私人測試版使用瀏覽器本機儲存，試打僅存在目前分頁。

| 畫面寬高 | 八個勝敗鍵的高度 | 最下排勝敗鍵底緣 | 重發底緣 |
| --- | ---: | ---: | ---: |
| [390 × 844](field-score-390x844.jpg) | 74 px | 584 px | 642 px |
| [360 × 740](field-score-360x740.jpg) | 66 px | 555 px | 613 px |
| [320 × 568](field-score-320x568.jpg) | 57 px | 428 px | 482 px |

1. [場邊計分](field-home-390x844.jpg)可建立賽事，輪次和對手可以留空。選 3v3 後直接打完，沿用上場只帶入我方陣容。首屏可看比分、本局配置及下一順位，不用逐局打字。預設先到 4 分，迴轉 1 分、擊飛及爆裂 2 分、極限 3 分。平手原顆重發。參見[亞洲規則第 2 頁](https://beyblade.takaratomy.co.jp/beyblade-x/_image/regulation_en.pdf#page=2)。
2. [設定五顆順序](field-roster-390x844.jpg)後進入[雙方 Ban 2](field-ban-390x844.jpg)。此為主辦賽制。禁用 1、3 號後只可選 2、4、5 號。重載後保留 2 號並[正確顯示騎士圓甲](field-pause-390x844.jpg)。臨時改派 5 號、暫停、恢復及撤銷，戰刃與比分跟著快照切換。下一場雙方 Ban 歸零。
3. 限制賽測試使用 4 顆、Ban 1、目標 7 分和文字規則。新對戰繼承設定，調整賽事預設後已記對戰保留原設定。賽後補登可以只存比分。
4. [我的配置](field-builds-390x844.jpg)可新增、搜尋、修改及刪除。輸入 R、R 軸、Rush 首選均為 R。輸入 [CX-19 550GN](field-build-390x844.jpg)能一次選取鱷魚裂甲、T、Q、5-50 與 GN。舊戰績按當時完整零件組合保存，刪改現有配置不回寫歷史。

## 勝率核算

每個配置按完整零件鍵分組。勝率為有效勝局除以有效勝敗局數，顯示到整數百分比。平手、判罰重發、未儲存對戰及只有總比分的紀錄不計入配置勝率。沒有局數顯示「—」，少於 10 局顯示樣本提醒。整場勝率另計。快記少填的收尾和對手均不推算。

[配置分析截圖](field-stats-390x844.jpg)從 24 筆快記加入一次平手與兩局獲勝，得 15 勝、11 敗，共 26 局，勝率 58%。[展開明細](field-detail-390x844.jpg)可看最近 10 局、淨得分、收尾方式、已登錄對手與單局來源。可依時間、來源或賽事篩選。

| 配置 | 勝 | 敗 | 勝率 |
| --- | ---: | ---: | ---: |
| 霜輝銀狼／9-60／B | 7 | 2 | 78% |
| 騎士圓甲／5-60／R | 5 | 4 | 56% |
| 魔導神杖／3-60／F | 3 | 5 | 38% |
| 蒼龍神劍／1-60／T | 0 | 0 | — |
| 鳳凰飛翼／7-60／P | 0 | 0 | — |

## 品名與戰刃圖

[台灣品名來源](field-names-tw.md)逐項列出 114 個商品組合。其中 11 個有麗嬰的商品或公告可核對，其餘 103 個採台版通路或圖鑑用名。[介面可查品名依據](field-sources-390x844.jpg)。CX 分件依完整品名拆分，對照不更動商城目錄。

[原創 BR 圖示](../public/field-ui/mark.svg)用於網站識別、缺圖和無法核對的歷史資料。[放大戰刃圖](field-photo-390x844.jpg)會列出對應部位，並提供來源。自組配置只顯示可確認的戰刃，配色、固鎖與軸心可能和出廠品不同。

以 `partType`、`abbr`、`line`、`partGroup` 對照 [Go-Shoot 圖庫版本 0d257c2](https://github.com/go-shoot/x/tree/0d257c2f6e612f59380043d08430d75885f8c9f9/img/blade)的 116 個鋼鐵戰刃、16 個 CX 主要戰刃及 8 個 CX 金屬戰刃。六張常用原圖以 Git blob 指紋比對。其餘按需向圖鑑載入，請求停用 Referer，不附帳號或戰績。手機測過外部載入武士星劍以及六張內建圖，未逐張人工審核其餘圖片。圖庫的商業再利用授權尚未確認。

| 圖鑑原圖 | 對照原廠商品 |
| --- | --- |
| [SlWl 霜輝銀狼](https://go-shoot.github.io/x/img/blade/SlWl.png) | [UX-08](https://beyblade.takaratomy.co.jp/english/beyblade-x/lineup/ux08.html) |
| [KnMl 騎士圓甲](https://go-shoot.github.io/x/img/blade/KnMl.png) | [UX-10](https://beyblade.takaratomy.co.jp/english/beyblade-x/lineup/ux10.html) |
| [WzRd 魔導神杖](https://go-shoot.github.io/x/img/blade/WzRd.png) | [UX-03](https://beyblade.takaratomy.co.jp/english/beyblade-x/lineup/ux03.html) |
| [DrSw 蒼龍神劍](https://go-shoot.github.io/x/img/blade/DrSw.png) | [BX-01](https://beyblade.takaratomy.co.jp/english/beyblade-x/lineup/bx01.html) |
| [PhWn 鳳凰飛翼](https://go-shoot.github.io/x/img/blade/PhWn.png) | [BX-23](https://beyblade.takaratomy.co.jp/beyblade-x/lineup/bx23.html) |
| [Tr 裂甲金屬戰刃](https://go-shoot.github.io/x/img/blade/CX/metal/Tr.png) | [CX-19](https://beyblade.takaratomy.co.jp/english/beyblade-x/lineup/cx19.html) |

## 可重跑的驗收

在已安裝相依套件並產生 Prisma Client 的工作目錄執行。HTTP 測試需要本機 PostgreSQL 的 `initdb`、`pg_ctl`，可用 `PG_BINDIR` 指定目錄。測試自行配置本機連接埠、臨時密碼和空白資料庫，完成後清理。

```sh
node scripts/field-links.mjs --check
node --test scripts/field-check.mjs scripts/field-sync-check.mjs
npm run test
node_modules/.bin/eslint public/field-ui/*.js src/app/field-score/route.ts scripts/field-*.mjs src/lib/__tests__/listing-images.test.ts src/lib/__tests__/listing-price.test.ts
node_modules/.bin/tsc --noEmit --incremental false
NEXT_TELEMETRY_DISABLED=1 node_modules/.bin/next build
node scripts/field-http-check.mjs
```

| 檢查 | 本次結果 |
| --- | --- |
| 品名表與查詢資料一致性 | 114 筆通過。檢查對照與來源格式，未自動證實每個外站頁面的內容 |
| 場邊、同步及資料格式 | 39 項通過 |
| 專案 Vitest | 7 個檔案共 57 項通過 |
| ESLint、全庫 TypeScript、Next.js standalone | 通過。保留既有 middleware 慣例棄用警告 |
| 登入、資料隔離及寫入 | 12 項 HTTP 檢查通過，含 21 份資源、未登入 401、跨帳號 403、版本衝突 409、同時寫入及超量拒絕 |
| 私人測試版 | 另跑 35 項通過，與登入版有共用案例 |

手機版面在本機測試入口驗收，沒有實體 iOS／Android 測試，也未在瀏覽器走完登入版流程。帳號驗收透過 HTTP 及獨立儲存測試。沒有合併、套用正式資料庫變更或發布到正式環境。
