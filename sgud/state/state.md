# 現況(state)

本檔記載當前已開發功能之最新狀態:各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本.規則帳本為藍圖(`sgud/rule/rulebook.md`),狀態為現況,兩者比對即知尚未做到者.只記現況,不寫過程(過程寫入經驗`sgud/exp/experience.md`).

## 功能

| 功能 | 狀態 | 規則帳本 | 測試 |
|---|---|---|---|
| HTML 壓縮 `WDataHtmlMinify(h, opt)`(async;html-minifier 5.4.1;Node 與瀏覽器共用打包進 dist 之同一核心) | 已完成(未發布) | R-OPT O1～O6、R-TEST T1、T5 | `test/minify.test.mjs`、`test/unit-redos.test.mjs` |
| 瀏覽器版(dist UMD;不注入全域;`minifyJS`／`minifyCSS`／`minifySVG` 只收假值或函數) | 已完成(未發布) | R-OPT O5、R-TEST T4 | `test/unit-browser-dist.test.mjs` |
| 發布與建置(`toolg/`,A 型;`gDistRollup.mjs` 之 `replace` 需 w-package-tools ≥1.1.34) | 已依 dspec〈自有套件之發布與建置腳本〉 | R-BUILD、R-TEST T3 | `test/unit-toolg-rollup.test.mjs` |

## 建置方式

- 於套件根(cwd)依 `script.txt` 列序執行(`script.txt` 由使用者維護):`modifyReadme` → `cleanFolder`(清 `dist`、`docs`)→ `jsdoc -c .jsdoc`(產 `docs/`)→ `gDocsExams` → `gDistRollup`(產 `dist/w-data-html-minify.umd.js` 與 `.map`)→ `genDocsDist` → git → deploy.
- 細節與盤點見規則帳本 R-BUILD,規格為 dspec〈自有套件之發布與建置腳本〉.

## 已知缺口與待辦

- `script.txt` 第 9 列 `node toolg/convertHtmlminifierCode.mjs`(其檔已刪):使用者 2026-12-02 裁示刪除,由主控於複審後親改;改前照 `script.txt` 執行發布列會於該列失敗.
- repo 內之 `dist/`、`docs/` 仍為 1.0.78(html-minifier 4.0.0 之 b64 注入版),於下次發布時由發布列重產.
- 長空白串(如 `<p>a</p>` 後接數萬空白)於 5.4.1 仍為二次成長(40k 空白約 0.5 秒,4.0.0 約 2.2 秒),不屬 GHSA-9wmg-23wv-h297 所指路徑,`npm audit` 對 html-minifier 為 0;使用端處理不受信任之輸入時可給 `maxInputLength`.
- Node 經 dist(UMD)使用 `minifyJS`／`minifyCSS`／`minifySVG` 時,terser 等由 dist 所在位置向上解析;使用端頂層另有不同大版者(實測頂層 `terser@4.8.1`,html-minifier 之 terser 5 被巢狀)時解析到該版而不壓縮、不報錯(html-minifier 預設 `continueOnMinifyError` 只記錄).已記入 README 已知限制,處置待主控裁示.
- 瀏覽器之 `minifyJS`(打包 terser,dist 約 276→782 KB)、`minifyCSS`(lightningcss-wasm)、`minifySVG`(svgo 之瀏覽器建置)另案.
- `src/rq.js` 為既有死碼(無引用),未刪.
- 測試檔 `test/minify.test.mjs` 為舊有檔名,未帶層級前綴(未改名).

## 最近驗證

- 2026-12-02(`package.json` 版本 1.0.78,未發布;html-minifier 5.4.1、w-package-tools 1.1.34、w-playwright 1.0.8):`npm test` 35 passing／0 failing／0 pending(連跑 5 次,另於另一工作目錄 1 次);瀏覽器(headless shell)18 案與 Node 逐案相同;以副本產 dist 後 `npm pack`,於乾淨目錄安裝並在解析守門下驗證(Node 之 `minifyJS`／`minifyCSS`／`minifySVG` 有效);`npm audit` 對 html-minifier 0 筆.
