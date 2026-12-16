# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.過長時抽出舊者為`experience_<年月日>.md`,並於本檔註明何時抽出.

## 建置與測試執行

- 於 Windows 以 `quiet-run` 跑發布列中的 `./node_modules/.bin/jsdoc -c .jsdoc` 會失敗(`'.' 不是內部或外部命令`,quiet-run 經 cmd 執行),改用 `node node_modules/jsdoc/jsdoc.js -c .jsdoc`,結果相同.
- 以副本測試 toolg 腳本時,副本須放在套件內(`test/_tmp/<名>/`),腳本與 rollup 才解析得到套件根的 `node_modules`(`w-package-tools`、`wsemi`、`html-minifier`);`rollupFile` 以 cwd 的 `package.json` 取版本,副本須含 `package.json`.
- jsdoc 重產 `docs/` 後,`docs/*.html` 的差異只有末行產生時間戳記;`dist/` 在相同原始碼與依賴下可位元組重現.

## html-minifier 5.5.x 升版(2026-12-16 升 5.5.3)

- 既有 18 案與本套件內之 html 檔在 5.5.1 與 5.5.3 下輸出完全相同,上游之行為修正(`<pre>` 內行內元素結尾之換行、帶空白之 `script`／`style` 之 `type`)只在針對性輸入上出現:**語料相同不代表輸出不變**,須逐條讀兩版 `src/` 差異、自擬觸發輸入,並在舊版上先見紅.
- 比對作法:`npm pack` 取各版解開,直接 `import` 其 `src/htmlminifier.js`,以本套件之預設選項跑同一批輸入;比對工具先以一筆已知會不同之輸入自檢.
- JSDoc 中之 html-minifier 版本字樣經 `modifyReadme` 與 jsdoc 帶入 README 之 API 表與 `docs/`,升版時一併改 `src/` 之 JSDoc,再重跑發布列之建置步驟.

## html-minifier 5.x(2026-12-02 升 5.4.1)

- 5.x 只有 ESM(`exports` 只 `import`)、無官方瀏覽器建置,`minify` 為 async;重依賴(terser、lightningcss、svgo、@swc/core)以 `import()` 惰性載入,打包時列 external,瀏覽器下其選項給真值會靜默不壓縮,故包裝層於非 Node 拒收.
- 5.x 於 `minify` 首次呼叫之同步段(`initCaches`)無守衛讀 `process.env.HM_CACHE_*`:不處理時瀏覽器每次呼叫皆 `ReferenceError: process is not defined`;`bNodePolyfill` 則載入即 `global is not defined`.以 w-package-tools ≥1.1.34 之 `rollupFiles` 選項 `replace` 換為 `undefined`.升 html-minifier 時先 Grep `process\.` 其 `src/`,讀取點變動須同步改 `gDistRollup.mjs`.
- 盤點 4.0.0 之選項名時,以 README 表列之正規式 `[A-Za-z]+` 會漏 `html5`(含數字);改 `[A-Za-z0-9]+` 得 38 個,其中 5 個 5.4.1 無.
- 5.x 之 `ignoreCustomComments` 預設為 `[/^!/, /^\s*#/]`,自給時會整個取代預設,故本套件預設須含此兩項再加條件註解兩項.
- 5.x 之解析錯誤訊息為 `Parse error at line N, column M:\n<原文片段>`,無結構欄位,以訊息首行之正規式取列行;`maxInputLength` 之訊息含長度之值.
- 修前紅以 `git archive HEAD src test toolg examples package.json` 解到 `./tmp/<案>/pre-root/`,其內 `npm install --omit=dev` 裝舊版依賴,再把新測試檔複製進去,以 `--cwd` 為該根、`node <套件根>/node_modules/mocha/bin/mocha.js` 執行;pre-root 未裝之套件(mocha、w-playwright、w-package-tools)向上解析到套件根之 `node_modules`,舊版 html-minifier 則取 pre-root 內者.
- 瀏覽器實測只用 w-playwright 之 `ensureChromium()`(headless shell)與 `launchChromium({ headless: true })`,一次啟動、逐案開分頁;不得以 `chrome.exe` 或完整 Chromium 逐案啟動(每個新瀏覽器根行程會以錯誤密碼登入 Windows 一次,累計即鎖帳號).
