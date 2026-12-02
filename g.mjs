import wdhm from './src/WDataHtmlMinify.mjs'
// import wdhm from './dist/w-data-html-minify.umd.js'


let hin = `
<html>
    <head></head>
    <body>abc</body>
</html>
`
let hout = await wdhm(hin)
console.log(hout)
// => <html><head></head><body>abc</body></html>

//node g.mjs
