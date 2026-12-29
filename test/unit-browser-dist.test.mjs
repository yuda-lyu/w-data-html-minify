import path from 'path'
import assert from 'assert'
import wpw from 'w-playwright'
import wdhm from '../src/WDataHtmlMinify.mjs'
import { cases } from './tools/htmlCases.mjs'
import { mkCopy, rmCopy, runNode } from './tools/runInCopy.mjs'


//規格來源: 本套件定位「前後端皆可用」; README〈1.0.79 之升級說明〉: Node與瀏覽器共用同一份html-minifier核心(單一程式碼路徑), 瀏覽器不注入全域require、html-minifier;
//JSDoc: 瀏覽器下minifyJS、minifyCSS、minifySVG只收假值或函數, 其他真值reject 'invalid opt.<鍵>: must be false or a function in browser'(裁定5甲); preset會啟用三者之一而該鍵未另給者reject
//測試方式: 以副本執行toolg/gDistRollup.mjs產dist(跨套件規格〈自有套件之發布與建置腳本〉規則4), 於w-playwright之headless shell一次啟動、逐案開新分頁載入該dist
//瀏覽器之取得: before內ensureChromium(未安裝時安裝一次, 時限依w-playwright之LAUNCH_HOOK_TIMEOUT_MS), 其後以autoInstall預設關啟動; 取不到即失敗, 不略過
describe('瀏覽器(headless shell)執行toolg/gDistRollup.mjs之產物', function() {

    let name = 'toolg-rollup-browser'
    let fpJs = ''
    let browser = null

    before(async function() {
        this.timeout(wpw.LAUNCH_HOOK_TIMEOUT_MS + 180000)
        let fdCopy = mkCopy(name, ['src', 'toolg/gDistRollup.mjs', 'package.json'])
        let rr = await runNode(fdCopy, 'toolg/gDistRollup.mjs', 170000)
        assert.strict.equal(rr.code, 0, `build failed, stderr: ${rr.stderr}`)
        fpJs = path.join(fdCopy, 'dist', 'w-data-html-minify.umd.js')
        await wpw.ensureChromium()
        browser = await wpw.launchChromium({ headless: true })
    })

    after(async function() {
        this.timeout(60000)
        if (browser) {
            await browser.close()
        }
        rmCopy(name)
    })

    //inPage, 開新分頁、載入產物後於頁內執行fn(arg), 結束即關閉分頁
    async function inPage(fn, arg) {
        let page = await browser.newPage()
        try {
            await page.addScriptTag({ path: fpJs })
            return await page.evaluate(fn, arg)
        }
        finally {
            await page.close()
        }
    }

    //runInBrowser, 頁內呼叫window['w-data-html-minify'](h, opt), 回傳{ out }或{ err }
    let runInBrowser = async ({ h }) => {
        try {
            return { out: await window['w-data-html-minify'](h) }
        }
        catch (e) {
            return { err: String(e && e.message) }
        }
    }

    it('18案於瀏覽器之結果與Node(src)逐案相同(含解析錯誤之reject訊息)', async function() {
        let ns = Object.keys(cases)
        assert.strict.equal(ns.length, 18)
        let nErr = 0
        for (let n of ns) {
            let h = cases[n]
            let rn = null
            try {
                rn = { out: await wdhm(h) }
            }
            catch (e) {
                rn = { err: e.message }
                nErr++
            }
            let rb = await inPage(runInBrowser, { h })
            assert.strict.deepEqual(rb, rn, `case ${n}: browser result differs from node`)
        }
        assert.strict.equal(nErr, 2) //T09、T10為解析錯誤
    })

    it('載入與呼叫後只新增全域w-data-html-minify, 不注入require、html-minifier、process', async function() {
        let page = await browser.newPage()
        try {
            let g0 = await page.evaluate(() => Object.keys(window))
            await page.addScriptTag({ path: fpJs })
            let r = await page.evaluate(async (g0) => {
                let out = await window['w-data-html-minify']('<p class="b a">  x  </p>')
                let added = Object.keys(window).filter((k) => g0.indexOf(k) < 0)
                return { out, added, tProcess: typeof window.process, tRequire: typeof window.require, tHm: typeof window['html-minifier'] }
            }, g0)
            assert.strict.deepEqual(r, { out: '<p class="a b">x</p>', added: ['w-data-html-minify'], tProcess: 'undefined', tRequire: 'undefined', tHm: 'undefined' })
        }
        finally {
            await page.close()
        }
    })

    it('瀏覽器下minifyJS、minifyCSS、minifySVG給真值(非函數)即reject, 假值與函數照常', async function() {
        let r = await inPage(async () => {
            let f = window['w-data-html-minify']
            let h = '<script>var a = 1;  var b = 2;</script><style>body { color : red ; margin : 0px }</style><svg><rect x="1" y="1" width="2" height="2"></rect></svg>'
            let res = {}
            for (let k of ['minifyJS', 'minifyCSS', 'minifySVG']) {
                res[k] = {}
                let vs = { true: true, obj: {}, str: 'x', num: 1, false: false, zero: 0, empty: '', null: null, fn: (t) => 'Z' }
                for (let vn in vs) {
                    try {
                        res[k][vn] = { out: await f(h, { [k]: vs[vn] }) }
                    }
                    catch (e) {
                        res[k][vn] = { err: String(e && e.message) }
                    }
                }
            }
            return res
        })
        let plain = '<script>var a = 1;  var b = 2;</script><style>body { color : red ; margin : 0px }</style><svg><rect x="1" y="1" width="2" height="2"></rect></svg>'
        for (let k of ['minifyJS', 'minifyCSS', 'minifySVG']) {
            let msg = `invalid opt.${k}: must be false or a function in browser`
            for (let vn of ['true', 'obj', 'str', 'num']) {
                assert.strict.deepEqual(r[k][vn], { err: msg }, `${k}=${vn}`)
            }
            for (let vn of ['false', 'zero', 'empty', 'null']) {
                assert.strict.deepEqual(r[k][vn], { out: plain }, `${k}=${vn}`)
            }
        }
        //函數由html-minifier呼叫(使用端自備之壓縮器), 以輸出全文驗: 只驗[未被拒]者, 選項被忽略亦會通過
        let chkFn = (r) => {
            assert.strict.deepEqual(r.minifyJS.fn, { out: '<script>Z</script><style>body { color : red ; margin : 0px }</style><svg><rect x="1" y="1" width="2" height="2"></rect></svg>' })
            assert.strict.deepEqual(r.minifyCSS.fn, { out: '<script>var a = 1;  var b = 2;</script><style>Z</style><svg><rect x="1" y="1" width="2" height="2"></rect></svg>' })
            assert.strict.deepEqual(r.minifySVG.fn, { out: '<script>var a = 1;  var b = 2;</script><style>body { color : red ; margin : 0px }</style>Z' }) //minifySVG之函數收整個svg元素
        }
        chkFn(r)
        //忽略選項之替身(輸出同未給該選項)須不通過
        for (let k of ['minifyJS', 'minifyCSS', 'minifySVG']) {
            assert.throws(() => chkFn({ ...r, [k]: { fn: { out: plain } } }), assert.AssertionError, `ignoring opt.${k} should be detected`)
        }
    })

    it('瀏覽器下preset會啟用minifyJS、minifyCSS、minifySVG者reject, 三鍵皆明給或preset不啟用者照常', async function() {
        //README〈選項〉: 瀏覽器不支援之壓縮不得靜默不做
        let r = await inPage(async () => {
            let f = window['w-data-html-minify']
            let h = '<script>var a = 1;  var b = 2;</script><p> x </p>'
            let res = {}
            let os = {
                comprehensive: { preset: 'comprehensive' },
                off: { preset: 'comprehensive', minifyJS: false, minifyCSS: false, minifySVG: false },
                partial: { preset: 'comprehensive', minifyJS: (t) => 'Z', minifyCSS: false },
                conservative: { preset: 'conservative' },
            }
            for (let k in os) {
                try {
                    res[k] = { out: await f(h, os[k]) }
                }
                catch (e) {
                    res[k] = { err: String(e && e.message) }
                }
            }
            return res
        })
        let err = 'invalid opt.preset: must not enable minifyJS, minifyCSS or minifySVG in browser'
        assert.strict.deepEqual(r, {
            comprehensive: { err },
            off: { out: '<script>var a = 1;  var b = 2;</script><p>x' },
            partial: { err },
            conservative: { out: '<script>var a = 1;  var b = 2;</script><p> x </p>' },
        })
    })

})
