import assert from 'assert/strict'
import wdhm from '../src/WDataHtmlMinify.mjs'


//規格來源: README〈1.0.79 之升級說明〉(升html-minifier 5.4.1以修GHSA-9wmg-23wv-h297: ignored與custom fragment內容之O(n²)回溯; 4.0.0另有GHSA-pfq8-rq6v-vf5m)
//以相對成長斷言, 不以絕對毫秒: 輸入長度乘4時耗時之比, 二次成長約16倍, 線性約4倍以內; 各長度取5次之中位數以抑制單次之排程抖動
//每次呼叫皆驗結果: 只比耗時者, 每次都立即失敗之實作亦會通過
//形狀為自擬(公告未附PoC): html-minifier預設ignoreCustomFragments之<% %>片段內含長空白, 閉合與未閉合各一


//timeOf, 以f壓縮h一次並核對結果, 回傳毫秒; exp為{ out }或{ err }
async function timeOf(f, h, exp) {
    let r = null
    let t0 = performance.now()
    try {
        r = { out: await f(h) }
    }
    catch (err) {
        r = { err: err.message }
    }
    let t = performance.now() - t0
    //字串很長, 不以deepEqual比對(失敗時會產生整段差異)
    assert.ok(r.out === exp.out && r.err === exp.err, `unexpected result for input length ${h.length}: ${r.err === undefined ? `resolved with length ${r.out.length}` : `rejected with '${r.err}'`}`)
    return t
}


//chkGrowth, 輸入長度乘4時, 結果須正確且耗時須近於線性成長
async function chkGrowth(f, shape) {
    let median5 = async (n) => {
        let ts = []
        for (let i = 0; i < 5; i++) {
            ts.push(await timeOf(f, shape.mk(n), shape.exp(n)))
        }
        ts.sort((a, b) => a - b)
        return ts[2]
    }
    let n = 10000
    await timeOf(f, shape.mk(1000), shape.exp(1000)) //暖機
    let t1 = await median5(n)
    let t4 = await median5(n * 4)
    //下限1ms避免除以趨近0之耗時; 二次成長之比約16, 線性約4
    let ratio = t4 / Math.max(t1, 1)
    assert.ok(ratio < 8, `time ratio for 4x input should be < 8 (linear-like), got ${ratio.toFixed(2)} (${t1.toFixed(1)}ms -> ${t4.toFixed(1)}ms)`)
}


//mkClosed, 閉合片段; html-minifier預設不改片段之內容(trimCustomFragments預設false), 故輸出同輸入
let mkClosed = (n) => '<p><% ' + ' '.repeat(n) + 'x' + ' '.repeat(n) + ' %></p>'


let shapes = {
    'custom fragment(閉合)內含長空白': {
        mk: mkClosed,
        exp: (n) => ({ out: mkClosed(n) }),
    },
    'custom fragment(未閉合)後接長空白': {
        mk: (n) => '<p><%' + ' '.repeat(n),
        exp: () => ({ err: 'invalid h: must be parsable HTML (line 1, column 4)' }), //未閉合者不成片段, '<'為解析錯誤
    },
}


describe('GHSA-9wmg-23wv-h297之形狀: 輸入長度乘4時之結果與耗時成長', function() {

    for (let [name, shape] of Object.entries(shapes)) {
        it(name, async function() {
            this.timeout(170000)
            await chkGrowth(wdhm, shape)
        })
    }

    it('本檔之檢查對每次皆失敗、及回傳錯誤內容之替身會紅', async function() {
        //規則帳本R-TEST: 只比耗時之檢查對壞掉之實作無鑑別力
        let fail = async () => {
            throw new Error('can not minify h')
        }
        let wrong = async () => ''
        for (let shape of Object.values(shapes)) {
            for (let f of [fail, wrong]) {
                await assert.rejects(chkGrowth(f, shape), /unexpected result for input length/)
            }
        }
        //耗時二次成長之替身
        let slow = async (h) => {
            await new Promise((resolve) => setTimeout(resolve, (h.length / 20000) ** 2 * 20))
            return h
        }
        await assert.rejects(chkGrowth(slow, shapes['custom fragment(閉合)內含長空白']), /time ratio for 4x input/)
    })

})
