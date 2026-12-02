import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'


//Node與瀏覽器逐案比對用之18案HTML輸入(涵蓋縮排換行、doctype與註解、冗餘屬性、class排序、svg、pre與textarea、未閉合標籤、內嵌script與style、解析錯誤2案、實體、布林屬性、引號、整頁3案、條件註解與iframe)
//T14取本套件examples之頁面, T15、T16取test/fixtures內之jsdoc頁面(含CRLF), 皆為真實之整頁HTML
let fdRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

let cases = {
    'T01-repo-test': `
    <html>
        <head></head>
        <body>abc</body>
    </html>
    `,
    'T02-doctype-comments': `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="zh-tw">
<!-- top comment -->
<head>
  <meta http-equiv="content-type" content="text/html; charset=UTF-8" />
  <!--[if lt IE 9]><script src="ie.js"></script><![endif]-->
  <title>  標題  測試  </title>
</head>
<body>
  <!-- body comment -->
  <p>中文\u{3000}全形空白 &nbsp; &amp; &lt;b&gt; 內容</p>
</body>
</html>`,
    'T03-redundant-attrs': `<html><head>
<script type="text/javascript" language="javascript">var a = 1;  var b = 2;</script>
<link rel="stylesheet" type="text/css" href="a.css">
<style type="text/css">
  body { color: red;  margin: 0px }
</style>
</head><body>
<form method="get" action="/x"><input type="text" name="a"><input type="checkbox" checked="checked" disabled="disabled"><button type="submit">ok</button></form>
<a href="#" target="_self" class="">link</a>
<img src="a.png" alt="" width="10" height="10">
<script type="module">import a from './a.js'; a()</script>
<script type="text/template"><div>  {{ a }}  </div></script>
<script type="application/ld+json">{ "a" : 1 }</script>
</body></html>`,
    'T04-sort-class': `<div class="b a c"><span class="c b a">x</span><span class="a c">y</span><p class="  c   a  ">z</p><i class="b">w</i></div>`,
    'T05-svg': `<html><body>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <!-- svg comment -->
  <defs><linearGradient id="g1"><stop offset="0%" stop-color="#fff"/><stop offset="100%" stop-color="#000"/></linearGradient></defs>
  <rect x="0" y="0" width="100" height="100" fill="url(#g1)" class="r  s"/>
  <text x="10" y="50" font-size="12">  中文  字  </text>
  <path d="M 10 10 L 20 20  L 30 10 Z" style="fill: none; stroke: black"/>
</svg>
</body></html>`,
    'T06-whitespace': `<div>
  <span>a</span>   <span>b</span>
  <pre>
    keep   this
       exact
  </pre>
  <textarea>
  keep
  </textarea>
  <p>  para   with    spaces  <b> bold </b> <i>it</i>  </p>
  <ul>
    <li>one</li>
    <li>two</li>
  </ul>
</div>`,
    'T07-unclosed': `<table><tr><td>1<td>2<tr><td>3<td>4</table><ul><li>a<li>b</ul><p>p1<p>p2<dl><dt>t<dd>d`,
    'T08-fragment-with-script-style': `<style>
 .a { color : #ff0000 ; background : url( "a.png" ) }
 /* css comment */
</style>
<script>
  // js comment
  function f( a , b ) { return a + b ; }
  /* block */
  console.log( f(1,2) )
</script>
<div onclick="  alert( 1 )  " style="color : red ; margin : 0">x</div>`,
    'T09-parse-error': `<div <span>bad</div> <a href="x>y</a>`,
    'T10-unclosed-attr': `<div class="a><p>text</p>`,
    'T11-entities-attrs': `<a href="a.html?x=1&amp;y=2" title="&quot;q&quot; &lt;t&gt;" data-x='a"b'>l&nbsp;ink &copy; &#x4e2d;&#25991;</a>`,
    'T12-boolean-attrs': `<input type=checkbox checked=checked><select><option selected="selected" value="1">1</option></select><video controls="controls" autoplay="autoplay"></video>`,
    'T13-svg-attr-quote': `<svg width='10' height="10"><circle cx=5 cy='5' r="4" fill=red></circle></svg>`,
    'T14-big-doc-example': fs.readFileSync(path.join(fdRoot, 'examples', 'ex-html-minify.html'), 'utf8'),
    'T15-big-jsdoc-index': fs.readFileSync(path.join(fdRoot, 'test', 'fixtures', 'jsdoc-index.html'), 'utf8'),
    'T16-big-jsdoc-mod': fs.readFileSync(path.join(fdRoot, 'test', 'fixtures', 'jsdoc-src.html'), 'utf8'),
    'T17-doctype-lower-html5': `<!doctype html><html lang=en><head><meta charset=utf-8><title>t</title></head><body><main><h1>Hi</h1></main></body></html>`,
    'T18-conditional-and-iframe': `<body><iframe src="a.html"></iframe><noscript><img src="x.gif"></noscript><br/><hr /><p>a<br>b</p></body>`,
}


export { cases }
