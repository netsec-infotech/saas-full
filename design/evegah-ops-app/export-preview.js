// Copies the static preview into the Next.js app so it is served at /employee-app-preview
// Run after `node preview.js`:  node export-preview.js
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, 'preview');
const DEST = path.join(__dirname, '..', '..', 'frontend', 'public', 'employee-app-preview');
fs.rmSync(DEST, { recursive: true, force: true });
fs.mkdirSync(DEST, { recursive: true });
let n = 0;
for (const f of fs.readdirSync(SRC)) { fs.copyFileSync(path.join(SRC, f), path.join(DEST, f)); n++; }
console.log('exported', n, 'files to', path.relative(path.join(__dirname, '..', '..'), DEST));
