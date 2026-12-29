import path from 'path'
import assert from 'assert/strict'
import { createRequire } from 'module'
import { pathToFileURL } from 'url'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import wdhm from '../src/WDataHtmlMinify.mjs'
import { fdRoot } from './tools/runInCopy.mjs'


//規格來源: README〈選項〉與〈Breaking changes〉, src/WDataHtmlMinify.mjs之JSDoc, 規則帳本R-OPT O2～O6、O8、O9;
//跨套件規格〈輸入參數之檢測機制〉K3、K9、V4、V5、V6、V7、V9、V11、§11(安全相關opt給了而無效即拒絕)


//rej, 取reject之值(未reject則回null)
async function rej(p) {
    try {
        await p
    }
    catch (err) {
        return { err }
    }
    return null
}


//rejMsg, 取reject之Error訊息(未reject則回null)
async function rejMsg(p) {
    let r = await rej(p)
    if (r === null) {
        return null
    }
    assert.ok(r.err instanceof Error, 'reject value should be an Error')
    return r.err.message
}


//asBrowser, 於模擬之非Node環境(process.versions無node, wsemi getEnv之判準)同步呼叫f後即還原: 選項於呼叫當下檢測, 故其後之非同步段不需模擬
function asBrowser(f) {
    let d = Object.getOwnPropertyDescriptor(process, 'versions')
    Object.defineProperty(process, 'versions', { value: {}, configurable: true })
    try {
        return f()
    }
    finally {
        Object.defineProperty(process, 'versions', d)
    }
}


//getWarns, 以debug:true呼叫, 回傳{ out, msgs }
async function getWarns(h, opt) {
    getOptReader.resetWarned() //同一鍵每個行程只警告一次, 逐案重設
    let msgs = []
    let out = await wdhm(h, { ...opt, debug: true, funLog: (msg) => msgs.push(msg) })
    return { out, msgs }
}


//installed, 已安裝之html-minifier之選項定義
async function installed() {
    let fd = path.dirname(createRequire(path.join(fdRoot, 'src', 'WDataHtmlMinify.mjs')).resolve('html-minifier/package.json'))
    let d = await import(pathToFileURL(path.join(fd, 'src', 'lib', 'option-definitions.js')).href)
    let o = await import(pathToFileURL(path.join(fd, 'src', 'lib', 'options.js')).href)
    return { defs: d.optionDefinitions, extra: [...o.optionKeysExtra] }
}


let H = '<p class="b a" title="t"><!-- c --> x </p>'
let H_DEF = '<p class="a b" title="t">x</p>'


describe('opt之鍵名檢測', function() {

    let isMsgUnknown = (m) => typeof m === 'string' && m.startsWith('invalid opt: must only have keys ') && m.includes('collapseWhitespace')

    it('空內容亦先檢測opt: 未宣告或已移除之鍵給了即reject, 不因h為空而略過', async function() {
        //README〈選項〉: opt之檢測先於內容; 對'', 空白, 非字串, 未給四種內容皆同
        for (let h of ['', '   ', 123, undefined]) {
            assert.equal(await rejMsg(wdhm(h, { sortClassName: true })), 'invalid opt.sortClassName: removed, use opt.sortClassNames')
            assert.ok(isMsgUnknown(await rejMsg(wdhm(h, { noSuchOption: true }))), 'unknown key should be rejected')
            assert.equal(await rejMsg(wdhm(h, { maxInputLength: 'x' })), 'invalid opt.maxInputLength: must be a non-negative number')
            assert.equal(await rejMsg(asBrowser(() => wdhm(h, { minifyJS: true }))), 'invalid opt.minifyJS: must be false or a function in browser')
        }
    })

    it('四種空內容於opt有效時之結果', async function() {
        //README〈選項〉之空內容表: ''、非字串、未給皆resolve ''; 純空白照常交html-minifier壓縮(預設得'', 依選項可能留下空白)
        assert.equal(await wdhm(''), '')
        assert.equal(await wdhm(123), '')
        assert.equal(await wdhm(), '')
        assert.equal(await wdhm(' \n '), '')
        assert.equal(await wdhm(' \n ', { conservativeCollapse: true }), ' ')
        assert.equal(await rejMsg(wdhm('      ', { maxInputLength: 5 })), 'invalid h: must be at most opt.maxInputLength characters')
        assert.equal(await wdhm('', { maxInputLength: 5 }), '')
    })

    it('不可列舉之自有鍵同樣有效: 有效鍵生效, 已移除之鍵reject; 繼承之鍵不讀', async function() {
        //V4: 只讀opt之自有屬性(含不可列舉者, 不讀繼承鍵)
        let o1 = Object.defineProperty({}, 'sortClassNames', { value: false })
        assert.equal(await wdhm('<p class="b a">x</p>', o1), '<p class="b a">x</p>')
        let o2 = Object.defineProperty({}, 'html5', { value: true })
        assert.equal(await rejMsg(wdhm('<p>x</p>', o2)), 'invalid opt.html5: removed')
    })

    it('未宣告之鍵依鍵名拒絕, 不讀其值: 存取器不被呼叫, 值為undefined或讀取拋錯者亦拒', async function() {
        //V7: 白名單外之鍵給了即拒; 判定只看鍵是否存在
        let n = 0
        let o1 = {
            get abc() {
                n++
                return 1
            }
        }
        assert.ok(isMsgUnknown(await rejMsg(wdhm('<p>x</p>', o1))), 'unknown key should be rejected')
        assert.equal(n, 0)
        let o2 = {
            get abc() {
                throw new Error('getter')
            }
        }
        assert.ok(isMsgUnknown(await rejMsg(wdhm('<p>x</p>', o2))), 'unknown key with a throwing getter should be rejected')
        assert.ok(isMsgUnknown(await rejMsg(wdhm('<p>x</p>', { abc: undefined }))), 'unknown key with undefined should be rejected')
    })

    it('已移除之鍵讀取拋錯者亦reject', async function() {
        //V6: 已移除之鍵給了即無效; 讀取拋錯不等於未給
        let o = {
            get html5() {
                throw new Error('getter')
            }
        }
        assert.equal(await rejMsg(wdhm('<p>x</p>', o)), 'invalid opt.html5: removed')
    })

    for (let [name, k] of [
        ['換行', 'a\r\nFAKE'],
        ['控制字元', 'a\u{1b}[31m\u{0}'],
        ['零寬與方向控制字元', 'a\u{200b}\u{202e}b'],
        ['超長', 'q'.repeat(5000)],
    ]) {
        it(`鍵名含${name}時, 訊息不含該鍵名與控制字元且長度有上限`, async function() {
            //K9: 訊息不回顯輸入; 訊息只列有效之選項名
            let m = await rejMsg(wdhm('<p>x</p>', { [k]: 1 }))
            assert.equal(m, await rejMsg(wdhm('<p>x</p>', { zzz: 1 }))) //與一般之未宣告鍵同一則固定訊息
            assert.ok(isMsgUnknown(m), 'should be the fixed message')
            assert.ok(m.length <= 1100, `message should be bounded, got ${m.length}`)
            assert.ok(/^[\u{20}-\u{7e}]*$/u.test(m), 'message should only contain printable ASCII')
        })
    }

    it('debug與funLog為本套件支援之鍵, 晚於全部選項讀取且各讀一次, debug非true時不讀funLog', async function() {
        //V11: opt.debug、opt.funLog晚於全部業務鍵讀取, 且只讀一次
        let seq = []
        let mk = (debug) => {
            let o = {}
            for (let [k, v] of [['debug', debug], ['funLog', () => {}], ['useShortDoctype', true], ['cacheCSS', 500], ['preset', 'conservative'], ['log', () => {}]]) {
                Object.defineProperty(o, k, {
                    enumerable: true,
                    get() {
                        seq.push(k)
                        return v
                    }
                })
            }
            return o
        }
        assert.equal(await wdhm('<p>x</p>', mk(true)), '<p>x</p>')
        assert.deepEqual(seq.slice(-2), ['debug', 'funLog'])
        assert.deepEqual([...seq].sort(), ['cacheCSS', 'debug', 'funLog', 'log', 'preset', 'useShortDoctype'])
        seq = []
        assert.equal(await wdhm('<p>x</p>', mk('true')), '<p>x</p>')
        assert.equal(seq[seq.length - 1], 'debug')
        assert.equal(seq.includes('funLog'), false)
    })

})


describe('opt之值檢測(K3: 型別不符視為未給而用預設)', function() {

    it('全部布林選項: 非布林之值視為未給, 結果與未給相同(不反轉意義)', async function() {
        //B1布林: 只收true、false; 'false'不得變為真, 0不得關閉預設為真之選項; strictCustomFragments為安全相關之選項, 另案
        let { defs } = await installed()
        let ks = Object.keys(defs).filter((k) => ['boolean', 'invertedBoolean'].includes(defs[k].type) && k !== 'strictCustomFragments')
        assert.ok(ks.length >= 30, `too few boolean options: ${ks.length}`)
        //各選項之真與假至少有一者會改變此輸入之輸出者才有鑑別力, 計數以防輸入退化
        let h = '<!DOCTYPE html PUBLIC "x"><html><body><P CLASS="b a" title=" t  t " id=""><!-- c --> x &nbsp; &copy; <b> y </b>\n <i> z </i> </P><script type="text/javascript">a()</script><script>b()</script><style>a{}</style><style>b{}</style><script type="application/ld+json">{ "a": 1 }</script><input type="text" disabled="disabled"/><svg><path d="M0"></path></svg><div></div><ul><li>q</ul><a href="x" class="z">w</a></body></html>'
        let def = await wdhm(h)
        let nDiff = 0
        for (let k of ks) {
            let bT = await wdhm(h, { [k]: true })
            let bF = await wdhm(h, { [k]: false })
            if (bT !== bF) {
                nDiff++
            }
            for (let v of ['false', 'true', 0, 1, '', 'y', {}, [], NaN]) {
                assert.equal(await wdhm(h, { [k]: v }), def, `opt.${k}=${JSON.stringify(v)} should be treated as not given`)
            }
        }
        assert.ok(nDiff >= 20, `the input should tell true from false for most options, got ${nDiff}`)
    })

    it('外審所舉之兩例: removeAttributeQuotes:\'false\'不移除引號, removeComments:0不保留註解', async function() {
        assert.equal(await wdhm(H, { removeAttributeQuotes: 'false' }), H_DEF)
        assert.equal(await wdhm(H, { removeComments: 0 }), H_DEF)
        //布林照常
        assert.equal(await wdhm(H, { removeAttributeQuotes: true }), '<p class="a b" title=t>x</p>')
        assert.equal(await wdhm(H, { removeComments: false }), '<p class="a b" title="t"><!-- c --> x</p>')
    })

    it('可收函數之布林選項: 函數生效, 其他非布林視為未給', async function() {
        //README〈選項〉: removeEmptyAttributes、sortAttributes、sortClassNames收布林或函數
        let h = '<p class="b a" id="" lang="">x</p>'
        assert.equal(await wdhm(h, { sortClassNames: (v) => v.toUpperCase() }), '<p class="B A" id="" lang="">x</p>')
        assert.equal(await wdhm(h, { sortAttributes: (tag, attrs) => attrs.reverse() }), '<p lang="" id="" class="a b">x</p>')
        assert.equal(await wdhm(h, { removeEmptyAttributes: (name) => name === 'id' }), '<p class="a b" lang="">x</p>')
        for (let k of ['sortClassNames', 'sortAttributes', 'removeEmptyAttributes']) {
            for (let v of ['false', 0, 1, {}]) {
                assert.equal(await wdhm(h, { [k]: v }), '<p class="a b" id="" lang="">x</p>', `opt.${k}`)
            }
        }
    })

    it('陣列類選項: 非陣列視為未給而保留預設(不變成空清單)', async function() {
        //README〈選項〉: ignoreCustomComments等給了而非陣列者視為未給
        let h = '<!--[if IE]>a<![endif]--><!--k--><% a  b %><p>x</p>'
        let def = '<!--[if IE]>a<![endif]--><% a  b %><p>x</p>'
        assert.equal(await wdhm(h), def)
        for (let v of ['x', 1, true, false, {}, /k/, () => {}]) {
            assert.equal(await wdhm(h, { ignoreCustomComments: v }), def)
            assert.equal(await wdhm(h, { ignoreCustomFragments: v }), def)
        }
        assert.equal(await wdhm(h, { ignoreCustomComments: [/^k/] }), '<!--k--><% a  b %><p>x</p>')
        assert.equal(await wdhm(h, { ignoreCustomComments: [] }), '<% a  b %><p>x</p>')
        //元素為字串之正規式(html-minifier所收之寫法)照常
        assert.equal(await wdhm(h, { ignoreCustomComments: ['/^K/i'] }), '<!--k--><% a  b %><p>x</p>')
        //customEventAttributes之預設為on開頭之事件屬性
        let he = '<p onclick="a( 1 )">x</p>'
        let fn = (s) => s.replace(/ /g, '')
        assert.equal(await wdhm(he, { minifyJS: fn, customEventAttributes: false }), '<p onclick="a(1)">x</p>')
        assert.equal(await wdhm(he, { minifyJS: fn, customEventAttributes: [] }), '<p onclick="a( 1 )">x</p>')
        //customAttrAssign、customAttrSurround
        assert.equal(await wdhm('<p a?="1">x</p>', { customAttrAssign: [/\?=/] }), '<p a?="1">x</p>')
        assert.equal(await wdhm('<input {{#if v}}checked="checked"{{/if}}>', { customAttrSurround: [[/\{\{#if\s+\w+\}\}/, /\{\{\/if\}\}/]] }), '<input {{#if v}}checked="checked"{{/if}}>')
        assert.equal(await wdhm(H, { customAttrAssign: 'x', customAttrSurround: 'x' }), H_DEF)
        //字串陣列
        let hs = '<script type="text/x-t"><p>  y  </p></script>'
        assert.equal(await wdhm(hs, { processScripts: ['text/x-t'] }), '<script type="text/x-t"><p>y</p></script>')
        assert.equal(await wdhm(hs, { processScripts: 'text/x-t' }), hs)
        assert.equal(await wdhm('<b></b><i></i>', { removeEmptyElements: true, removeEmptyElementsExcept: ['b'] }), '<b></b>')
        assert.equal(await wdhm('<b></b><i></i>', { removeEmptyElements: true, removeEmptyElementsExcept: 'b' }), '')
    })

    it('inlineCustomElements收陣列、Set與類陣列物件, 其他視為未給', async function() {
        //README〈選項〉: html-minifier之型別為ArrayLike<string>
        let h = '<div>a <x-a> b </x-a> c</div>'
        let on = '<div>a <x-a>b </x-a>c</div>'
        let off = '<div>a<x-a>b</x-a>c</div>'
        for (let v of [['x-a'], new Set(['x-a']), { 0: 'x-a', length: 1 }]) {
            assert.equal(await wdhm(h, { inlineCustomElements: v }), on)
        }
        for (let v of ['x-a', 5, true, () => {}, {}, { length: -1 }, { length: '1', 0: 'x-a' }]) {
            assert.deepEqual(await getWarns(h, { inlineCustomElements: v }), { out: off, msgs: ['[w-data-html-minify] invalid opt.inlineCustomElements: must be an array or an array-like object, using the default'] })
        }
        for (let v of [[], new Set(), { length: 0 }]) {
            assert.deepEqual(await getWarns(h, { inlineCustomElements: v }), { out: off, msgs: [] })
        }
    })

    it('數值選項: 數字與數字字串有效, 其餘與負數視為未給', async function() {
        //N2有效數字: maxLineLength、cacheCSS、cacheJS、cacheSVG
        let h = '<p class="a" title="t">x</p>'
        let s = '<p\nclass="a"\ntitle="t"\n>x</p>'
        assert.equal(await wdhm(h, { maxLineLength: 10 }), s)
        assert.equal(await wdhm(h, { maxLineLength: ' 10 ' }), s)
        assert.equal(await wdhm(h, { maxLineLength: '0' }), h) //同0, 為不限; 字串須轉為數值, 否則'0'為真值
        for (let v of ['x', -1, NaN, true, {}, 0]) {
            assert.equal(await wdhm(h, { maxLineLength: v }), h)
        }
        for (let k of ['cacheCSS', 'cacheJS', 'cacheSVG', 'maxLineLength']) {
            for (let v of ['x', -1, true]) {
                let r = await getWarns(h, { [k]: v })
                assert.deepEqual(r, { out: h, msgs: [`[w-data-html-minify] invalid opt.${k}: must be a non-negative number, using the default`] })
            }
            assert.deepEqual((await getWarns(h, { [k]: '100' })).msgs, [])
            assert.deepEqual((await getWarns(h, { [k]: 0 })).msgs, [])
        }
    })

    it('maxInputLength為安全相關之選項: 給了而無效即reject, 不靜默變成不限長度', async function() {
        //§11: 安全相關opt給了而無效即拒絕(fail-closed)
        for (let v of ['x', '', -1, NaN, true, false, {}, [5]]) {
            assert.equal(await rejMsg(wdhm('<p>x</p>', { maxInputLength: v })), 'invalid opt.maxInputLength: must be a non-negative number', `maxInputLength=${String(v)}`)
        }
        let o = {
            get maxInputLength() {
                throw new Error('getter')
            }
        }
        assert.equal(await rejMsg(wdhm('<p>x</p>', o)), 'invalid opt.maxInputLength: must be a non-negative number')
        //有效: 數字、數字字串; 0與Infinity為不限; undefined、null為未給
        let m = 'invalid h: must be at most opt.maxInputLength characters'
        assert.equal(await rejMsg(wdhm('<p>x</p>', { maxInputLength: 7 })), m)
        assert.equal(await rejMsg(wdhm('<p>x</p>', { maxInputLength: '7' })), m)
        for (let v of [8, '8', 0, '0', Infinity, undefined, null]) {
            assert.equal(await wdhm('<p>x</p>', { maxInputLength: v }), '<p>x</p>')
        }
    })

    it('strictCustomFragments為安全相關之選項: 給了而非布林即reject, 不靜默變成只警告', async function() {
        //§11: 安全相關opt給了而無效即拒絕(fail-closed)
        let h = '<p>x</p>'
        for (let v of ['false', 'true', 0, 1, '', {}, [], NaN]) {
            assert.equal(await rejMsg(wdhm(h, { strictCustomFragments: v })), 'invalid opt.strictCustomFragments: must be a boolean', `strictCustomFragments=${String(v)}`)
        }
        let o = {
            get strictCustomFragments() {
                throw new Error('getter')
            }
        }
        assert.equal(await rejMsg(wdhm(h, o)), 'invalid opt.strictCustomFragments: must be a boolean')
        for (let v of [true, false, undefined, null]) {
            assert.equal(await wdhm(h, { strictCustomFragments: v }), h)
        }
        //true確實交給html-minifier: 量詞巢狀之樣式, true時拒絕, 未給時照常
        let r = [/<%(?: |x)+%>|<%(?:[a-z ]+)+%>/]
        assert.equal(await rejMsg(wdhm('<p><% x %></p>', { strictCustomFragments: true, ignoreCustomFragments: r })), 'can not minify h')
        assert.equal(await wdhm('<p><% x %></p>', { ignoreCustomFragments: r }), '<p><% x %></p>')
    })

    it('maxInputLength以UTF-16碼元計: 1個emoji為2', async function() {
        //README〈選項〉: 長度同String.length
        let h = '\u{1F600}'.repeat(3)
        assert.equal(await wdhm(h, { maxInputLength: 6 }), h)
        assert.equal(await rejMsg(wdhm(h, { maxInputLength: 5 })), 'invalid h: must be at most opt.maxInputLength characters')
    })

    it('quoteCharacter只收單引號與雙引號, 其他視為未給(自動選用)', async function() {
        let h = '<p title="a" id=\'c\'>x</p>'
        assert.equal(await wdhm(h, { quoteCharacter: '\'' }), '<p title=\'a\' id=\'c\'>x</p>')
        assert.equal(await wdhm(h, { quoteCharacter: '"' }), '<p title="a" id="c">x</p>')
        let def = await wdhm(h)
        assert.notEqual(def, '<p title="a" id="c">x</p>')
        for (let v of ['x', '', 1, true]) {
            assert.equal(await wdhm(h, { quoteCharacter: v }), def)
        }
    })

    it('壓縮器選項minifyJS、minifyCSS、minifySVG、minifyURLs、removeUnusedCSS: 種類不符視為未給', async function() {
        //README〈選項〉: 前三者收布林、物件或函數; minifyURLs另收網址字串; removeUnusedCSS收布林或物件
        let h = '<script>var a = 1;  var b = 2;</script><style>.u { color : red }</style><svg><rect x="1" y="1" width="2" height="2"></rect></svg><a href="http://a.b/c">x</a>'
        assert.equal(await wdhm(h), h)
        for (let k of ['minifyJS', 'minifyCSS', 'minifySVG']) {
            for (let v of [1, 'x', [], 0, '']) {
                assert.equal(await wdhm(h, { [k]: v }), h, `opt.${k}=${JSON.stringify(v)}`)
            }
            assert.notEqual(await wdhm(h, { [k]: {} }), h, `opt.${k}={}`)
            assert.notEqual(await wdhm(h, { [k]: true }), h, `opt.${k}=true`)
        }
        let hu = h.replace('http://a.b/c', '/c')
        assert.equal(await wdhm(h, { minifyURLs: 'http://a.b/' }), hu)
        assert.equal(await wdhm(h, { minifyURLs: { site: 'http://a.b/' } }), hu)
        assert.equal(await wdhm(h, { minifyURLs: () => 'z' }), h.replace('http://a.b/c', 'z'))
        for (let v of [1, []]) {
            assert.deepEqual((await getWarns(h, { minifyURLs: v })).msgs, ['[w-data-html-minify] invalid opt.minifyURLs: must be a boolean, a string, an object or a function, using the default'])
        }
        for (let v of [true, false]) {
            assert.deepEqual((await getWarns(h, { minifyURLs: v })).msgs, [])
        }
        let hc = '<style>.u{color:red}.v{color:red}</style><p class="v">x</p>'
        assert.equal(await wdhm(hc, { minifyCSS: true, removeUnusedCSS: true }), '<style>.v{color:red}</style><p class="v">x</p>')
        assert.equal(await wdhm(hc, { minifyCSS: true, removeUnusedCSS: {} }), '<style>.v{color:red}</style><p class="v">x</p>')
        assert.equal(await wdhm(hc, { minifyCSS: true, removeUnusedCSS: { safelist: [/^u$/] } }), '<style>.u,.v{color:red}</style><p class="v">x</p>')
        for (let v of [1, 'x', () => {}]) {
            assert.equal(await wdhm(hc, { minifyCSS: true, removeUnusedCSS: v }), '<style>.u,.v{color:red}</style><p class="v">x</p>')
        }
    })

    it('回呼類選項log、canMinifyJS、canMinifyCSS、canMinifySVG: 非函數視為未給, 函數生效', async function() {
        let h = '<script>var a = 1;  var b = 2;</script>'
        let on = '<script>var a=1,b=2</script>'
        assert.equal(await wdhm(h, { minifyJS: true, canMinifyJS: () => false }), h)
        assert.equal(await wdhm(h, { minifyJS: true, canMinifyJS: false }), on)
        for (let k of ['log', 'canMinifyJS', 'canMinifyCSS', 'canMinifySVG']) {
            let r = await getWarns(H, { [k]: 'x' })
            assert.deepEqual(r, { out: H_DEF, msgs: [`[w-data-html-minify] invalid opt.${k}: must be a function, using the default`] })
        }
        let logs = []
        await wdhm(H, { log: (m) => logs.push(m) })
        assert.ok(logs.some((m) => String(m).startsWith('minified in')), 'log should be called by html-minifier')
    })

    it('html-minifier自行拋錯之值維持其結果: reject \'can not minify h\'', async function() {
        //README〈選項〉: customAttrCollapse、canCollapseWhitespace、canTrimWhitespace、preset之值與陣列之元素由html-minifier檢
        for (let o of [{ customAttrCollapse: 1 }, { customAttrSurround: [1] }, { ignoreCustomComments: [1] }, { ignoreCustomFragments: [1] }, { inlineCustomElements: [1] }, { canCollapseWhitespace: 'x' }, { canCollapseWhitespace: false }, { canTrimWhitespace: false }, { preset: 1 }]) {
            assert.equal(await rejMsg(wdhm(H, o)), 'can not minify h', Object.keys(o)[0])
        }
        assert.equal(await wdhm('<p class="a" ng-class="a\n b">x</p>', { customAttrCollapse: /ng-class/ }), '<p class="a" ng-class="ab">x</p>') //html-minifier去掉該屬性值之換行與其後之空白
        assert.equal(await wdhm('<b> a </b>', { canTrimWhitespace: () => false, canCollapseWhitespace: () => false }), '<b> a </b>')
    })

    it('debug為true時就型別不符之鍵各輸出一則固定訊息至funLog(不含傳入之值), 未給funLog則console.warn, debug非true時不輸出', async function() {
        //K3、K9: 格式'[套件] invalid opt.<鍵>: must be <種類>, using default <預設>'
        let r = await getWarns(H, { removeComments: 'SECRET', removeAttributeQuotes: 0, decodeEntities: 1, sortClassNames: 'SECRET', ignoreCustomComments: 'SECRET', processScripts: 'SECRET', inlineCustomElements: 5, quoteCharacter: 'SECRET', minifyJS: 5, removeUnusedCSS: 'SECRET' })
        assert.equal(r.out, H_DEF)
        assert.deepEqual(r.msgs.sort(), [
            '[w-data-html-minify] invalid opt.decodeEntities: must be a boolean, using the default',
            '[w-data-html-minify] invalid opt.ignoreCustomComments: must be an array, using the default',
            '[w-data-html-minify] invalid opt.inlineCustomElements: must be an array or an array-like object, using the default',
            '[w-data-html-minify] invalid opt.minifyJS: must be a boolean, an object or a function, using the default',
            '[w-data-html-minify] invalid opt.processScripts: must be an array, using the default',
            '[w-data-html-minify] invalid opt.quoteCharacter: must be a single or double quote character, using the default',
            '[w-data-html-minify] invalid opt.removeAttributeQuotes: must be a boolean, using default false',
            '[w-data-html-minify] invalid opt.removeComments: must be a boolean, using default true',
            '[w-data-html-minify] invalid opt.removeUnusedCSS: must be a boolean or an object, using the default',
            '[w-data-html-minify] invalid opt.sortClassNames: must be a boolean or a function, using default true',
        ])
        //未給funLog、debug非true
        let msgs = []
        let ori = console.warn
        console.warn = (m) => msgs.push(m)
        try {
            getOptReader.resetWarned()
            await wdhm(H, { removeComments: 1, debug: true })
            assert.deepEqual(msgs, ['[w-data-html-minify] invalid opt.removeComments: must be a boolean, using default true'])
            msgs.length = 0
            getOptReader.resetWarned()
            for (let debug of [false, 'true', 1, undefined]) {
                await wdhm(H, { removeComments: 1, debug, funLog: (m) => msgs.push(m) })
            }
            await wdhm(H, { removeComments: false, debug: true, funLog: (m) => msgs.push(m) })
            assert.deepEqual(msgs, [])
        }
        finally {
            console.warn = ori
        }
    })

    it('本套件之預設優先於preset之內容', async function() {
        //README〈選項〉: comprehensive之removeAttributeQuotes、removeRedundantAttributes為true, 本套件預設為false; 呼叫端另給者優先於兩者
        let h = '<form method="get"><p title="t"> x </p></form>'
        let off = { minifyJS: false, minifyCSS: false, minifySVG: false, removeOptionalTags: false }
        assert.equal(await wdhm(h, { preset: 'comprehensive', ...off }), '<form method="get"><p title="t">x</p></form>')
        assert.equal(await wdhm(h, { preset: 'comprehensive', ...off, removeRedundantAttributes: true, removeAttributeQuotes: true }), '<form><p title=t>x</p></form>')
    })

    it('html-minifier之選項定義與本套件之種類表一致: 每一有效選項之布林值與否皆依其宣告', async function() {
        //升html-minifier時, 新增或改型別之選項須同步本套件之種類表
        let { defs, extra } = await installed()
        let desc = {
            boolean: /^must be a boolean( or a function)?, /,
            invertedBoolean: /^must be a boolean, /,
            int: /^must be a non-negative number, /,
            regexpArray: /^must be an array, /,
            jsonArray: /^must be an array( or an array-like object)?, /,
            jsonObject: /^must be a boolean, an object or a function, |^must be a boolean or an object, /,
            json: /^must be a boolean, a string, an object or a function, /,
            string: /^must be a single or double quote character, /,
        }
        let n = 0
        for (let k of Object.keys(defs)) {
            if (defs[k].type === 'regexp') { //customAttrCollapse, 由html-minifier檢
                continue
            }
            if (['maxInputLength', 'strictCustomFragments'].includes(k)) { //無效即reject, 另案驗
                continue
            }
            let { msgs } = await getWarns('x', { [k]: Symbol('v') })
            let pre = `[w-data-html-minify] invalid opt.${k}: `
            assert.equal(msgs.length, 1, `opt.${k} should be checked`)
            assert.ok(msgs[0].startsWith(pre) && desc[defs[k].type].test(msgs[0].slice(pre.length)), `opt.${k}: ${msgs[0]}`)
            n++
        }
        assert.equal(n, Object.keys(defs).length - 3)
        assert.deepEqual([...extra].sort(), ['canCollapseWhitespace', 'canMinifyCSS', 'canMinifyJS', 'canMinifySVG', 'canTrimWhitespace', 'log', 'preset'])
    })

})


describe('opt於呼叫當下取快照', function() {

    //每案之內容各異, 避開html-minifier以內容與設定為鍵之快取
    let no = 0
    let hjs = () => {
        no++
        return [`<script>function f${no}(a) { console.log(a); return a }</script>`, `<script>function f${no}(a){return console.log(a),a}</script>`, `<script>function f${no}(a){return a}</script>`]
    }

    let cases = {
        '改值': [{ drop_console: false }, (o) => {
            o.drop_console = true
        }, 1],
        '刪鍵': [{ drop_console: true }, (o) => {
            delete o.drop_console
        }, 2],
        '補鍵': [{}, (o) => {
            o.drop_console = true
        }, 1],
    }
    for (let [name, [compress, change, iOut]] of Object.entries(cases)) {
        it(`呼叫後對內層物件${name}, 不影響進行中之壓縮, 亦不影響其後以原設定之呼叫`, async function() {
            //README〈選項〉: 選項於呼叫當下取快照, 其後之改動不影響該次與其後之結果
            let hs = hjs()
            let o = { compress: { ...compress }, mangle: false }
            let p = wdhm(hs[0], { minifyJS: o })
            change(o.compress)
            assert.equal(await p, hs[iOut])
            assert.equal(await wdhm(hs[0], { minifyJS: { compress: { ...compress }, mangle: false } }), hs[iOut])
        })
    }

    it('呼叫後改動minifyCSS之物件與字串陣列、正規式陣列, 不影響進行中之壓縮', async function() {
        let o = { minify: false }
        let p = wdhm('<style>.s1 { color : red }</style>', { minifyCSS: o })
        o.minify = true
        assert.equal(await p, '<style>.s1 {\n  color: red;\n}</style>')
        let hs = '<script>a()</script><p>  x  </p><script type="text/x-t"><p>  y  </p></script><!--k--><b></b>'
        let arr = ['text/x-t']
        let arr2 = [/^k/]
        let arr3 = ['b']
        p = wdhm(hs, { minifyJS: async (s) => s, processScripts: arr, ignoreCustomComments: arr2, removeEmptyElements: true, removeEmptyElementsExcept: arr3 })
        arr.length = 0
        arr2.length = 0
        arr3.length = 0
        assert.equal(await p, '<script>a()</script><p>x</p><script type="text/x-t"><p>y</p></script><!--k--><b></b>')
    })

    it('函數與正規式陣列之元素保留參照(不複製)', async function() {
        //裁定: 函數與正規式保留參照; 以不可列舉之自有test記錄被呼叫者即為原物件(可列舉者會隨複本帶過去, 分不出)
        let n = 0
        let re = /^k/
        Object.defineProperty(re, 'test', {
            value: (s) => {
                n++
                return s === 'k'
            }
        })
        assert.equal(await wdhm('<!--k--><!--j-->x', { ignoreCustomComments: [re] }), '<!--k-->x')
        assert.ok(n > 0, 'the given regular expression should be used as is')
        //customAttrSurround之內層陣列
        let pair = [/\{\{#if\s+\w+\}\}/, /\{\{\/if\}\}/]
        let h = '<input {{#if v}}checked="checked"{{/if}}>'
        let p = wdhm(h, { customAttrSurround: [pair] })
        pair.length = 0
        assert.equal(await p, h)
        //函數: 以this與引數呼叫原函數
        let args = null
        let fn = function(...a) {
            args = { self: this, a }
            return 'Z'
        }
        assert.equal(await wdhm('<script>a()</script>', { minifyJS: fn }), '<script>Z</script>')
        assert.equal(args.a[0], 'a()')
        assert.ok(args.a.length >= 1 && args.self !== undefined, 'the callback should receive html-minifier\'s arguments')
    })

    it('不改寫呼叫端之內層物件(terser之nameCache不寫回)', async function() {
        //V9: 不改寫呼叫端之opt; README〈Breaking changes〉
        let nameCache = {}
        assert.ok((await wdhm('<script>function longName(aaa) { return aaa } window.q = longName</script>', { minifyJS: { toplevel: true, nameCache } })).startsWith('<script>window.q='), 'should be minified')
        assert.deepEqual(nameCache, {})
    })

    it('內層物件讀取拋錯者視為未給', async function() {
        //V5、V11: 讀取拋錯即視為未給
        let o = {
            get compress() {
                throw new Error('getter')
            }
        }
        let h = '<script>var a = 1;  var b = 2;</script>'
        let r = await getWarns(h, { minifyJS: o })
        assert.deepEqual(r, { out: h, msgs: ['[w-data-html-minify] invalid opt.minifyJS: must be a boolean, an object or a function, using the default'] })
    })

})


describe('使用端回呼所拋之錯誤原樣往外拋', function() {

    //同html-minifier之錯誤訊息格式者最易被誤判; 分辨依錯誤之來源而非字樣
    let msgs = ['Parse error at line 9, column 7:\nabc', 'Input length (1) exceeds maximum allowed length (0)', 'boom']
    let h = '<p class="b a" id="">x</p><script>a()</script><style>a{}</style><svg><g></g></svg><a href="http://a.b/">y</a>'
    let nat = { continueOnMinifyError: false }
    let sites = {
        minifyJS: nat,
        minifyCSS: nat,
        minifySVG: nat,
        minifyURLs: nat,
        canMinifyJS: { ...nat, minifyJS: true },
        canMinifyCSS: { ...nat, minifyCSS: true },
        canMinifySVG: { ...nat, minifySVG: true },
        removeEmptyAttributes: {},
        sortAttributes: {},
        sortClassNames: {},
        canCollapseWhitespace: {},
        canTrimWhitespace: {},
        log: {},
    }
    for (let [k, base] of Object.entries(sites)) {
        it(`opt.${k}所拋者`, async function() {
            for (let msg of msgs) {
                let e = new Error(msg)
                let r = await rej(wdhm(h, {
                    ...base,
                    [k]: () => {
                        throw e
                    }
                }))
                assert.ok(r !== null && r.err === e, `the error thrown by opt.${k} should be passed on as is`)
            }
        })
    }

    it('回呼回傳之Promise被reject者, 及非Error之值, 皆原樣往外拋', async function() {
        for (let k of ['minifyJS', 'minifyCSS', 'minifySVG', 'minifyURLs']) {
            for (let e of [new Error(msgs[0]), 'text', undefined]) {
                let r = await rej(wdhm(h, {
                    ...nat,
                    [k]: async () => {
                        throw e
                    }
                }))
                assert.ok(r !== null && r.err === e, `the rejection of opt.${k} should be passed on as is`)
            }
        }
        //非原生之thenable
        let e = new Error(msgs[0])
        let r = await rej(wdhm(h, { ...nat, minifyJS: () => ({ then: (ok, ng) => ng(e) }) }))
        assert.ok(r !== null && r.err === e, 'the rejection of a thenable should be passed on as is')
        assert.equal(await wdhm('<script>a()</script>', { minifyJS: () => ({ then: (ok) => ok('Z') }) }), '<script>Z</script>')
        assert.equal(await wdhm('<script>a()</script>', { minifyJS: async () => 'Z' }), '<script>Z</script>')
    })

    it('回呼之錯誤已由html-minifier略過者(canMinifyJS, continueOnMinifyError預設true), 不影響其後解析錯誤之訊息', async function() {
        let n = 0
        let opt = {
            minifyJS: true,
            canMinifyJS: () => {
                n++
                throw new Error('boom')
            }
        }
        assert.equal(await wdhm('<script>a( 1 )</script>', opt), '<script>a( 1 )</script>')
        assert.equal(n, 1)
        assert.equal(await rejMsg(wdhm('<script>a()</script>\n<div <span>x</div>', opt)), 'invalid h: must be parsable HTML (line 2, column 1)')
    })

    it('壓縮器自己之錯誤維持固定訊息', async function() {
        //V20: 不轉出html-minifier、terser之原訊息
        assert.equal(await rejMsg(wdhm('<script>var = SECRET</script>', { minifyJS: true, continueOnMinifyError: false })), 'can not minify h')
        assert.equal(await rejMsg(wdhm('<script>a()</script>', { minifyJS: { engine: 'nope' } })), 'can not minify h')
    })

})


describe('瀏覽器下之preset(模擬非Node環境)', function() {

    let msg = 'invalid opt.preset: must not enable minifyJS, minifyCSS or minifySVG in browser'

    it('preset會啟用minifyJS、minifyCSS、minifySVG任一者即reject, 不會啟用者照常', async function() {
        //README〈選項〉: 使用端明確要求者不得靜默不做
        assert.equal(await rejMsg(asBrowser(() => wdhm('<p>x</p>', { preset: 'comprehensive' }))), msg)
        assert.equal(await rejMsg(asBrowser(() => wdhm('<p>x</p>', { preset: 'Comprehensive' }))), msg) //html-minifier不分大小寫
        assert.equal(await asBrowser(() => wdhm('<p> x </p>', { preset: 'conservative' })), '<p> x </p>')
        //不存在之名稱同未給, 由html-minifier以log告知
        assert.equal(await asBrowser(() => wdhm('<p> x </p>', { preset: 'nope', log: () => {} })), '<p>x</p>')
        //非字串之preset由html-minifier拋錯, 同Node
        assert.equal(await rejMsg(asBrowser(() => wdhm('<p>x</p>', { preset: 1 }))), 'can not minify h')
        //Node下照常
        assert.equal(await wdhm('<script>var a = 1;  var b = 2;</script>', { preset: 'comprehensive' }), '<script>var a=1,b=2</script>')
    })

    it('三鍵皆明給假值或函數時preset不受限, 缺一即reject', async function() {
        let f = () => 'Z'
        let h = '<script>a()</script>'
        assert.equal(await asBrowser(() => wdhm(h, { preset: 'comprehensive', minifyJS: false, minifyCSS: false, minifySVG: false })), h)
        assert.equal(await asBrowser(() => wdhm(h, { preset: 'comprehensive', minifyJS: f, minifyCSS: f, minifySVG: f })), '<script>Z</script>')
        for (let k of ['minifyJS', 'minifyCSS', 'minifySVG']) {
            let o = { preset: 'comprehensive', minifyJS: false, minifyCSS: false, minifySVG: false }
            delete o[k]
            assert.equal(await rejMsg(asBrowser(() => wdhm(h, o))), msg)
        }
        //明給真值者之訊息指向該鍵
        assert.equal(await rejMsg(asBrowser(() => wdhm(h, { preset: 'comprehensive', minifyCSS: true }))), 'invalid opt.minifyCSS: must be false or a function in browser')
    })

    it('minifyJS、minifyCSS、minifySVG給真值(非函數)即reject, 假值與函數照常', async function() {
        for (let k of ['minifyJS', 'minifyCSS', 'minifySVG']) {
            for (let v of [true, {}, 'x', 1]) {
                assert.equal(await rejMsg(asBrowser(() => wdhm('<p>x</p>', { [k]: v }))), `invalid opt.${k}: must be false or a function in browser`)
            }
            for (let v of [false, 0, '', null, undefined, () => 'Z']) {
                assert.equal(await asBrowser(() => wdhm('<p>x</p>', { [k]: v })), '<p>x</p>')
            }
        }
    })

})
