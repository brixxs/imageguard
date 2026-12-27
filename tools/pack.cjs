/* Bundle a reference photo and its computed offsets for offline use. */
const fs = require('node:fs'), {gzipSync} = require('node:zlib');
const [image, field, control] = process.argv.slice(2);
if (!control) throw Error('node tools/pack.cjs SOURCE.png LAB.rgb LAB.control.rgb');
fs.writeFileSync('src/sample.js',"window.IG_DEMO='data:image/png;base64,"+fs.readFileSync(image).toString('base64')+"';\n");
for (const [file, input] of [['signal',field],['control',control]]) {
 const b = gzipSync(fs.readFileSync(input),{level:9});
 fs.writeFileSync((file==='signal'?'src/':'research/')+file+'.js',"window.IG_"+file.toUpperCase()+"='"+b.toString('base64')+"';\n");
}
