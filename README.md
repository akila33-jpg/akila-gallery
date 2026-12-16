# Akila 阿錡拉｜移動的美術課 — 3D 線上展廳（示範）

純靜態網站，沒有建置步驟，也不需要從 CDN 載入任何東西。可以直接上傳到任何靜態主機（GitHub Pages、Cloudflare Pages 等）。
本機預覽：在這個資料夾執行 `python3 -m http.server 8765`，再打開 http://127.0.0.1:8765/

- index.html / style.css / main.js：頁面本體
- vendor/：Three.js r187，已放在本地（three.module.js + three.core.js，以及 Reflector、EffectComposer、UnrealBloomPass、OutputPass）
- img/：六幅作品圖，797×1024 一般版和 390 寬縮圖版（2D 模式用）
- ?mode=2d：強制使用 2D 版；?lite：強制使用手機輕量 3D 版；?capture：錄影用的固定影格模式

## 背景音樂
- 檔案：audio/gallery-ambient.mp3（66 秒，128 kbps，約 1.0 MB）。music.js 用 Web Audio 播放 1–65 秒這段，循環時沒有接縫。
- 來源與授權：這段音樂是原創，由 ../akila-gallery-demo-tools/make_music.py 用程式合成：柔和鋼琴（以泛音疊加合成）＋弦墊，加上演算法殘響；調性為 D 大調，和弦依序是 Dmaj9 – Bm11 – Gmaj9 – A6/9。沒有使用任何第三方錄音、取樣或樂譜，所以沒有版權問題，可以自由使用。
- 播放行為：右上角喇叭按鈕（aria-label「音樂開關」）。瀏覽器不允許自動播放，所以第一次點擊、觸控或按捲動鍵時才會開始，用約 2.8 秒淡入到音量 0.3。開或關會記在 localStorage（akila-music）；切到別的分頁時淡出，回來時再淡入。

## 關於展覽
- 3D 模式在開場之後的第一站會出現「關於展覽」面板，側邊選單也可以直接跳過去；2D 模式則放在作品前面。文字是官方介紹，照阿錡提供的原文放上（只把「026」改成 2026，並統一數字前後的空格）。
