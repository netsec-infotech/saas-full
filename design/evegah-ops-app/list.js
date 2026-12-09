// node list.js [filter-regex] -> publish_files entries
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'root','project');const re=process.argv[2]?new RegExp(process.argv[2]):null;
const out=fs.readdirSync(dir).filter(f=>!re||re.test(f)).map(f=>({as:'project/'+f,path:path.join(dir,f).split(path.sep).join('/')}));
console.log(JSON.stringify(out));
