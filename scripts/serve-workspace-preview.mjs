import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
const root=resolve('dist');const types={'.js':'application/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2'};
createServer(async(req,res)=>{try{let file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}try{if((await stat(file)).isDirectory())file=resolve(file,'index.html');}catch{if(extname(file)){res.writeHead(404).end();return;}file=resolve(root,'index.html');}const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(data);}catch{res.writeHead(500).end();}}).listen(8091,'127.0.0.1',()=>console.log('Learning workspace export ready at http://127.0.0.1:8091'));
