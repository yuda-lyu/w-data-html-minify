# w-data-html-minify
A tool for minify html.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-data-html-minify.svg?style=flat)](https://npmjs.org/package/w-data-html-minify) 
[![license](https://img.shields.io/npm/l/w-data-html-minify.svg?style=flat)](https://npmjs.org/package/w-data-html-minify) 
[![npm download](https://img.shields.io/npm/dt/w-data-html-minify.svg)](https://npmjs.org/package/w-data-html-minify) 
[![npm download](https://img.shields.io/npm/dm/w-data-html-minify.svg)](https://npmjs.org/package/w-data-html-minify) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-data-html-minify.svg)](https://www.jsdelivr.com/package/npm/w-data-html-minify)

## 定位
前後端皆可用之 HTML 壓縮(minify)工具

## 何時用 / 不適用
- 適用:壓縮 HTML 字串以減少傳輸或儲存量(預設保留內嵌 svg 之 `xmlns` 與 IE 條件註解)
- 適用:Node 與瀏覽器兩端用同一套壓縮(共用同一份 html-minifier 5.5.3 核心)
- 適用:處理不受信任之輸入時以 `maxInputLength` 限制長度
- 不適用:於瀏覽器內壓縮內嵌之 JS、CSS、SVG(瀏覽器下 `minifyJS`、`minifyCSS`、`minifySVG` 只收假值或函數)
- 不適用:HTML 之格式轉換;轉圖片用 w-html2png,與 docx 互轉用 w-html2docx 或 w-docx2html,Markdown 轉 HTML 用 w-md2html

## API 一覽
<!-- wpt:api:start -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| WDataHtmlMinify | h, [opt] | 壓縮HTML，前後端皆可用(Node與瀏覽器共用同一份html-minifier 5.5.3核心) |

<!-- wpt:api:end -->

## Installation

### Using npm(ES6 module):
```alias
npm i w-data-html-minify
```

#### Example:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-data-html-minify/blob/master/g.test.minify.mjs)]
```alias
import wdhm from './src/WDataHtmlMinify.mjs'
// import wdhm from './dist/w-data-html-minify.umd.js'
// import wdhm from 'w-data-html-minify'

let hin = `
<html>
    <head></head>
    <body>abc</body>
</html>
`
let hout = await wdhm(hin)
console.log(hout)
// => <html><head></head><body>abc</body></html>
```

### In a browser(UMD module):

Add script for w-data-html-minify.
```alias
<script src="https://yuda-lyu.github.io/w-data-html-minify/dist/w-data-html-minify.umd.js"></script>
```

> **minify html:** [ex-html-minify.html](https://yuda-lyu.github.io/w-data-html-minify/examples/ex-html-minify.html) [[source code](https://github.com/yuda-lyu/w-data-html-minify/blob/master/docs/examples/ex-html-minify.html)]

```alias
let wdhm = window['w-data-html-minify']
// console.log(wdhm)

let hin = `
<html>
    <head></head>
    <body>abc</body>
</html>
`
let hout = await wdhm(hin)
console.log(hout)
// => <html><head></head><body>abc</body></html>
```

## 用法
壓縮 HTML 字串:

```alias
import wdhm from 'w-data-html-minify'

let hin = `
<html>
    <head></head>
    <body>
        <!-- comment -->
        <div class="b a">abc</div>
    </body>
</html>
`
console.log(await wdhm(hin))
// => <html><head></head><body><div class="a b">abc</div></body></html>

//處理不受信任之輸入時以 maxInputLength 限長度, 超過即 reject
await wdhm(hin, { maxInputLength: 10 })
    .catch((err) => {
        console.log(err.message)
        // => invalid h: must be at most opt.maxInputLength characters
    })
```

## Next release

下一版(1.0.92 之後)之 html-minifier 由 5.5.1 升為 5.5.3,預設選項下下列輸入之輸出改變(皆為上游依瀏覽器規則之修正,本套件之 API 與選項不變):

| 輸入 | 1.0.92(html-minifier 5.5.1) | 下一版(5.5.3) | 說明 |
|---|---|---|---|
| `<pre><b>a\n</b>b</pre>`(`<pre>` 內行內元素結尾之換行,其後仍有內容) | `<pre><b>a</b>b</pre>` | `<pre><b>a\n</b>b</pre>` | 舊版移除可見之分行;現只移除緊接 `</pre>` 之前(其後只剩結束標籤)之換行 |
| `<script type=" ">`、`<script type=" module ">`、`<script type=" importmap">` | `type` 被刪除或修剪(`<script>`、`type="module"`、`type="importmap"`) | 照輸入保留 | 瀏覽器不執行此類區塊,舊版輸出使其變為可執行 |
| `<script type="text/javascript" language="vbscript">` | `<script language="vbscript">` | 照輸入保留 | 刪除 `type` 後改由 `language` 決定是否執行 |
| `<style type=" text/css ">`、`<style type=" ">` | `<style>` | 照輸入保留 | `style` 之 `type` 依原字串判定,舊版刪除後原本不套用之樣式表變為套用;`<link>` 之 `type` 不受影響 |

## 1.0.79 之升級說明

1.0.79 起含下列破壞性變更,由 1.0.78 以前升級者請先閱讀:

1. **`WDataHtmlMinify(h, opt)` 改為回傳 Promise**(原為同步回傳字串),請改用 `await wdhm(h)`.`h` 非字串或空字串仍 resolve `''`.
2. **失敗改為 reject `Error`**(原為把錯誤訊息當作壓縮結果回傳),訊息只含定位、不含輸入之原文:
   - 解析失敗:`invalid h: must be parsable HTML (line <列>, column <行>)`
   - 超過 `opt.maxInputLength`:`invalid h: must be at most opt.maxInputLength characters`
   - 其餘:`can not minify h`
3. **html-minifier 4.0.0 → 5.x**(1.0.79 為 5.4.1;4.0.0 有 GHSA-pfq8-rq6v-vf5m、GHSA-9wmg-23wv-h297 兩則 ReDoS 公告):Node 須 **≥ 22.13**(`engines.node`).Node 與瀏覽器共用同一份已打包之核心;瀏覽器版不再於頁面插入 html-minifier 之 script,也不再新增全域 `require`、`html-minifier`.
4. **選項**:`opt` 為 html-minifier 5.x 之選項,與本套件預設合併(給了之鍵覆蓋預設).
   - 已移除或改名者給了即 reject:`sortClassName` → `sortClassNames`;`removeScriptTypeAttributes`、`removeStyleLinkTypeAttributes` → `removeDefaultTypeAttributes`;`processConditionalComments`、`html5` 無替代(訊息 `invalid opt.<鍵>: removed, use opt.<新鍵>` 或 `invalid opt.<鍵>: removed`).
   - html-minifier 之選項以外之鍵給了即 reject(`invalid opt.<鍵>: must be an option of html-minifier`).
   - **瀏覽器不支援之選項**:`minifyJS`、`minifyCSS`、`minifySVG` 於瀏覽器只收假值或函數(dist 不含 terser、lightningcss、svgo),給其他真值即 reject(`invalid opt.<鍵>: must be false or a function in browser`);Node 下照常(由 html-minifier 所依之 terser、lightningcss、svgo 處理).已知限制:Node 經 dist 使用時,terser 等自 dist 所在位置解析,使用端之依賴樹另有不同大版者(例如頂層為 terser 4)時會解析到該版而不壓縮、不報錯.
   - 本套件之預設:`includeAutoGeneratedTags: true`、`removeAttributeQuotes: false`、`removeComments: true`、`ignoreCustomComments: [/^!/, /^\s*#/, /^\[if/, /^<!\[endif/]`(保留 IE 條件註解)、`removeRedundantAttributes: false`(保留 svg 之 `xmlns`)、`removeDefaultTypeAttributes: true`、`sortClassNames: true`、`useShortDoctype: true`、`collapseWhitespace: true`.
5. **輸出差異**(預設選項;測試用之 18 組輸入中 7 組相同、9 組輸出不同、2 組由回傳錯誤字串改為 reject):

| 輸入 | 1.0.78 以前(html-minifier 4.0.0) | 1.0.79 起(5.x) | 說明 |
|---|---|---|---|
| `<script language="javascript">`、`<form method="get">`、`<input type="text">` | 移除這些冗餘屬性 | 保留 | 為保留 svg 之 `xmlns` 而預設 `removeRedundantAttributes: false`,語意相同、只多位元組;需要移除者自給 `removeRedundantAttributes: true`(會一併移除 svg 之 `xmlns`) |
| `<pre>` 內容以換行(與縮排)結尾,如 `<pre>\n  a\n  </pre>` | 保留尾端之換行與縮排 | 移除(`<pre>\n  a</pre>`) | html-minifier 5.x 之行為,無選項可還原;以「換行＋空白」結尾者於瀏覽器少顯示一行.`<textarea>` 不受影響 |
| 未閉合之 `<td>`、`<tr>`、`<dt>` | 補上之結束標籤位置錯誤(巢狀錯) | 位置正確 | 4.0.0 之缺陷 |
| 無引號或單引號之屬性值,如 `type=checkbox`、`width='10'` | 一律改為雙引號 | 照輸入保留 | `removeAttributeQuotes: false` 不再統一引號;輸入有引號者輸出亦有 |
| 無值之布林屬性,如 `defer` | 展開為 `defer="defer"` | 照輸入保留 `defer` | HTML 語意相同 |
| 行內元素與其後之塊級元素間之空白 | 保留 | 移除 | 該空白位於塊級元素前,不顯示 |
| `<script>`、`<code>` 內之 CRLF | 保留 `\r\n` | 改為 `\n` | HTML 解析時本即正規化為 LF |
| 無法解析之 HTML | 回傳 `Error: Parse Error: <原文>` 字串 | reject(見第 2 點) | 失敗通道改變 |
| `<!--#…-->`(SSI 註解) | 移除 | 保留 | html-minifier 5.x 之預設 `ignoreCustomComments` 含 `/^\s*#/`,本套件沿用 |

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-data-html-minify/global.html).
