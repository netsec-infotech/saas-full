// Builds a static local preview (preview/*.html) from the generated canvas files in root/project.
// Each module page shows all its screens side by side; buttons jump between screens like the canvas prototype.
const fs=require('fs'),path=require('path');
const P=path.join(__dirname,'root','project'),OUT=path.join(__dirname,'preview');
fs.mkdirSync(OUT,{recursive:true});
fs.copyFileSync(path.join(P,'evegah.css'),path.join(OUT,'evegah.css'));
fs.copyFileSync(path.join(__dirname,'..','..','frontend','public','evegah_logo_clean.png'),path.join(OUT,'evegah_logo.png'));
const mods=require('./modules.json');
// wrapper file -> {module, screen id}
const wrapMap={};
for(const m of mods)for(const w of m.wraps){const s=fs.readFileSync(path.join(P,w.file),'utf8').match(/screen="([\w]+)"/);wrapMap[w.file]={mod:m.file.replace('.dc.html',''),id:s&&s[1]};}
const fixLinks=h=>h.replace(/href="([\w-]+)\.dc\.html"/g,(m,f)=>{const w=wrapMap[f+'.dc.html'];return w?`href="${w.mod}.html#${w.id}"`:`href="${f}.html"`;});
const nav=cur=>`<nav class="pvnav"><a href="index.html">All modules</a>${['Overview','Auth','Home','Dashboard','NewRideA','NewRideB','NewRideC','Retain','Extend','Exchange','Return','Battery','Vehicles','Maintenance','Transactions','Profile','Flows','Handoff','Handoff2'].map(n=>`<a href="${n}.html"${n===cur?' class="on"':''}>${n}</a>`).join('')}</nav>`;
const page=(title,cur,body,script='')=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="evegah.css"><style>
body{margin:0;background:#E2E8F0;font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:#17251E}
.pvnav{position:sticky;top:0;z-index:20;display:flex;flex-wrap:wrap;gap:6px;padding:10px 16px;background:#fff;border-bottom:1px solid #E5EAE6}
.pvnav a{font:500 13px "Plus Jakarta Sans",sans-serif;color:#475569;text-decoration:none;padding:6px 10px;border-radius:999px}.pvnav a.on{background:#1E1548;color:#fff}
.pvh{padding:24px 32px 0}.pvh h1{margin:0;font:700 24px "Plus Jakarta Sans",sans-serif}.pvh p{margin:4px 0 0;color:#475569;font-size:14px}
.pvg{display:flex;flex-wrap:wrap;gap:40px;padding:24px 32px 64px}
.pv{display:flex;flex-direction:column;gap:8px;scroll-margin-top:72px}.pv>.t{font:600 13px "Plus Jakarta Sans",sans-serif;color:#475569}
.pv>.scr{box-shadow:0 2px 12px rgba(15,23,42,.12);border-radius:20px;transition:outline-color .3s;outline:3px solid transparent;outline-offset:4px}
.pv.hit>.scr{outline-color:#1E1548}
.pvdoc{padding:24px 32px 64px}.pvdoc>.doc{box-shadow:0 2px 12px rgba(15,23,42,.12)}
</style></head><body>${nav(cur)}${body}<script>
function go(id){var el=document.getElementById(id);if(!el)return;el.scrollIntoView({behavior:'smooth',block:'nearest',inline:'nearest'});el.classList.add('hit');setTimeout(function(){el.classList.remove('hit')},900);}
if(location.hash){setTimeout(function(){go(location.hash.slice(1))},300);}
${script}</script></body></html>`;
// module pages
for(const m of mods){const src=fs.readFileSync(path.join(P,m.file),'utf8');
  const icons=JSON.parse(src.match(/const ICONS=(\{.*\});/)[1]);
  let body=src.slice(src.indexOf('<div style="width: 390px; height: 844px; overflow: hidden">')).replace(/^<div[^>]*>/,'');
  body=body.slice(0,body.lastIndexOf('</div>\n</x-dc>'));
  body=body.replace(/<sc-if value="\{\{is\.(\w+)\}\}"[^>]*>\s*<div class="scr" aria-label="([^"]*)">/g,(_,id,t)=>`<section class="pv" id="${id}"><div class="t">${t}</div><div class="scr" aria-label="${t}">`).replace(/<\/sc-if>/g,'</section>');
  body=body.replace(/\{\{I\.(\w+)\}\}/g,(_,k)=>icons[k]).replace(/onClick="\{\{go\.(\w+)\}\}"/g,`onclick="go('$1')"`).replace(/defaultValue=/g,'value=');
  body=fixLinks(body).split('/_blob/c50de455d69dc6bc7842d549511fba86').join('evegah_logo.png');
  const name=m.file.replace('.dc.html','');
  fs.writeFileSync(path.join(OUT,name+'.html'),page(m.title,name,`<div class="pvh"><h1>${m.title}</h1><p>${m.wraps.length} screens · buttons jump to the target screen · cross-module buttons open that module</p></div><div class="pvg">${body}</div>`));}
// documentation boards
for(const n of ['Overview','Flows','Handoff','Handoff2']){const src=fs.readFileSync(path.join(P,n+'.dc.html'),'utf8');
  let body=src.slice(src.indexOf('</helmet>')+9,src.lastIndexOf('</x-dc>'));
  fs.writeFileSync(path.join(OUT,n+'.html'),page(n,n,`<div class="pvdoc">${fixLinks(body)}</div>`));}
// index
fs.writeFileSync(path.join(OUT,'index.html'),page('Evegah Ops — local preview','',`<div class="pvh"><h1>Evegah Ops — local preview</h1><p>Static preview of the canvas screens (modules 04–13) and documentation boards. Authentication, the full dashboard and the component library are in the Figma file.</p></div><div class="pvg" style="flex-direction:column;gap:12px">${[['Overview','Overview'],['Home','04 Home hub (prototype start)']].concat(mods.filter(m=>m.file!=='Home.dc.html').map(m=>[m.file.replace('.dc.html',''),m.title+' · '+m.wraps.length+' screens'])).concat([['Flows','14 User flows'],['Handoff','15 Handoff · part 1'],['Handoff2','15 Handoff · part 2']]).map(([f,t])=>`<a href="${f}.html" style="font:600 16px "Plus Jakarta Sans",sans-serif;color:#1E1548;text-decoration:none">${t}</a>`).join('')}</div>`));
console.log('preview written to',OUT);
