// import path from 'path'
import rollupFiles from 'w-package-tools/src/rollupFiles.mjs'


let fdSrc = './src'
let fdTar = './dist'


async function rp() {

    await rollupFiles({ //rollupFiles預設會clean folder
        fns: 'WDataHtmlMinify.mjs',
        fdSrc,
        fdTar,
        nameDistType: 'kebabCase',
        // bNodePolyfill: true,
        // bMinify: false,
        globals: {
            //html-minifier 5.4.1核心打包進dist(Node與瀏覽器共用); 其於執行期以import()載入之重依賴不打包, 於Node由使用端之node_modules解析
            'lightningcss': 'lightningcss',
            'terser': 'terser',
            'svgo': 'svgo',
            '@swc/core': 'swc',
            'os': 'os',
            'http': 'http',
            'https': 'https',
            'url': 'url',
            'path': 'path',
            'fs': 'fs',
        },
        external: [
            'lightningcss',
            'terser',
            'svgo',
            '@swc/core',
            'os',
            'http',
            'https',
            'url',
            'path',
            'fs',
        ],
        replace: {
            //html-minifier 5.4.1於minify首次呼叫時無守衛讀此三個環境變數(src/htmlminifier.js之initCaches), 瀏覽器無process即拋錯; 換為undefined即用其預設快取大小
            'process.env.HM_CACHE_CSS': 'undefined',
            'process.env.HM_CACHE_JS': 'undefined',
            'process.env.HM_CACHE_SVG': 'undefined',
        },
    })
        .catch((err) => {
            //建置失敗須以非0結束, 使發布流程得知
            console.log(err)
            process.exitCode = 1
        })

}
rp()
    .catch((err) => {
        //建置失敗須以非0結束, 使發布流程得知
        console.log(err)
        process.exitCode = 1
    })

