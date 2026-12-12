// Builds Evegah Ops canvas: module flow artboards + one wrapper artboard per screen + canvas.json
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, 'root', 'project');
const SRC = path.join(__dirname, 'src');
const RAW = {home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',tasks:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 12h6M9 16h4"/>',search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',plus:'<path d="M12 5v14M5 12h14"/>',check:'<path d="M20 6 9 17l-5-5"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>','chevron-right':'<path d="m9 18 6-6-6-6"/>','chevron-left':'<path d="m15 18-6-6 6-6"/>','chevron-down':'<path d="m6 9 6 6 6-6"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>','user-check':'<circle cx="9" cy="7" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 11l2 2 4-4"/>',swap:'<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>',battery:'<rect x="2" y="7" width="16" height="10" rx="2"/><path d="M22 11v2M6 10v4M10 10v4"/>',wrench:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12"/><circle cx="12" cy="12" r="3"/>',lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',phone:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/>',pen:'<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',zap:'<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',alert:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0M12 9v4M12 17h.01"/>',info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>','wifi-off':'<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.8M19 12.9a10 10 0 0 0-2.3-1.6M12 20h.01"/>',scooter:'<circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M7.5 18H15l2-7M14 5h3l2.5 10.5M5 15.5V13h6"/>',filter:'<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',sliders:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',help:'<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',calendar:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',scan:'<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',id:'<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="11" r="2"/><path d="M5 16a3 3 0 0 1 6 0M14 10h5M14 14h4"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>','arrow-right':'<path d="M5 12h14M12 5l7 7-7 7"/>',more:'<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',refresh:'<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',rupee:'<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10"/>',message:'<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.5 8.5 0 1 1 21 11.5z"/>',activity:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',thermo:'<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>',gauge:'<path d="M12 14l4-4M3.3 19a10 10 0 1 1 17.4 0"/>',tag:'<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1"/>'};
function toPath(inner){let d='';inner.replace(/<(path|circle|rect)([^>]*)\/>/g,(m,tag,attrs)=>{const a={};attrs.replace(/([\w-]+)="([^"]*)"/g,(_,k,v)=>a[k]=v);if(tag==='path'){d+=a.d.replace(/^m\s*(-?[\d.]+)[ ,]?(-?[\d.]+)\s*(?=[-\d.])/,'M$1 $2l').replace(/^m/,'M')+' ';}else if(tag==='circle'){const cx=+a.cx,cy=+a.cy,r=+a.r;d+=`M${cx-r} ${cy}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0 `;}else{const x=+a.x,y=+a.y,w=+a.width,h=+a.height,rx=+(a.rx||0);d+=`M${x+rx} ${y}h${w-2*rx}a${rx} ${rx} 0 0 1 ${rx} ${rx}v${h-2*rx}a${rx} ${rx} 0 0 1 ${-rx} ${rx}h${-(w-2*rx)}a${rx} ${rx} 0 0 1 ${-rx} ${-rx}v${-(h-2*rx)}a${rx} ${rx} 0 0 1 ${rx} ${-rx}z `;}return m;});return d.trim();}
const ICON={};for(const [k,v] of Object.entries(RAW))ICON[k]=toPath(v);
const key=n=>n.replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
const ic=(n,cls='')=>{if(!ICON[n])throw new Error('icon '+n);return `<svg class="ic${cls?' '+cls:''}" viewBox="0 0 24 24" aria-hidden="true"><path d="{{I.${key(n)}}}"></path></svg>`;};
const esc=s=>s.replace(/&(?!amp;|#)/g,'&amp;');
function act(target){ // returns attribute string for a button/anchor target
  if(!target)return {tag:'button',attr:' type="button"'};
  if(target.startsWith('@'))return {tag:'a',attr:` href="${target.slice(1)}.dc.html"`};
  return {tag:'button',attr:` type="button" onClick="{{go.${target}}}"`};}
const NAVS=[['Home','home','Home'],['Tasks','tasks','Dashboard'],['Fleet','scooter','Vehicles'],['Payments','card','Transactions'],['Profile','user','Profile']];

const MAPS={
 a:{roads:['M0 30H120','M0 62H120','M38 0V90','M84 0V90'],minor:['M0 46H120','M60 0V90','M0 90L60 40L120 6'],blocks:[[4,4,28,20],[44,4,34,20],[90,4,26,20],[4,36,28,20],[66,36,14,20],[90,36,26,20],[4,68,28,18],[44,68,34,18],[90,68,26,18]],park:[44,36,14,20],route:'M14 78L38 62L38 30L84 30L106 14'},
 b:{roads:['M0 20H120','M0 70H120','M46 0V90','M100 0V90'],minor:['M0 45H120','M22 0V90','M74 0V90'],blocks:[[4,26,14,14],[26,26,16,14],[50,26,20,14],[78,26,18,14],[4,50,14,14],[26,50,16,14],[50,50,20,14],[78,50,18,14],[104,26,14,40]],park:[50,2,46,14],route:'M10 20L46 20L46 70L100 70'},
 c:{roads:['M0 24H120','M0 66H120','M30 0V90','M92 0V90'],minor:['M0 45H120','M60 0V90'],blocks:[[4,4,22,16],[36,4,50,16],[98,4,18,16],[4,30,22,30],[36,30,20,30],[66,30,22,30],[98,30,18,30],[4,72,22,14],[36,72,50,14]],park:[98,72,18,14],route:'M12 70C40 70 40 24 70 24S108 40 108 18'}};
function mapSvg(v,w,h,ride){const m=MAPS[v]||MAPS.a;const r=m.route;const end=r.match(/(-?[\d.]+)[ ,](-?[\d.]+)\s*$/);const st=r.match(/^M(-?[\d.]+)[ ,](-?[\d.]+)/);
 return '<div class="map" style="width:'+w+';height:'+h+'" aria-hidden="true"><svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice">'+
  m.blocks.map(b=>'<rect class="blk" x="'+b[0]+'" y="'+b[1]+'" width="'+b[2]+'" height="'+b[3]+'" rx="3"></rect>').join('')+
  '<rect class="pk" x="'+m.park[0]+'" y="'+m.park[1]+'" width="'+m.park[2]+'" height="'+m.park[3]+'" rx="3"></rect>'+
  m.minor.map(p=>'<path class="rd2" d="'+p+'"></path>').join('')+m.roads.map(p=>'<path class="rd" d="'+p+'"></path>').join('')+
  '<path class="rt" d="'+r+'"></path><circle class="st" cx="'+st[1]+'" cy="'+st[2]+'" r="4.5"></circle><circle class="en" cx="'+end[1]+'" cy="'+end[2]+'" r="4.5"></circle>'+
  (ride?'<circle class="st" r="3.5" data-ride="1" cx="'+st[1]+'" cy="'+st[2]+'"></circle>':'')+'</svg></div>';}
function ringSvg(val,max,label,opts){const pct=Math.max(0,Math.min(1,val/max));const v=(pct*75).toFixed(2);const light=opts.includes('light'),sm=opts.includes('sm');
 return '<div class="ringwrap'+(sm?' sm':'')+'" role="img" aria-label="'+label+': '+val+' of '+max+'"><svg class="ring'+(light?' light':'')+'" viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="evgLime" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EEFF9E"></stop><stop offset="1" stop-color="#B8E62E"></stop></linearGradient></defs><g transform="rotate(135 100 100)">'+
  '<circle class="tk" cx="100" cy="100" r="99" pathLength="100" stroke-dasharray="0.35 1.5"></circle><circle class="tr" cx="100" cy="100" r="84" pathLength="100" stroke-dasharray="75 100"></circle><circle class="va" cx="100" cy="100" r="84" pathLength="100" stroke-dasharray="'+v+' 100" data-v="'+v+'"></circle></g></svg>'+
  '<div class="ringc"><span class="big" data-count="'+val+'"'+(val%1?' data-dec="1"':'')+'>'+val+'</span><span class="lbl">'+label+'</span></div></div>';}
function cellsHtml(pct,cls){const n=Math.round(pct/5);let h='';for(let i=0;i<20;i++)h+='<i'+(i<n?' class="f"':'')+'></i>';return '<div class="cells'+(cls?' '+cls:'')+'" role="img" aria-label="Charge '+pct+'%">'+h+'</div>'+((cls||'').includes('bare')?'':'<div class="cellsx"><span>0</span><span>50</span><span>100</span></div>');}
function macro(s){
  s=s.replace(/\{IMG:(\w+)\}/g,(_,n)=>({mink:'/_blob/a1ec5953b16879eb5737c8957bf93da4',pro:'/_blob/56eda9482ba4771d98d12bace1d4d254'})[n]||('img/'+n+'.png'));
  s=s.replace(/{LOGO}/g,'/_blob/c50de455d69dc6bc7842d549511fba86');
  s=s.replace(/\{ic:([\w-]+)(?::([\w ]+))?\}/g,(_,n,c)=>ic(n,c));
  s=s.replace(/\[\[(\w+):?([^\]]*)\]\]/g,(m,name,arg)=>{const a=arg.split('|');
    switch(name){
    case 'bar':{const t=act(a[1]);return `<div class="ab"><${t.tag} class="ib" aria-label="Back"${t.attr}>${ic('chevron-left','s24')}</${t.tag}><span class="t">${a[0]}</span>${a[2]||''}</div>`;}
    case 'close':{const t=act(a[1]);return `<div class="ab"><${t.tag} class="ib" aria-label="Cancel"${t.attr}>${ic('x','s24')}</${t.tag}><span class="t">${a[0]}</span><button type="button" class="tlink">Save draft</button></div>`;}
    case 'root':return `<div class="ab root"><span class="t">${a[0]}</span><button type="button" class="ib" aria-label="Search">${ic('search','s24')}</button><button type="button" class="ib" aria-label="More">${ic('more','s24')}</button></div>`;
    case 'step':{const [n,tot]=a[0].split('/').map(Number);let seg='';for(let i=1;i<=tot;i++)seg+=`<i${i<=n?' class="on"':''}></i>`;return `<div class="stp"><div class="h"><span class="cp">Step ${n} of ${tot}</span><span class="c2">${a[1]}</span></div><div class="seg">${seg}</div></div>`;}
    case 'nav':return `<nav class="nav">${NAVS.map(([l,i,f])=>`<a href="${f}.dc.html"${l===a[0]?' class="on"':''}><span class="pl">${ic(i,'s24'.replace('s24',''))}</span>${l}</a>`).join('')}</nav>`;
    case 'f':{const [st,label,val,hint,lead,trail]=a;const ph=val.startsWith('~');const hi=hint?`<p class="hint">${st==='err'?ic('alert','s16'):st==='ok'?ic('check','s16'):''}${hint}</p>`:'';
      const inp=ph?`<input aria-label="${label}" placeholder="${val.slice(1)}">`:`<input aria-label="${label}" defaultValue="${val}">`;
      return `<div class="fld${st?' '+st:''}"><label>${label}</label><div class="box">${lead?ic(lead):''}${inp}${trail?ic(trail):''}</div>${hi}</div>`;}
    case 'sel':{const [st,label,val,hint]=a;return `<div class="fld${st?' '+st:''}"><label>${label}</label><div class="box"><span class="v${val.startsWith('~')?' c3':''}">${val.replace(/^~/,'')}</span>${ic('chevron-down')}</div>${hint?`<p class="hint">${st==='err'?ic('alert','s16'):''}${hint}</p>`:''}</div>`;}
    case 'ta':{const [st,label,val,hint]=a;return `<div class="fld${st?' '+st:''}"><label>${label}</label><div class="box ta"><span class="v${val.startsWith('~')?' c3':''}">${val.replace(/^~/,'')}</span></div>${hint?`<p class="hint">${st==='err'?ic('alert','s16'):''}${hint}</p>`:''}</div>`;}
    case 'kv':return `<div class="kv"><span>${a[0]}</span><b>${a[1]}</b></div>`;
    case 'tot':return `<div class="kv tot"><span>${a[0]}</span><b>${a[1]}</b></div>`;
    case 'bdg':return `<span class="bdg ${a[0]}">${a[1]}</span>`;
    case 'bn':{const icn={ok:'check',wn:'alert',er:'alert',in:'info',off:'wifi-off'}[a[0]];return `<div class="bn ${a[0]}">${ic(icn)}<span>${a[1]}</span></div>`;}
    case 'btn':{const [style,label,target]=a;if(style==='off')return `<button type="button" class="btn p" disabled>${label}</button>`;if(style==='load')return `<button type="button" class="btn p" aria-busy="true"><span class="spin"></span>${label||'Processing…'}</button>`;const t=act(target);return `<${t.tag} class="btn ${style}"${t.attr}>${label}</${t.tag}>`;}
    case 'go':{const t=act(a[0]);return t.attr;}
    case 'chips':{const on=+a[0];return `<div class="chips">${a.slice(1).map((c,i)=>`<button type="button" class="chip${i===on?' on':''}">${c}</button>`).join('')}</div>`;}
    case 'st':return `<div class="row between" style="padding-top:8px"><h3 class="h3">${a[0]}</h3>${a[1]?`<button type="button" class="lnk">${a[1]}</button>`:''}</div>`;
    case 'opt':{const [kind,on,label,sub]=a;const box=kind==='r'?`<span class="rb${on==='1'?' on':''}"></span>`:`<span class="cb${on==='1'?' on':''}">${on==='1'?ic('check','s16'):''}</span>`;return `<div class="opt">${box}<div class="grow col"><span class="${sub?'bm':''}">${label}</span>${sub?`<span class="cap c2">${sub}</span>`:''}</div></div>`;}
    case 'otp':{const [st,v,act2]=a;let o='';for(let i=0;i<6;i++)o+=`<span${(+act2===i)?' class="a"':''}>${v[i]||''}</span>`;return `<div class="otp${st?' '+st:''}" role="group" aria-label="One-time code">${o}</div>`;}
    case 'bar2':{return `<div class="row g8"><div class="bar ${a[1]||''}"><i style="width:${a[0]}%"></i></div><span class="h3">${a[2]||a[0]+'%'}</span></div>`;}
    case 'si':return '<div class="si"></div>';
    case 'ring':return ringSvg(+a[0],+a[1],a[2],a[3]||'');
    case 'cells':return cellsHtml(+a[0],a[1]||'');
    case 'map':return mapSvg(a[0],a[1]||'64px',a[2]||'64px',a[3]==='ride');
    default: throw new Error('macro '+name);}
  });
  return s;}
function head(title){return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${esc(title)}</title>\n<script src="./support.js"></script>\n<link rel="stylesheet" href="./evegah.css">
<link rel="stylesheet" href="./theme-v2.css">\n</head>\n<body>\n<x-dc>\n<helmet>\n<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Geist+Mono:wght@400;500;600&display=swap" rel="stylesheet">\n<style>body{margin:0}</style>\n</helmet>\n`;}
const modules=[];
for(const f of fs.readdirSync(SRC).filter(f=>f.endsWith('.src.html')).sort()){
  const text=fs.readFileSync(path.join(SRC,f),'utf8');
  const nl=text.indexOf('\n');const meta=JSON.parse(text.slice(0,nl));
  const parts=text.slice(nl+1).split(/^@@ /m).slice(1);
  const screens=parts.map(p=>{const e=p.indexOf('\n');const [id,title]=p.slice(0,e).split('|').map(x=>x.trim());return {id,title,body:p.slice(e+1)};});
  const used=new Set();
  let body='';
  screens.forEach((s,i)=>{let b=macro(s.body);const hasFoot=/class="(ft|nav)[ "]/.test(b)||/<nav class="nav"/.test(b);
    if(!/class="si"/.test(b))b='<div class="si"></div>\n'+b;
    if(!/class="gi/.test(b)&&!s.body.includes('NOGI'))b+=hasFoot?'<div class="gi"></div>':'<div class="gi bg"></div>';
    b=b.replace('NOGI','');
    body+=`<sc-if value="{{is.${s.id}}}" hint-placeholder-val="{{ ${i===0?'true':'false'} }}">\n<div class="scr" aria-label="${esc(s.title)}">\n${b.trim()}\n</div>\n</sc-if>\n`;});
  body.replace(/\{\{I\.(\w+)\}\}/g,(_,k)=>used.add(k));
  const icons={};for(const [k,v] of Object.entries(ICON))if(used.has(key(k)))icons[key(k)]=v;
  const ids=screens.map(s=>s.id);
  const props=JSON.stringify({screen:{editor:null,default:ids[0],tsType:'string'},$preview:{width:390,height:844}});
  const script=`<script type="text/x-dc" data-dc-script data-props='${props}'>\nconst ICONS=${JSON.stringify(icons)};\nconst IDS=${JSON.stringify(ids)};\nclass Component extends DCLogic {\n  renderVals() {\n    const cur=(this.state&&this.state.scr)||this.props.screen||IDS[0];\n    const is={},go={};\n    IDS.forEach(i=>{is[i]=i===cur;go[i]=()=>this.setState({scr:i});});\n    return { is, go, I: ICONS };\n  }\n}\n</script>\n</body>\n</html>\n`;
  const out=head(meta.title)+`<div style="width: 390px; height: 844px; overflow: hidden">\n${body}</div>\n</x-dc>\n`+script;
  fs.writeFileSync(path.join(ROOT,meta.file+'.dc.html'),out);
  // wrappers
  const wraps=[];
  for(const s of screens){const code=s.title.split(' ')[0];const fname='S'+code.replace(/\./g,'-')+'.dc.html';
    const w=head(s.title)+`<div style="width: 390px; height: 844px">\n<dc-import name="${meta.file}" screen="${s.id}" hint-size="390px,844px"></dc-import>\n</div>\n</x-dc>\n<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":844}}'>\nclass Component extends DCLogic {\n  renderVals() { return {}; }\n}\n</script>\n</body>\n</html>\n`;
    fs.writeFileSync(path.join(ROOT,fname),w);wraps.push({file:fname,title:s.title});}
  modules.push({meta,file:meta.file+'.dc.html',wraps,size:out.length});
}
fs.writeFileSync(path.join(__dirname,'modules.json'),JSON.stringify(modules.map(m=>({file:m.file,page:m.meta.page,pageName:m.meta.pageName,title:m.meta.title,flowTitle:m.meta.flowTitle,row:m.meta.row||0,size:m.size,wraps:m.wraps})),null,1));
console.log(modules.map(m=>m.file+' '+m.size+' chars, '+m.wraps.length+' screens').join('\n'));
