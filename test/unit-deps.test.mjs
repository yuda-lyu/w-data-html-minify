import fs from 'fs'
import path from 'path'
import assert from 'assert/strict'
import { createRequire } from 'module'
import { fdRoot } from './tools/runInCopy.mjs'


//規格來源: 規則帳本R-BUILD(dist於執行期以import()載入terser、lightningcss、svgo, 由dist所在位置向上解析)、R-TEST T7
//三者須為本套件之直接依賴且範圍同所釘之html-minifier: 否則使用端頂層另有不同大版時, 會解析到該版而不壓縮、不報錯
let names = ['lightningcss', 'svgo', 'terser']


//readPkg, 自fpFrom所在位置解析套件name(同Node之解析), 回傳其package.json與所在資料夾
let readPkg = (fpFrom, name) => {
    let fd = path.dirname(createRequire(fpFrom).resolve(name))
    while (true) {
        let fp = path.join(fd, 'package.json')
        if (fs.existsSync(fp)) {
            let j = JSON.parse(fs.readFileSync(fp, 'utf8'))
            if (j.name === name) {
                return { fd, j }
            }
        }
        assert.ok(path.dirname(fd) !== fd, `can not find package.json of ${name}`)
        fd = path.dirname(fd)
    }
}


describe('執行期載入之重依賴', function() {

    let fpDist = path.join(fdRoot, 'dist', 'w-data-html-minify.umd.js') //只取其位置, 不讀內容
    let pkg = JSON.parse(fs.readFileSync(path.join(fdRoot, 'package.json'), 'utf8'))
    let fpHm = createRequire(fpDist).resolve('html-minifier/package.json')
    let hm = JSON.parse(fs.readFileSync(fpHm, 'utf8'))

    it('html-minifier為釘版, 且所裝者即該版', function() {
        assert.match(pkg.dependencies['html-minifier'], /^\d+\.\d+\.\d+$/)
        assert.equal(hm.version, pkg.dependencies['html-minifier'])
    })

    for (let name of names) {
        it(`${name}: 為直接依賴, 範圍與html-minifier所宣告者相同, 由dist所在位置解析到同一份`, function() {
            assert.equal(typeof hm.dependencies[name], 'string') //html-minifier不再依賴之者須自本清單與external移除
            assert.equal(pkg.dependencies[name], hm.dependencies[name])
            assert.equal(readPkg(fpDist, name).fd, readPkg(fpHm, name).fd)
        })
    }
})
