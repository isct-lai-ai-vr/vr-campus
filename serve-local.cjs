const fs=require('fs'),path=require('path'),root=__dirname
require('http').createServer((req,res)=>{
try{
let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
if(name.endsWith('/'))name+='index.html'
const f=path.resolve(root,'.'+name)
if(!f.startsWith(root+path.sep)||name.includes('/.')||name.includes('\\')||!['.html','.css','.js','.json','.glb','.fbx','.png','.jpg','.jpeg','.webp','.unityweb','.wasm','.ico','.svg','.bin','.data','.woff2'].includes(path.extname(f).toLowerCase()))throw Error()

const type={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.json':'application/json'}[path.extname(f)]||'application/octet-stream'
res.writeHead(200,{'Content-Type':type,'Content-Length':fs.statSync(f).size})
fs.createReadStream(f).pipe(res)
}catch{res.writeHead(404);res.end()}
}).listen(8765,'127.0.0.1',()=>console.log('http://127.0.0.1:8765/'))

