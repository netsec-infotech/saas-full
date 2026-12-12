// Writes project/canvas.json from modules.json (+ extra boards)
const fs=require('fs'),path=require('path');
const mods=JSON.parse(fs.readFileSync(path.join(__dirname,'modules.json'),'utf8'));
const extra=fs.existsSync(path.join(__dirname,'extra.json'))?JSON.parse(fs.readFileSync(path.join(__dirname,'extra.json'),'utf8')):{boards:{},notes:{}};
const pages=[['p00','00 — Overview (start here)'],['p03','03 — Authentication & Onboarding'],['p04','04 — Employee Dashboard'],['p05','05 — New Ride'],['p06','06 — Retain Ride'],['p07','07 — Extend Ride'],['p08','08 — Exchange Ride'],['p08r','08b — Return Ride & Settlement'],['p09','09 — Battery Management'],['p10','10 — Vehicle Management'],['p11','11 — Maintenance'],['p12','12 — Transactions & Invoices'],['p13','13 — Profile & Settings'],['p14','14 — Prototype & User Flows'],['p15','15 — Developer Handoff']].map(([id,name])=>({id,name}));
const W=390,H=844,GX=80,GY=200,PER=9;
const boards={},order=[],notes={};const rowsUsed={};
for(const m of mods){const pg=m.page;let row=rowsUsed[pg]||0;
  const items=[{file:m.file,title:m.flowTitle}].concat(m.wraps.map(w=>({file:w.file,title:w.title})));
  items.forEach((it,i)=>{const r=row+Math.floor(i/PER),c=i%PER;boards[it.file]={x:c*(W+GX),y:r*(H+GY),w:W,h:H,title:it.title,page:pg,is_interactive:true};order.push(it.file);});
  rowsUsed[pg]=row+Math.ceil(items.length/PER);
  const pname=pages.find(p=>p.id===pg).name;
  if(!notes['t_'+pg])notes['t_'+pg]={x:0,y:-320,text:pname,kind:'title1',maxW:PER*(W+GX)-GX,page:pg};
}
for(const [k,v] of Object.entries(extra.boards)){boards[k]=v;order.push(k);}
Object.assign(notes,extra.notes);
const canvas={v:3,createdOnFiles:{v:1,at:'2026-12-09T09:00:00Z'},title:'Evegah Employee Operations App',launch:extra.launch||{view:'canvas',page:'p00'},pages,boards,order,notes,designSystems:[]};
fs.writeFileSync(path.join(__dirname,'root','project','canvas.json'),JSON.stringify(canvas,null,1));
console.log('boards',order.length);
