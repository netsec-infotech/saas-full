// Minimal static server for the local preview: node serve.js [port]
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'preview'),PORT=+process.argv[2]||5178;
const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript'};
http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p==='/')p='/index.html';
  const f=path.join(ROOT,path.normalize(p));
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){res.writeHead(404);return res.end('Not found');}
  res.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
}).listen(PORT,'127.0.0.1',()=>console.log('Preview on http://localhost:'+PORT));
