// Bundles the local preview screens into the Figma plugin UI (ui.html).
// Run after `node preview.js`:  node figma-plugin/build-plugin.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const PREV = path.join(ROOT, 'preview');
const mods = require(path.join(ROOT, 'modules.json'));
const logo = fs.readFileSync(path.join(ROOT, '..', '..', 'frontend', 'public', 'evegah_logo_clean.png'));
const LOGO_URI = 'data:image/png;base64,' + logo.toString('base64');
const fixImg = h => h; // images are swapped in by key at render time (DATA.images)
const order = ['Auth', 'Home', 'Dashboard', 'NewRideA', 'NewRideB', 'NewRideC', 'Retain', 'Extend', 'Exchange', 'Return', 'Battery', 'Vehicles', 'Maintenance', 'Transactions', 'Profile'];
const byFile = {}; for (const m of mods) byFile[m.file.replace('.dc.html', '')] = m;
const modules = [];
for (const key of order) {
  const m = byFile[key]; if (!m) continue;
  const html = fs.readFileSync(path.join(PREV, key + '.html'), 'utf8');
  const screens = [];
  const re = /<section class="pv" id="(\w+)"><div class="t">([^<]*)<\/div>([\s\S]*?)<\/section>/g; let x;
  while ((x = re.exec(html))) screens.push({ id: x[1], title: x[2], html: fixImg(x[3].trim()) });
  const sub = key === 'NewRideA' ? ' · steps 1–2' : key === 'NewRideB' ? ' · steps 2–4' : key === 'NewRideC' ? ' · review & invoice' : key === 'Home' ? ' · home & clock-in' : '';
  modules.push({ key, section: m.pageName + sub + ' (live brand)', screens });
}
const docs = [['Overview', '00 — Overview (live brand)'], ['Flows', '14 — Prototype & User Flows (live brand)'], ['Handoff', '15 — Developer Handoff (live brand)'], ['Handoff2', '15 — Developer Handoff (live brand)']].map(([key, section]) => {
  const html = fs.readFileSync(path.join(PREV, key + '.html'), 'utf8');
  const a = html.indexOf('<div class="pvdoc">') + '<div class="pvdoc">'.length, b = html.lastIndexOf('</div><script>');
  return { key, section, id: '', title: key === 'Handoff2' ? 'Handoff · part 2' : key === 'Handoff' ? 'Handoff · part 1' : key, w: 1440, html: fixImg(html.slice(a, b).trim()) };
});
const css = ['evegah.css', 'theme-v2.css'].map(f => fs.readFileSync(path.join(ROOT, 'root', 'project', f), 'utf8')).join(String.fromCharCode(10));
const IMG = p => fs.readFileSync(path.join(ROOT, 'assets', p)).toString('base64');
const DATA = { modules, docs, images: { 'evegah_logo.png': logo.toString('base64'), 'img/mink.png': IMG('mink.png'), 'img/pro.png': IMG('pro.png') } };
let ui = fs.readFileSync(path.join(__dirname, 'ui-template.html'), 'utf8');
ui = ui.replace('/*EVEGAH_CSS*/', () => css).replace('/*DATA*/', () => JSON.stringify(DATA).replace(/<\/script/g, '<\\/script'));
fs.writeFileSync(path.join(__dirname, 'ui.html'), ui);
const n = modules.reduce((a, m) => a + m.screens.length, 0);
console.log('ui.html written:', n, 'screens,', docs.length, 'doc boards,', Math.round(ui.length / 1024), 'KB');
