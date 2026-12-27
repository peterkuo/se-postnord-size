# se-postnord-size 接手紀錄

## 專案定位與目前狀態（v001 · Beta）

- **類別與地區代碼**：**(A) 類硬法規／硬格式地區限定 App**，`data-region="SE"`（Sweden / 瑞典）
- **顯示名稱**：PostNord SE Size & Rate（中文：瑞典 PostNord 尺寸郵資；瑞典文：PostNord SE Mått & Porto）
- **版本標記**：`v001 · Beta`（`version.js` 為 `v001`，頁首低調純文字 `v001 · Beta by TaiOne`）
- **發布狀態**：已完成本機開發、硬防線與獨立評審團 2.1 驗收並完成乾淨本機 `git commit`，**待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**。

## 獨立評審團 2.1 驗收紀錄

- **第 1 輪**：`86 / 100`（發現 3 項 P1：桌機雙捲軸與右欄裁切、手機 `.qw-btn`/`.seg-mini` 熱區不足、`.hero-card` >3 cm 文案矛盾，另附 3 項 P2）。
- **第 2 輪複驗**：**`93 / 100`**（零 P0 / 零 P1，7 項底線 `R105 / R110 / R099 / R127 / R053 / R130 / R161` 全數 Pass）。
  - 桌機 `1280×800`：`shRatio = 1.00`（`1280×800` 完美一屏、零雙捲軸）、`headerHeight = 44px`。
  - 手機 `390×844`：`headerHeight = 51px`（≤ 56px）、`shRatio = 1.35–1.36`、無水平溢位。
  - 複驗後順手收斂全數 3 項 P2 建議：`.gauge-row-top strong { white-space: nowrap }`、`@media print` `[hidden]:not(#panelCompare)` 防空膠囊、`calc.js` 圓筒下限改用 `L ≥ 10 cm, L+2d ≥ 17 cm`。

## 自動化硬防線驗證結果（最終編輯後全綠重跑）

- `node tools/icons.mjs` → 已產出瑞典郵政藍與 3 cm 量尺專屬圖示（180/192/512 PNG）
- `node tools/prepare-preview.mjs` → `Preview v001`（同步重建 `offline.html`）
- `node --test tools/verify.mjs` → 20/20 全數通過（含 `LAW_META`、整數 öre/mm 邊界、`Date.UTC()`、`sv`/`en` 回退、18 語 `directory-names.json`、離線白名單、SW 快取隔離）
- `node ../webapp-kit/tools/stability-lint.mjs . --strict` → `0 error(s), 0 warn(s)`
- `node ../webapp-kit/tools/stability-smoke.mjs se-postnord-size` → `8/8 gates PASS`

## 18 語系一句話自然簡介草稿（R040 公開清單用）

- `en`: Check PostNord Sweden domestic Brev (>3 cm bulky) and Skicka Direkt parcel size & rate limits offline.
- `zh-TW`: 離線試算瑞典 PostNord 國內信件（>3 cm 超厚檢查）與 Skicka Direkt 包裹尺寸及最新郵資。
- `zh-CN`: 离线试算瑞典 PostNord 国内信件（>3 cm 超厚检查）与 Skicka Direkt 包裹尺寸及最新邮资。
- `ja`: スウェーデン PostNord 国内郵便（3cm超の定形外判定）と小包の料金・サイズ上限をオフライン計算。
- `ko`: 스웨덴 PostNord 국내 우편(3cm 초과 규격) 및 Skicka Direkt 소포 요금·크기 제한을 오프라인 계산.
- `es`: Calcula sin conexión tarifas y medidas de cartas (>3 cm) y paquetes Skicka Direkt de PostNord en Suecia.
- `pt`: Calcule offline portes e limites de dimensão para cartas (>3 cm) e encomendas Skicka Direkt da PostNord Suécia.
- `fr`: Calculez hors ligne les tarifs et gabarits PostNord Suède pour lettres (>3 cm) et colis Skicka Direkt.
- `de`: PostNord Schweden Brief- (>3 cm) und Skicka-Direkt-Paketpreise sowie Maßgrenzen offline berechnen.
- `it`: Calcola offline tariffe e limiti di formato PostNord Svezia per lettere (>3 cm) e pacchi Skicka Direkt.
- `ru`: Офлайн-расчёт тарифов и габаритов писем (>3 см) и посылок Skicka Direkt почты Швеции PostNord.
- `tr`: İsveç PostNord yurt içi mektup (>3 cm) ve Skicka Direkt koli boyut/ücret sınırlarını çevrimdışı hesaplayın.
- `ar`: احسب دون إنترنت تعرفة وحدود مقاسات رسائل (>3 سم) وطرود Skicka Direkt لبريد السويد PostNord.
- `hi`: स्वीडन PostNord घरेलू पत्र (>3 सेमी) और Skicka Direkt पार्सल आकार व डाक दरें ऑफ़लाइन जांचें।
- `bn`: সুইডেন PostNord অভ্যন্তরীণ চিঠি (>3 সেমি) ও Skicka Direkt পার্সেলের মাপ ও ডাকমাশুল অফলাইনে হিসাব করুন।
- `id`: Hitung tarif & batas ukuran surat (>3 cm) serta paket Skicka Direkt PostNord Swedia secara offline.
- `vi`: Tính cước và giới hạn kích thước thư (>3 cm) cùng bưu kiện Skicka Direkt PostNord Thụy Điển ngoại tuyến.
- `th`: คำนวณค่าส่งและขนาดมาตรฐานไปรษณีย์สวีเดน PostNord (จดหมายเกิน 3 ซม. และพัสดุ Skicka Direkt) แบบออฟไลน์

## 待辦（後續轉正式版 / 發布）

- **GH 首發**：交由 GH 發布員單線建立 GitHub 倉、推送、啟用 Pages 與投遞 `directory-queue`。
- **未來摘 Beta 轉正式版前**：補齊全 18 語介面文案並依 `PERSONA-QA.md` 實機複核。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-27T15:31:21.647Z
- **GitHub 儲存庫**：https://github.com/peterkuo/se-postnord-size（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/se-postnord-size/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs se-postnord-size --sync --queue` 投遞至 `webApps` 待合批收錄。
