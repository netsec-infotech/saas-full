// Builds a static local preview (preview/*.html) from the generated canvas files in root/project.
// Each module page shows all its screens side by side; buttons jump between screens like the canvas prototype.
const fs=require('fs'),path=require('path');
const P=path.join(__dirname,'root','project'),OUT=path.join(__dirname,'preview');
fs.mkdirSync(OUT,{recursive:true});
fs.copyFileSync(path.join(P,'evegah.css'),path.join(OUT,'evegah.css'));
for(const f of ['theme-v2.css','motion.js'])fs.copyFileSync(path.join(P,f),path.join(OUT,f));
fs.cpSync(path.join(__dirname,'vendor'),path.join(OUT,'vendor'),{recursive:true});
fs.cpSync(path.join(__dirname,'assets'),path.join(OUT,'img'),{recursive:true});
fs.copyFileSync(path.join(__dirname,'..','..','frontend','public','evegah_logo_clean.png'),path.join(OUT,'evegah_logo.png'));
const mods=require('./modules.json');
const gallery=[];
// wrapper file -> {module, screen id}
const wrapMap={};
for(const m of mods)for(const w of m.wraps){const s=fs.readFileSync(path.join(P,w.file),'utf8').match(/screen="([\w]+)"/);wrapMap[w.file]={mod:m.file.replace('.dc.html',''),id:s&&s[1]};}
const fixLinks=h=>h.replace(/href="([\w-]+)\.dc\.html"/g,(m,f)=>{const w=wrapMap[f+'.dc.html'];return w?`href="${w.mod}.html#${w.id}"`:`href="${f}.html"`;});
const nav=cur=>`<nav class="pvnav"><span style="font:600 12px sans-serif;color:#fff;background:#1E1548;border-radius:999px;padding:6px 10px">DESIGN PREVIEW · sample data</span><a href="index.html">All modules</a><a href="All.html"${cur==='All'?' class="on"':''}>All screens</a>${['Overview','Auth','Home','Dashboard','NewRideA','NewRideB','NewRideC','Retain','Extend','Exchange','Return','Battery','Vehicles','Maintenance','Transactions','Profile','Flows','Handoff','Handoff2'].map(n=>`<a href="${n}.html"${n===cur?' class="on"':''}>${n}</a>`).join('')}</nav>`;
const page=(title,cur,body,script='')=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Evegah Ops design preview</title><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Geist+Mono:wght@400;500;600&display=swap" rel="stylesheet"><link rel="stylesheet" href="evegah.css"><link rel="stylesheet" href="theme-v2.css"><style>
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
${script}</script><script src="vendor/gsap.min.js"></script><script src="vendor/ScrollTrigger.min.js"></script><script src="vendor/DrawSVGPlugin.min.js"></script><script src="vendor/MotionPathPlugin.min.js"></script><script src="vendor/lenis.min.js"></script><script src="motion.js"></script></body></html>`;
// module pages
for(const m of mods){const src=fs.readFileSync(path.join(P,m.file),'utf8');
  const icons=JSON.parse(src.match(/const ICONS=(\{.*\});/)[1]);
  let body=src.slice(src.indexOf('<div style="width: 390px; height: 844px; overflow: hidden">')).replace(/^<div[^>]*>/,'');
  body=body.slice(0,body.lastIndexOf('</div>\n</x-dc>'));
  body=body.replace(/<sc-if value="\{\{is\.(\w+)\}\}"[^>]*>\s*<div class="scr" aria-label="([^"]*)">/g,(_,id,t)=>`<section class="pv" id="${id}"><div class="t">${t}</div><div class="scr" aria-label="${t}">`).replace(/<\/sc-if>/g,'</section>');
  body=body.replace(/\{\{I\.(\w+)\}\}/g,(_,k)=>icons[k]).replace(/onClick="\{\{go\.(\w+)\}\}"/g,`onclick="go('$1')"`).replace(/defaultValue=/g,'value=');
  body=fixLinks(body).split('/_blob/c50de455d69dc6bc7842d549511fba86').join('evegah_logo.png').split('/_blob/a1ec5953b16879eb5737c8957bf93da4').join('img/mink.png').split('/_blob/56eda9482ba4771d98d12bace1d4d254').join('img/pro.png');
  const name=m.file.replace('.dc.html','');
  gallery.push({name,title:m.title,page:m.pageName,count:m.wraps.length,html:body.replace(/<section class="pv" id="(\w+)"><div class="t">([^<]*)<\/div>/g,(_,id,t)=>`<section class="pv" id="${name}-${id}"><a class="cover" href="${name}.html#${id}" aria-label="Open ${t}"></a><div class="t">${t}</div>`)});
  fs.writeFileSync(path.join(OUT,name+'.html'),page(m.title,name,`<div class="pvh"><h1>${m.title}</h1><p>${m.wraps.length} screens · buttons jump to the target screen · cross-module buttons open that module</p></div><div class="pvg">${body}</div>`));}
// documentation boards
for(const n of ['Overview','Flows','Handoff','Handoff2']){const src=fs.readFileSync(path.join(P,n+'.dc.html'),'utf8');
  let body=src.slice(src.indexOf('</helmet>')+9,src.lastIndexOf('</x-dc>'));
  fs.writeFileSync(path.join(OUT,n+'.html'),page(n,n,`<div class="pvdoc">${fixLinks(body).split('/_blob/c50de455d69dc6bc7842d549511fba86').join('evegah_logo.png').split('/_blob/a1ec5953b16879eb5737c8957bf93da4').join('img/mink.png').split('/_blob/56eda9482ba4771d98d12bace1d4d254').join('img/pro.png')}</div>`));}
// all screens gallery
{const total=gallery.reduce((a,g)=>a+g.count,0);const byPage={};for(const g of gallery)(byPage[g.page]=byPage[g.page]||[]).push(g);
 const css=`<style>.pvall .pvg{gap:20px 16px;padding:12px 32px 32px}.pvall .pv{position:relative;width:176px}.pvall .pv>.t{font-size:11px;line-height:14px;min-height:28px}.pvall .pv>.scr{zoom:.45;border-radius:24px}.pvall .cover{position:absolute;inset:0;z-index:30;border-radius:12px}.pvall .cover:hover{outline:3px solid #1E1548;outline-offset:3px}.pvall h2{margin:24px 32px 0;font:700 18px "Plus Jakarta Sans",sans-serif}.pvall h2 span{font-weight:500;color:#475569;font-size:14px}.pvsum{display:flex;flex-wrap:wrap;gap:8px;padding:16px 32px 0}.pvsum a{background:#fff;border:1px solid #E2E8F0;border-radius:999px;padding:6px 12px;font:500 13px "Plus Jakarta Sans",sans-serif;color:#1E1548;text-decoration:none}</style>`;
 const ids=Object.keys(byPage).map((p,i)=>[p,'m'+i]);
 const sum=`<div class="pvsum">${ids.map(([p,id])=>`<a href="#${id}">${p.replace(/ \(.*\)$/,'')} · ${byPage[p].reduce((a,g)=>a+g.count,0)}</a>`).join('')}</div>`;
 const sections=ids.map(([p,id])=>`<h2 id="${id}" style="scroll-margin-top:72px">${p} <span>· ${byPage[p].reduce((a,g)=>a+g.count,0)} screens</span></h2><div class="pvg">${byPage[p].map(g=>g.html).join('')}</div>`).join('');
 fs.writeFileSync(path.join(OUT,'All.html'),page('All screens','All',css+`<div class="pvall"><div class="pvh"><h1>All screens · ${total}</h1><p>Every app screen, grouped by module. Click a screen to open it in its module and click through the flow.</p></div>${sum}${sections}</div>`));}
// index
fs.writeFileSync(path.join(OUT,'index.html'),page('Employee app','',`<div class="pvh"><h1>Evegah Ops — employee app design preview</h1><p>Clickable design prototype of the employee operations app: 132 screens and the handoff boards. It is not connected to live data — every name and number is sample data.</p></div><div class="pvg" style="flex-direction:column;gap:12px">${[['All','All screens · 132 at a glance'],['Overview','Overview'],['Home','04 Home hub (prototype start)']].concat(mods.filter(m=>m.file!=='Home.dc.html').map(m=>[m.file.replace('.dc.html',''),m.title+' · '+m.wraps.length+' screens'])).concat([['Flows','14 User flows'],['Handoff','15 Handoff · part 1'],['Handoff2','15 Handoff · part 2']]).map(([f,t])=>`<a href="${f}.html" style="font:600 16px 'Plus Jakarta Sans',sans-serif;color:#1E1548;text-decoration:none">${t}</a>`).join('')}</div>`));
console.log('preview written to',OUT);
