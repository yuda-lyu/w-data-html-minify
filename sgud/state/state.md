# 現況(state)

本檔記載當前已開發功能之最新狀態:各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本.規則帳本為藍圖(`sgud/rule/rulebook.md`),狀態為現況,兩者比對即知尚未做到者.只記現況,不寫過程(過程寫入經驗`sgud/exp/experience.md`).

## 功能

| 功能 | 狀態 | 規則帳本 | 測試 |
|---|---|---|---|
| HTML 壓縮 `WDataHtmlMinify(h, opt)`(async;html-minifier 5.6.1 釘版;Node 與瀏覽器共用打包進 dist 之同一核心) | 已完成(1.0.79 起;html-minifier 5.6.1 為晚於 1.0.101 之版本) | R-OPT O1、O2、O6、O7、R-TEST T1、T5 | `test/minify.test.mjs`、`test/unit-redos.test.mjs` |
| 選項之檢測:鍵名白名單、逐鍵之種類(無效視為未給,`maxInputLength`、`strictCustomFragments` 無效即 reject)、`opt` 非一般物件即 reject、`debug` 警告、呼叫當下取副本、回呼之錯誤原樣傳出 | 已完成(晚於 1.0.101) | R-OPT O3、O4、O8～O10、R-TEST T6 | `test/unit-opt.test.mjs`、`test/minify.test.mjs` |
| 瀏覽器版(dist UMD;不注入全域;`minifyJS`／`minifyCSS`／`minifySVG` 只收假值或函數;`preset` 會啟用三者之一而該鍵未另給者 reject) | 已完成(1.0.79 起;`preset` 之檢查晚於 1.0.101) | R-OPT O5、R-TEST T4、T6 | `test/unit-browser-dist.test.mjs`、`test/unit-opt.test.mjs` |
| 發布與建置(`toolg/`,A 型;`gDistRollup.mjs` 之 `replace` 需 w-package-tools ≥1.1.34) | 已依 dspec〈自有套件之發布與建置腳本〉 | R-BUILD、R-TEST T3 | `test/unit-toolg-rollup.test.mjs` |

## 建置方式

- 於套件根(cwd)依 `script.txt` 列序執行(`script.txt` 由使用者維護):`modifyReadme` → `cleanFolder`(清 `dist`、`docs`)→ `jsdoc -c .jsdoc`(產 `docs/`)→ `gDocsExams` → `gDistRollup`(產 `dist/w-data-html-minify.umd.js` 與 `.map`)→ `genDocsDist` → git → deploy.
- 細節與盤點見規則帳本 R-BUILD,規格為 dspec〈自有套件之發布與建置腳本〉.
- repo 內之 `dist/`、`docs/` 為發布當時之建置成果,banner 版本為 `package.json` 現行版號,發布列會隨新版號重產.

## 已知缺口與待辦

- Node 經 dist(UMD)使用 `minifyJS`／`minifyCSS`／`minifySVG` 時,terser 等由 dist 所在位置向上解析;三者為本套件之直接依賴(範圍同 html-minifier),使用端頂層另有不同大版時會裝在本套件之下,故解析到相容版.升 html-minifier 時三者之範圍須一併改(`test/unit-deps.test.mjs`).
- 瀏覽器之 `minifyJS`(打包 terser,dist 約 276→782 KB)、`minifyCSS`(lightningcss-wasm)、`minifySVG`(svgo 之瀏覽器建置)另案.
- 選項物件內層之函數(如 terser 之 `format.comments`)所拋之錯誤為 `can not minify h`,不原樣傳出(R-OPT O10).
- `src/rq.js` 為既有死碼(無引用),未刪.
- 測試檔 `test/minify.test.mjs` 為舊有檔名,未帶層級前綴(未改名).

## 最近驗證

- 2026-12-29(hm1781;`package.json` 版本 1.0.101;html-minifier 5.5.3、wsemi 1.9.129、w-package-tools 1.1.46、w-playwright 1.0.19):`npm test` 91 passing／0 failing／0 pending;種類正確之選項,480 筆輸入 × 11 組之輸出與改前逐字相同;`src/` 改動行之機械變異 283 項全數被測試偵測.repo 內之 `dist/`、`docs/` 未重建,不含本輪之改動.
- 2026-12-30(升 html-minifier 5.6.1,wsemi 1.9.130、w-package-tools 1.1.47、w-playwright 1.0.21):480 筆輸入 × 11 組與 5.5.3 對拍,預設選項之輸出全同,差異 13 筆皆屬 README〈晚於 1.0.101〉所列;新增輸出差異 12 案、重依賴 4 案.
