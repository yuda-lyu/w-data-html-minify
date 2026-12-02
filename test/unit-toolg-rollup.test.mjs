import fs from 'fs'
import path from 'path'
import assert from 'assert'
import { createRequire } from 'module'
import { mkCopy, rmCopy, runNode } from './tools/runInCopy.mjs'


//規格來源: 跨套件規格〈自有套件之發布與建置腳本〉規則4(gDistRollup.mjs: fdSrc='./src', fdTar='./dist', 相對cwd, 選項寫於本檔)、規則3(A型建置dist之最後一支為toolg/gDistRollup.mjs)
//套件側要求(規則帳本R-BUILD): package.json main為dist/w-data-html-minify.umd.js; html-minifier 5.4.1核心打包進dist(Node與瀏覽器共用單一程式碼路徑), 其執行期以import()載入之terser、lightningcss、svgo、@swc/core不打包;
//html-minifier首次呼叫時讀之process.env.HM_CACHE_CSS、HM_CACHE_JS、HM_CACHE_SVG於建置時以w-package-tools之replace換為undefined
//測試方式: 規則4, 把所需檔複製到test/_tmp/<名>/並以cwd=副本執行toolg腳本
describe('toolg/gDistRollup.mjs', function() {

    let name = 'toolg-rollup'
    let fdCopy = ''
    let rr = null
    let fpJs = ''

    before(async function() {
        this.timeout(180000)
        fdCopy = mkCopy(name, ['src', 'toolg/gDistRollup.mjs', 'package.json'])
        fpJs = path.join(fdCopy, 'dist', 'w-data-html-minify.umd.js')
        rr = await runNode(fdCopy, 'toolg/gDistRollup.mjs', 170000)
    })

    after(function() {
        rmCopy(name)
    })

    it('以副本根為cwd執行, 離開碼0(規則4: 失敗須以非0結束使發布流程得知)', function() {
        assert.strict.equal(rr.code, 0, `stderr: ${rr.stderr} stdout: ${rr.stdout}`)
    })

    it('產出<cwd>/dist/w-data-html-minify.umd.js與.map(規則4: fdTar為./dist, nameDistType為kebabCase, package.json main所指)', function() {
        assert.strict.equal(fs.existsSync(fpJs), true)
        assert.strict.equal(fs.existsSync(`${fpJs}.map`), true)
    })

    it('html-minifier核心已打包(產物不引用外部之html-minifier), 執行期之重依賴維持動態import, 不載入node內建模組', function() {
        let c = fs.readFileSync(fpJs, 'utf8')
        //R-BUILD: 單一程式碼路徑, 不再external html-minifier(CJS/AMD/全域三種寫法皆不得出現)
        assert.strict.equal(c.includes('require("html-minifier")'), false)
        assert.strict.equal(c.includes('define(["html-minifier"]'), false)
        assert.strict.equal(c.includes('["html-minifier"]'), false)
        //R-BUILD: terser、lightningcss、svgo不打包, 由Node執行期import()自使用端之node_modules解析
        for (let k of ['terser', 'lightningcss', 'svgo']) {
            assert.strict.equal(c.includes(`import("${k}")`), true, `import("${k}") should stay external`)
        }
        //gDistRollup.mjs所列之node內建模組(os,http,https,url,path,fs)為external, 產物不應在載入時require它們
        assert.strict.equal(/require\((["'])(?:os|http|https|url|path|fs)\1\)/.test(c), false)
    })

    it('產物不含process.env.HM_CACHE_(建置時已替換; 瀏覽器無process)', function() {
        let c = fs.readFileSync(fpJs, 'utf8')
        assert.strict.equal(c.includes('process.env.HM_CACHE_'), false)
        assert.strict.equal(c.includes('HM_CACHE_'), false)
    })

    it('產物版本banner為副本package.json之name與version', function() {
        let c = fs.readFileSync(fpJs, 'utf8')
        let pkg = JSON.parse(fs.readFileSync(path.join(fdCopy, 'package.json'), 'utf8'))
        assert.strict.equal(c.startsWith(`/*!\n * ${pkg.name} v${pkg.version}\n`), true)
    })

    it('以node載入產物, 匯出為函數, 回傳Promise並壓縮HTML(同test/minify.test.mjs之輸入輸出)', async function() {
        let hin = `
        <html>
            <head></head>
            <body>abc</body>
        </html>
        `
        let hout = '<html><head></head><body>abc</body></html>'
        let require = createRequire(import.meta.url)
        let wdhm = require(fpJs)
        assert.strict.equal(typeof wdhm, 'function')
        let p = wdhm(hin)
        assert.strict.equal(p instanceof Promise, true)
        assert.strict.equal(await p, hout)
    })

    it('以node載入產物, minifyJS、minifyCSS給true時有效(重依賴於執行期解析)', async function() {
        let require = createRequire(import.meta.url)
        let wdhm = require(fpJs)
        assert.strict.equal(await wdhm('<script>var a = 1;  var b = 2;</script>', { minifyJS: true }), '<script>var a=1,b=2</script>')
        assert.strict.equal(await wdhm('<style>body { color : red ; margin : 0px }</style>', { minifyCSS: true }), '<style>body{color:red;margin:0}</style>')
    })

})
