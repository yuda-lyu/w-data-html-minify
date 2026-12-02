import assert from 'assert'
import wdhm from '../src/WDataHtmlMinify.mjs'


//規格來源: README〈Next release〉(升html-minifier 5.4.1以修GHSA-9wmg-23wv-h297: ignored與custom fragment內容之O(n²)回溯; 4.0.0另有GHSA-pfq8-rq6v-vf5m)
//以相對成長斷言, 不以絕對毫秒: 輸入長度乘4時耗時之比, 二次成長約16倍, 線性約4倍以內; 各長度取5次之中位數以抑制單次之排程抖動
//形狀為自擬(公告未附PoC): html-minifier預設ignoreCustomFragments之<% %>片段內含長空白, 閉合與未閉合各一


//timeOf, 回傳一次呼叫之毫秒(resolve或reject皆計)
async function timeOf(h) {
    let t0 = performance.now()
    try {
        await wdhm(h)
    }
    catch (err) {}
    return performance.now() - t0
}


//median5, 5次之中位數
async function median5(h) {
    let ts = []
    for (let i = 0; i < 5; i++) {
        ts.push(await timeOf(h))
    }
    ts.sort((a, b) => a - b)
    return ts[2]
}


describe('GHSA-9wmg-23wv-h297之形狀: 輸入長度乘4時耗時之成長', function() {

    let shapes = {
        'custom fragment(閉合)內含長空白': (n) => '<p><% ' + ' '.repeat(n) + 'x' + ' '.repeat(n) + ' %></p>',
        'custom fragment(未閉合)後接長空白': (n) => '<p><%' + ' '.repeat(n),
    }

    for (let [name, mk] of Object.entries(shapes)) {
        it(name, async function() {
            this.timeout(170000)
            let n = 10000
            await timeOf(mk(1000)) //暖機
            let t1 = await median5(mk(n))
            let t4 = await median5(mk(n * 4))
            //下限1ms避免除以趨近0之耗時; 二次成長之比約16, 線性約4
            let ratio = t4 / Math.max(t1, 1)
            assert.ok(ratio < 8, `time ratio for 4x input should be < 8 (linear-like), got ${ratio.toFixed(2)} (${t1.toFixed(1)}ms -> ${t4.toFixed(1)}ms)`)
        })
    }

})
