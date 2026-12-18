// FLIGHTLINE • Alder Isles | standalone game builder + 20-seat WebSocket host
// On Node 22 or newer run: node flightline.cjs build
// Then run: node flightline.cjs
// The build installs the listed npm dependencies and generates Flightline.html.
'use strict';
const manifest={
  "name": "flightline-isles",
  "version": "9.1.0",
  "private": true,
  "scripts": {
    "start": "node flightline.cjs",
    "build": "node flightline.cjs build"
  },
  "engines": {
    "node": ">=22"
  },
  "dependencies": {
    "ws": "8.23.2",
    "three": "0.170.0",
    "esbuild": "0.28.2",
    "@fontsource/barlow-condensed": "5.3.1",
    "@fontsource-variable/manrope": "5.3.2"
  }
};
if(process.argv[2]==='build'){
  process.chdir(__dirname);
  const files=require('node:fs'),path=require('node:path');
  files.writeFileSync('package.json',JSON.stringify(manifest,null,2));
  require('node:child_process').execFileSync(process.platform==='win32'?'npm.cmd':'npm',['install','--no-audit','--no-fund'],{stdio:'inherit',shell:process.platform==='win32'});
  const text=file=>files.readFileSync(path.join(__dirname,'node_modules',file));
  // Optional build-time mesh replacement: put a licensed, gear-up ASCII or binary STL
  // in meshes/NN.stl (01..56, as shown in the hangar). X right, Y nose, Z up.
  // For multiple materials use NN-rrggbb.stl parts in a common coordinate frame.
  const parts={};
  if(files.existsSync('meshes'))for(const file of files.readdirSync('meshes').sort()){
   const hit=/^(\d\d)(?:-([a-f\d]{6}))?\.stl$/i.exec(file);if(!hit)continue;
   const id=+hit[1]-1;if(id<0||id>=56)throw Error('Unknown aircraft '+file);
   const buf=files.readFileSync(path.join('meshes',file)),arr=[];
   if(buf.length>=84&&84+50*buf.readUInt32LE(80)===buf.length){
    for(let i=84;i<buf.length;i+=50)for(let k=0;k<9;k++)arr.push(buf.readFloatLE(i+12+4*k))
   }else for(let m of buf.toString().matchAll(/\bvertex\s+([+.\de-]+)\s+([+.\de-]+)\s+([+.\de-]+)/gi))arr.push(+m[1],+m[2],+m[3]);
   if(!arr.length||arr.length%9||arr.some(v=>!Number.isFinite(v)))throw Error('Invalid STL '+file);
   const floats=Buffer.alloc(arr.length*4);arr.forEach((v,i)=>floats.writeFloatLE(v,i*4));
   (parts[id]??=[]).push([parseInt(hit[2]||'d2dce3',16),floats.toString('base64')])
  }
  const prepare=simulator.toString().replace('const workshop={};','const workshop='+JSON.stringify(parts)+';');
  const imports=[...new Set([...simulator.toString().matchAll(/\bT\.(\w+)/g)].map(m=>m[1]))].join(',');
  const code=require('esbuild').buildSync({stdin:{contents:"import {"+imports+"} from 'three';const T={"+imports+"};("+launch.toString()+")(T,"+prepare+");",resolveDir:__dirname},bundle:true,write:false,minify:true,format:'iife',target:'es2020',charset:'utf8'}).outputFiles[0].text;
  const attributions='Aircraft sound recordings / edited excerpts, EQ and looping / CC0 1.0\nhttps://creativecommons.org/publicdomain/zero/1.0/\nhttps://freesound.org/people/JLWSound/sounds/322321/\nhttps://freesound.org/people/craigsmith/sounds/437838/\nhttps://freesound.org/people/craigsmith/sounds/437862/\nhttps://freesound.org/people/surrey_film/sounds/162240/\nhttps://freesound.org/people/papedo/sounds/478218/\nhttps://freesound.org/people/craigsmith/sounds/437911/\nhttps://freesound.org/people/Bryce835/sounds/677369/\nhttps://freesound.org/people/flood-mix/sounds/504723/\nhttps://freesound.org/people/PostProdDog/sounds/536510/\nhttps://freesound.org/people/Rudmer_Rotteveel/sounds/343746/\nhttps://freesound.org/people/Sandermotions/sounds/276296/\nhttps://freesound.org/people/craigsmith/sounds/437799/\n'+['three','@fontsource/barlow-condensed','@fontsource-variable/manrope'].map(name=>text(name+'/LICENSE').toString()).join('\n');
  let html=page().replace('GAME_CODE',()=>code.replace(/<\/script/gi,'<\\/script')).replace('BARLOWFONT',text('@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2').toString('base64')).replace('MANROPEFONT',text('@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2').toString('base64'));
  files.writeFileSync('Flightline.html',html+'\n<!--\n'+attributions.replaceAll('-->','-- >')+'\n-->');console.log('Built Flightline.html');process.exit(0)
}
// Flightline | one shared airspace. The server relays aircraft only, never pilot-supplied text.
'use strict';
const { WebSocketServer, WebSocket }=require('ws');
const {createServer}=require('node:http'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const html=fs.readFileSync(__dirname+'/Flightline.html'),gzip=zlib.gzipSync(html,{level:8});
const etag='"'+crypto.createHash('sha256').update(html).digest('hex').slice(0,24)+'"';
const room=new Set();
const http=createServer((req,res)=>{
 const path=req.url.split('?')[0];
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 if(path==='/download/Flightline-7.1.html'||path==='/download/Flightline-7.1.webp'||path==='/download/Flightline-7.0.html'||path==='/download/Flightline-7.0.webp'||path==='/download/Flightline-6.1.html'||path==='/download/Flightline-6.1.webp'||path==='/download/Flightline-6.0.html'||path==='/download/Flightline-6.0.webp'||path==='/download/Flightline-5.0.2.html'||path==='/download/Flightline-5.0.2.webp'||path==='/download/Flightline-5.0.1.html'||path==='/download/Flightline-5.0.1.webp'||path==='/download/Flightline-5.0.html'||path==='/download/Flightline-5.0.webp'||path==='/download/Flightline-4.1.html'||path==='/download/Flightline-4.1.webp'||path==='/download/Flightline-4.0.html'||path==='/download/Flightline-4.0.webp'||path==='/download/Flightline-3.2.html'||path==='/download/Flightline-3.2.webp'||path==='/download/Flightline-3.1.html'||path==='/download/Flightline-3.1.webp'){
  const art=path.endsWith('.webp'),file=art?artwork:html;
  res.writeHead(200,{'Content-Type':art?'image/webp':'text/html; charset=utf-8','Content-Disposition':'attachment; filename="'+path.split('/').pop()+'"','Content-Length':file.length});
  res.end(req.method==='HEAD'?null:file);return
 }
 if(path==='/health'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({pilots:room.size,capacity:20}));return}
 if(path==='/arcade'){
  res.setHeader('Content-Security-Policy',"frame-ancestors https://thearcade.ct.ws; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src wss://flightline-isles.onrender.com/airspace; base-uri 'none'; form-action 'none'");
 }
 if(!['/','/index.html','/Flightline.html','/arcade'].includes(path)){res.writeHead(404);res.end();return}
 if(req.headers['if-none-match']===etag){res.writeHead(304);res.end();return}
 const zip=/\bgzip\b/.test(req.headers['accept-encoding']||'');
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Vary':'Accept-Encoding','ETag':etag,'Cache-Control':'public,max-age=0,must-revalidate',...(zip?{'Content-Encoding':'gzip'}:{})});
 res.end(req.method==='HEAD'?null:zip?gzip:html);
});
const ws=new WebSocketServer({noServer:true,maxPayload:32,perMessageDeflate:false});
let loop=null,tick=0;
http.on('upgrade',(req,socket,head)=>{
 const origin=req.headers.origin;
 if(req.url!=='/airspace'||!origin||!['https://'+req.headers.host,'http://'+req.headers.host].includes(origin))return socket.destroy();
 ws.handleUpgrade(req,socket,head,s=>ws.emit('connection',s));
});
// Optional arcade pulse game. The server owns participation, game hits and cooldowns.
// A random in-memory ticket keeps the same shield and timer across pause/rejoin.
const returns=new Map(),armed=id=>id>=10&&id<20||id>=35&&id<50;
function info(s,msg){if(s.readyState===1&&s.bufferedAmount<16384)s.send(JSON.stringify(msg))}
function broadcast(msg){for(const s of room)info(s,msg)}
function stateFor(s){
 let m=s.match;
 if(!m||!s.packet)return;
 let active=m.active;
 broadcast({arena:s.id,active,hp:m.hp,wait:Math.max(0,m.lock-Date.now()),score:m.score})
}
function battle(s,b,now){
 if(b.length===13&&b[0]===70&&!s.ticket){
  for(let [k,item] of returns)if(item.expires<now)returns.delete(k);
  const key=b.subarray(1).toString('hex');
  if([...room].some(p=>p!==s&&p.ticket===key))return;
  s.ticket=key;
  if(returns.has(key)){s.match=returns.get(key).match;returns.delete(key)}
  for(let p of room)if(p!==s&&p.packet&&p.match.active)info(s,{arena:p.id,active:true,hp:p.match.hp});
  return
 }
 if(!s.packet||!s.ticket||b.length!==1||now-s.last>1200)return;
 const m=s.match;
 if(b[0]===1||b[0]===2){
   if(b[0]===1)uncouple(s);if(b[0]===1||now>=m.lock)m.active=b[0]===1;
   stateFor(s);return
 }
 if(b[0]!==3||!armed(s.packet[1])||!m.active||s.packet[19]||now<m.next||m.hp<=0)return;
 m.lock=now+30000;m.next=now+190;
 const h=s.packet.readInt16LE(12)/10000,t=s.packet.readInt16LE(14)/10000;
 const aim=[Math.sin(h)*Math.cos(t),Math.sin(t),-Math.cos(h)*Math.cos(t)];
 let chosen=null,range=1450;
 for(let p of room){
  if(p===s||!p.match.active||p.match.hp<=0||!p.packet||p.packet[19]||now-p.last>1200)continue;
  let dx=p.x-s.x,dy=p.y-s.y,dz=p.z-s.z;
  let z=dx*aim[0]+dy*aim[1]+dz*aim[2];
  if(z<8||z>=range)continue;
  if(dx*dx+dy*dy+dz*dz-z*z<(15+.047*z)**2){chosen=p;range=z}
 }
 let hit=chosen?.id||0;
 if(chosen){
  const other=chosen.match;other.lock=now+30000;other.hp--;
  if(!other.hp)m.score++;
  stateFor(chosen)
 }
 broadcast({pulse:s.id,hit,range:Math.round(range),down:!!chosen&&chosen.match.hp===0});
 if(chosen&&!chosen.match.hp)stateFor(s)
}

function uncouple(s){
 s.want=false;
 const peer=s.partner;
 if(peer){s.partner=peer.partner=null;info(peer,{tow:0});info(s,{tow:0})}
}
function hitch(s){
 if(s.partner){uncouple(s);return}if(s.want){s.want=false;info(s,{tow:0});return}
 if(!s.packet||!s.packet[19]||s.match.active)return info(s,{tow:-2});
 s.want=true;
 const glider=s.packet[1]===55;
 let pair=[...room].find(p=>p!==s&&p.want&&!p.partner&&p.packet?.[19]&&!p.match.active&&(p.packet[1]===55)!==glider&&Date.now()-p.last<1300&&Math.hypot(p.x-s.x,p.y-s.y,p.z-s.z)<160);
 if(!pair)return info(s,{tow:-1});
 s.want=pair.want=false;s.partner=pair;pair.partner=s;
 info(s,{tow:pair.id});info(pair,{tow:s.id})
}
function sendWorld(){
 tick++;const now=Date.now();
 for(const dest of room){
   if(now-dest.last>13000){dest.terminate();continue}
   if(!dest.packet||dest.readyState!==WebSocket.OPEN||dest.bufferedAmount>8192)continue;
   const frames=[];
   for(const src of room){
     if(src===dest||!src.packet)continue;
     const distance=(dest.x-src.x)**2+(dest.z-src.z)**2;
     const interval=distance>12000**2?10:distance>4000**2?5:distance>1800**2?2:1;
     if(tick%interval===0&&now-src.last<4000)frames.push(dest.revision8&&src.fracture8?src.fracture8:src.packet);
   }
   if(frames.length)dest.send(Buffer.concat(frames),{binary:true});
 }
}
ws.on('connection',s=>{
 if(room.size>=20){s.close(4001,'Airspace full');return}
 let id=1;while([...room].some(p=>p.id===id))id++;
 s.match={active:false,hp:5,score:0,lock:0,next:0};s.id=id;s.last=Date.now();s.bucket=Date.now();s.count=0;room.add(s);
 s.send(JSON.stringify({id}));
 if(!loop)loop=setInterval(sendWorld,100);
 s.on('error',()=>s.terminate());
 s.on('close',()=>{
   uncouple(s);if(s.ticket&&s.match.active){
    if(s.match.hp<=0){s.match.hp=5;s.match.next=Date.now()+1800}
    if(returns.size>=100)returns.delete(returns.keys().next().value);
    returns.set(s.ticket,{match:s.match,expires:Date.now()+31000})
   }
   room.delete(s);if(!room.size){clearInterval(loop);loop=null}
   for(let p of room)if(p.readyState===1)p.send(JSON.stringify({left:s.id}));
 });
 s.on('message',(b,binary)=>{
   let now=Date.now();
   if(now-s.bucket>=1000){s.bucket=now;s.count=0}
   if(++s.count>26||!binary)return s.close(1008,'Bad packet');
   if(b.length===1&&b[0]===7){hitch(s);return}
   if(b.length===1&&b[0]===8){uncouple(s);return}
   if(b.length===1||b.length===13){battle(s,b,now);return}
   if(b.length!==20||b[1]>=56||b[18]>31||b[19]>1)return s.close(1008,'Bad telemetry');
   const x=b.readInt32LE(2)/10,z=b.readInt32LE(6)/10,y=b.readUInt16LE(10)/(b[18]&8?1:4);
   if(Math.max(Math.abs(x),Math.abs(z))>100000||y>65535)return s.close(1008,'Off map');
   const init=!s.packet||b[1]!==s.packet[1];
   if(init||!b[19]&&s.want||s.partner&&Math.hypot(x-s.partner.x,y-s.partner.y,z-s.partner.z)>193)uncouple(s);
   s.revision8=!!(b[0]&128);
   const breaks=s.revision8?b[0]&63:0;
   b[0]=s.id;s.packet=b;s.fracture8=null;
   if(breaks){
    const copy=s.fracture8=Buffer.from(b);copy[1]|=(breaks&48)<<2;copy[18]|=(breaks&15)<<4
   }s.x=x;s.y=y;s.z=z;s.last=now;
   if(init&&s.ticket)stateFor(s);
 });
});
http.listen(Number(process.env.PORT)||10000,'0.0.0.0',()=>console.log('Flightline ready'));

// Gallery artwork is served separately to keep the playable HTML small.
const artwork=Buffer.from([
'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'
].join(''),'base64');

function page(){return String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>Flightline • Alder Isles • 9.1.0</title>
<style>
@font-face{font-family:Barlow;src:url(data:font/woff2;base64,BARLOWFONT);font-weight:700}
@font-face{font-family:Manrope;src:url(data:font/woff2;base64,MANROPEFONT);font-weight:200 800}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
:root{--hot:#ff5929;--ink:#0a1929;--faint:#b4c6d2;--line:#ffffff38;--small:clamp(10px,1vw,13px)}
html,body{padding:0;margin:0;overflow:hidden;width:100%;height:100%;background:#122f4b;color:white;font:650 14px Manrope,Arial,sans-serif;user-select:none;touch-action:none}
button,select{font:inherit;color:inherit;cursor:pointer;-webkit-appearance:none;appearance:none;border:0;background:none;padding:0}
button:hover,select:hover{filter:brightness(1.15);background-color:#ffffff25}
button:active{transform:scale(.975)}button:focus-visible,select:focus-visible{outline:2px solid white;outline-offset:3px}
button{display:inline-flex;gap:9px;align-items:center;justify-content:center;font-weight:800;transition:background .16s}
option{background:#0a1929;color:#fff}
[hidden]{display:none!important}
#view,#hud,.screen{position:absolute;inset:0;width:100%;height:100%}
#hud{pointer-events:none}
#home{pointer-events:none;background:linear-gradient(90deg,#061625e8,#091b2eb3 23%,transparent 61%),linear-gradient(0deg,#081827aa,transparent 26%,transparent 82%,#0c233b73)}
#home button,#home select,#home .panel,#home .controls{pointer-events:auto}
.top,.row{display:flex;align-items:center;gap:12px}
.top{position:absolute;top:4.7%;left:4.6%;right:4.6%;justify-content:space-between}
.brand{display:flex;align-items:center;gap:9px;font:italic 700 clamp(22px,2.6vw,40px)/1 Barlow;letter-spacing:.025em}
.brand svg{width:1.46em;fill:currentColor}
.tool,.prev,.next,.mode{height:40px;min-width:40px;padding:0 13px;background:#091f3785;border:1px solid var(--line);border-radius:7px;font-size:var(--small);backdrop-filter:blur(12px)}
.mode{letter-spacing:.02em;font-size:12px}.mode:before{content:'';height:7px;width:7px;background:#fed273;border-radius:9px}.mode.up:before{background:#70edbc}
.eyebrow,.micro,.cap{font:750 var(--small) Manrope,sans-serif;letter-spacing:.15em;text-transform:uppercase}
.eyebrow{display:flex;align-items:center;gap:12px;color:#e3f1fc}
.eyebrow:before{content:"";background:var(--hot);width:29px;height:3px}
#selection{position:absolute;left:4.8%;top:44%;transform:translateY(-48%);width:40%}
h1,h2,p{margin:0}
h1{font:700 clamp(55px,min(8vw,13.1vh),164px)/.91 Barlow,sans-serif;letter-spacing:-.021em;text-transform:uppercase;margin:2.4vh 0;text-shadow:0 3px 25px #0001}
.nose{color:#ff6631}
.micro{color:var(--faint);font-size:10px;letter-spacing:.13em}
#stats{display:flex;margin:3.2vh 0 3.9vh;gap:clamp(15px,2.6vw,55px)}
#stats strong{display:block;font-size:clamp(16px,1.6vw,26px);font-weight:800;letter-spacing:-.04em;margin-top:2px}
#stats small{font-size:11px;color:#cddfe7;letter-spacing:.01em}
#choose{padding:0 21px;background:white;color:#0a1c30;font-size:13px;border-radius:6px;height:42px}
.prev,.next{font:26px/1 Arial;padding:0;height:42px;width:42px;min-width:32px}
.prev:hover,.next:hover{background:var(--hot)}
#count{font:700 16px Barlow;letter-spacing:.12em;color:#fff}
#count i{font-style:normal;color:#b6d2df}
#drag{position:absolute;bottom:21%;right:5%;color:#fff;font-size:11px;display:flex;gap:9px;align-items:center;text-shadow:0 1px 5px #0009}
#drag svg{width:24px}
#dispatch{position:absolute;bottom:5.8%;left:4.8%;right:4.8%;display:flex;border:1px solid #ffffff29;background:#08192cec;box-shadow:0 15px 50px #06182f40;border-radius:12px;padding:10px;align-items:center;backdrop-filter:blur(16px)}
#dispatch label{padding:4px 22px;position:relative;flex:1;min-width:0}
#dispatch label+label{border-left:1px solid var(--line)}
#dispatch label:after{position:absolute;content:'⌄';font-size:19px;right:20px;bottom:9px;pointer-events:none}
#dispatch select{display:block;font-size:clamp(12px,1.32vw,19px);width:100%;padding:4px 19px 1px 0;font-weight:800;text-overflow:ellipsis}
.launch{background:var(--hot);padding:0 25px;min-height:54px;gap:25px;color:white;border-radius:6px;text-transform:uppercase;font:700 23px Barlow;letter-spacing:.04em}
.launch:hover{background:#ff7238}#fly{width:22%;min-height:69px;font-size:clamp(21px,1.9vw,29px)}
#fly svg{width:28px}
#hudbar{position:absolute;right:2%;top:3%;display:flex;gap:7px}
#hudbar .tool{font-size:13px;min-width:34px;padding:0 10px;height:35px}
#alert{position:absolute;top:17%;left:50%;transform:translateX(-50%);padding:9px 16px;background:#07172ede;border-left:3px solid var(--hot);font-size:13px;pointer-events:none;text-align:center;max-width:88vw}
.overlay{background:#04132089;display:grid;place-items:center;z-index:15;backdrop-filter:blur(9px)}
.panel{background:#0c2034f7;border:1px solid #ffffff26;border-radius:15px;padding:clamp(18px,3vw,38px);width:min(92%,790px);max-height:90%;overflow:auto;touch-action:pan-y;box-shadow:0 20px 80px #06101aaa}
.panel p{color:#c0d3e6;margin:12px 0;line-height:1.65;font-size:13px}
h2{font:700 clamp(30px,3.7vw,54px)/1 Barlow;text-transform:uppercase;letter-spacing:-.01em}
.panel .row{justify-content:space-between;flex-wrap:wrap}
#fleet{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:19px}
#fleet button{position:relative;padding:9px;text-align:left;align-items:start;flex-direction:column;border-radius:7px;background:#193047;gap:1px;border:1px solid #ffffff0d}
#fleet button:hover,#fleet button.on{border-color:var(--hot);background:#203e57}
#fleet svg{width:100%;height:51px;margin:4px 0}
#fleet small{font-size:10px;color:#bdcdd8}
#fleet b{position:absolute;color:#aec3d4;font:700 12px Barlow}
#guide{display:grid;grid-template-columns:1fr 1fr;gap:0 20px}
#guide div{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #ffffff1e;padding:10px 0;font-size:13px}
kbd{border:1px solid var(--line);padding:4px 8px;border-radius:5px;font-size:11px;font-weight:700}
#chart{display:block;width:100%;max-height:55vh;object-fit:contain;touch-action:none}
#destinations{display:flex;gap:6px;flex-wrap:wrap}
#result .panel{width:min(90%,490px)}
#touch{position:absolute;bottom:18px;left:20px;right:20px;display:flex;justify-content:space-between;align-items:end;pointer-events:none}
#touch>*{pointer-events:auto}
#stick{width:124px;aspect-ratio:1;border:1px solid #ffffff80;border-radius:50%;background:#09213945;position:relative;touch-action:none}
#stick:after,#stick:before{content:'';position:absolute;left:10%;top:50%;width:80%;height:1px;background:#fff6}
#stick:after{transform:rotate(90deg)}
#knob{position:absolute;left:calc(50% - 19px);top:calc(50% - 19px);width:38px;height:38px;border-radius:50%;background:#ffffffa8}
#touch .tool{height:43px;min-width:58px;touch-action:none}
#problem{z-index:30;background:#081727;padding:15%;text-align:center}
@media(max-width:920px),(max-height:530px){
.top{top:3%}.row,.top{gap:6px}.tool,.mode{padding:0 9px;min-width:30px;height:32px;font-size:11px}
#selection{top:44%;width:51%}#dispatch{bottom:3%;padding:6px}#dispatch label{padding:2px 10px}#dispatch label:after{right:8px;bottom:3px}
#fly{min-height:48px;gap:8px;padding:0 10px}#choose,.next,.prev{height:32px;font-size:12px}.next,.prev{font-size:20px;width:32px}#drag{display:none}
#guide{grid-template-columns:1fr}.micro{font-size:9px}#stats{gap:18px}
#hudbar{top:2%;gap:4px}#hudbar .tool{height:29px;font-size:11px;padding:0 7px}
}
@media(max-aspect-ratio:4/5){
#home{background:linear-gradient(180deg,#0415239e,transparent 46%,#0715214d 68%,#061420bf)}
#selection{top:13%;width:91%;transform:none}
h1{font-size:clamp(36px,11vw,73px);margin:10px 0}h1 br{display:none}
#stats{margin:10px 0 15px;gap:25px}
#dispatch{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#dispatch label:nth-child(3){border:0}#dispatch label:nth-child(2){border:0}
#dispatch select{font-size:13px}#fly{width:100%}
.top{left:4%;right:4%}.brand{font-size:20px;gap:5px}.mode{font-size:10px}
#fleet{grid-template-columns:repeat(2,1fr)}#hudbar{top:8%}
}
@media(max-height:430px){h1{font-size:11vh}.micro{font-size:8px}#stats{margin:9px 0 12px}#selection{top:43%}#count{font-size:12px}.eyebrow{font-size:9px}.brand{font-size:20px}#stick{width:90px}#alert{top:25%;font-size:11px}}
#dispatch label:first-child{flex:1.36}
#dispatch label{padding-inline:clamp(9px,1.4vw,23px)}
#dispatch select{font-size:clamp(12px,1.22vw,18px)}
#dispatch label:after{right:9px}
#fly{width:18%}
#pilot.active,.panel .tool.active{background:#12433d;color:#92f5ce;border-color:#54c7a2}
#destinations{display:grid;grid-template-columns:repeat(3,1fr);margin-top:12px}
#destinations button{height:auto;padding:10px;text-align:left;justify-content:start;line-height:1.4}
#destinations b{color:#84eac7;min-width:34px}
#destinations button.active{background:#49281f;color:#ffbf99;border-color:#e47752}
#destinations button.active b{color:#ff9864}
#destinations small{color:#aac3d4;font-size:10px;display:block}
#chart{max-height:40vh}
#systems{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:16px 0}
#systems button{height:auto;min-height:64px;flex-direction:column;gap:4px}
#systems small{font-size:11px;color:#adcad8;font-weight:650}
.altbug{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;padding:13px;background:#071524;border-radius:8px}
.altbug strong{font-size:20px;min-width:112px;text-align:center;color:#94ebc6}
.altbug button{height:30px}
#content .row{gap:8px;justify-content:start}
@media(max-aspect-ratio:4/5){#fly{grid-column:1/-1;width:100%;min-height:40px}#dispatch label{border:none!important}#dispatch select{font-size:13px}#dispatch{bottom:2%}#drag{display:none}#selection{top:12%}}
@media(max-width:790px){#dispatch label{padding-inline:6px}#dispatch label:after{right:4px}#destinations button{padding:5px;font-size:11px;gap:3px}#destinations b{min-width:24px}#pilot{padding:0 6px}#hudbar .tool{padding:0 5px}}
@media(max-width:580px){#destinations{grid-template-columns:1fr 1fr}#chart{max-height:31vh}.altbug{gap:4px;padding:8px 1px}.altbug strong{font-size:15px;min-width:80px}.altbug button{padding:0 6px}#systems button{font-size:12px}#systems small{font-size:10px}}
@media(min-height:500px){#alert{top:max(17%,110px)}}
@media(max-height:499px){#alert{top:27%;font-size:11px;padding:6px 10px}}
@media(max-width:480px){.brand svg{display:none}.brand{font-size:18px}.mode,.top .tool{padding-inline:6px;font-size:10px}.top .row{gap:4px}}
a.tool{display:inline-flex;align-items:center;text-decoration:none;color:#e1f3ff}
@media(max-width:520px){#touch{left:10px;right:10px}#touch .tool{min-width:38px;padding-inline:7px}#touch .row{gap:4px}#stick{width:min(25vw,100px)}}
#arena{position:absolute;top:calc(3% + 51px);left:2.5%;display:flex;align-items:center;gap:6px}
#arena button{font-size:12px;height:32px;min-width:118px;background:#0b2036e8;border:1px solid #93fdd980;border-radius:6px;color:#93fdd9;justify-content:center}
#arena .armed,#arena #fire{color:#ffd4a6;border-color:#f68448;background:#3f211bee}
#arena #fire{min-width:52px;touch-action:none}
#fleet .section{grid-column:1/-1;font:700 15px Barlow;text-transform:uppercase;letter-spacing:.14em;color:#9cdccf;margin:9px 0 4px}
@media(max-width:790px){#arena{top:58px}#arena button{font-size:10px;height:27px;min-width:92px}}
@media(max-width:520px){#arena{top:calc(8% + 35px);left:8px}}
:root{--hot:#ff692e;--ink:#101b23;--faint:#bbcad1;--line:#d1e3ee38}
#home{background:linear-gradient(90deg,#071218ef,#111e28a6 25%,transparent 55%),linear-gradient(0deg,#07131be8,transparent 32%,transparent 73%,#07131b8c)}
.top{top:0;left:0;right:0;height:clamp(53px,9.3vh,86px);padding:0 4%;border-bottom:1px solid #c6d7df40;background:#07121957}
.brand{font-size:clamp(22px,2.42vw,37px);gap:11px;letter-spacing:.05em}.brand svg{width:1.26em}
.top .tool,.top .mode{background:none;border:0;border-radius:0;backdrop-filter:none;letter-spacing:.02em}
.top .tool:hover,.top .mode:hover,.next:hover,.prev:hover{background:#ffffff20}
.top .row{gap:1px}.top .mode{border-right:1px solid #ffffff47;padding-right:19px;margin-right:6px}
#selection{left:4%;width:40%;top:44.6%}
h1{font-size:clamp(41px,min(8.25vw,13vh),164px);letter-spacing:-.008em;line-height:.92;margin:2.4vh 0 0}
.nose{color:#fff}.eyebrow,.micro,#count,#drag,.section,.chartkey,.station,#destinations b,#destinations h3{font-family:Consolas,'Courier New',monospace;font-weight:bold}
.eyebrow{color:#f6c396;letter-spacing:.12em;font-size:clamp(10px,1vw,14px);gap:8px}.eyebrow:before{height:10px;width:4px}
#stats{margin:3.1vh 0;gap:0}#stats>div{border-left:1px solid #ffffff52;padding:0 clamp(10px,1.44vw,23px)}
#stats>div:first-child{padding-left:0;border:0}#stats strong{font:700 clamp(21px,2.32vw,35px) Barlow;letter-spacing:.01em}
#stats small{font:700 clamp(10px,1.06vw,14px) Barlow;color:#c8d7dc}.micro{font-size:clamp(9px,.85vw,12px);letter-spacing:.12em}
#selection .row{gap:0}.tool,.mode,.prev,.next,#choose,.launch,#fleet button,.panel,.altbug,#alert,#dispatch{border-radius:2px}
.prev,.next,#count,#choose{border:1px solid #ffffff4a;background:#0a171e91;height:clamp(34px,5vh,46px);color:white}
#count{display:grid;grid-auto-flow:column;place-items:center;gap:5px;font-size:12px;letter-spacing:0;border-inline:0;padding:0 6px}
#choose{margin-left:10px;padding:0 15px;font-size:12px;border-color:#ecedea;background:#ecedea;color:#13212c}
#choose:hover{background:white}
#drag{right:4%;bottom:22%;letter-spacing:.035em;text-transform:uppercase;font-size:10px}
#dispatch{bottom:4%;left:4%;right:4%;padding:0;border-radius:0;box-shadow:none;backdrop-filter:none;background:#0c1820f5;border:0;border-top:2px solid #e4e7e8a8}
#dispatch label{padding:0 clamp(9px,1.5vw,24px);display:grid;gap:3px}
#dispatch label:first-child{flex:1.72}
#dispatch select{padding:0 14px 0 0;letter-spacing:-.02em;font-size:clamp(12px,1.28vw,19px)}
#dispatch label:after{font-size:14px;right:10px;bottom:3px}
#fly{color:#101b23;background:#ff773d;gap:16px;min-height:clamp(60px,10.4vh,98px);border-radius:0}
#fly:hover{background:#ff9259}
.station{position:absolute;bottom:calc(4% + clamp(60px,10.4vh,98px) + 11px);left:4%;color:#eaf1f4;font-size:clamp(10px,.9vw,14px);letter-spacing:.025em;text-transform:uppercase;text-shadow:0 1px 4px #08111b}
.station b{color:#ff975c}.panel{background:#0c1922fa;border:1px solid #354753;border-top:3px solid #ff773d}
.overlay{background:#05101993;backdrop-filter:blur(5px)}
#fleet button{background:#172932;border-color:#31414b}#fleet button.on{background:#223947;border-color:var(--hot)}
#hudbar .tool,#arena button{border-radius:2px;background:#091721cf;font-size:12px}
.panel:has(#chart){width:min(96vw,1060px);padding:clamp(12px,2.4vw,28px)}
.plan{display:grid;grid-template-columns:minmax(0,1.42fr) minmax(290px,1fr);gap:19px;margin-top:13px;align-items:start}
#chart{max-height:none;width:min(100%,60vh);margin:auto;cursor:crosshair}
.panel .chartkey{font-size:11px;margin:7px 0;line-height:1.35;font-weight:500}
#destinations{display:block;overflow:auto;max-height:65vh;scrollbar-color:#748e9b #122735;margin-top:0;touch-action:pan-y}
#destinations h3{margin:0;position:sticky;top:0;z-index:1;background:#213744;text-transform:uppercase;font-size:11px;letter-spacing:.12em;padding:7px 10px;color:#9fdccf}
#destinations button{display:flex;width:100%;border:0;border-bottom:1px solid #ffffff1f;border-radius:0;background:transparent;backdrop-filter:none;padding:8px 10px}
#destinations button:hover{background:#2a424f}#destinations button.active{background:#44281b}#destinations em{margin-left:auto;text-align:right;font-style:normal}
@media(max-height:540px){#selection{top:43%}#stats{margin:2vh 0}h1{margin-top:1.6vh}#drag{display:none}#fly{min-height:54px}.station{bottom:calc(4% + 63px)}#chart{width:min(100%,56vh)}}
@media(max-height:405px){.top{height:40px}#stats strong{font-size:17px}#selection{top:41%}h1{font-size:10.6vh}#choose,.prev,.next,#count{height:28px}#fly{min-height:48px}.station{bottom:calc(4% + 54px);font-size:9px}}
@media(max-width:720px){.plan{display:block}#chart{width:min(100%,52vh)}#destinations{max-height:39vh}.top .tool,.top .mode{padding:0 6px;font-size:10px}.top .mode{margin:0}.brand{gap:6px;font-size:20px}}
@media(max-aspect-ratio:4/5){
 #home{background:linear-gradient(180deg,#06131ce0,transparent 56%,#07131cbe)}
 .top{height:7.5%}#selection{width:94%;top:9%;left:4%}#stats{margin:1.5vh 0}#stats strong{font-size:21px}
 h1{font-size:clamp(32px,10vw,59px)!important;line-height:1;margin-top:1.1vh}
 #dispatch{bottom:2%;padding-top:9px;gap:10px}#fly{width:100%;min-height:43px}.station{bottom:calc(2% + 157px)}
}
@media(max-width:390px){.brand{font-size:17px}.top .tool,.top .mode{font-size:9px;padding:0 5px}}

#fly{white-space:nowrap;padding:0 9px;gap:clamp(6px,1.15vw,15px);font-size:clamp(18px,2.32vw,29px)}
#fly svg{width:1.16em}
@media(max-width:720px){#fly svg{display:none}}
@media(min-width:721px) and (max-height:600px){.plan{grid-template-columns:1.12fr 1fr;gap:11px}#chart{width:min(100%,60vh)}.panel:has(#chart){padding:14px 21px}.panel .chartkey{font-size:10px}}
#wallet,.ledger b{color:#ffd382;display:inline-flex;align-items:center;gap:7px;font:700 15px Manrope}
#wallet{margin-left:8px;background:#161d22e6;border:1px solid #ecbe755e;height:clamp(34px,5vh,46px);padding:0 13px;border-radius:2px;pointer-events:auto}
#wallet span:last-child{font-size:12px;color:white}
.token{display:inline-block;width:13px;height:13px;border:2px solid #ffd382;background:#cb7216;box-shadow:inset 0 0 0 2px #9a571c;border-radius:50%;flex-shrink:0}
.ledger,.odds,.filters{display:flex;align-items:center;gap:8px}
.ledger{margin:16px 0;padding:10px 0;border-block:1px solid #40545f;font-size:12px;color:#b0c7d6}
.ledger button{margin-left:auto}.filters{flex-wrap:wrap;gap:4px}.filters button{padding:0 10px;min-height:30px;font-size:12px}
#fleet button{border-bottom:2px solid var(--grade);font:700 13px Manrope}
#fleet small{color:var(--grade);margin-top:4px}#fleet button.locked{background:#0e1c26}#fleet .locked svg{opacity:.51}
.offers{display:grid;grid-template-columns:1fr 1fr;gap:12px}.offers section{background:#182c38;padding:16px;border-top:2px solid var(--grade)}
.offers h3{font:700 24px Barlow;margin:10px 0}.odds{font:700 12px monospace;justify-content:space-between;margin:7px 0}
.offers .launch{width:100%;margin-top:12px;height:42px;gap:5px;min-height:36px;font-size:14px}.offers .launch:disabled{color:#ccdae0;background:#304450;cursor:default}
.case,.reveal{text-align:center;position:relative;color:var(--grade);font:700 12px monospace;text-transform:uppercase;letter-spacing:.1em;background:repeating-linear-gradient(135deg,#7898ab10 0 2px,transparent 2px 9px),#0d1b25;padding:12px}
.case svg,.reveal svg{height:88px;width:100%;display:block;filter:drop-shadow(0 8px 5px #0007)}.case b{position:absolute;bottom:7px;left:9px}
.reveal{margin:15px 0;padding:30px;border-bottom:2px solid var(--grade);background:radial-gradient(ellipse at center,#304958,#0c1821 72%)}.reveal svg{height:155px;margin:16px 0;animation:rollout .6s ease-out}.reveal h2{color:white}
@keyframes rollout{from{opacity:0;transform:translate(-40px,25px) scale(.78)}to{opacity:1;transform:none}}
@media(max-width:650px){#wallet{height:32px;padding:0 7px;font-size:12px}#wallet span:last-child{display:none}#choose{padding:0 9px;margin-left:6px}.filters button{font-size:10px;padding:0 6px}.offers{grid-template-columns:1fr}.case svg{height:56px}.ledger{font-size:11px}.ledger button{padding:0 6px}}
#fleet [data-preview]{display:block;height:76px;width:100%}#fleet [data-preview] svg{height:67px}#fleet canvas,.reveal canvas{position:static;display:block;width:100%;height:76px;object-fit:contain;pointer-events:none}
.reveal canvas{margin:10px auto;height:185px;background:#172932;animation:rollout .6s ease-out}
#fleet button{background:#172932;isolation:isolate;overflow:hidden}#fleet button b{z-index:1;top:6px;left:8px;color:#b8d1dc}
#fleet .locked canvas{opacity:.72}#fleet button:hover canvas{filter:brightness(1.15)}
#selection .row{width:max-content;max-width:96vw}
@media(max-width:900px){#wallet{padding:0 9px;height:34px}#wallet span:last-child{display:none}}
@media(max-height:405px){#wallet{height:28px}}

#cap7{font:600 11px Manrope,sans-serif;color:#ffe0bd;letter-spacing:1.3px;margin-top:13px;white-space:pre}
#cap7:empty{display:none}
#viewstrip8{position:absolute;left:50%;bottom:3%;transform:translateX(-50%);display:flex;align-items:center;justify-content:center;gap:6px;max-width:97%;width:max-content;flex-wrap:wrap;pointer-events:auto;background:#07121ce0;padding:6px;border-radius:4px;font-size:12px}
#viewstrip8 strong{padding:0 6px}
#viewstrip8[hidden],#viewstrip8 button[hidden],#home.look8 #selection,#home.look8 #dispatch,#home.look8 #drag,#home.look8 .station{display:none!important}
#home.look8{background:linear-gradient(#07121c38,transparent 19%,transparent 82%,#07121c55)}
#home.look8 #inspect8,#viewstrip8 .toggled{background:#eee;color:#071826}
@media(max-width:650px){#home .brand{font-size:0;gap:0}#home .brand svg{width:28px}#home .top{padding:0 1%}#home .top button{padding:0 6px;font-size:10px}#home .top .controls{gap:3px}}
@media(max-width:364px){#home .brand{display:none}}
#hudbar .tool[hidden]{display:none}
@media(max-height:540px){#cap7{font-size:9px;margin-top:6px}}
@media(max-width:650px){#hudbar .tool{padding:0 6px;font-size:10px;min-width:23px}#weather7{max-width:70px}.top .brand svg{display:none}}
@media(max-width:420px){.top .brand{font-size:0}.top .brand svg{display:block;width:24px}}
@media(max-height:303px){
 #home .top{height:27px;padding:0 1%;gap:1px}
 #home .brand{display:none}
 #home .top .controls{gap:2px;width:100%;justify-content:flex-end}
 #home .top .tool,#home .top .mode,#home #viewstrip8 .tool{height:21px;min-width:21px;padding:0 5px;font-size:9px;border-radius:2px}
 #home #selection{position:absolute;top:29px;left:2%;transform:none;width:42vw;max-width:none;display:flex;flex-direction:column;bottom:38px;justify-content:space-around}
 #home #class,#home #cap7,#home #stats,#home .station,#home #drag{display:none}
 #home h1{font-size:min(14vh,6vw)!important;margin:0;line-height:.96}
 #home #selection .row{gap:1px;flex-wrap:nowrap;width:auto}
 #home #selection button,#home #count,#home #wallet{font-size:9px;height:21px;min-width:0;padding:0 5px;margin:0}
 #home #selection .prev,#home #selection .next{width:18px;font-size:14px}
 #home #count i,#home #wallet span:last-child{display:none}
 #home #wallet .token{width:7px;height:7px;border-width:1px}
 #home #dispatch{position:absolute;bottom:0;left:0;right:0;width:100%;height:35px;display:grid;grid-template-columns:1.2fr 1fr 1fr 1fr 1fr;gap:0;padding:0;align-items:center}
 #home #dispatch label{padding:1px 3px;min-width:0;height:32px}
 #home #dispatch select{font-size:9px;height:14px;line-height:12px;max-width:100%;padding:0;background:none}
 #home #dispatch .micro{font-size:7px;letter-spacing:0}
 #home #dispatch #fly{font-size:11px;padding:0 3px;height:34px;min-height:0;grid-column:auto}
 #home #viewstrip8{gap:2px;padding:3px;bottom:0;font-size:9px}
 .panel{max-height:98vh;padding:6px 12px}.panel h2{font-size:17px}.ledger{margin:4px 0;padding:2px 0}
}

#skip6{position:absolute;bottom:8%;right:4%;z-index:12}#skip6[hidden]{display:none}
#home #exit91,#home.look8 #inspect8{background:#fb622c;color:#101820;font-weight:850}#home.look8 #viewstrip8{max-width:min(97%,1220px)}
</style></head>
<body>
<canvas id="view"></canvas><canvas id="hud" hidden></canvas>
<div id="home" class="screen">
<div class="top"><div class="brand"><svg viewBox="0 0 57 30"><path d="M0 2h53L40 9H7zm10 10h28l-12 7H17z"/><path fill="#ff5929" d="M20 22h13l-7 6z"/></svg>FLIGHTLINE<small style="font:600 10px Manrope,sans-serif;color:#ffd2a4;letter-spacing:.09em">9.1.0</small></div>
<div class="row controls"><button class="mode" id="mode">Solo</button><button class="tool" id="weather7">Calm</button><button class="tool" id="inspect8" title="Inspect aircraft · I / Esc to exit">Inspect</button><button class="tool" id="sound">Sound off</button><button class="tool" id="help">Controls</button></div></div>
<section id="selection"><div class="eyebrow" id="class"></div><h1 id="name"></h1><div id="stats"></div>
<div class="row controls"><button class="prev" aria-label="Previous aircraft">‹</button><span id="count"></span><button class="next" aria-label="Next aircraft">›</button><button id="choose">Hangar</button><button id="wallet" aria-label="Coins and crates"></button></div>
<div id="cap7"></div></section>
<div id="viewstrip8" hidden><button id="prev8" class="tool" aria-label="Inspect previous">‹</button><strong id="model8"></strong><button id="next8" class="tool" aria-label="Inspect next">›</button><button class="tool" id="flyby9" aria-pressed="false">Flyby</button><button class="tool" id="gear91" aria-pressed="false">Gear</button><button class="tool" id="run81" aria-pressed="false">Engine test</button><button class="tool" id="jet8">Reheat · Q</button><button class="tool" id="feature8">Sweep · R</button><button class="tool" id="front8">Front</button><button class="tool" id="side8">Side</button><button class="tool" id="top8">Top</button><button class="tool" id="rear8">Rear</button><button class="tool" id="reset8">Reset</button><button class="tool" id="exit91" title="Return to aircraft selection">Exit · Esc</button></div>
<div id="drag"><svg viewBox="0 0 30 18"><path fill="none" stroke="white" stroke-width="1.5" d="M5 5C-7 17 37 17 25 5M6 1v6H0"/></svg> Drag to orbit</div>
<div class="station" id="station"></div><div id="dispatch" class="controls">
<label><span class="micro">Departure</span><select id="base" aria-label="Departure"></select></label>
<label><span class="micro">Start</span><select id="start" aria-label="Start"><option>In flight</option><option selected>On runway</option><option>Final approach</option></select></label>
<label><span class="micro">Handling</span><select id="handling" aria-label="Handling"><option>Beginner</option><option>Advanced</option></select></label>
<label><span class="micro">Light</span><select id="light" aria-label="Light"><option>Daylight</option><option>Golden hour</option></select></label>
<button id="fly" class="launch">Fly now <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M0 12H30M20 2L30 12 20 22"/></svg></button>
</div></div>
<div id="hudbar" hidden><button hidden id="boost7" class="tool">AB</button><button id="function7" class="tool">Tow</button><button id="cam" class="tool">View</button><button class="tool" id="map">Map</button><button class="tool" id="pilot">AP</button><button class="tool" id="quick">?</button><button class="tool" id="pause">Ⅱ</button></div>
<div id="touch" hidden><div id="stick"><div id="knob"></div></div><div><div class="row"><button id="gear" class="tool">Gear</button><button id="flap" class="tool">Flaps</button><button id="auto" class="tool">Hold</button></div><br><div class="row"><button id="dec" class="tool">−</button><button id="inc" class="tool">+</button><button class="tool" id="rev">REV</button><button id="brake" class="tool">Brake</button></div></div></div>
<div id="arena" hidden><button id="safety">Peaceful · X</button><button id="fire" hidden>Fire</button></div>
<button class="tool" id="skip6" hidden>Skip ↵</button><div id="alert" hidden></div>
<div id="modal" class="screen overlay" hidden><div class="panel"><div class="row"><h2 id="title"></h2><button id="close" class="tool">Close ×</button></div><div id="content"></div></div></div>
<div id="result" class="screen overlay" hidden><div class="panel"><div class="eyebrow" id="tag">Flight report</div><br><h2 id="outcome"></h2><p id="report"></p><div class="row"><button class="tool" id="return">Hangar</button><button class="launch" id="retry">Fly again</button></div></div></div>
<div class="screen" id="problem" hidden>Flightline needs WebGL 2. Enable graphics acceleration in your browser, then reload.</div>
<script>GAME_CODE</script></body></html>
`}
function launch(T,run){
 if(window.parent===window||location.pathname!=='/arcade'){run(T);return}
 const host='https://thearcade.ct.ws';
 const allowed=new Set(['plane','controls3','best','landings','fine','public','coins','fleet6']);
 function receive(event){
  if(event.source!==parent||event.origin!==host||event.data?.type!=='flightline.init')return;
  removeEventListener('message',receive);
  const prefs={};
  for(const k of allowed){
   const value=event.data.state?.['fl-'+k];
   if(typeof value==='string'&&/^\d{1,10}$/.test(value))prefs['fl-'+k]=value
  }
  const bridge={
   read:(key,fallback)=>prefs['fl-'+key]??fallback,
   save(key,value){
    if(!allowed.has(key)||prefs['fl-'+key]===String(value))return;
    prefs['fl-'+key]=String(value);
    parent.postMessage({type:'arcade.save',raw:JSON.stringify(prefs)},host)
   }
  };
  run(T,bridge);
  parent.postMessage({type:'flightline.started'},host)
 }
 addEventListener('message',receive);
 parent.postMessage({type:'flightline.ready'},host)
}

function simulator(T,arcade=null){

const PI=Math.PI,TAU=2*PI,R=PI/180,V=(...p)=>new T.Vector3(...p),C=c=>new T.Color(c),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(x,y,t)=>x+(y-x)*t,smooth=(a,b,t)=>{let f=clamp((t-a)/(b-a),0,1);return f*f*(3-2*f)},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),pad=(n,l=2)=>String(n).padStart(l,'0');
let seed=917;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const fleet=[
 ['Airbus A320','Airliner',37.57,35.8,450,118,2,'jet',0xf74a10,0x071c47],
 ['Cessna 172','Skyhawk',8.28,11,122,48,1,'high',0xc63726,0x283955],
 ['Extra 330SC','Aerobatic',6.7,7.5,194,58,1,'sport',0xdd1424,0x171f37],
 ['Boeing 747-400','Jumbo jet',70.67,64.44,493,141,4,'heavy',0x184891,0xd0a042],
 ['Pitts S-2B','Biplane',5.72,6.1,139,54,1,'bi',0xe22526,0xf4af19],
 ['Gulfstream G650','Business jet',30.41,30.36,488,106,2,'rear',0x254768,0x0897ae],
 ['DHC-6 Twin Otter','Island twin',15.77,19.8,171,58,2,'high',0xe64123,0x143762],
 ['Piper PA-28','Cherokee',7.32,9.14,122,49,1,'low',0x386abe,0x182b59],
 ['ATR 72','Regional turboprop',27.17,27.05,275,92,2,'high',0x009e81,0x143e4f],
 ['Boeing 787-9','Dreamliner',62.8,60.1,488,132,2,'jet',0x0c92cb,0x153264],
 ['A-10 Warthog','Twin jet',16.3,17.5,360,93,2,'hog',0xb1bbb8,0x414f53],
 ['F-16 Falcon','Single jet',15,10,587,122,1,'falcon',0xe44523,0x233f5b],
 ['F-15 Eagle','Twin jet',19,13,628,132,2,'eagle',0x304f69,0x233545],
 ['C-130 Hercules','Transport',29.79,40.41,310,93,4,'high',0x5d6b5a,0x313e3b],
 ['F-35 Lightning II','Single jet',15.7,10.7,605,133,1,'lightning',0x576271,0x262f3a],
 ['Mirage 2000','Delta wing',14.4,9.1,640,129,1,'mirage',0x688ea7,0x304966],
 ['P-51 Mustang','Vintage piston',9.8,11.3,352,85,1,'mustang',0xc5291e,0x142a47],
 ['F/A-18 Hornet','Twin jet',17.1,12.3,589,116,2,'hornet',0x183869,0xffbb1c],
 ['F-22 Raptor','Twin jet',18.9,13.6,687,127,2,'raptor',0x8594a0,0x34465c],
 ['Spitfire Mk IX','Vintage piston',9.5,11.2,313,78,1,'spit',0x6b7354,0x334744],
 ['Cessna 152','Trainer',7.24,10.16,107,43,1,'high',0xee812d,0x1f4360,1,0,[.073,-.4,.444,.288,.119,.024,.42,.211,2.12]],
 ['Piper PA-32','Cherokee Six',8.4,10.01,149,55,1,'low',0xb5342d,0xd0a05a,7,0],
 ['Cessna 208B','Grand Caravan',12.67,15.88,184,61,1,'high',0xffb835,0x253a43,1,1,[.065,-.392,.39,.22,.083,.03,.449,.221,2.37]],
 ['Pilatus PC-12','Executive turboprop',14.4,16.28,285,65,1,'low',0x982c50,0x2a253b,1,1,[.058,-.24,.44,.145,.202,.066,.47,.245,2.29]],
 ['Boeing 737-800','Island shuttle',39.47,35.79,455,120,2,'jet',0x147b88,0x103449,0,0,[.0477,-.294,.527,.108,.534,.071,.414,.197,1.83]],
 ['Airbus A321neo','Long range',44.51,35.8,456,124,2,'jet',0xe05435,0x322845,0,0,[.0444,-.29,.493,.099,.472,.079,.364,.212,1.97]],
 ['Boeing 777-300ER','Long haul',73.86,64.8,490,143,2,'jet',0x254685,0xc8352e,9,2,[.042,-.365,.607,.063,.682,.093,.406,.208,1.99]],
 ['Airbus A380','Double deck',72.72,79.75,488,146,4,'heavy',0x087888,0xc29c4b,3,3,[.049,-.40,.677,.118,.715,.102,.515,.154,2.14]],
 ['Boeing 757-200','Transcontinental',47.32,38.05,459,119,2,'jet',0x73274d,0xdf8046,0,1,[.04,-.342,.537,.098,.477,.077,.435,.193,2.33]],
 ['Dash 8 Q400','Commuter',32.84,28.42,360,99,2,'high',0x9b2533,0x362d3b,8,1,[.041,-.263,.367,.152,.106,.02,.436,.32,2.45]],
 ['Embraer E190','Regional jet',36.24,28.72,447,105,2,'jet',0x007d77,0x244869,0,0,[.042,-.31,.507,.127,.443,.077,.423,.21,2.18]],
 ['Cessna Citation X','Business jet',22.04,19.38,507,100,2,'rear',0x364457,0xcd8d44,5,2,[.051,-.234,.602,.096,.699,.081,.44,.236,1.92]],
 ['Global 8000','Bombardier',33.8,31.7,516,98,2,'rear',0x162540,0xc59752,5,1,[.0404,-.226,.496,.097,.655,.067,.413,.218,1.998]],
 ['Douglas DC-3','Vintage twin',19.66,28.96,180,67,2,'classic',0x984634,0x444f5a,6,2,[.068,-.349,.537,.132,.382,.083,.435,.28,2.1]],
 ['Concorde','Supersonic',61.66,25.6,1080,156,4,'delta',0x142853,0xc62633,9,3,[.023,-.536,1.308,.105,1.126,.018,.374,.344,2.85]],
 ['Hawker Hurricane','Mk I',9.84,12.19,273,73,1,'hurricane',0x827057,0x344735,19,1],
 ['F4U Corsair','Gull wing',10.26,12.5,363,83,1,'corsair',0x184570,0x0c253d,16,3],
 ['P-47 Thunderbolt','Razorback',11,12.43,352,91,1,'radial',0xa5acaa,0xb42e20,16,1],
 ['F6F Hellcat','Carrier piston',10.24,13.06,320,80,1,'radial',0x315471,0xe3dfcd,16,0],
 ['A6M Zero','Lightweight piston',9.06,12,285,67,1,'radial',0xc2c5ac,0x9d231b,19,1],
 ['Yak-3','Piston sport',8.5,9.2,325,77,1,'mustang',0x79928a,0xb63725,16,0],
 ['P-40 Warhawk','Vintage piston',9.67,11.38,282,81,1,'mustang',0x6d724f,0xbb4b29,16,1],
 ['Sea Fury','Fleet piston',10.56,11.7,370,84,1,'radial',0x5c707e,0xbecac7,19,2],
 ['Eurofighter Typhoon','Canard delta',15.96,10.95,690,116,2,'mirage',0xabb8c4,0x496375,15,3],
 ['Dassault Rafale','Canard delta',15.27,10.9,632,112,2,'mirage',0x889eac,0x454e5f,15,2],
 ['Saab Gripen','Canard delta',14.1,8.4,653,109,1,'mirage',0x767b7c,0xdb9738,15,1],
 ['F-14 Tomcat','Swing wing',19.13,19.55,676,127,2,'eagle',0xbbbec0,0x24303d,12,3],
 ['F-5 Tiger II','Light jet',14.45,8.13,554,131,2,'falcon',0x355077,0x829db6,11,0],
 ['Hawk T1','Red Arrows',11.85,9.39,459,93,1,'falcon',0xd92928,0xedf0f2,11,0],
 ['Sukhoi Su-27','Twin jet',21.94,14.7,695,121,2,'eagle',0x6494b2,0xc5dce4,12,2],
 ['Piper J-3 Cub','Bush trainer',6.83,10.74,65,34,1,'high',0xffbf0d,0x202021,1,-1,[.061,-.45,.5,.35,.107,.018,.411,.189,2.3]],
 ['Bell X-1','Rocket research',9.45,8.54,934,117,1,'rocket',0xec6121,0x262422,11,-1,[.078,-.39,.47,.184,.141,.017,.471,.238,2.24]],
 ['Lockheed U-2','High altitude',19.2,31.4,410,77,1,'jet',0x272d38,0x556677,11,-1,[.045,-.39,.47,.111,.197,.017,.467,.11,2.24]],
 ['Northrop B-2','Flying wing',21,52.4,470,124,4,'wing',0x445066,0x263142,12,-1,[.059,-.92,1.52,.103,1.76,.008,.04,.19,2.42]],
 ['Boeing B-52','Heavy jet',48.5,56.4,442,128,8,'jet',0x606c79,0x323743,12,-1,[.039,-.425,.48,.125,.837,-.048,.41,.14,1.68]],
 ['ASK 21','Training glider',8.35,17,64,35,0,'glide',0xffffff,0xef4639,2,-1,[.042,-.285,.26,.085,.145,.039,.388,.11,1.38]]
].map(([name,kind,L,B,kt,vs,n,type,paint,trim,base,rarity=-1,profile],id)=>{
 base??=id;const military=id>=10&&id<20||id>=35&&id<=49,fast=military&&![13,16,19].includes(base)||id>=51&&id<=54;
 return {name,kind,L,B,kt,vs,n,type,paint,trim,id,base,rarity,profile,military,fast,jet:fast||['jet','rear','heavy','delta'].includes(type)}
});
// Batch painted airframe parts and scenery into a handful of draw calls.
const boxGeo=new T.BoxGeometry(),ballGeo=new T.SphereGeometry(1,24,14),tubeGeo=new T.CylinderGeometry(1,1,1,18),pineGeo=new T.ConeGeometry(1,1,5);
const satin=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x566173,shininess:59}),matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
// The kit shares a panel atlas between moving and fixed surfaces on each aircraft.
const kits=new WeakMap();
function makeSkin(p){
 const cv=document.createElement('canvas');cv.width=1536;cv.height=1024;
 const g=cv.getContext('2d'),id=p.id,air=p.jet&&!p.fast,fast=p.fast,war=p.military&&!fast&&id!==13,ga=p.n===1&&!p.jet&&!war,inks=['#1c2734','#bcc4ca','#dfe3e6'];
 g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const path=(c,w,points,fill=false)=>{g.beginPath();for(let [x,y] of points)g.lineTo(x,y);if(fill){g.fillStyle=c;g.fill()}else{g.strokeStyle=c;g.lineWidth=w;g.stroke()}};
 const line=(x,y,a,b,w=1,c='#22304466')=>path(c,w,[[x,y],[a,b]]);
 function dot(x,y,w,h,c){g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fillStyle=c;g.fill()}
 function hatch(x,y,w,h,c='#1a253b68'){
  g.strokeStyle=c;g.lineWidth=1.25;g.beginPath();g.roundRect(x,y,w,h,Math.min(6,h*.3));g.stroke();
  for(let v of [y+4,y+h-4])for(let u of [x+4,x+w-4])dot(u,v,1.3,1.4,c)
 }
 function wash(y,h,stops){let grad=g.createLinearGradient(0,y,0,y+h);for(let [u,c] of stops)grad.addColorStop(u,c);rect(0,y,1500,h,grad)}
 g.save();g.translate(16,16);
 // Upper skin. The same coordinates continue across flap hinges.
 wash(0,581,[[0,'#3f505e8a'],[.024,'#87909a38'],[.07,'#fff0'],[.15,'#12191f07'],[.20,'#2735490e'],[.55,'#33445110'],[.78,'#0c1d242b'],[.8,'#fff0'],[1,'#2329381b']]);
 let shadow=g.createLinearGradient(10,0,470,0);
 shadow.addColorStop(0,'#07111c9c');shadow.addColorStop(.32,'#0d172747');shadow.addColorStop(.57,'#10233314');shadow.addColorStop(1,'#16253500');rect(0,0,480,580,shadow);
 const seam=air?91:fast?96:78,hinge=air?394:428;
 if(air)rect(172,108,1210,181,'#69748323');
 for(let y of [seam,hinge,577]){line(0,y,1500,y,y===hinge?5:2,'#12233898');line(0,y+3,1500,y+3,1.8,'#ffffffab')}
 for(let i=0;i<20;i++){
  let x=i*80+(i%3)*2;
  line(x,0,x,580,i%4?1:2,'#1930443b');
  if(i%2===0){line(x+2,0,x+2,seam,2,'#28384c55');line(x,hinge,x,580,4,'#232b3775')}
  for(let y=6;y<580;y+=12)dot(x+6,y,.95,1.3,'#1e2e4066');
  if(i>1&&i<18&&i%2===0){
   hatch(x+16,seam+23,32,27);
   if(air){rect(x+8,hinge-92,140,84,'#2a374410');hatch(x+5,hinge-95,146,88);line(x+23,hinge-6,x+44,hinge-6,6);line(x+105,hinge-6,x+126,hinge-6,6)}
   else hatch(x+10,hinge-33,28,20)
  }
 }
 for(let y of [seam+12,hinge-115,hinge+18])for(let x=0;x<1500;x+=10)dot(x,y,1.1,1.45,'#19243259');
 if(air){
  path('#24384aba',2,[[165,157],[1223,164],[1221,261],[165,259]]);
  for(let x=211;x<1160;x+=245){g.fillStyle='#2a364999';g.font='bold 15px sans-serif';g.fillText('NO STEP',x,281);hatch(x+23,178,73,60)}
  for(let x of [340,685,906,1114]){dot(x,206,16,26,'#27314155');dot(x,206,13,23,'#eef3f6')}
 }else if(!fast){
  for(let x of [194,202,210,218,226,234,242,250])line(x,188,x,452,5,'#101a2699')
 }else{
  path('#1729437a',2,[[225,207],[541,196],[654,280],[1175,286],[1213,319],[1322,319]]);
  for(let x of [664,993]){hatch(x,193,43,58);hatch(x+63,224,23,27)}
 }
 if(id===19||id===35){
  for(let i=0;i<3;i++){
   g.fillStyle=id===19?'#3d4d4d6b':'#32462c8e';g.beginPath();g.moveTo(140+i*465,0);
   g.bezierCurveTo(0+i*465,96,380+i*465,177,114+i*465,328);g.lineTo(180+i*465,580);g.lineTo(397+i*465,580);
   g.bezierCurveTo(264+i*465,377,570+i*465,403,295+i*465,0);g.fill()
  }
 }
 if(war){
  const x=1025,y=225,rr=id===19||id===35?109:95,ry=id===19?208:167;
  function badge(c,q){dot(x,y,rr*q,ry*q,c)}
  if(id===19||id===35||id===42){badge('#182842',1);badge('#a52d2c',.4)}
  else if(id===39){badge('#eee6d6',1);badge('#952a25',.925)}
  else{
   if(id!==40){rect(x-164,y-64,328,128,'#162747');rect(x-157,y-46,314,92,'#ecebe1');badge('#162747',1)}
   path(id===40?'#b22a2b':'#f4f5e8',0,Array.from({length:10},(_,i)=>[x+Math.sin(i*PI/5)*rr*(i%2?.36:.94),y-Math.cos(i*PI/5)*ry*(i%2?.36:.94)]),true)
  }
 }
 if(fast&&id!==51){
  // Markings in plan view. Distances compensate for taper in the wing UVs.
  const colour72=({10:'#304557',11:'#143252',12:'#324258',14:'#8f9aa2',15:'#123967',18:'#646f7d',43:'#18324e',44:'#142d54',45:'#15375c',46:'#182735',47:'#19315a',49:'#e9eced'})[id];
  if([15,44,47,49,12,18,14,10].includes(id)){
   let a=({15:'#394c7f94',44:'#34465845',47:'#5f809ab4',49:'#34639aae',12:'#485b785a',18:'#38475d4d',14:'#56657459',10:'#293d4852'})[id];
   path(a,0,[[0,29],[313,17],[321,167],[485,91],[683,151],[760,36],[1140,13],[1106,169],[813,249],[703,197],[481,295],[548,433],[316,471],[233,308],[0,449]],true);
   path(a,0,[[1223,337],[1423,319],[1499,261],[1500,560],[1287,579]],true)
  }
  if(id===48){path('#f8f6ec',0,[[0,85],[1333,273],[1499,292],[1497,344],[1270,324],[0,161]],true)}
  if(id===11)path('#ce1828',0,[[0,9],[1498,9],[1498,53],[1043,126],[60,73]],true);
  if(id===17)path('#ffbd00',0,[[1268,0],[1499,0],[1499,580],[1401,580]],true);
  if(id===46){rect(1435,0,66,581,'#b42d26');rect(1409,0,23,581,'#111d27')}
  if(id===43)path('#20304c',0,[[102,79],[1442,18],[1411,56],[704,152],[909,105],[232,171]],true);
  if(id===44)path('#d34332',0,[[0,226],[1500,50],[1500,112],[796,188],[31,257]],true);
  if(id===45)for(let i=0;i<6;i++)path('#1a2536af',0,[[653+i*137,0],[729+i*137,0],[633+i*137,193+(i%3)*111]],true);
  if(id!==17&&id<=49){
   let x=id===46?911:1076,y=263,rr=id===45?74:89,ry=({10:104,11:97,12:124,14:105,15:98,43:111,44:145,45:95,46:137,47:117,48:134,49:98})[id]||96;
   let medallion=(c,q)=>dot(x,y,q*rr,q*ry,c);
   if([15,43,44,45,48].includes(id)){
    medallion('#f8f0db',1.09);medallion(id===44||id===15?'#d8382d':'#193765',1);
    if(id===45){for(let i=0;i<3;i++)rect(x-46+57*(i%2)+27*(i===2),y-43+59*(i===2),37,31,'#f3be3d')}
    else{medallion('#efeee2',.65);medallion(id===15||id===44?'#1e3b63':'#c82c27',.369)}
   }else{
    if(id!==49){rect(x-152,y-ry*.4,304,ry*.8,colour72);rect(x-144,y-ry*.26,288,ry*.52,'#d8dad9');medallion(colour72,1)}
    for(let col of (id===49?['#f1eadc','#c53330']:['#edece3']))path(col,0,Array.from({length:10},(_,j)=>[x+rr*(j%2?.352:.947)*Math.sin(j*PI/5)*(col==='#c53330'?.86:1),y-ry*(j%2?.352:.947)*Math.cos(j*PI/5)*(col==='#c53330'?.86:1)]),true)
   }
  }
 }

 g.restore();
 // Rudder, access covers and tail codes.
 g.save();g.translate(16,634);
 if((air||p.type==='high'||id===33)&&!ga&&id!==13){
  const primary=C(p.paint).getStyle(),alt=C(p.trim).getStyle();
  rect(0,0,490,365,id%2?primary:alt);
  const motif=privateTail(id);
  function privateTail(i){return i===3||i===26?1:i===27||i===30||i===25?2:i===9||i===24?3:i===5||i===31?4:0}
  if(motif===1){
   rect(0,0,490,365,id===3?'#102d52':'#18355a');
   path(id===3?'#c9a358':'#dc4237',0,[[0,12],[490,158],[490,364],[0,294]],true);
   for(let j=0;j<3;j++)path('#faf6ea',0,[[10,264+j*26],[241,108+j*45],[457,94+j*41],[206,174+j*46]],true)
  }else if(motif===2){
   rect(0,0,490,365,primary);
   for(let j=0;j<8;j++){
    g.save();g.translate(225,179);g.rotate(j*PI/4);
    path(j%2?'#f6f4e3':alt,0,[[4,0],[56,-29],[177,-12],[55,15]],true);g.restore()
   }
  }else if(motif===3){
   for(let j=0;j<4;j++){
    g.beginPath();g.moveTo(-20,128+j*50);g.bezierCurveTo(198,135+j*42,336,101+j*23,555,-125+j*62);
    g.lineTo(557,286+j*44);g.lineTo(0,439);g.fillStyle=[primary,'#f0f8fc','#71bacc',alt][j];g.fill()
   }
  }else if(motif===4){
   rect(0,0,490,365,'#e9edf0');path(alt,0,[[0,84],[490,223],[490,354],[0,192]],true);
   path(primary,0,[[0,186],[490,366],[490,379],[0,207]],true)
  }else{
   rect(0,0,490,365,alt);path(primary,0,[[0,0],[445,0],[0,291]],true);
   for(let j=0;j<3;j++)path('#faf9ef',0,[[97+j*56,265],[89+j*56,76+j*33],[361+j*27,66+j*33],[168+j*54,130+j*34]],true);
  }
 }
 for(let i=0;i<7;i++){line(0,i*56,490,i*56,1.3,'#10213266');for(let x=4;x<490;x+=9)dot(x,i*56+4,.9,.95,'#18263080')}
 for(let x of [55,169,339,366])line(x,0,x,365,x===366?4:1.3,'#16223272');
 hatch(152,248,56,48);
 if([19,35,42].includes(id)){
  for(let j=0;j<3;j++)rect(108+j*68,94,68,143,['#b92127','#f7f3e1','#152a4c'][j])
 }else if(id===39||id===40||id===37){
  g.fillStyle='#fff';g.font='bold 62px monospace';g.fillText(id===39?'A1–02':id===37?'27879':'12',93,149)
 }else if(id===0||id===25||id===6||id===8||id===29||id===32||id===34){
  const fill=({0:'#092c59',25:'#eb552f',6:'#df4114',8:'#00735f',29:'#831e3b',32:'#10283d',34:'#121f4c'})[id];
  rect(0,0,490,363,fill);
  if(id===0){
   for(let j=0;j<3;j++)path(['#ff4609','#ff6811','#0f3573'][j],0,[[42+j*73,311],[113+j*53,218-j*35],[323+j*48,38],[223+j*61,236]],true)
  }else if(id===8||id===6||id===29){
   dot(294,129,64,68,id===8?'#9bd7b6':'#ffbf51');
   path('#f0f5f6',0,[[0,241],[138,111],[194,176],[269,147],[463,241],[490,359],[0,347]],true);
   path(id===6?'#132953':'#273548',0,[[0,229],[143,146],[112,193],[178,184],[219,262],[449,241],[490,354],[0,360]],true)
  }else if(id===25){
   for(let j=0;j<10;j++){
    g.save();g.translate(240,153);g.rotate(j*PI/5);path('#faffda',0,[[0,7],[47,-23],[141,0],[37,11]],true);g.restore()
   }
  }else{
   for(let j=0;j<3;j++)path(j===1?'#f5f5ef':id===32?'#ba9555':'#c12e36',0,[[0,281+j*32],[228,96+j*46],[490,40+j*34],[267,142+j*49]],true)
  }
  line(360,0,360,359,3,'#16223483')
 }
 if(id===17){
  rect(0,0,490,362,'#113371');g.fillStyle='#ffc420';g.font='italic bold 203px sans-serif';g.fillText('1',158,238)
 }else if(fast||id===13){
  g.fillStyle='#0916269c';g.font='bold 83px sans-serif';g.fillText(['AL','HL','SK','PT','VA'][id%5],110,145);
  g.font='bold 47px monospace';g.fillText('FL '+(607+id),112,201)
 }
 if(fast&&id<=49&&id!==17||[51,52,54].includes(id)){
  const [back,slash,code,accent]=({
   10:['#839295','#eeb433','FT','#2a3c4d'],11:['#132d50','#c91c2a','06','#f1f5ed'],12:['#636f7e','#112745','LN','#151d29'],
   14:['#495567','#82909e','ZM','#c9d0cf'],15:['#4e6993','#1c375f','2–EF','#e5eff1'],18:['#889099','#485562','AK','#333d46'],
   43:['#18283c','#e9a636','41','#f8f1dc'],44:['#242d48','#c52c34','30','#fff'],45:['#1d2831','#edb031','39','#f9ca4a'],
   46:['#131e2b','#edb838','AJ','#f7f9ed'],47:['#264367','#91b2c9','13','#e8f1fa'],48:['#b81423','#f4f3ef','9','#fff'],
   49:['#547ba3','#beccd1','27','#eaeef2'],51:['#f0641d','#272b2f','6062','#191f23'],52:['#1e232b','#d7a952','ER','#bdc6c7'],54:['#62717b','#303741','MT','#26323a']
  })[id];
  rect(0,0,492,362,back);
  path(slash,0,[[0,0],[490,0],[490,34],[0,id===45?157:61]],true);
  if(id===43||id===44||id===48){
   if(id===44)for(let j=0;j<3;j++)path(['#254b82','#f5f7fa','#e13836'][j],0,[[408-j*37,0],[446-j*37,0],[276-j*37,357],[229-j*37,357]],true);
   if(id===43)for(let i=0;i<4;i++)path(i%2?'#ebebdc':slash,0,[[48+i*29,250],[423,36+i*32],[189+i*42,247]],true);
   if(id===48){
    rect(0,0,490,213,'#18346c');
    for(let [a,b] of [[0,211],[211,0]]){line(0,a,490,b,49,'#fdf6ea');line(0,a,490,b,20,'#cd1724')}
    rect(0,72,490,65,'#fff');rect(218,0,63,213,'#fff');rect(0,84,490,42,'#cd1629');rect(232,0,36,213,'#cd1629')
   }
  }
  if(id===46)for(let j=0;j<7;j++)path(slash,0,[[54+j*54,272],[80+j*54,241],[106+j*54,272],[80+j*54,304]],true);
  if(id===49||id===15)for(let j=0;j<3;j++)rect(99+j*77,59,77,21,['#eee','#245095','#c43d35'][j]);
  if(id!==43&&id!==48){
   g.fillStyle=accent;g.font='bold 98px sans-serif';g.fillText(code,98,195);
   g.font='bold 32px monospace';g.fillText('0'+(603+id),126,234)
  }
  for(let x of [61,363,424])line(x,0,x,362,2,'#0c15264d')
 }

 g.restore();
 // Small service stencils on the nacelles.
 g.save();g.translate(545,634);
 for(let x of [92,313,512,645,873]){line(x,0,x,360,2.9);for(let j=0;j<360;j+=9)dot(x+5,j,1.6,.86,'#25353f6c')}
 for(let y=6;y<360;y+=60){hatch(196,y,45,13);line(0,y+25,960,y+25,1.3);hatch(566,y,20,9);hatch(724,y+12,97,24)}
 g.restore();
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=6;
 const mat=satin.clone();mat.map=tex;mat.name='Skin';
 return mat
}
function skinUV(part,p,points,type=0){
 if(!part.uv61){part.uv61=[];part.type61=p}
 let i=(part.p.length/3-4)*2;
 for(let [x,y] of points){
  part.uv61[i++]=(type===2?545+958*x:16+(type?490:1500)*x)/1536;
  part.uv61[i++]=1-((type?634:16)+(type?359:580)*y)/1024
 }
}
function panelFinish(g,batch){
 let p=batch.type61,a=new Float32Array(batch.p.length/3*2);
 for(let i=0;i<batch.uv61.length;i++)if(batch.uv61[i]!==undefined)a[i]=batch.uv61[i];
 g.setAttribute('uv',new T.BufferAttribute(a,2));
 if(!kits.has(p))kits.set(p,makeSkin(p));
 return kits.get(p)
}
// Sky, horizon and land reflections are evaluated from the live view and surface normal.
function lacquer(m,glass,p){
 if(m.userData.coated)return;
 m.userData.coated=true;
 m.specular.set(p.base===7&&m.map?0x06090a:glass?0x8092ac:p.military?0x38383b:0x616565);m.shininess=glass?219:p.military?65:113;
 m.customProgramCacheKey=()=>glass?'canopy61':'enamel61';
 m.onBeforeCompile=program=>{
  program.uniforms.sun61=uni.dir;program.uniforms.tint61=uni.tint;
  program.fragmentShader='uniform vec3 sun61; uniform float tint61;\n'+program.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 N61 = inverseTransformDirection(normal,viewMatrix);
  vec3 E61 = inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 ray61 = reflect(-E61,N61);
  float rim61 = pow(1.0-clamp(dot(N61,E61),0.,1.),3.5);
  float y61 = ray61.y;
  vec3 sky61=mix(vec3(.62,.676,.74),vec3(.014,.103,.39),1.-exp(-max(0.,y61)*5.));
  float sun9=max(0.,dot(ray61,sun61));
  float land9=sin(ray61.z*27.)*sin(ray61.x*44.)*.021;
  vec3 refl61=mix(vec3(.012,.032,.062)+vec3(.034,.074,.061)*smoothstep(-.68,-.05,y61),sky61,smoothstep(-.035,.035,y61+land9));
  float band9=exp(-abs(y61-.095-land9)*26.);
  float bounce9=exp(-abs(y61+.19+land9)*11.);
  refl61+=vec3(.56,.59,.61)*band9+vec3(.16,.21,.27)*bounce9;
  vec3 gold9=mix(vec3(1.,.31,.108),vec3(1.,.693,.404),tint61);
  refl61+=gold9*(.64*pow(sun9,7.)+2.2*pow(sun9,65.)+10.*pow(sun9,531.));
  refl61*=.42+.58*tint61;
  float key9=dot(sun61,N61);
  float shine9=pow(1.-clamp(dot(N61,E61),0.,1.),5.);
  float light9=smoothstep(-.54,.55,N61.y);
  outgoingLight=outgoingLight*(.67+.21*light9);
  outgoingLight=outgoingLight/(1.+.38*max(outgoingLight-.71,vec3(0.)));
  ${glass?`
  outgoingLight=.106*outgoingLight+vec3(.003,.009,.019)+refl61*(.152+.55*rim61)*vec3(.59,.81,1.);
  outgoingLight+=gold9*pow(sun9,116.)*.48;`:`
  float c9=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
  float spread9=c9-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
  float metal9=(1.-smoothstep(.014,.133,spread9))*smoothstep(.075,.34,c9)*(1.-smoothstep(.681,.904,c9));
  float dark9=1.-smoothstep(.024,.175,c9);
  outgoingLight=mix(outgoingLight,min(outgoingLight,vec3(.14,.193,.253)),dark9);
  float spec9=(.018+.144*metal9+.018*spread9+.009*dark9)+(.243+.24*metal9)*rim61;
  outgoingLight*=1.-.26*rim61;
  outgoingLight+=mix(refl61,min(refl61,vec3(1.7)),dark9)*spec9+(.032+.054*metal9)*vec3(.91,.97,1.)*band9;
  outgoingLight+=gold9*(.28+.58*light9)*shine9*smoothstep(-.28,.67,key9);
  outgoingLight+=vec3(.019,.035,.061)*light9*(1.-dark9);
  `}
  #include <opaque_fragment>`)
 }
}
const rotors61=new WeakMap();
const rotorMesh61=new T.RingGeometry(.155,1,64),rotorEdge61=new T.RingGeometry(.939,.998,64);
const rotorFill61=new T.MeshBasicMaterial({color:0x19212e,transparent:true,opacity:.077,depthWrite:false,side:T.DoubleSide}),
 rotorTip61=new T.MeshBasicMaterial({color:0xffdda7,transparent:true,opacity:.098,depthWrite:false,side:T.DoubleSide});
function turn61(m,dt,power){
 if(m.name==='compressor'){
  const pitch=TAU/m.userData.blades;
  m.rotation.z-=(power===null?.45:1.37+power*3.56)*dt%pitch+pitch*Math.floor(dt*(power||0)*97/pitch);
  m.rotation.z%=TAU;return
 }
 m.rotation.z+=dt*(power===null?2.1:8+power*33);
 const pair=rotors61.get(m.geometry);if(!pair)return;
 const blur=power>.18;
 m.material=pair[+blur];
 for(let d of m.children)d.visible=blur
}
function finish61(obj,p){
 let skin=kits.get(p);kits.delete(p);
 for(let m of obj.children){
  if(!m.isMesh||m.material===glow)continue;
  if(m.material===satin)m.material=satin.clone();
  if(m.name==='prop'){
   let pos=m.geometry.attributes.position,r=0;
   for(let k=0;k<pos.count;k++)r=Math.max(r,Math.hypot(pos.getX(k),pos.getY(k)));
   const count=({1:2,2:3,4:2,6:3,7:2,8:6,13:4,16:4,19:4,20:2,21:3,22:4,23:5,29:6,33:3,35:3,36:3,37:4,38:3,39:3,40:3,41:3,42:5,50:2})[p.id]||3;
   const hub=new Batch(),small=p.L<10,ring=small?.151:.169;
   for(let j=0;j<count*3;j++){
    let v=j*TAU/(count*3),x=Math.sin(v),y=Math.cos(v);
    hub.add(tubeGeo,0xe5e4d9,x*ring*r*.893,y*ring*r*.893,-.019*r,.008*r,.014*r,.008*r,PI/2);
    if(j%3===0)join(hub,0x505660,[x*r*.127,y*r*.127,0],[x*r*.183,y*r*.183,0],.025*r)
   }
   hub.tube(0x9c9da1,0,0,-.006*r,ring*r,.019*r,ring*r,PI/2);
   const combined=new Batch();
   combined.add(m.geometry,0xffffff);
   combined.c=Array.from(m.geometry.attributes.color.array);
   const temp=hub.mesh().geometry;
   const offset=combined.c.length;combined.add(temp,0xffffff);
   combined.c.splice(offset,temp.attributes.color.array.length,...temp.attributes.color.array);temp.dispose();
   const old=m.geometry;m.geometry=combined.mesh().geometry;old.dispose();
   const ghost=new T.MeshBasicMaterial({color:0x202f40,transparent:true,opacity:.129,depthWrite:false,side:T.DoubleSide});
   rotors61.set(m.geometry,[m.material,ghost]);
   for(let [surface,finish] of [[rotorMesh61,rotorFill61],[rotorEdge61,rotorTip61]]){
    const disk=new T.Mesh(surface,finish);disk.visible=false;disk.scale.setScalar(r);m.add(disk)
   }
  }
  if(m.material.isMeshPhongMaterial)lacquer(m.material,m.material.name==='Canopy',p)
 }
}

class Batch{
 constructor(){this.p=[];this.c=[];this.i=[];this.n=[]}
 add(geo,col,x=0,y=0,z=0,w=1,h=1,d=1,a=0,b=0,f=0){
 const mat=new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(a,b,f)),V(w,h,d)),nm=new T.Matrix3().getNormalMatrix(mat),c=C(col),v=V(),o=this.p.length/3,{position,normal}=geo.attributes;
 for(let i=0;i<position.count;i++){v.fromBufferAttribute(position,i).applyMatrix4(mat);this.p.push(v.x,v.y,v.z);this.c.push(c.r,c.g,c.b);v.fromBufferAttribute(normal,i).applyNormalMatrix(nm);this.n.push(v.x,v.y,v.z)}
 if(geo.index)for(let i of geo.index.array)this.i.push(o+i);else for(let k=0;k<position.count;k++)this.i.push(o+k)
 }
 box(...a){this.add(boxGeo,...a)}
 orb(...a){this.add(ballGeo,...a)}
 tube(...a){this.add(tubeGeo,...a)}
 quad(col,a,b,c,d){
 let v=V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))).normalize(),o=this.p.length/3,k=C(col);
 for(let q of [a,b,c,d]){this.p.push(...q);this.n.push(v.x,v.y,v.z);this.c.push(k.r,k.g,k.b)}
 this.i.push(o,o+1,o+2,o,o+2,o+3)
 }
 mesh(mat=matte){
 const g=new T.BufferGeometry();
 for(let [k,a] of [['position',this.p],['normal',this.n],['color',this.c]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));
 g.setIndex(this.i);return new T.Mesh(g,this.uv61?panelFinish(g,this):mat)
 }
}
// Interpolate the longitudinal profile with bounded, shape-preserving tangents.
function fairing(points,steps){
 let result=[];
 function slope(i,k){
  const diff=j=>(points[j+1][k]-points[j][k])/(points[j+1][0]-points[j][0]);
  if(i===0)return diff(0);
  if(i===points.length-1)return diff(i-1);
  let a=diff(i-1),b=diff(i);return a*b<=0?0:2*a*b/(a+b)
 }
 for(let i=0;i<points.length-1;i++){
  let a=points[i],b=points[i+1],length=b[0]-a[0];
  let count=a.every((v,i)=>!i||v===b[i])?1:steps;
  for(let j=0;j<count;j++){
   let t=j/count,f=t*t*(3-2*t);
   result.push(a.map((v,k)=>k?mix(v,b[k],f)+length*t*(1-t)*((1-t)*slope(i,k)-t*slope(i+1,k)):v+length*t))
  }
 }
 result.push(points.at(-1));return result
}
// Nose to tail stations: longitudinal fraction, half beam, crown and keel.
// Each set of frames is lofted independently of the wing and engine stations.
const dimensions=[
 // beam/L, root LE, chord, tip, sweep, dihedral, tail height, wheel track/B, leg height/r
 [.0526,-.302,.493,.099,.518,.077,.429,.217,1.97],
 [.071,-.346,.405,.28,.1,.026,.403,.21,2.13],
 [.064,-.32,.48,.21,.157,.018,.392,.256,2.13],
 [.046,-.398,.619,.107,.702,.083,.395,.189,1.853],
 [.075,-.35,.426,.312,.076,.04,.371,.202,1.97],
 [.0496,-.18,.537,.111,.538,.066,.351,.215,1.667],
 [.071,-.352,.438,.329,.038,.016,.499,.199,2.212],
 [.074,-.255,.448,.205,.094,.064,.349,.249,1.86],
 [.051,-.296,.414,.188,.119,.019,.425,.316,2.19],
 [.046,-.361,.561,.07,.696,.125,.361,.205,2.059],
 [.071,-.398,.465,.275,.073,.027,.385,.201,2.32],
 [.062,-.247,.512,.129,.357,.058,.385,.226,1.86],
 [.071,-.272,.482,.172,.139,.091,.368,.31,2.11],
 [.076,-.316,.484,.259,.106,.013,.487,.133,1.78],
 [.046,-.235,.308,.054,.152,.082,.326,.066,1.73],
 [.024,-.573,1.383,.096,1.136,.009,.352,.354,2.65],
 [.066,-.295,.546,.215,.199,.103,.38,.303,1.91],
 [.054,-.25,.439,.181,.147,.084,.414,.302,2.26],
 [.052,-.469,.706,.133,.771,.098,.469,.178,2.23],
 [.063,-.299,.494,.19,.155,.034,.32,.30,2.06]
];
for(let p of fleet.slice(20))dimensions.push(p.profile||dimensions[p.base]);
// Cabin width, wing station and undercarriage are tied to each planform.
Object.assign(dimensions,{
 0:[.0526,-.286,.476,.084,.53,.070,.425,.212,1.91],
 1:[.072,-.436,.401,.245,.094,.021,.405,.205,2.04],
 3:[.04599,-.487,.981,.069,.805,.064,.388,.171,1.747],
 5:[.0431,-.205,.482,.082,.629,.084,.359,.189,1.765],
 6:[.064,-.346,.347,.247,.028,.015,.478,.184,2.036],
 8:[.0524,-.272,.298,.107,.109,.022,.356,.141,1.982],
 9:[.04583,-.334,.548,.051,.746,.101,.351,.208,1.991],
 20:[.074,-.421,.413,.277,.086,.021,.423,.228,2.22],
 22:[.0678,-.402,.358,.209,.087,.026,.417,.218,2.136],
 23:[.0638,-.278,.409,.141,.18,.06,.461,.246,2.113],
 24:[.0477,-.292,.482,.094,.469,.068,.411,.203,1.826],
 25:[.0444,-.268,.421,.071,.448,.069,.347,.214,1.957],
 26:[.0419,-.315,.501,.062,.644,.091,.347,.202,1.906],
 27:[.0492,-.385,.63,.108,.716,.089,.501,.159,1.995],
 28:[.0398,-.299,.414,.089,.449,.085,.402,.197,2.296],
 29:[.0411,-.255,.26,.092,.088,.027,.381,.328,2.238],
 30:[.0415,-.292,.462,.101,.412,.073,.41,.213,2.16],
 31:[.0501,-.228,.525,.079,.771,.103,.393,.222,1.853],
 32:[.0394,-.211,.459,.084,.673,.104,.364,.218,1.856],
 33:[.0598,-.365,.508,.119,.382,.089,.459,.292,2.231]
});

function loft(p,r,l,group){
 const {id,type:t,paint,trim,n,L}=p,ga=n===1,gl=t==='glide',delta=t==='delta',racer=t==='sport',bi=t==='bi',sky=t==='high'&&ga,classic=t==='classic',exec=t==='rear',freight=id===13,large=id===27,twin=false;
 // Forebody silhouette. Each station is distance from the nose, half
 // width, roof and keel. Vertical and lateral coordinates in cabin radii.
 const station72={
 // flight-deck start and glazing proportions, then nose sections
 0:[2.17,.82,1.06,[[0,.004,-.196,-.205],[.09,.217,.005,-.407],[.36,.417,.164,-.598],[.91,.603,.283,-.739],[1.62,.753,.376,-.842],[2.17,.825,.441,-.909],[3.04,.928,.839,-.971],[3.58,.964,.945,-.993],[4.63,1,1,-1]]],
 3:[3.82,.565,.68,[[0,.004,-.153,-.174],[.197,.269,.107,-.42],[.83,.492,.31,-.611],[1.83,.696,.467,-.826],[3.4,.862,.656,-.968],[4.35,.925,.823,-.987],[5.57,.973,.971,-1],[7.1,1,1,-1]]],
 5:[2.89,1.04,1.02,[[0,.006,-.245,-.257],[.21,.166,-.076,-.424],[1.1,.415,.099,-.677],[2.29,.633,.293,-.841],[2.89,.762,.396,-.891],[3.89,.937,.827,-.981],[4.6,.985,.978,-1],[5.51,1,1,-1]]],
 6:[1.77,1.22,1.18,[[0,.015,-.291,-.333],[.123,.351,-.064,-.593],[.441,.55,.096,-.749],[1.26,.742,.253,-.92],[1.74,.802,.346,-.985],[2.43,.97,.939,-1],[2.7,1,1,-1]]],
 8:[2.11,.987,1.08,[[0,.008,-.276,-.292],[.108,.248,-.059,-.524],[.437,.467,.124,-.699],[1.23,.696,.311,-.881],[2.11,.827,.446,-.963],[2.82,.942,.874,-.991],[3.13,.967,.953,-1],[4.44,1,1,-1]]],
 9:[3.27,.706,.972,[[0,.008,-.204,-.219],[.18,.194,-.039,-.415],[.66,.392,.156,-.59],[1.56,.59,.33,-.777],[2.53,.726,.483,-.842],[3.44,.813,.653,-.921],[4.6,.91,.859,-.982],[5.77,.973,.967,-1],[7.84,1,1,-1]]],
 24:[2.62,.836,1.04,[[0,.006,-.16,-.187],[.18,.193,-.007,-.377],[.87,.443,.148,-.633],[1.75,.656,.287,-.79],[2.6,.786,.412,-.909],[3.44,.921,.891,-.974],[4.13,.97,.977,-1],[5.57,1,1,-1]]],
 25:[2.17,.694,1.06,[]],
 26:[3.38,.502,.965,[[0,.012,-.201,-.219],[.21,.196,-.019,-.431],[.91,.424,.153,-.636],[2.37,.688,.368,-.831],[3.38,.783,.487,-.918],[4.46,.914,.864,-.969],[5.39,.966,.951,-.994],[7.81,1,1,-1]]],
 27:[3.27,.61,.919,[[0,.015,-.111,-.129],[.243,.237,.092,-.413],[1.12,.467,.286,-.628],[2.19,.676,.436,-.819],[3.23,.812,.538,-.901],[4.49,.917,.918,-.974],[6.26,.98,1.158,-1],[8.37,1,1.261,-1]]],
 28:[2.56,.726,1.19,[[0,.008,-.231,-.244],[.19,.177,-.097,-.432],[.89,.423,.09,-.669],[2.11,.702,.258,-.882],[2.56,.809,.33,-.943],[3.56,.917,.878,-.979],[3.94,.962,.951,-.996],[5.46,1,1,-1]]],
 29:[1.92,.91,1.18,[[0,.01,-.267,-.291],[.154,.237,-.047,-.479],[.67,.503,.158,-.733],[1.89,.794,.38,-.879],[2.58,.918,.892,-.952],[3.22,.973,.976,-.998],[4.36,1,1,-1]]],
 30:[2.48,.918,1.09,[[0,.009,-.219,-.236],[.178,.191,-.076,-.42],[.935,.469,.139,-.713],[2.46,.787,.406,-.916],[3.241,.92,.861,-.98],[3.92,.968,.965,-.999],[5.395,1,1,-1]]],
 31:[2.41,1.23,1.1,[[0,.009,-.248,-.26],[.21,.194,-.098,-.449],[1.33,.526,.117,-.756],[2.38,.763,.354,-.904],[3.15,.927,.847,-.987],[4.21,1,1,-1]]],
 32:[3.04,1.008,1.08,[[0,.01,-.174,-.196],[.27,.194,-.01,-.429],[1.21,.451,.112,-.705],[2.98,.795,.393,-.934],[3.95,.937,.899,-.986],[4.84,.994,.99,-1],[5.31,1,1,-1]]],
 33:[1.555,1.21,1.101,[[0,.025,-.131,-.179],[.129,.326,.109,-.479],[.72,.674,.288,-.745],[1.63,.843,.42,-.899],[2.26,.95,.898,-.967],[2.67,.993,1.032,-1],[3.26,1,1.044,-1]]],
 34:[9.7,.625,1.144,[[0,.005,-.106,-.121],[3.619,.222,.184,-.421],[7.88,.559,.53,-.773],[8.755,.676,.641,-.724],[9.177,.756,.696,-.777],[10.47,.915,.984,-.89],[13.59,1,1,-1]]]
 };
 let [wd72,span72,tall72,nose72]=station72[id]||[0,1,1,[]],wind72=wd72*2000/L;
 if(id===25)nose72=station72[0][3];
 let frames=nose72.map(([d,...v])=>[d/l-1,...v]);
 if(!ga){
  const [aft,slope,tailY,heel,apu]=({
    0:[.442,.634,.859,-.624,.505],3:[.473,.659,.878,-.583,.551],5:[.287,.525,.88,-.544,.484],
    6:[.278,.537,.886,-.264,.332],8:[.414,.58,.921,-.493,.511],9:[.375,.603,.944,-.68,.538],
    24:[.425,.642,.829,-.586,.398],25:[.522,.676,.902,-.655,.514],26:[.422,.682,.834,-.641,.48],
    27:[.338,.591,1.155,-.761,.561],28:[.456,.648,.881,-.621,.544],29:[.363,.612,.873,-.571,.462],
    30:[.404,.605,.912,-.716,.512],31:[.184,.487,.808,-.577,.369],32:[.315,.582,.899,-.528,.529],
    33:[.197,.507,.749,-.411,.306],34:[.378,.661,.931,-.513,.322]
  })[id];
  frames.push([aft,1,large?1.261:classic?1.044:1,-1],[slope,.812,tailY,heel],[.813,classic?.346:.481,mix(tailY,apu,.357),mix(heel,apu,.556)],[.955,.157,apu+.129,apu-.181],[.996,.061,apu+.054,apu-.063],[1,.042,apu+.037,apu-.034])
 }else frames=({
  1:[[-.935,.261,.25,-.21],[-.921,.664,.397,-.377],[-.899,.86,.464,-.564],[-.813,.931,.473,-.731],[-.641,.976,.512,-.878],[-.575,.995,.552,-.929],[-.423,1,1.262,-1],[-.368,1,1.308,-1],[.028,.941,1.276,-.973],[.171,.761,.876,-.72],[.316,.569,.603,-.491],[.773,.229,.477,-.097],[.971,.104,.339,.086],[1,.028,.242,.184]],
  20:[[-.935,.321,.25,-.249],[-.913,.66,.381,-.436],[-.889,.817,.421,-.501],[-.74,.927,.481,-.741],[-.597,.961,.525,-.897],[-.411,1,1.29,-1],[-.08,.986,1.305,-.944],[.168,.741,.743,-.684],[.303,.56,.61,-.442],[.782,.241,.454,-.114],[1,.047,.23,.117]],
  22:[[-.943,.178,.192,-.209],[-.918,.411,.371,-.354],[-.798,.638,.481,-.61],[-.598,.753,.561,-.753],[-.54,.835,.625,-.918],[-.399,.985,1.064,-1],[-.328,1,1.117,-1],[.247,1,1.11,-1],[.322,.923,1.077,-.871],[.584,.568,.826,-.198],[.889,.207,.5,.062],[1,.029,.31,.235]],
  23:[[-.935,.194,.215,-.178],[-.901,.381,.364,-.374],[-.756,.569,.484,-.672],[-.62,.707,.563,-.804],[-.514,.795,.636,-.88],[-.373,.967,1.042,-.977],[-.289,1,1.095,-1],[.184,1,1.088,-1],[.421,.831,.958,-.713],[.791,.27,.598,.044],[.978,.09,.429,.249],[1,.043,.369,.302]]
 })[id];
 // Longitudinal stations in metres. The 747 fuselage ends forward of its rudder.
 if(id===3)frames=[
 [0,.017,-.298,-.339],[.05,.367,.056,-.668],[.22,.729,.391,-.96],[.61,1.041,.746,-1.326],
 [1.25,1.377,1.19,-1.73],[2.2,1.695,1.593,-2.176],[3.36,1.962,1.996,-2.486],
 [4.08,2.109,2.207,-2.657],[5.14,2.318,3.286,-2.853],[5.96,2.43,3.785,-2.997],
 [7.28,2.678,4.202,-3.086],[9.68,2.973,4.438,-3.226],[12.73,3.179,4.487,-3.239],
 [15.3,3.25,4.49,-3.246],[20.88,3.25,4.451,-3.246],[23.12,3.25,4.372,-3.246],
 [25.35,3.25,4.129,-3.246],[28.24,3.25,3.659,-3.246],[30.1,3.25,3.558,-3.246],
 [47.3,3.25,3.558,-3.246],[50.6,3.138,3.558,-3.077],[54.2,2.816,3.558,-2.503],
 [58.93,2.175,3.56,-1.361],[63.64,1.306,3.574,-.164],[66.76,.751,3.67,.629],
 [68.18,.501,3.651,1.049],[68.63,.401,3.548,1.52],[69.83,.147,3.285,3.028]
 ].map(([d,w,u,v])=>[d/l-1,w/r,u/r,v/r]);

 // Radome radius, brow break and cabin shoulder are independent across aircraft families.
 const contours73={
 0:[2.32,.79,1.01,[[0,.008,-.155,-.171],[.08,.195,.008,-.356],[.33,.383,.145,-.556],[.85,.584,.256,-.722],[1.52,.737,.342,-.842],[2.32,.846,.421,-.922],[3.14,.93,.854,-.973],[3.65,.964,.959,-.99],[5.02,1,1,-1]]],
 5:[2.529,.907,1.106,[[0,.003,-.224,-.235],[.177,.202,-.03,-.443],[.664,.417,.114,-.651],[1.37,.599,.209,-.786],[2.598,.852,.367,-.927],[3.689,.961,.864,-.984],[4.159,.983,.976,-1],[5.11,1,1,-1]]],
 6:[2.35,1.396,1.172,[[0,.034,-.157,-.213],[.107,.226,.034,-.379],[.467,.419,.149,-.504],[1.379,.743,.299,-.718],[2.364,.856,.464,-.923],[3.102,.973,.943,-.996],[3.532,1,1,-1]]],
 8:[1.989,1.115,1.07,[[0,.004,-.227,-.26],[.11,.17,-.035,-.438],[.472,.393,.116,-.678],[1.28,.678,.246,-.854],[2.09,.854,.344,-.956],[2.946,.946,.876,-.993],[3.436,.978,.974,-1],[4.477,1,1,-1]]],
 9:[3.36,.668,1.142,[[0,.006,-.326,-.339],[.117,.153,-.191,-.493],[.401,.301,-.031,-.646],[.934,.438,.118,-.744],[1.791,.578,.267,-.837],[2.716,.695,.409,-.907],[3.418,.793,.524,-.955],[4.715,.919,.809,-.991],[5.989,.965,.933,-1],[7.784,.997,.998,-1],[9.03,1,1,-1]]],
 24:[2.58,.821,1.05,[[0,.006,-.145,-.152],[.18,.198,.018,-.338],[.67,.407,.144,-.552],[1.51,.637,.279,-.778],[2.58,.812,.429,-.928],[3.43,.931,.861,-.982],[4.18,.972,.972,-1],[5.71,1,1,-1]]],
 26:[3.48,.594,.989,[[0,.008,-.224,-.24],[.188,.213,-.04,-.451],[.792,.435,.149,-.677],[1.872,.639,.306,-.848],[3.48,.832,.449,-.966],[4.77,.923,.841,-.992],[5.73,.968,.949,-1],[8.11,1,1,-1]]],
 27:[3.53,.59,1.02,[[0,.01,-.145,-.161],[.22,.24,.084,-.418],[.96,.498,.281,-.701],[2.23,.741,.441,-.902],[3.53,.88,.55,-.973],[4.85,.957,.945,-1],[5.98,.982,1.17,-1],[8.53,1,1.261,-1]]],
 28:[2.324,.73,1.014,[[0,.01,-.191,-.204],[.087,.181,-.074,-.371],[.448,.373,.029,-.6],[1.1,.602,.178,-.769],[1.685,.717,.269,-.874],[2.37,.825,.418,-.959],[3.366,.935,.863,-.981],[4.27,.978,.971,-.996],[5.91,1,1,-1]]],
 29:[2.01,.929,1.127,[[0,.009,-.168,-.188],[.147,.206,.009,-.334],[.527,.385,.108,-.518],[1.266,.649,.23,-.741],[1.901,.851,.392,-.938],[2.756,.959,.884,-.991],[3.609,1,1,-1]]],
 30:[2.342,.879,1.064,[[0,.009,-.259,-.274],[.093,.158,-.109,-.425],[.485,.391,.081,-.659],[1.341,.618,.234,-.844],[2.288,.811,.379,-.921],[3.241,.931,.852,-.98],[4.021,.979,.973,-1],[5.46,1,1,-1]]],
 31:[2.473,1.176,1.13,[[0,.01,-.224,-.237],[.175,.167,-.071,-.388],[1.018,.442,.135,-.676],[1.98,.674,.26,-.828],[2.673,.814,.361,-.935],[3.53,.94,.879,-.993],[4.331,1,1,-1]]],
 32:[2.81,1.055,1.01,[[0,.013,-.153,-.19],[.26,.224,-.016,-.412],[1.16,.534,.137,-.706],[2.81,.839,.397,-.94],[3.83,.964,.895,-.995],[4.65,.99,.985,-1],[6.33,1,1,-1]]]
 };
 if(contours73[id]||id===25){
  let [d,w,h,shape]=contours73[id===25?0:id];
  span72=id===25?w*37.57/L:w;tall72=h;wind72=d*2000/L;
  frames=shape.map(([x,...rest])=>[x/l-1,...rest]).concat(frames.slice(-6));
 }

 if(ga){
   const hood73={
    1:[[-.935,.371,.294,-.279],[-.918,.767,.397,-.413],[-.879,.893,.461,-.536],[-.79,.947,.525,-.771],[-.753,.956,.559,-.843],[-.595,.995,1.155,-.994],[-.522,1,1.239,-1],[-.273,1,1.24,-1],[-.079,.97,1.187,-.981],[.227,.786,.647,-.788]],
    20:[[-.935,.33,.252,-.246],[-.912,.786,.414,-.416],[-.852,.904,.475,-.612],[-.754,.953,.571,-.866],[-.566,.996,1.224,-1],[-.471,1,1.302,-1],[-.176,.993,1.253,-.947],[.126,.83,.787,-.751]],
    22:[[-.948,.207,.209,-.211],[-.916,.426,.357,-.44],[-.745,.679,.527,-.646],[-.574,.824,.583,-.915],[-.425,.991,1.034,-.99],[-.36,1,1.09,-1]],
    23:[[-.948,.216,.211,-.22],[-.883,.34,.311,-.416],[-.787,.475,.4,-.546],[-.637,.666,.509,-.747],[-.535,.797,.579,-.881],[-.405,.941,1.01,-.975],[-.315,.995,1.082,-.998]]
   }[id];
   if(hood73)frames=hood73.concat(frames.filter(a=>a[0]>hood73.at(-1)[0]+.026))
 }

 const cv=document.createElement('canvas');cv.width=ga?1536:2560;cv.height=1024;
 const g=cv.getContext('2d'),hex=k=>'#'+k.toString(16).padStart(6,'0');
 const a=hex(paint),d=hex(trim),cream=classic?'#c4cbd1':bi?'#fff5da':'#f7fafb',base=bi||racer? a:freight?'#828b80':cream;
 for(const side of [1,-1]){
  g.save();g.scale(cv.width/2000,cv.height/800);g.translate(0,side===1?0:400);
  function panel(fill,pts,edge,w=2){
   g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.closePath();g.fillStyle=fill;g.fill();
   if(edge){g.lineWidth=w;g.strokeStyle=edge;g.stroke()}
  }
  function label(text,x,y,h,c,width){
   g.save();g.translate(x,y);g.scale(-side,1);g.font='bold '+h+'px Arial';g.textAlign='center';g.fillStyle=c;g.fillText(text,0,0,width);g.restore()
  }
  g.fillStyle=base;g.fillRect(0,0,2000,400);
  for(let i=96;i<1970;i+=ga?249:94){g.fillStyle='rgba(16,32,48,.14)';g.fillRect(i,0,1,400)}
  const S=(u,offset)=> (ga?216:222)+offset+(id%3===1?14*Math.sin(u*.0034):0)-(ga?115:165)*smooth(id%2?960:1170,1930,u);
  function stripe(t,b,c){
   const top=[],bot=[];for(let x=0;x<=2000;x+=25){top.push([x,S(x,t)]);bot.push([x,S(x,b)])}
   panel(c,top.concat(bot.reverse()))
  }
  stripe(ga?44:55,530,gl?cream:d);stripe(-1,ga?11:16,racer||bi?'#fffaf1':d);
  stripe(ga?17:24,ga?35:57,racer?'#152335':bi?'#fff5d6':a);
  if(!ga&&!delta)panel(a,[[1440,0],[2000,0],[2000,139],[1780,123]]);
  if(racer||bi){
    for(let x=0;x<8;x++)for(let y=0;y<7;y++)if((x+y)%2===0){g.fillStyle='#fff6e1';g.fillRect(212+x*25,38+y*23,25,23)}
    label(bi?'02':'33',1171,189,46,'white',118)
  }
  const glass=g.createLinearGradient(0,28,0,203);
  for(const [at,col] of [[0,'#143349'],[.33,'#1e384a'],[.55,'#476575'],[.59,'#1b3243'],[.83,'#132b3d'],[1,'#071823']])glass.addColorStop(at,col);
  if(ga){
   let start=gl?184:racer?629:bi?690:497,end=gl?952:racer?1186:bi?1144:1211;
   if(id===22||id===23){
    panel(glass,[[443,-4],[577,-4],[628,146],[458,164]],d,5);
    panel(glass,[[628,86],[753,90],[774,164],[647,164]],d,5);
    for(let i=0;i<(id===22?7:6);i++){g.beginPath();g.roundRect(787+i*(id===22?89:104),102,id===22?70:61,id===22?83:71,id===22?12:27);g.fillStyle=glass;g.fill();g.lineWidth=2;g.strokeStyle='#142132';g.stroke()}
    panel(d,[[0,196],[1251,208],[1956,81],[1998,215],[0,211]]);
   }else if(sky){
    panel(glass,[[251,-5],[419,-5],[468,102],[395,153],[278,164]],d,4);
    panel(glass,[[483,93],[729,91],[762,181],[429,179]],d,4);
    panel(glass,id===20?[[765,92],[889,94],[1011,146],[1006,164],[796,177]]:[[765,92],[921,92],[1015,134],[1011,167],[793,181]],d,4);
    if(id===1)panel(glass,[[974,66],[1081,69],[1193,137],[1188,158],[1064,162]],d,4);
    panel('#c1e2f92a',[[502,101],[545,99],[494,174],[460,173]]);
   }else{
    panel(glass,[[start,-8],[end,-8],[end-12,67],[end-78,116],[end-178,143],[start+94,158],[start+16,117]],d,7);
    let x=start+(end-start)*(gl?.286:.33);
    panel(base,[[x,-6],[x+16,-6],[x-34,153],[x-52,157]],d,3);
    if(!racer&&!gl)panel(base,[[964,0],[984,0],[973,144],[958,144]])
   }
   if(id===20){panel(a,[[982,267],[1466,97],[1677,82],[1467,136]]);panel(d,[[1116,262],[1574,161],[1999,104],[1705,175]])}
   if(id===1||id===20){
    panel('#ffffff01',[[421,184],[476,87],[739,87],[785,271],[443,271],[421,184]],'#29354494',2.4);
    g.fillStyle=d;g.fillRect(752,205,49,6);
    g.fillStyle='#111b2b';for(let j=0;j<4;j++)g.fillRect(181+j*15,195,8,24);
    for(let z of [156,337,1236,1589]){g.fillStyle='#25304b4f';g.fillRect(z,1,2.8,396)}
   }
  }else{
  const jumbo=id===3,isATR=p.base===8,commuter=id===6||classic,privateJet=exec;
  const names={0:'',3:'OCEANIC',5:'',6:'REEF AIR',8:'ISLANDER',9:'PACIFICA',24:'AURORA',25:'SOLIS',26:'EASTWIND',27:'SAHARA',28:'MERIDIAN',29:'CASCADIA',30:'VERDE',31:'',32:'',33:'ALDER AIR',34:'ATLANTIC'};
  const band=classic||id===24||id===28||id===34||privateJet||id===6;
  const lower=jumbo?'#112849':large?'#987034':id===0?'#123054':d;
  const white=classic?'#c8d1d4':'#f0f4f5';
  g.fillStyle=white;g.fillRect(0,0,2000,400);
  let crown=g.createLinearGradient(0,0,0,400);
  crown.addColorStop(0,'#ffffffcb');crown.addColorStop(.31,'#f9fcff26');crown.addColorStop(.62,'#6677820c');crown.addColorStop(1,'#242c4438');g.fillStyle=crown;g.fillRect(0,0,2000,400);
  // Separate paint masks follow the fuselage, including the underside and tail fairing.
  const sweep=(col,pts)=>{
    g.fillStyle=col;g.beginPath();g.moveTo(0,pts[0]);for(let i=1;i<pts.length;i+=6)g.bezierCurveTo(...pts.slice(i,i+6));g.lineTo(2020,404);g.lineTo(0,404);g.fill()
  };
  const waves=(pts,stops)=>{for(let [t,c] of stops)sweep(c,pts.map((v,i)=>i%2?v:v+t))};
  if(id===0){
   waves([286,340,270,897,170,1630,214,1765,226,1820,250,2020,262],[[0,'#ff4912'],[14,'#fff5eb'],[19,'#041744']]);
   panel('#093365',[[1517,0],[2000,0],[2000,360],[1843,266],[1598,84]]);
  }else if(id===3){
   waves([255,416,254,1377,288,2030,195],[[0,'#c4963d'],[5,'#fffdf6'],[10,'#152f54']]);
   panel('#142c52',[[1310,0],[2010,0],[2010,356],[1691,151]]);
   panel('#c49141',[[1251,0],[1306,0],[1801,225],[1736,197]]);
  }else if(id===9||id===24){
   waves(id===9?[313,358,159,779,343,1253,197,1621,87,1811,55,2001,-75]:[230,443,174,1346,315,1671,144,1850,47,1919,-21,2001,-85],[[0,lower],[12,'#50c7da'],[43,'#ddeeff'],[49,a],[90,lower]]);
  }else if(id===27){
   waves([264,702,354,1131,335,2010,43],[[0,'#c0994f'],[12,white],[21,a]]);
   panel('#046459',[[1400,-10],[2010,-10],[2010,174],[1741,129]]);
  }else if(id===26||id===25||id===30){
   waves([314,701,261,1290,363,1717,52,1861,-64,1941,-70,2002,-106],[[0,id===26?'#d4333a':a],[48,white],[66,id===26?a:lower]]);
   panel(id===26?a:lower,[[1368,-8],[2004,-8],[2004,296],[1799,183]]);
  }else if(id===8||id===29||id===6){
   const base72=id===6?'#ee5825':id===8?'#009990':'#76203e';
   waves([235,909,239,1161,295,2010,68],[[0,base72],[33,'#faf9ef'],[42,d]]);
   panel(base72,[[1343,-3],[2001,-3],[2001,330],[1744,244]]);
   panel('#ffe69d',[[1425,0],[1491,0],[1798,197],[1751,202]]);
  }else if(privateJet){
   if(id===32){sweep('#142840',[241,717,291,1220,278,1701,83,1819,33,1920,11,2010,6]);sweep('#bb985e',[248,717,298,1220,285,1701,92,1819,42,1920,20,2010,15]);sweep('#0d2037',[253,717,303,1220,290,1701,97,1819,47,1920,25,2010,20])}
   waves([226,749,257,1236,228,2010,43],[[0,a],[15,'#f4efdc'],[22,d],[27,white],[40,id===5?'#2b404d':id===31?'#596671':'#112439']]);
  }else if(classic||delta){
   g.fillStyle=delta?'#192e54':'#922d23';g.fillRect(0,delta?157:145,2000,delta?37:58);
   g.fillStyle=delta?'#dc3f38':'#e3ac55';g.fillRect(0,delta?152:138,2000,5);
   if(delta)panel('#1a3360',[[1597,0],[2010,0],[2010,400],[1792,238]]);
  }else waves([243,566,214,1584,313,2000,63],[[0,a],[30,'#d1ad72'],[38,'#eceef0'],[54,lower]]);
  function box(x,y,w,h,r,fill,stroke,th=1.4){
   g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r);if(fill){g.fillStyle=fill;g.fill()}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=th;g.stroke()}
  }
  const units=L/2000;
  const Bm=jumbo?1/39.2:r*PI/400;
  let shade=g.createLinearGradient(0,0,0,400);
  for(let [u,c] of [[0,'#ffffff1f'],[.1,'#38485603'],[.31,'#aab2c003'],[.55,'#3943550a'],[.785,'#101e3540'],[1,'#343c481a']])shade.addColorStop(u,c);
  g.fillStyle=shade;g.fillRect(0,0,2000,400);
  const nframes=Math.floor(L/1.84);
  for(let j=1;j<nframes;j++){
   let x=2000*j/nframes;
   g.fillStyle='#23395424';g.fillRect(x,0,.93,400);g.fillStyle='#ffffff5a';g.fillRect(x+1,0,.82,400)
  }
  for(let y of [56,142,212,259,331]){
   g.fillStyle='#3049671f';g.fillRect(0,y,2000,1.2)
  }
  let radome=delta?185:privateJet?155:jumbo?37:84;
  g.fillStyle='#1928387a';g.fillRect(radome,0,2,400);
  // Windshield mullions wrap all the way over the centre of the nose.
  const pane=g.createLinearGradient(0,3,0,136);
  for(let [v,c] of [[0,'#1c3249'],[.285,'#365b70'],[.59,'#15283c'],[.7,'#4a697a'],[.78,'#17283b'],[1,'#081a26']])pane.addColorStop(v,c);
  let pos=wind72,wide=span72*(id===9?1.092:1);
  const deckMask=({
    0:[[[0,3],[43,4],[59,62],[15,79]],[[19,83],[63,66],[94,82],[88,118],[54,124],[33,107]],[[92,118],[99,84],[134,91],[134,117],[116,133],[101,131]]],
    24:[[[1,3],[36,4],[51,54],[19,78]],[[21,82],[55,57],[89,78],[80,117],[64,119],[31,102]],[[84,118],[93,80],[129,86],[123,117],[98,126]]],
    9:[[[0,3],[42,3],[59,45],[31,66],[10,55]],[[33,69],[63,49],[113,88],[127,103],[106,106],[58,91]]],
    27:[[[0,3],[39,4],[57,59],[22,76]],[[26,79],[62,63],[90,83],[78,110],[48,104]],[[83,111],[94,85],[126,101],[119,120],[98,121]]],
    26:[[[0,3],[38,3],[61,48],[21,79]],[[24,82],[65,51],[90,74],[77,113],[55,112]],[[81,114],[93,77],[135,86],[133,117],[111,122]]]
   });
   const cockpit73=deckMask[({25:0,28:24,30:0})[id]??id];
   if(id===9)panel('#182532',[[pos-3,0],[pos+wide*51,0],[pos+wide*75,54],[pos+wide*136,99],[pos+wide*116,110],[pos+wide*85,106],[pos+wide*18,72]]);
  for(let points of jumbo?[[[0,2],[23,2],[29,42],[9,49]],[[10,52],[30,45],[43,58],[30,73],[18,67]],[[32,74],[45,59],[61,63],[62,84],[47,84]]]:cockpit73||[[[0,5],[39,5],[57,62],[21,78]],[[25,84],[61,67],[88,88],[59,123],[45,117]],[[66,126],[93,91],[126,97],[126,118],[111,134],[79,134]]]){
   const projected=points.map(([x,y])=>[jumbo?114+x*1.077:pos+wide*x,jumbo?y*1.112:y*tall72]);
   panel('#17232b',projected,'#839299',4.9);panel(pane,projected,'#0b202e',1.97);
   g.beginPath();g.moveTo(...projected[0]);g.lineTo(...projected[1]);g.strokeStyle='#a1c9dbb0';g.lineWidth=2.35;g.stroke()
  }
  for(let i=0;i<7;i++){
   let u=pos+wide*164+211*i;
   g.fillStyle='#47586648';for(let k=0;k<34;k++)g.fillRect(u,2+11*k,.92,1.73)
  }
  for(let i=0;i<3;i++)box(1377+i*18,266,11,4,1,'#303e4e');
  if(!jumbo)for(let [x,y] of [[pos+24,188],[pos+41,213],[pos+56,196]])box(x,y,7,5,2,'#637883','#dfe3e4',.74);
  const counts={0:37,3:64,5:8,6:7,8:19,9:72,24:46,25:54,26:82,27:78,28:53,29:25,30:32,31:7,32:14,33:7,34:67};
  let N=counts[id],entry=jumbo?152:large?232:delta?431:exec?415:commuter?391:pos+wide*141+15,exit=exec?1320:delta?1511:jumbo?1472:1488;
  const h=clamp((privateJet?(id===5?.526:id===31?.354:.387):commuter?.413:delta?.18:id===9?.441:.364)/Bm,10,54),w=clamp((privateJet?(id===5?.607:id===31?.369:.381):commuter?.458:delta?.142:.258)/units,5,48);
  if(id===9){entry=190;exit=1582}
  if(id===26){entry=163;exit=1603}
  if(id===5){entry=369;exit=1279}
  if(id===8||id===29){entry=284;exit=id===8?1456:1511}
  if(id===27){entry=211;exit=1539}
  if(id===6){entry=502;exit=1314}
  if(id===33){entry=325;exit=1245}
  const cabin=jumbo?177:large?196:exec?176:id===9?184:179;
  const door=(x,y,hh,ww)=>{
   box(x,y,ww,hh,ww*.16,white,'#4d626f',1.85);box(x,y,ww*.846,hh*.928,ww*.156,null,'#a0a9ae');
   box(x,y-hh*.171,ww*.258,hh*.108,3,'#1c3548');
   box(x-ww*.17,y+hh*.073,ww*.275,hh*.028,1,'#556b79');
   box(x,y+hh*.3,ww*.372,hh*.046,1,'#c03f2f');
   g.fillStyle='#acb2b5';g.fillRect(x+ww*.42,y-hh*.407,ww*.161,hh*.076)
  };
  if(jumbo){
    // Stationed door cutouts, upper-deck exit and distinct window groups.
    for(let [y,ds,groups] of [
     [197,[9.47,19.06,30.66,42.18,55.23],[[3.25,8.18,9],[10.64,17.94,14],[20.25,29.57,18],[31.89,40.95,18],[43.48,54.01,21]]],
     [89,[15.34],[[9.43,14.47,10],[16.29,21.53,11]]]
    ]){
     for(let [a,b,n] of groups)for(let i=0;i<n;i++){
      const x=mix(a,b,i/(n-1))/units;
      box(x,y,9.7,16.7,4.3,'#a0b0bb','#f7fbfa',1);
      box(x,y,7.29,14.6,3.12,i===6?'#546979':'#132337');
      box(x,y-3,5.8,4.5,1.9,'#678293');
     }
     for(let at of ds)door(at/units,y+(y===89?9:4),y===89?64:75,y===89?25:30)
    }
    label("O C E A N I C",578,164,43,'#102c50',421);
    label('B O E I N G    7 4 7 – 4 0 0',1275,151,16,'#102c50',242);
   }else for(let row=0;row<=(jumbo||large?1:0);row++){
   let n=row&&jumbo?17:N,lo=row&&jumbo?243:entry,hi=row&&jumbo?636:exit;
   const y=row?(jumbo?79:97):cabin;
   const pitch=(hi-lo)/n;
   const exits=privateJet||commuter?[]:id===9?[0,19,45,71]:id===24?[0,20,22,45]:id===25?[0,17,32,53]:id===27?(row?[7,34,58]:[0,18,39,58,77]):id===26?[0,20,39,61,81]:id===28?[0,14,34,52]:row&&jumbo?[10]:n>49?[0,.244,.486,.743,1].map(k=>Math.round(k*(n-1))):n>=33?[0,Math.floor(n*.477),n-1]:[0,n-1];
   for(let j=0;j<n;j++){
    let x=lo+pitch*(j+.5),winH=h*(row&&jumbo?1.22:1);
    if(exits.includes(j)){door(x,y+winH*.76,Math.min(1.89/Bm,103),Math.min(.874/units,pitch*1.25));continue}
    if(j===n-3&&n>48)continue;
    let width=Math.min(w,pitch*.71);
    box(x,y,width+2.8,winH+2.8,width*.44,'#a1abb4','#e2e7ec',1.35);
    box(x,y,width,winH,width*.43,j%19===7?'#9dabb2':j%17===3?'#5e7684':'#0d2234');
    box(x,y-winH*.203,width*.73,winH*.31,width*.16,'#8aa2b6a8')
   }
  }
  if(privateJet)door(Math.max(id===5?323:349,pos+wide*133+23),193,134,51);
  for(let u of [402,1176,1344])if(!privateJet&&!commuter&&!jumbo){
   let x=u+(id%5)*9;
   box(x,277,Math.min(2.62/units,131),Math.min(1.33/Bm,73),5,null,'#1933489a',1.6);
   box(x,289,21,7,1,'#536474','#e6eaef');
  }
  const titleX=jumbo?924:delta?742:large?895:commuter?835:id===0?612:583;
  if(!large&&!jumbo)label(names[id]||'',titleX,jumbo?127:commuter?91:111,commuter?33:jumbo?44:id===0?65:54,lower,jumbo?445:481);
  else if(!jumbo)label(names[id],672,58,38,lower,352);
  if(!commuter&&!privateJet&&!jumbo)label(p.name.toUpperCase(),1253,large?66:121,15,lower,164);
  let reg='G-'+['ALDR','CFAA','XTRA','OCNC','PITT','GLFX','OTTR','PAFA','RIFS','PCFC'][id];
  if(id>9)reg='N'+(603+id)+'FL';
  label(reg,jumbo?1440:1350,jumbo?242:commuter?105:219,commuter?32:19,privateJet?'#f5f5ea':lower,116);
  if(!jumbo)for(let j=0;j<3;j++){g.fillStyle=[a,'#e5e8e9',lower][j];g.fillRect(304,98+j*5,26,5)}

  }
  if(ga){
   for(let u of [268,404,598,992,1228,1461,1751]){
    for(let j=3;j<400;j+=11){g.fillStyle='#0f273448';g.fillRect(u,j,1.9,1.73)}
   }
   if(id===22||id===23){
    for(let i=0;i<7;i++){
     g.fillStyle='#c0ccd6';g.fillRect(775+i*89,111,3,6)
    }
    g.strokeStyle='#546475';g.lineWidth=2;g.beginPath();g.roundRect(1082,77,176,213,18);g.stroke();
   }
  }
  if(ga){
   if(id===20||id===22)panel(a,[[0,209],[1032,223],[1664,160],[2000,24],[2000,249],[1110,263],[0,245]]);
   if(id===1||id===23)panel(a,[[0,214],[937,248],[1456,223],[1984,36],[1999,124],[1477,228],[904,261]]);
  }
  if(ga)label(id===1?"G-SKYH":id===22?"N208FL":id===23?"HB-FOX":"G-CLUB",1422,161,29,d,256);
  g.restore()
 }
 const tex=new T.CanvasTexture(cv);tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshPhongMaterial({map:tex,specular:0x434b53,shininess:66});
 const geo=new T.BufferGeometry(),pos=[],uv=[],indices=[],rows=fairing(frames,6),steps=48;
 for(let sign of [1,-1]){
  for(let i=0;i<rows.length;i++)for(let j=0;j<=steps;j++){
   let [z,w,hi,lo]=rows[i],angle=PI*j/steps,k=pos.length/3;
   const power=id===22?.706:id===23?.932:sky?.74:id===6?.758:large?.79:exec?.971:1,warp=x=>Math.sign(x)*Math.abs(x)**power;
   const t=angle/PI,c=warp(Math.cos(angle)),sn=warp(Math.sin(angle));
   let y=mix(lo,hi,(1+c)/2),side=w*sn;
   if(id===3){
    // The upper cabin is narrower than the main tube. Keep the lower hemisphere independent.
    const d=(z+1)*l;
    if(c>0){
      const shoulder=smooth(1.55,6.73,d)*(1-smooth(23.8,29.9,d));
      y=mix(lo,hi,.5)*(1-c)+hi*c;
      const belt=mix(lo,hi,.5);
      y-=belt*(1-c)*smooth(1.5,7,d)*(1-smooth(22.6,29.7,d));
      side*=1-shoulder*(.311*c*c-.093*c**5);
    }
   }
   pos.push(sign*side*r,y*r,z*l);
   let tv=j/steps;
   if(!ga&&id!==3&&!delta){
    // Carry the stripes around the chin horizontally. Keep the cockpit wrap above the sight line.
    let yArc=Math.acos(clamp(y,-1,1))/PI;
    let zone=smooth(.76,1.367,angle)*(1-smooth(.39,.716,z));
    tv=mix(tv,yArc,zone)
   }
   if(id===3){
    let d=(z+1)*l;
    tv=mix(tv,.5-y*r*.098,smooth(6.44,8.15,d));
    if(d<8.15)tv=mix(tv,.5-y*r*.098,smooth(.778,1.079,angle));
   }
   uv.push((z+1)/2,1-((sign===1?0:1)+tv)*.5);
   if(i&&j){let a=k-steps-2,b=k-1,c=k,d=k-steps-1;
    indices.push(...(sign>0?[a,b,c,a,c,d]:[a,c,b,a,d,c]))}
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(indices);geo.computeVertexNormals();
 const normals=geo.attributes.normal;
 for(let i=0;i<rows.length;i++)for(let j of [0,steps]){
  let a=i*(steps+1)+j,b=a+rows.length*(steps+1);
  let n=V().fromBufferAttribute(normals,a).add(V().fromBufferAttribute(normals,b)).normalize();
  for(let k of [a,b])normals.setXYZ(k,0,n.y,n.z)
 }
 if(delta){
  const split=rows.findIndex(v=>v[0]>=-.716),front=[],back=[];
  for(let j=0;j<indices.length;j+=3){
   let k=Math.floor(indices[j]/(steps+1))%rows.length;
   (k<split?front:back).push(indices[j],indices[j+1],indices[j+2])
  }
  let pivot=rows[split][0]*l,nose=geo.clone();nose.setIndex(front);geo.setIndex(back);
  nose.translate(0,.22*r,-pivot);let m=new T.Mesh(nose,material);
  m.name='visor';m.position.set(0,-.22*r,pivot);group.add(m)
 }
 group.add(new T.Mesh(geo,material))
}
const planes=new Map(),rodGeo=new T.CylinderGeometry(1,1,1,12),tireGeo=new T.TorusGeometry(.735,.265,12,36);
function join(mesh,col,a,b,r){
 let v=V(...b).sub(V(...a)),mid=V(...a).lerp(V(...b),.5),ang=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.clone().normalize()));
 mesh.add(rodGeo,col,...mid.toArray(),r,v.length(),r,ang.x,ang.y,ang.z)
}
// Hangar selector profiles
const shapes={
 hog:     [-.36,.58,.246,.083,.43,.146,.295,.12,.322,.11],
 falcon:  [-.336,.714,.14,.514,.36,.139,.422,.15,.27,.16],
 eagle:   [-.423,.887,.151,.595,.39,.148,.48,.108,.303,.14],
 lightning:[-.302,.765,.136,.50,.355,.169,.446,.102,.31,.13],
 mirage:  [-.561,1.27,.097,1.067,.42,.153,0,0,.33,.144],
 hornet:  [-.253,.612,.225,.335,.401,.128,.471,.155,.281,.147],
 raptor:  [-.422,.943,.218,.557,.409,.157,.49,.211,.306,.155],
 mustang: [-.361,.551,.213,.14,.405,.134,.402,.133,.307,.148],
 spit:    [-.409,.619,.024,.314,.35,.119,.395,.146,.31,.14]
};

// Individual airframes. Coordinates in metres, longitudinal stations run nose to tail.
// Rotating first stage with swept, twisted blades and a painted spiral on a domed hub.
function fan9(group,x,y,z,r,count,sweep){
 const blade=new Batch(),pitch=TAU/count;
 for(let j=0;j<count;j++){
  const v=(f,t)=>{
   let q=.16+.834*f,a=pitch*(j+.973*t)+sweep*(.186*f-.74*f*f);
   return [q*Math.sin(a),q*Math.cos(a),.026*f+.128*t*(.675+.325*f)-.037*Math.sin(t*PI)]
  };
  for(let k=0;k<6;k++)for(let [u,vv,col] of [[0,.056,0x929da0],[.056,.245,0x414c54],[.245,.66,0x27333d],[.66,1,0x161e26]]){
   blade.quad(col,v(k/6,u),v(k/6,vv),v((k+1)/6,vv),v((k+1)/6,u))
  }
 }
 blade.tube(0x060c12,0,0,.174,.998,.062,.998,PI/2);
 blade.orb(0x111825,0,0,.052,.213,.213,.345);
 let arc=t=>[.158*t*Math.sin(8.66*t),.158*t*Math.cos(8.66*t),.052-.349*Math.sqrt(1-.55*t*t)];
 for(let i=0;i<26;i++)join(blade,0xf7f3df,arc(i/26),arc((i+1)/26),.0107);
 const m=blade.mesh(satin);m.position.set(x,y,z);m.scale.setScalar(r);m.name='compressor';m.userData.blades=count;group.add(m)
}
function showcase(p){
 const group=new T.Group(),b=new Batch(),w=new Batch(),lit=new Batch(),{base:id,id:serial}=p;
 const W=0xfaf9f3,K=0x101722,G=0x778799,S=0xcad3da,D=0x303946,N=0x0e3367,B=0x1267ac,A=0xe79836,F=0xc70b20,E=0x80081b;
 const sides=[-1,1],line=(c,a,d,r)=>join(b,c,a,d,r);
 let stance=1.1;
 function grid(rows,n,fn,reverse=false){
  let g=new T.BufferGeometry(),pos=[],idx=[],uv=[];
  rows.forEach((r,i)=>{for(let j=0;j<=n;j++){
   let [x,y,z,u,v]=fn(r,j/n,j,i);pos.push(x,y,z);uv.push(u||0,v||0);
   if(i&&j){let c=i*(n+1)+j,a=c-n-2,d=a+1,h=c-1;
   if(reverse)idx.push(a,c,h,a,d,c);else idx.push(a,h,c,a,c,d)}
  }});
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g
 }
 // Decal space uses the actual side elevation, so window pillars remain vertical.
 function paint(side,start,end,H,base,art){
  let cv=document.createElement('canvas');cv.width=1536;cv.height=512;
  let ctx=cv.getContext('2d'),k=1536/(end-start);
  ctx.fillStyle=C(base).getStyle();ctx.fillRect(0,0,1536,512);ctx.setTransform(k,0,0,-256/H,-k*start,256);
  function path(c,points,l=0){
   ctx.beginPath();for(let [z,y] of points)ctx.lineTo(z,y);
   if(l){ctx.strokeStyle=c;ctx.lineWidth=l;ctx.lineJoin='round';ctx.stroke()}else{ctx.closePath();ctx.fillStyle=c;ctx.fill()}
  }
  function label(t,z,y,h,c){
   ctx.save();ctx.translate(z,y);ctx.scale(-side,-1);ctx.fillStyle=c;ctx.textAlign='center';ctx.font='italic bold '+(100*h)+'px Arial,sans-serif';ctx.scale(.01,.01);ctx.fillText(t,0,0);ctx.restore()
  }
  art(path,label,ctx,side);
  let tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return new T.MeshPhongMaterial({map:tex,side:T.DoubleSide,shininess:id===7?27:54,specular:id===7?0x090c0f:0x414751})
 }
 function hull(rows,col,power=.8,ox=0,art=null,H=2,target=b,angular=false){
  let start=rows[0][0],end=rows.at(-1)[0],frames=fairing(rows,4),pow=v=>Math.sign(v)*Math.abs(v)**power;
  for(let s of sides){
   let g=grid(frames,angular?8:20,([z,r,hi,lo],t,j)=>{
    let a=t*PI,x=pow(Math.sin(a)),y=pow(Math.cos(a));
    if(angular){
     x=(serial===14?[0,.377,.584,.778,1,.802,.633,.484,0]:[0,.463,.656,.879,1,.736,.607,.467,0])[j];
     y=(serial===14?[1,.948,.692,.459,.163,-.416,-.819,-.956,-1]:[1,.941,.526,.291,.196,-.422,-.946,-.99,-1])[j]
    }
    let h=(hi+lo+(hi-lo)*y)/2;
    return [ox+s*r*x,h,z,(z-start)/(end-start),.5+h/(2*H)]
   },s<0);
   if(art)group.add(new T.Mesh(g,paint(s,start,end,H,col,art)));else target.add(g,col)
  }
 }
 function glass(rows,cols,rim,arcs=[]){
  let frames=fairing(rows,6),n=28;
  const pt=([z,r,hi,lo],t)=>[r*Math.sin((t-.5)*PI),lo+(hi-lo)*Math.max(0,Math.sin(t*PI))**(serial===35?.151:serial===38?.446:serial===37?.426:serial===41?.548:serial===39?.654:serial===19?.521:serial===45?.681:serial===43?.956:serial===11?.881:serial===15?.779:serial===48?.695:.878),z];
  let g=grid(frames,n,(r,t)=>pt(r,t),false);
  let attr=[];
  for(let r of frames)for(let i=0;i<=n;i++){
   let u=Math.sin(i*PI/n),v=u*3,j=Math.min(2,Math.floor(v));
   attr.push(...C(cols[j]).lerp(C(cols[j+1]),v-j).toArray())
  }
  g.setAttribute('color',new T.Float32BufferAttribute(attr,3));
  let m=new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x8599aa,shininess:85}));m.material.name="Canopy";m.material.transparent=true;m.material.opacity=.762;m.material.depthWrite=false;m.material.forceSinglePass=true;group.add(m);
  // Cabin tub, two coamings and headrest below a separate clear shell.
  const front=rows[0][0],back=rows.at(-1)[0],length=back-front;
  const atHeight=(z,i)=>{
   let n=frames.findIndex(q=>q[0]>=z);if(n<=0)return frames[0][i];
   let a=frames[n-1],d=frames[n];return mix(a[i],d[i],(z-a[0])/(d[0]-a[0]))
  };
  const cabinR=Math.max(...rows.map(r=>r[1])),centre=front+length*.515;
  for(let j=1;j<frames.length;j++)for(let side of sides){
   let a=frames[j-1],d=frames[j];
   let edge=(k,depth)=>[side*k[1]*(depth?.852:1),k[3]-.176*cabinR*depth,k[0]];
   b.quad(D,edge(a,0),edge(d,0),edge(d,1),edge(a,1));
   b.quad(K,edge(a,0),edge(d,0),[0,d[3],d[0]],[0,a[3],a[0]])
  }
  for(let f of (serial===55?[.311,.781]:serial===4||serial===46||serial===48?[.367,.68]:[.551])){
   const z=front+length*f,h=atHeight(z,2),low=atHeight(z,3),ch=h-low,w=atHeight(z,1);
   b.box(0x202831,0,low+ch*.306,z+w*.46,w*1.02,ch*.79,w*.31,.14);
   b.box(0x0e1920,0,low+ch*.65,z+w*.427,w*.686,ch*.255,w*.318,.11);
   b.orb(0x303839,0,low+.153*ch,z,.66*w,.469*ch,.611*w);
   b.orb(p.fast?0x73818a:0x444035,0,low+.611*ch,z,w*.365,ch*.264,w*.431);
   b.orb(0x0b1620,0,low+.647*ch,z-.196*w,.358*w,.161*ch,.337*w);
   b.orb(D,0,low+.195*ch,z-.99*w,w*.83,ch*.363,w*.294)
  }
  for(let i=1;i<frames.length;i++)for(let s of [0,1])line(rim,pt(frames[i-1],s),pt(frames[i],s),Math.min(p.L*.0024,.031));
  for(let [j,c,r] of arcs)for(let i=0;i<28;i++)line(c,pt(rows[j],i/28),pt(rows[j],(i+1)/28),r*.728)


 }
 // Span stations [offset, rise, leading edge, trailing edge, half thickness].
 function foil(s,rows,col,opts={}){
  let {target=b,fin=false,hinge=.74,motion='',band,edge=col,tip=col}=opts;
  let point=([x,y,a,d,r],f,side)=>{
   // Rounded leading edge, finite trailing skin and camber at the quarter chord.
   let h=side*r*(2.969*Math.sqrt(f)-1.26*f-3.516*f*f+2.843*f**3-1.036*f**4);
   if(!fin){
    let span=clamp(x/(p.B*.5),0,1);
    const liftLine=(p.fast?.022:serial===4?.131:serial===13?.158:serial===50?.261:serial===55?.185:.136);
    h+=liftLine*r*4*f*(1-f)+(.287-f)*r*(.158-.30*span)
   }
   return [s*x+(fin?s*h:0),y+(fin?0:h),mix(a,d,f)]
  };
  let q=[0,.008,.035,.08,.14,.28,.46,.63,hinge-.009,hinge,1],mov=new Batch();
  let pivot=V(...point(rows[0],hinge,0)),axis=V(...point(rows.at(-1),hinge,0)).sub(pivot).normalize();
  for(let l of sides)for(let j=1;j<q.length;j++){
   let start=q[j-1],end=q[j],control=motion&&start>=hinge;
   let mat=control?mov:target;
   for(let i=1;i<rows.length;i++){
    let a=rows[i-1],d=rows[i],c=band?.(i,j,l)??(j<4?edge:j===9?C(col).multiplyScalar(.42):i===rows.length-1?tip:col);
    if(fin&&p.fast&&target===b&&serial!==53)c=j===9?0x87929e:0xffffff;
    let pts=[point(a,start,l),point(d,start,l),point(d,end,l),point(a,end,l)];
    if(control)pts=pts.map(v=>V(...v).sub(pivot).toArray());
    if((fin?s*l:-s*l)<0)pts.reverse();
    mat.quad(c,...pts);
    if(!fin&&target===b&&motion!=='elevator'||fin&&target===b){
     const uv=(r,f)=>fin?[f,1-(r[1]-rows[0][1])/(rows.at(-1)[1]-rows[0][1]||1)]:[clamp(2*r[0]/p.B,0,1),f];
     let tc=[uv(a,start),uv(d,start),uv(d,end),uv(a,end)];
     if(fin&&s*l===1)tc=tc.map(([x,y])=>[1-x,y]);
     if((fin?s*l:-s*l)<0)tc.reverse();
     skinUV(mat,p,tc,fin?1:0)
    }
   }
   for(let r of [rows[0],rows.at(-1)]){
    let h=[point(r,start,1),point(r,start,-1),point(r,end,-1),point(r,end,1)];
    if(control)h=h.map(v=>V(...v).sub(pivot).toArray());
    mat.quad(tip,...h)
   }
  }
  if(motion){let m=mov.mesh(satin);m.position.copy(pivot);m.name=motion;m.userData={s,axis:axis.toArray()};group.add(m)}
  return point
 }
 function nav(s,x,y,z,r){lit.orb(s<0?0xff2b22:0x00ff91,x*s,y,z,r,r*.75,r*1.7)}
 function wheel(x,z,r,top,fair=0){
  let y=serial<50&&id===2?-.944:serial<50&&(id===16||id===19)?serial===36?-1.59:p.type==="radial"?-1.465:-1.39:r-(id===4?1.033:stance);
  w.add(tireGeo,0x17191e,x,y,z,r,r,r*1.52,0,PI/2);
  w.tube(S,x,y,z,r*.51,r*.8,r*.51,0,0,PI/2);
  w.tube(D,x,y,z,r*.29,r*.85,r*.29,0,0,PI/2);
  for(let s of sides){
   let h=x+s*r*.439;
   w.tube(G,h,y,z,r*.151,.043*r,r*.151,0,0,PI/2);
   for(let j=0;j<8;j++){
    let q=TAU*j/8;w.add(rodGeo,0x343943,x+s*r*.403,y+Math.cos(q)*r*.386,z+Math.sin(q)*r*.386,.051*r,.047*r,.051*r,0,0,PI/2)
   }
  }
  join(w,S,top,[x,y,z],r*.155);join(w,W,top,V(...top).lerp(V(x,y,z),.62).toArray(),r*.239);
  if(fair){
   hull([[-1.59,.04,.46,.42],[-1.25,.57,1.04,-.12],[-.42,.71,1.27,-.37],[.4,.67,1.09,-.32],[1.97,.06,.19,.08]].map(([a,d,h,l])=>[z+a*r,d*r,y+h*r,y+l*r]),fair,.88,x,null,2,w);
   for(let s of sides)join(w,fair===W?B:W,[x+.69*r*s,y+.64*r,z-.77*r],[x+.58*r*s,y+.32*r,z+.74*r],r*.071)
  }
 }
 function prop(y,z,r,spinner){
  let fan=new Batch();
  for(let s of sides){
   fan.orb(K,0,s*r*.52,0,.061*r,r*.485,.024*r,0,.44,0);
   fan.orb(W,0,s*r*.904,0,.04*r,.044*r,.021*r,0,.44,0);
   fan.orb(A,0,s*r*.97,0,.022*r,.03*r,.012*r)
  }
  let m=fan.mesh(satin);m.name='prop';m.position.set(0,y,z);m.rotation.z=-.62;group.add(m);
  hull([[-.34,.008],[-.27,.084],[-.13,.146],[.024,.168],[.057,.153]].map(([d,h])=>[z+d*r,h*r,y+h*r,y-h*r]),spinner,1);
  b.tube(W,0,y,z+.025*r,.17*r,.036*r,.17*r,PI/2)
 }
 const blue=[0x0b182a,0x183351,0x456585,0xa3c4d5];
 if(id===13&&serial<50){
  // Short-body Hercules in a USAF low-visibility scheme.
  const skin=0x879199,cap=0x9099a0,lower=0x5c6871,red=0x697681,black=0x232c34;
  stance=3.246;
  hull([[-14.895,.016,-.318,-.381],[-14.81,.431,.019,-.765],[-14.6,.805,.234,-1.156],[-14.21,1.161,.399,-1.446],[-13.702,1.343,.467,-1.607],[-13.389,1.434,.535,-1.769],[-12.366,1.771,1.818,-1.923],[-12.012,1.795,2.068,-2.028],[-11.387,1.873,2.179,-2.109],[-9.94,2.005,2.193,-2.133],[-7.372,2.061,2.157,-2.144],[3.799,2.036,2.157,-2.144],[4.596,1.975,2.117,-2.095],[5.238,1.905,2.106,-1.921],[7.212,1.638,2.091,-1.105],[10.158,1.194,2.065,.168],[12.079,.663,2.011,.846],[14.414,.24,1.899,1.427],[14.895,.02,1.654,1.61]],skin,.846,0,(path,label,g)=>{
   path('#959da4',[[-15,2.2],[15,2.2],[15,1.73],[-15,1.28]]);
   path('#62727d',[[-15,-2.3],[15,-2.3],[15,1.66],[4.5,-1.157],[-15,-1.19]]);
   path('#879199',[[-10.179,-2.144],[-9.702,2.219],[-8.68,2.235],[-9.134,-2.163]]);
   path('#27313b',[[-15,1],[-13.235,.528],[-13.885,-.489],[-14.126,-1.618],[-15,-1.766]]);
   path('#273340',[[-13.49,.429],[-12.348,1.837],[-10.019,1.684],[-9.851,.61],[-10.281,.439]]);
   for(let a of [[[-13.172,.589],[-12.361,1.654],[-11.95,1.687],[-12.224,.567]],[[-12.08,.563],[-11.828,1.678],[-11.112,1.616],[-11.127,.588]],[[-11.002,.581],[-10.994,1.603],[-10.159,1.524],[-10.064,.749],[-10.284,.581]],[[-13.124,.284],[-12.584,.251],[-12.828,-.302],[-13.253,-.286]]]){
    let grad=g.createLinearGradient(0,1.794,0,.51);grad.addColorStop(0,'#7ca2ae');grad.addColorStop(.47,'#244157');grad.addColorStop(1,'#091927');
    path(grad,a);path('#adbabe',a.concat([a[0]]),.046)
   }
   for(let z of [-9.171,-7.8,-6.79,-5.1,-2.4,0,2.484,4.2,5.927,7.116,9.388,10.721])path('#35455260',[[z,-2.1],[z,2.2]],.024);
   for(let z of [-8.654,4.283]){
    g.strokeStyle='#465864';g.lineWidth=.063;g.beginPath();g.roundRect(z-.51,-1.274,1.09,1.942,.133);g.stroke();g.fillStyle='#313c44';g.fillRect(z+.17,-.322,.23,.083)
   }
   for(let z of [-8.61,-6.408,-4.327,2.736,4.265,6.215]){
    g.fillStyle='#202f3a';g.beginPath();g.arc(z,.247,.186,0,TAU);g.fill()
   }
   path('#879199',[[6.733,2.17],[8.531,2.17],[7.261,-1.29],[5.423,-1.29]]);
   path('#879199',[[8.403,2.149],[8.741,2.149],[7.494,-1.25],[7.167,-1.25]]);
   label('U.S. AIR FORCE',-5.642,.862,.486,'#253542');label('430',-11.56,-.438,.524,'#182634');label('USAF',10.092,1.046,.438,'#243443')
  },2.22);
  hull([[-6.08,.661,1.853,1.41],[-4.641,2.021,2.107,1.16],[-3.314,2.324,2.421,1.055],[-.173,2.232,2.356,1.219],[2.835,1.091,2.107,1.428]],skin,.724);
  for(let s of sides){
   let wing=[[.03,1.724,-4.23,1.795,.59],[3.134,1.724,-4.23,1.795,.584],[7.961,1.717,-4.231,1.796,.512],[11.37,1.69,-3.475,1.711,.411],[14.32,1.644,-2.819,1.593,.316],[17.89,1.603,-2.046,1.419,.21],[18.36,1.587,-1.949,1.395,.193],[20.033,1.562,-1.61,1.289,.148],[20.205,1.55,-1.502,1.188,.061]];
   foil(s,wing.slice(0,4),skin,{motion:'flap',edge:black,band:(i,j)=>j===10?lower:null});
   foil(s,wing.slice(3),skin,{motion:'aileron',edge:black,band:(i,j)=>i===3?cap:i===4?red:j===10?lower:null});
   nav(s,20.161,1.57,-1.51,.106);
   hull([[-6.029,.17,-.84,-1.212],[-5.151,.601,-.44,-1.782],[-3.063,.731,-.346,-2.024],[1.542,.732,-.354,-2.114],[3.131,.566,-.671,-1.947],[4.307,.127,-1.112,-1.367]],lower,.706,s*1.798);
   for(let j=0;j<6;j++)b.box(black,s*2.552,-1.18,-2.947+j*.106,.045,.21,.052,0,0,.071);
   for(let z of [-.484,.789])wheel(s*2.066,z,.631,[s*2.028,-1.61,z-.033]);
   wheel(s*.204,-9.647,.478,[s*.094,-1.8,-9.57]);
   for(let outer of [false,true]){
    let x=s*(outer?10.994:5.028),z=outer?-6.691:-7.063,y=1.071;
    hull([[0,.431,.449,-.684],[.186,.583,.574,-.85],[.476,.651,.624,-.954],[1.781,.681,.681,-.931],[3.006,.717,.782,-.782],[4.571,.611,.849,-.52],[6.543,.267,.739,.172],[6.88,.018,.45,.42]].map(([d,r,h,l])=>[z+d,r,y+h,y+l]),skin,.718,x);
    for(let i=0;i<4;i++)b.box(lower,x+s*.642,y-.149,z+1.133+i*.086,.039,.203,.037);
    b.orb(K,x,y-.507,z-.029,.394,.228,.128);
    b.orb(lower,x,y-.565,z+3.666,.414,.338,.987,-.22);
    b.orb(K,x,y-.373,z+4.411,.326,.214,.298);
    b.tube(black,x,y,z-.198,.349,.41,.349,PI/2);
    b.orb(S,x,y,z-.529,.329,.33,.484);
    let fan=new Batch();
    for(let j=0;j<4;j++){
     let angle=j*PI*.5,at=(r,h)=>[Math.sin(angle)*r+Math.cos(angle)*h,Math.cos(angle)*r-Math.sin(angle)*h,.144*h];
     let rows=[[.23,.073],[.531,.146],[1.58,.154],[1.891,.124],[1.981,.109],[2.053,.097]];
     for(let i=1;i<rows.length;i++){
      let [u,r]=rows[i-1],[v,t]=rows[i];fan.quad(i===4?A:i===5?W:K,at(u,r),at(u,-r),at(v,-t),at(v,t))
     }
    }
    let m=fan.mesh(satin);m.name='prop';m.rotation.z=outer?.214:.735;m.position.set(x,y,z-.379);group.add(m)
   }
   foil(s,[[0,1.692,8.613,13.824,.323],[3.584,1.792,9.66,13.708,.243],[6.997,1.96,10.731,13.604,.149],[8.012,2.01,11.112,13.513,.067]],skin,{motion:'elevator',edge:black,tip:red});
   line(lower,[s*.91,1.687,-12.265],[s*.234,.573,-13.276],.048);
   // Tail flash and wing inspection panels.
   let u=s*.239;
   b.quad(black,[u,5.537,10.001],[u,5.537,12.814],[u,5.283,12.231],[u,5.283,10.001]);
   b.quad(black,[u,5.116,10.001],[u,5.116,11.994],[u,4.884,11.497],[u,4.884,10.001]);
   line(lower,[s*4.406,2.196,-1.296],[s*6.681,2.164,-1.296],.032);
   for(let a of [7.89,14.34])b.orb(lower,s*a,a<10?2.223:1.937,a<10?-2.13:-1.46,.276,.022,.281);

   b.orb(S,s*1.615,.12,-11.495,.122,.118,.207)
  }
  foil(1,[[0,1.719,.821,14.031,.388],[0,2.345,4.96,14.129,.343],[0,3.104,7.713,14.22,.277],[0,6.958,9.922,14.43,.189],[0,7.224,10.066,14.446,.185],[0,8.66,10.804,14.56,.114],[0,8.77,10.98,14.47,.052]],skin,{fin:true,edge:black,band:(i,j)=>i===4?cap:i===5?red:i===6?black:j===10?lower:null});
  line(S,[0,2.021,-7.783],[0,2.83,-7.462],.074);line(S,[0,2.01,3.592],[0,2.598,3.781],.064);
  lit.orb(0xff3217,0,8.733,12.29,.081,.065,.168)
 }

 if(id===7){
  stance=1.27;
  const six=serial===21;
  const cabin72=six?[[-3.36,.174,.203,-.062],[-3.31,.349,.246,-.186],[-3.189,.429,.281,-.319],[-2.969,.442,.309,-.366],[-2.209,.469,.329,-.439],[-1.837,.481,.356,-.489],[-1.286,.504,.774,-.51],[-1.138,.516,.83,-.511],[-.167,.519,.817,-.518],[.628,.482,.738,-.469],[1.163,.398,.532,-.344],[2.511,.198,.308,-.159],[3.497,.074,.191,-.052],[3.66,.01,.11,.086]]:
   [[-3.34,.179,.203,-.087],[-3.302,.357,.246,-.137],[-3.213,.436,.272,-.243],[-3.056,.462,.28,-.304],[-2.756,.489,.314,-.417],[-2.206,.509,.338,-.49],[-1.98,.535,.353,-.544],[-1.279,.553,.827,-.557],[-1.094,.554,.876,-.555],[-.311,.536,.851,-.53],[.48,.471,.676,-.44],[1.627,.316,.459,-.293],[2.918,.151,.245,-.12],[3.55,.076,.122,-.025],[3.66,.006,.061,.055]];
  for(let row of cabin72){
   const z=row[0],fore=1-smooth(-2.12,-.58,z);
   row[0]+=fore*(six?.171:.263)*smooth(-3.36,-2.004,z)*-1;
   row[1]*=1+.05*fore;row[2]+=(six?.068:.039)*fore;row[3]-=(six?.051:.043)*fore
  }
  hull(cabin72,W,six?.738:.709,0,(path,label,g)=>{
   let glassTone=g.createLinearGradient(0,.854,.052,.269);['#203242','#355468','#506d7f','#243b50','#142537','#101e2b','#2f495b'].forEach((c,i)=>glassTone.addColorStop(i/6,c));
   path(serial===21?'#803723':'#103469',[[-3.4,.145],[3.66,.13],[3.65,.083],[-3.4,-.09]]);
   path(serial===21?'#cf6c3f':'#1679b9',[[-3.4,.155],[3.66,.14],[3.65,.097],[-3.4,.007]]);
   path('#f6f5ec',[[-2.37,.129],[3.59,.137],[3.6,.101],[-2.43,-.006]]);
   path('#e2922e',[[-2.36,.108],[3.61,.133],[3.61,.107],[-2.405,.012]]);
   const blue72=six?'#802819':'#0e3b6b';
   path(blue72,[[-3.235,.39],[-2,.46],[-1.06,.232],[-2.62,.242]]);
   if(six)path('#932d26',[[-3.36,-.184],[.946,-.211],[3.571,.087],[1.928,-.293],[-2.97,-.613]]);
   path(glassTone,[[six?-2.024:-2.222,six?.438:.397],[six?-1.924:-2.152,1.008],[-1.222,1.008],[-1.166,.771],[-1.148,.296],[-1.837,.327]]);
   path(glassTone,[[-1.114,.755],[-.974,.785],[-.245,.732],[-.162,.232],[-1.094,.25]]);
   path(glassTone,[[-.068,.697],[.515,.564],[.547,.27],[-.054,.258]]);
   if(six){
    path(glassTone,[[.59,.562],[1.067,.459],[1.345,.384],[1.346,.237],[.618,.241]]);
    path('#405563',[[.368,.169],[.371,-.269],[1.273,-.258],[1.28,.405],[1.157,.509]],.01)
   }
   path('#557483',[[-1.107,.257],[-1.073,-.301],[-.11,-.31],[-.082,.22]],.008);
   for(let z of [-2.58,-1.98])path('#8697aa',[[z,-.527],[z,.32]],.006);
   path('#1f3247',[[-.323,.194],[-.169,.194]],.031);
   label(serial===21?'G-PAIX':'N5840U',1.647,-.081,.234,six?'#f5e9df':'#153a65');label(serial===21?'SIX':'CHEROKEE',-2.885,.023,.066,'white')
  },1.02);
  prop(.081,-3.355,.931,S);
  for(let s of sides){
   b.orb(K,s*.259,.058,-3.298,.119,.076,.057,0,-s*.4);
   b.orb(G,s*.229,-.201,-3.24,.089,.051,.055);
   line(S,[s*.473,.262,-2.718],[s*.479,.273,-2.407],.012);
   b.orb(K,s*.273,-.103,-3.295,.071,.049,.028);
   if(six)line(G,[s*.365,.051,.897],[s*.345,.122,1.148],.018);
   let wing=[[.271,-.368,-1.36,.41,.129],[.74,-.339,-1.359,.374,.122],[2.45,-.179,-1.324,.319,.107],[4.19,-.026,-1.302,.293,.099],[4.28,-.019,-1.298,.292,.094],[4.42,-.007,-1.28,.29,.087],[4.53,0,-1.21,.262,.053],[4.57,0,-1.025,.191,.011]];
   hull([[-1.49,.036,-.323,-.409],[-1.247,.181,-.208,-.467],[-.75,.194,-.203,-.49],[.154,.163,-.283,-.432],[.638,.057,-.252,-.381],[.838,.023,-.269,-.321]],W,.823,s*.416);
   if(!six)wing=wing.map(([x,y,a,d,h])=>[x,y-.038+.02*x,a+.075-.044*x,d+.114-.04*x,h*.882]);
   if(six)wing=wing.map(([x,y,a,d,h])=>[x,y-.04,a+.036,d+.152-.041*x,h]);
   foil(s,wing.slice(0,3),W,{motion:'flap',edge:W});foil(s,wing.slice(2),W,{motion:'aileron',band:i=>[null,null,B,W,N,N][i]});
   nav(s,4.56,.005,-1.032,.032);
   foil(s,[[.04,.017,2.47,3.56,.067],[1.52,.038,2.529,3.526,.046],[1.62,.039,2.58,3.49,.028],[1.65,.04,2.7,3.42,.005]],W,{motion:'elevator',tip:N});
   wheel(1.49*s,six?.165:-.097,.194,[1.49*s,-.27,-.179],W);
   b.orb(S,s*.407,.02,-2.964,.082,.059,.051);
   
  }
  foil(1,[[0,.086,1.85,3.012,.101],[0,.346,2.276,3.138,.081],[0,1.16,2.86,3.497,.055],[0,1.218,3,3.558,.05],[0,1.293,3.042,3.564,.05],[0,1.326,3.059,3.571,.046],[0,1.511,3.16,3.585,.04],[0,1.548,3.26,3.564,.009]],W,{fin:true,band:i=>[0,W,W,N,A,B,W,N][i]});
  lit.orb(0xff4433,0,1.566,3.381,.032,.039,.042);wheel(0,-2.37,.163,[0,-.42,-2.233],W);
  line(W,[0,.899,-.513],[0,1.144,-.331],.018);line(S,[0,.502,1.179],[0,.925,1.48],.012)
 }
 if(id===4){
  stance=.874;group.userData.rake=.162;
  hull([[-2.49,.246,.247,-.113],[-2.445,.359,.298,-.246],[-2.359,.4,.319,-.329],[-2.098,.41,.326,-.382],[-1.53,.403,.334,-.438],[-.619,.381,.284,-.458],[.523,.337,.254,-.415],[.926,.301,.381,-.397],[1.5,.211,.286,-.304],[2.41,.098,.119,-.18],[2.766,.027,.059,-.069]],F,.79,0,(path,label)=>{
   for(let [col,h] of [['#430f20',.157],['#fffaf1',.124]]){
    path(col,[[-2.33,.4],[-1.99,.399],[-1.828,.18],[-1.568,.095],[.581,-.073],[.615,-.111],[-1.625,.113-h],[-2.052,.154-h],[-2.284,.32]]);
    path(col,[[-2.36,-.237],[-1.937,-.081],[-1.603,-.047],[.571,-.154],[.54,-.183],[-1.631,-.046-h],[-2.021,-.121-h],[-2.157,-.46],[-2.39,-.399]]);
    path(col,[[-1.76-h,.03],[-1.574,.109+h*.6],[-1.39+h,.016],[-1.591,-.1-h*.6]])
   }
   path('#faf3e5',[[1.405,-.123],[2.788,.019],[1.432,-.059]]);
   label('G-PITS',1.561,-.042,.242,'#fff9e8');label('PITTS',-1.205,.172,.112,'#fff6e8')
  },.55);
  prop(.093,-2.505,.9,F);
  glass([[-.966,.15,.324,.285],[-.681,.299,.552,.267],[-.347,.338,.731,.246],[.108,.344,.79,.222],[.511,.324,.735,.21],[.784,.284,.573,.202],[.98,.18,.376,.333]].map(([z,w,h,d])=>[z*1.175-.103,w*.942,d+(h-d)*.968,d]),blue,E,[[2,F,.019],[5,F,.02]]);
  for(let s of sides){
   for(let j=0;j<5;j++)line(W,[s*.418,.113,-2.156+.069*j],[s*.414,-.109,-2.103+.069*j],.011);
   b.orb(K,s*.274,.117,-2.47,.114,.084,.045,0,-s*.38);
   for(let top of [true,false]){
    let y=top?1.017:-.393,z=top?-1.617:-1.084,x=top?3.05:2.807,dy=top?.012:.119,sw=top?.41:.072;
    let wing=[[0,y,z,z+1.151,.075],[.84,y+dy*.27,z+sw*.27,z+1.151+sw*.27,.075],[x-.46,y+dy*.88,z+sw*.88,z+1.148+sw*.88,.073],[x-.26,y+dy,z+sw,z+sw+1.132,.067],[x-.15,y+dy,z+sw+.048,z+sw+1.071,.059],[x-.057,y+dy,z+sw+.165,z+sw+.986,.038],[x,y+dy,z+sw+.363,z+sw+.811,.005]];
    let pt=foil(s,wing,F,{motion:'aileron',band:(i,j)=>i===4?W:null});
    for(let [a,h] of [[.036,.248],[.34,.591],[.68,.92]]){
     for(let sign of sides)for(let j=0;j<10;j++){
      function uv(t,v){
       let r=wing[0].map((k,i)=>mix(k,wing[2][i],t)),f=mix(.511,mix(a,h,v),t);
       r[1]+=sign*.0035;return pt(r,f,sign)
      }
      let u=j/10,v=(j+1)/10;b.quad(W,uv(u,0),uv(v,0),uv(v,1),uv(u,1))
     }
    }
    if(top)nav(s,x,y,z+sw+.398,.029)
   }
   let ha=[s*2.189,.982,-1.338],hb=[s*2.189,.982,-.629],la=[s*2.172,-.277,-.861],lb=[s*2.172,-.277,-.128];
   for(let [a,d] of [[ha,la],[hb,lb],[ha,lb]])line(F,a,d,.029);
   for(let [a,d] of [[ha,[s*.343,-.288,-.897]],[la,[s*.381,.981,-1.372]],[hb,[s*.378,-.287,-.204]],[lb,[s*.381,.981,-.713]]])line(D,a,d,.0048);
   for(let z of [-1.483,-.713])line(F,[s*.308,.15,z+.163],[s*.523,.983,z],.026);
   line(F,[s*.31,.191,-1.436],[s*.523,.979,-.713],.022);
   let tail=[[0,0,1.727,2.649,.049],[.625,.012,1.857,2.692,.037],[.938,.016,2.056,2.615,.028],[1.061,.02,2.202,2.536,.022],[1.112,.02,2.352,2.426,.009]];
   foil(s,tail,F,{motion:'elevator',band:i=>i===2?W:null});
   wheel(.77*s,-.94,.192,[s*.234,-.303,-.962],F);
   foil(s,[[.198,-.31,-1.36,-.468,.098],[.74,-.813,-1.065,-.773,.056]],F,{fin:true,target:w});
   join(w,S,[s*.19,-.865,-.916],[s*.792,-.865,-.916],.024)
  }
  foil(1,[[0,-.166,1.99,2.787,.072],[0,.223,1.617,2.85,.065],[0,.546,1.874,2.844,.051],[0,.824,1.977,2.769,.042],[0,.948,2.074,2.655,.033],[0,1.047,2.238,2.482,.021],[0,1.064,2.31,2.396,.008]],F,{fin:true,band:i=>i===3||i===4?W:null});
  join(w,S,[-.78,-.857,-.917],[.78,-.857,-.917],.019);
  let ty=-.392;join(w,D,[0,-.153,2.219],[0,ty,2.545],.029);w.add(tireGeo,K,0,ty,2.545,.077,.077,.102,0,PI/2);
  w.tube(S,0,ty,2.545,.042,.071,.042,0,0,PI/2)
 }
 function roundel(x,y,z,r,col){
  b.tube(col,x,y,z,r,.018,r);b.box(col,x,y,z,3.28*r,.013,.68*r);
  let pt=(i,m)=>[x+Math.sin(i*PI/5)*m*r,y+.016,z-Math.cos(i*PI/5)*m*r];
  for(let j=0;j<10;j+=2)b.quad(S,pt(j,0),pt(j-1,.39),pt(j,.917),pt(j+1,.39));
  for(let s of sides)b.box(S,x+1.251*s*r,y+.013,z,.589*r,.011,.362*r)
 }
 function leg(x,z,r,root){
  wheel(x,z,r,root);let y=r-stance,s=Math.sign(x)||1;
  let a=[x+.36*r*s,y,z],h=[x+.37*r*s,y+1.96*r,z+.29*r];
  join(w,S,a,h,r*.129);join(w,G,h,root,r*.175);
  join(w,G,[x+.22*r*s,y+1.24*r,z],[root[0]*.83,root[1],root[2]+r*1.58],r*.114);
  w.box(G,x+.59*s*r,y+2.06*r,z+.225*r,.076*r,1.63*r,1.45*r,0,0,.06*s)
 }
 // Revolved engine shells including the lip, throat and inner liner.
 function duct(x,y,sections,n=40){
  const xyz=([z,r],t)=>[x+r*Math.sin(t*TAU),y+r*Math.cos(t*TAU),z];
  for(let i=1;i<sections.length;i++){
   let a=sections[i-1],d=sections[i];b.add(grid([a,d],n,xyz),d[2])
  }
 }
 if(id===10){
  stance=2.016;
  const pale=0xbfc8c8,mid=0x819197,dusk=0x536169;
  hull([[-8.139,.114,.047,-.221],[-8.029,.364,.209,-.445],[-7.519,.591,.417,-.633],[-6.661,.627,.526,-.661],[-5.613,.666,.569,-.697],[-3.14,.703,.669,-.701],[-2.59,.768,.73,-.69],[-.624,.755,.704,-.65],[1.464,.667,.633,-.512],[3.913,.487,.506,-.165],[6.542,.324,.341,-.028],[7.906,.235,.247,.043],[8.15,.055,.186,.132]].map(([z,r,h,d])=>[z,r*1.057,h*1.126,d*1.212]),pale,.668,0,(path,label,g)=>{
   path('#8594a2',[[-8.15,.47],[-7.9,-.044],[-7.05,.045],[-6.01,.012],[-4.349,.19],[-3.99,.382],[-2.46,.139],[1,.243],[2.8,.1],[8.33,.11],[8.27,1],[-8.15,1]]);
   path('#48525d',[[-7.43,.459],[-6.64,.271],[-4.94,.271],[-3.449,.505],[-3.14,.747],[-7.121,.79]]);
   for(let z of [-7.01,-6.79,-5.974,-4.606,-3.212,-2.86,-2.39,-.447,.297,1.934,4.4,5.65,6.191,7.024])path('#51657580',[[z,-.66],[z,.799]],.012);
   path('#212737',[[-8.16,-.172],[-7.742,-.236],[-6.471,-.05],[-7.26,-.51],[-7.84,-.485]]);
   path('#a73633',[[-7.972,-.289],[-6.701,-.147],[-7.35,-.501],[-7.84,-.478]]);
   for(let j=0;j<10;j++){
    let a=-7.946+j*.13,t=-.236+j*.017;
    path('#f4f1e8',[[a,t],[a+.119,t+.016],[a+.067,t-.159+j*.006]]);
    if(j<6)path('#f4f1e8',[[a,-.478],[a+.111,-.484],[a+.064,-.363]])
   }
   path('#1c2431',[[-7.645,.221],[-7.31,.144],[-7.006,.249],[-7.319,.031],[-7.484,.069]]);
   path('#f1ead6',[[-7.57,.161],[-7.339,.118],[-7.212,.175],[-7.393,.067]]);
   label('072',-6.083,.046,.22,'#253447');label('RESCUE',-4.17,.102,.108,'#292f3f')
  },.84);
  glass([[-6.622,.179,.619,.498],[-6.106,.432,1.27,.492],[-5.974,.456,1.363,.496],[-5.491,.525,1.469,.483],[-4.905,.493,1.395,.534],[-4.328,.434,1.145,.577],[-3.949,.342,.931,.647]],blue,D,[[1,dusk,.036],[2,dusk,.044],[5,dusk,.049],[6,mid,.032]]);
  hull([[-4.422,.421,1.154,.528],[-3.831,.529,1.032,.473],[-3.341,.593,.859,.489],[-2.326,.539,.718,.45]],mid);
  for(let s of sides){
   hull([[-5.171,.029,-.217,-.304],[-3.974,.227,-.018,-.528],[-2.811,.359,.112,-.612],[-.516,.347,.134,-.621],[2.731,.158,.341,-.166],[3.67,.026,.282,.135]],mid,.778,s*.532);
   line(0x94a3aa,[s*.687,.154,-4.22],[s*.711,.144,-2.912],.021)
  }
  b.orb(D,0,-.118,-8.069,.169,.117,.098);
  for(let s of sides){
   let wing=[[.446,-.259,-2.391,1.096,.238],[2.513,-.259,-2.335,1.081,.204],[3.175,-.253,-2.317,1.056,.196],[5.215,-.024,-1.917,1.012,.162],[8.396,.337,-1.274,.875,.101],[8.662,.366,-1.208,.829,.069],[8.752,.369,-1.153,.765,.021]];
   foil(s,wing.slice(0,4),mid,{motion:'flap',edge:pale,band:(i,j)=>i===2&&j<8?dusk:null});
   foil(s,wing.slice(3),mid,{motion:'aileron',edge:pale,tip:dusk,band:(i,j)=>j===10?pale:null});
   line(dusk,[s*8.671,.364,-1.247],[s*8.671,.364,.825],.066);nav(s,8.71,.376,-1.202,.061);
   hull([[-3.348,.042,-.327,-.399],[-3.16,.272,-.185,-.658],[-2.559,.404,-.13,-.849],[-1.309,.404,-.17,-.844],[-.502,.349,-.186,-.728],[.718,.069,-.219,-.291]],mid,.852,s*2.659);
   b.orb(dusk,s*2.659,-.396,-3.217,.243,.227,.177);
   leg(s*2.659,-.402,.403,[s*2.67,-.499,-.517]);
   foil(s,[[.31,.617,2.248,4.321,.139],[1.766,1.153,2.512,4.259,.216]],mid);
   let x=s*1.729,y=1.06;
   line(0x5d6974,[x+.868*s,y+.126,1.695],[x+.903*s,y+.127,3.856],.016);
   line(0x606972,[x+.852*s,y-.196,1.689],[x+.888*s,y-.2,3.888],.013);
   hull([[-3.70,.017,.501,.448],[-2.724,.208,.661,.305],[-1.011,.195,.702,.334],[1.953,.092,.512,.307],[2.645,.012,.472,.399]],mid,.79,s*.522);
   duct(x,y,[[2.196,.005],[2.196,.751,K],[1.668,.781,D],[1.453,.786,dusk],[1.375,.817,G],[1.386,.906,S],[1.456,.978,pale],[1.73,1.027,pale],[1.78,1.031,dusk],[2.181,1.037,mid],[2.212,1.038,dusk],[2.307,1.038,mid],[3.468,1.029,mid],[3.494,1.031,dusk],[3.836,1.018,mid],[3.886,1.012,dusk],[4.318,.985,mid],[4.796,.931,mid],[4.959,.89,dusk],[4.97,.847,D],[4.797,.764,K],[4.511,.006,K]].map(([z,r,c])=>[z,r*.897,c]));
   fan9(group,x,y,1.997,.765,28,.303);
   duct(x,y,[[4.696,.669],[5.195,.646,0x4a535c],[5.21,.579,S],[4.817,.541,K],[4.792,.001,K]]);
   b.orb(D,x,y,4.834,.277,.277,.428);
   foil(s,[[.01,.148,5.771,7.992,.105],[2.86,.154,5.82,7.972,.08],[3.562,.155,5.849,7.961,.067]],mid,{motion:'elevator',edge:pale});
   let fin=[[3.394,-.775,6.487,7.953,.017],[3.394,-.565,6.226,7.995,.067],[3.394,.193,5.788,8.014,.099],[3.394,2.297,6.221,7.982,.058],[3.394,2.529,6.337,7.952,.052],[3.394,2.612,6.512,7.887,.009]];
   foil(s,fin,mid,{fin:true,edge:pale,band:(i,j)=>i===5?D:i===4?0xce9e3a:j===10?dusk:null});
   for(let i=0;i<3;i++)line(D,[s*3.471,1.997-i*.085,6.593],[s*3.471,1.997-i*.085,7.287],.018);
   line(dusk,[s*.417,.554,-2.874],[s*.416,1.171,-2.665],.029)
  }
  for(let s of sides){
   for(let i=0;i<3;i++)line(s<0?0xe1aa3f:0xd49732,[s*3.46,1.859-i*.055,6.411],[s*3.461,1.781-i*.055,7.503],.022);
   hull([[-5.18,.06,.218,.065],[-4.415,.194,.411,-.021],[-2.83,.279,.333,-.139],[-.416,.288,.276,-.205]],mid,.91,s*.551)
  }
  roundel(-6.79,.328,-.357,.411,0x445260);
  leg(.144,-5.237,.319,[.144,-.563,-5.089]);
  line(G,[0,.403,4.285],[0,.875,4.733],.039)
 }
 function intake(s,coords,far,col,lip){
  function ring(src,scale,dz,rad){
   const center=src.reduce((a,p)=>a.map((x,i)=>x+p[i]/src.length),[0,0,0]),out=[];
   src.forEach((p,i)=>{
    const a=src[(i+3)%4],q=src[(i+1)%4];
    for(let j=0;j<=5;j++){
     let u=j/5;
     out.push(p.map((v,k)=>(k?1:s)*(mix(center[k],v+rad*((1-u)**2*(a[k]-v)+u*u*(q[k]-v)),scale)+(k===2?dz:0))))
    }
   });return out
  }
  function shell(a,d,colour){for(let i=0;i<a.length;i++){let j=(i+1)%a.length;b.quad(colour,a[i],a[j],d[j],d[i])}}
  let rad=serial===43?.171:serial===46?.133:serial===49?.184:serial===48||serial===44?.44:.243;
  const lip0=ring(coords,1,0,rad),lip1=ring(coords,.937,.009,rad),back=ring(coords,.79,.39,rad);
  shell(lip0,ring(coords,1.029,.134,rad+.04),col);
  shell(ring(coords,1.029,.134,rad+.04),ring(far,1,0,.426),col);
  shell(lip0,lip1,lip);shell(lip1,back,0x192534);shell(back,ring(coords,0,.67,.1),0x070b13)
 }
 function nozzle(x,y,z,r){
  (group.userData.exits9??=[]).push([x,y,z,.759*r,.759*r]);
  const ns=serial===14?15:serial===49?16:serial===11?15:serial===51?12:18;
  duct(x,y,[[-1.93,.63],[-1.214,1.003,D],[-1.166,1.014,0x656769],[-1.088,1.012,0x272833],[-1.011,1.014,0x504e51],[-.97,.984,0x1a1a20],[-.41,.914,0x373338],[-.04,.837,0x252630],[-.055,.753,0x6b6560],[-.246,.706,0x575354],[-.803,.657,0x24242a],[-.843,.651,0x7e7166],[-.864,.622,K],[-.917,.026,0x17151b]].map(([u,a,c])=>[z+u*r,a*r,c]),ns*2);
  for(let j=0;j<ns;j++){
   function v(i,d,h){return [x+r*h*Math.cos((i+j)*TAU/ns),y+r*h*Math.sin((i+j)*TAU/ns),z+d*r]}
   let end=serial===14?-.184:-.015;
   for(let [a,t,c] of [[.018,.109,0x2a2c36],[.109,.169,0x8a8580],[.169,.531,j%3?0x59585d:0x62636b],[.531,.865,0x514d50],[.865,.906,0x928983],[.906,.984,0x272830]]){
    const tip=u=>end*(1-Math.abs(1-u*2))-.016;
    const q=(u,k)=>k===0?v(u,-1.013,1.024):k===1?v(u,-.748,.986):k===2?v(.5+(u-.5)*.93,-.259,.907):v(.5+(u-.5)*.91,tip(u),.864);
    for(let k=0;k<3;k++)b.quad(k===2&&a===.169?0x696262:c,q(a,k),q(t,k),q(t,k+1),q(a,k+1));
    b.quad(0xa59e91,q(a,3),q(t,3),v(t,tip(t),.761),v(a,tip(a),.761));
    b.quad(a===.109?0x1c1a20:0x504747,v(a,tip(a),.761),v(t,tip(t),.761),v(t,-.64,.658),v(a,-.64,.658))
   }
   b.quad(0x897363,v(.022,-.845,.166),v(.11,-.845,.166),v(.351,-.833,.601),v(.302,-.833,.601))
  }
 }
 if(serial>=50){
  const l=p.L/2,x=p.B/2,c=p.paint,e=p.trim,cub=serial===50,bell=serial===51,dragon=serial===52,spirit=serial===53,strato=serial===54,sail=serial===55;
  stance=[.98,1.429,1.497,2.925,3.1,.586][serial-50];
  if(cub||sail||bell||dragon){
   let r=cub?.417:sail?.363:bell?.699:.791;
   const table=cub?[[-.808,.42,.299,-.262],[-.792,.624,.452,-.464],[-.697,.707,.541,-.585],[-.479,.856,.664,-.943],[-.34,.968,1.619,-1.053],[-.247,.999,1.715,-1.061],[.092,.99,1.698,-.954],[.211,.907,1.382,-.817],[.354,.679,.949,-.557],[.611,.411,.603,-.243],[.912,.162,.275,-.021],[.993,.041,.218,.141]]:
    sail?[[-1,.02,-.193,-.243],[-.987,.338,-.031,-.487],[-.935,.62,.103,-.719],[-.807,.888,.168,-.96],[-.634,1.03,.165,-1.096],[-.346,1.067,.191,-1.109],[-.23,1,.257,-.983],[-.141,.911,.922,-.771],[-.099,.812,1.045,-.552],[.026,.578,.708,-.128],[.19,.412,.518,-.021],[.451,.316,.419,.04],[.873,.201,.364,.093],[.988,.02,.265,.176]]:
    bell?[[-1,.023,.017,-.034],[-.927,.212,.213,-.208],[-.749,.548,.617,-.574],[-.567,.816,.875,-.829],[-.32,.98,.991,-.984],[-.048,1,1,-1],[.312,.978,.96,-.949],[.638,.748,.72,-.724],[.921,.445,.404,-.406],[.97,.32,.303,-.313]]:
    [[-1,.019,-.104,-.122],[-.964,.416,.201,-.451],[-.904,.639,.364,-.682],[-.724,.791,.514,-.828],[-.613,.846,.571,-.875],[-.474,.94,.807,-.955],[-.336,1,1.076,-1],[-.099,.961,.934,-.886],[.347,.823,.756,-.773],[.836,.536,.457,-.492],[.945,.447,.387,-.445]];
   hull(table.map(([a,d,h,k])=>[l*a,r*d,r*h,r*k]),c,cub?.524:.944,0,(path,label)=>{
    if(cub){
     path('#223946',[[-1.642,.271],[-1.104,.724],[.369,.716],[.847,.502],[.723,.158],[-1.53,.112]]);
     for(let z of [-1.046,-.427,.341])path('#ffbf0d',[[z,.112],[z,.746]],.046);
     path('#282429',[[-2.91,.011],[-.523,-.076],[-.852,.057],[3.22,.111],[-.581,.124],[-.25,-.031]])
    }
    if(dragon){path('#9faab1',[[-9.21,-.037],[-2.462,.031],[8.212,.086],[7.491,.176],[-2.573,.118]]);path('#b48734',[[-9.136,-.107],[-2.402,-.031],[8.212,.019],[7.491,.082],[-2.57,.046]])}
    if(bell){
     for(let t of [-3.397,-2.899,-1.938,-.741,1.51,2.96,3.61])path('#77251388',[[t,-.721],[t,.757]],.012);
     path('#311d1977',[[-4.041,.123],[-3.028,.192],[-2.33,.385],[-3.215,.24]]);
     path('#efefdf',[[2.39,.136],[4.128,.042],[4.213,-.357],[2.398,-.282]])
    }
    if(sail)path('#db2823',[[-4.159,-.127],[-1.41,-.174],[4.04,.049],[-1.173,-.11]]);
    label(bell?'GLAMOROUS GLENNIS':dragon?'NASA 806':sail?'G-CGAM':'NC 314',bell?-.427*l:sail?.358*l:.428*l,bell?-.154:sail?.083:.046,sail?.148:r*.338,dragon?'#eee':'#172333')
   },r*2.15);
   if(!cub){
    const windows=sail?[[-.917,.051,.055,.017],[-.838,.212,.215,.035],[-.742,.302,.342,.041],[-.633,.352,.399,.045],[-.558,.363,.406,.044],[-.368,.374,.455,.051],[-.262,.361,.464,.059],[-.183,.316,.429,.092],[-.125,.222,.374,.219]]:
     bell?[[-.792,.078,.378,.271],[-.743,.202,.49,.248],[-.691,.306,.551,.243],[-.622,.389,.62,.291],[-.558,.371,.655,.334],[-.482,.242,.673,.411]]:
     [[-.713,.044,.413,.348],[-.658,.31,.697,.363],[-.602,.462,.87,.381],[-.55,.493,.929,.41],[-.495,.464,.894,.451],[-.446,.331,.847,.535],[-.391,.187,.804,.703]];
    glass(windows.map(([a,w,h,k])=>[l*a,w,h,k]),blue,c,bell?[[1,c,.022],[2,c,.024],[3,c,.024],[4,c,.019]]:sail?[[4,c,.022],[7,c,.014]]:[[1,c,.027],[4,c,.022]]);
   }
   for(let side of sides){
    let y=cub?.691:sail?.102:bell?.036:.282,z=(cub?-.416:sail?-.225:bell?-.246:-.327)*l;
    const a=cub?1.643:sail?1.251:bell?2.047:3.443,t=cub?1.465:sail?.503:bell?.879:1.164;
    let wing=[0,.31,.754,.921,.973,.994,1].map(u=>{
     let le=z+u*(cub?.02:sail?.269:bell?.204:1.649),ch=mix(a,t,cub?0:sail?.54*u+.46*smooth(.426,1,u):u),round=smooth(cub?.897:.948,1,u)*(cub?.483:sail?.174:.061);
     return [u*x,y+u*x*(cub?.012:sail?.065:dragon?.046:.012)-(dragon?.923*u**3:0),le+round*ch,le+ch*(1-round),ch*(.059-.031*u)]
    });
    foil(side,wing,c,{motion:'aileron',band:i=>i===5?e:null});nav(side,x,wing.at(-1)[1],wing.at(-1)[2],.035);
    if(cub){
     line(0x1b2732,[side*.39,-.211,-.156],[side*.399,.216,-.404],.019);
     line(0xe8ae19,[side*.393,-.254,-.754],[side*.388,.243,-.641],.012);
     for(let j of [0,1])line(c,[side*.299,-.301,-1.073],[side*2.988,.732,-1.229+j*1.112],.027);
     for(let v of [0,.318]){
      b.orb(D,side*.328,.041,-2.421+v,.178,.163,.151);
      for(let j=-2;j<=2;j++)b.box(0x83919d,side*.438,.045+.037*j,-2.421+v,.159,.012,.205)
     }
     line(0x36444a,[side*.233,-.25,-.89],[-side*.834,-.743,-.709],.018);wheel(side*.894,-.779,.276,[side*.271,-.21,-.658]);
    }else if(dragon){
     hull([[-4.725,.336,.37,-.48],[-4.18,.453,.436,-.466],[-1.16,.514,.64,-.436],[3.71,.179,.221,-.143]],c,.82,.806*side);
     b.orb(K,.805*side,-.057,-4.719,.303,.369,.041);wheel(side*8,.13,.119,[side*8,.556,.127])
    }else if(bell)leg(side*.917,.615,.226,[side*.26,-.41,.471]);
    let h=sail?1.237:cub?.079:bell?.842:.459,span=cub?1.576:sail?1.541:bell?1.816:3.67;
    let plan=cub?[[0,.55,.988],[.349,.597,.991],[.665,.659,.971],[.87,.709,.94],[.963,.747,.901],[1,.804,.833]]:
     sail?[[0,.711,.985],[.674,.733,.975],[.945,.775,.948],[1,.812,.907]]:
     bell?[[0,.568,.916],[.768,.671,.876],[1,.696,.857]]:[[0,.573,.934],[.758,.718,.929],[1,.789,.916]];
    foil(side,plan.map(([s,a,z])=>[s*span,h,a*l,z*l,.061-.042*s]),c,{motion:'elevator',tip:e})
   }
   if(sail)wheel(0,-2.913,.083,[0,-.259,-2.886]);
   if(bell)foil(1,[[0,-.141,2.811,4.368,.061],[0,-.674,3.603,4.601,.027],[0,-.702,3.921,4.584,.013]],c,{fin:true});
   if(dragon)for(let s of sides){
    hull([[-2.624,.023,.534,.48],[-2.24,.381,.811,.137],[-.19,.588,.956,-.32],[1.817,.392,.837,-.136],[3.143,.014,.661,.606]],c,.935,s*6.36)
   }
   if(bell)for(let s of sides)for(let i=0;i<3;i++)line(0x24313b,[s*.656,.144,-.639+i*.087],[s*.69,-.059,-.639+i*.087],.011);
   let top=sail?1.197:cub?1.106:bell?1.967:3.584;
   let dorsal=cub?[[0,.419,.93],[.21,.594,.988],[.424,.664,1],[.634,.715,.991],[.806,.739,.97],[.913,.77,.941],[.973,.804,.901],[1,.843,.863]]:sail?[[0,.66,.981],[.182,.727,.987],[.731,.789,.96],[1,.811,.95]]:bell?[[0,.436,.938],[.49,.602,.96],[.897,.724,.965],[1,.771,.949]]:[[0,.458,.937],[.197,.607,.942],[.964,.786,.927],[1,.798,.913]];
   foil(1,dorsal.map(([u,a,z])=>[0,.063+u*top,l*a,l*z,.081-.059*u]),c,{fin:true,band:i=>i===3?e:null});
   if(cub){
    prop(.018,-2.788,.891,D);group.userData.rake=.178;
    w.add(tireGeo,K,0,-.245,2.943,.103,.103,.128,0,PI/2);join(w,D,[0,.059,2.559],[0,-.245,2.943],.027)
   }
   if(bell){leg(0,-2.806,.171,[0,-.398,-2.228]);nozzle(0,0,4.692,.242)}
   if(dragon||sail){
    wheel(0,sail?-.577:-1.829,sail?.174:.309,[0,-.153,-.431]);
    if(sail){
     hull([[2.931,.023,.066,-.021],[3.227,.081,.078,-.265],[3.479,.096,.148,-.459],[3.621,.101,.126,-.472],[3.813,.052,.082,-.281]],c);
     wheel(0,3.562,.11,[0,-.322,3.546])
    }else wheel(0,4.783,.21,[0,0,4.63]);
    if(dragon)nozzle(0,0,9.087,.453)
   }
  }else if(spirit){
   hull([[-10.48,.007,.026,-.015],[-8.436,1.473,.666,-.565],[-6.88,2.224,1.097,-.722],[-4.846,3.033,1.32,-.877],[-1.21,3.769,1.323,-.873],[3.838,2.296,.866,-.548],[7.447,1.119,.389,-.227],[9.82,.034,.022,-.039]],c,.781);
   glass([[-8.934,.32,.648,.361],[-8.166,.945,1.119,.65],[-7.442,1.135,1.301,.91],[-6.116,1.299,1.398,1.104],[-5.119,1.049,1.373,1.251]],blue,c,[[2,c,.049]]);
   line(G,[0,.648,-8.939],[0,1.307,-7.521],.045);
   line(c,[0,1.309,-7.523],[0,1.399,-6.106],.043);
   for(let s of sides){
    let rows=[[0,0,-10.5,10.47,1.226],[4.263,.021,-7.211,6.645,1.088],[8.693,.039,-3.791,10.35,.799],[13.12,.057,-.368,6.628,.475],[17.382,.081,2.962,10.309,.304],[21.061,.113,5.775,7.536,.153],[26.2,.171,9.708,10.495,.024]];
    for(let j=0;j<6;j++){
     const [x,h,z,q]=rows[j],[a,v,u,r]=rows[j+1];
     line(0x566477,[s*x,h,z-.019],[s*a,v,u-.019],.029);
     line(0x212c40,[s*x,h,q+.021],[s*a,v,r+.021],.031)
    }
    foil(s,rows,c,{motion:'aileron',edge:e});
    hull([[-6.785,.107,.579,.348],[-4.474,1.591,1.19,.138],[-2.657,1.814,1.459,.138],[1.329,1.624,1.206,.156],[4.268,1.515,.771,.161],[6.778,.913,.211,.061]],c,.639,s*3.652);
    for(let t of [-1,1]){
     let x=s*3.552+t*.593;
     let xx=Math.abs(x);
     intake(s,[[xx-.537,1.467,-4.263],[xx+.533,1.443,-4.08],[xx+.514,.967,-3.932],[xx-.514,.947,-4.158]],[[xx-.561,1.534,-2.394],[xx+.566,1.493,-2.335],[xx+.559,1.06,-2.329],[xx-.553,1.07,-2.394]],c,e);
     b.quad(0x232833,[x-.482,.679,4.73],[x+.482,.674,4.689],[x+.489,.39,6.131],[x-.479,.38,6.22])
    }for(let a of [-1,1])leg(s*(3.741+a*.485),1.822,.513,[s*3.792,-.45,1.442])
   }
   leg(0,-6.076,.408,[0,-.35,-5.111])
  }else{
   hull([[-24.25,.012,-.22,-.261],[-23.918,.748,.228,-.822],[-23.321,1.116,.572,-1.186],[-22.317,1.374,.826,-1.545],[-20.994,1.589,.997,-1.771],[-19.51,1.747,1.998,-1.959],[-18.697,1.793,2.214,-2.046],[-16.09,1.833,2.245,-2.106],[-14.373,1.848,2.138,-2.145],[6.762,1.796,2.052,-2.132],[12.213,1.553,1.865,-1.231],[19.615,.81,1.317,.159],[24.25,.138,.844,.557]],c,.77,0,(path,label)=>{
    path('#3d4755',[[-24.251,.634],[-21.661,.527],[-21.243,-1.946],[-24.56,-1.048]]);
    path('#323a47',[[-21.343,-1.247],[-9.712,-1.663],[9.92,-1.543],[20.844,.289],[9.629,-2.672],[-20.787,-2.672]]);
    path('#101722',[[-21.223,.814],[-19.553,1.846],[-16.418,1.789],[-16.667,1.091]]);
    for(let z of [-20.282,-19.43,-18.426,-17.429])path('#536379',[[z,.928],[z+.368,1.993]],.081);
    for(let z=-15;z<15;z+=1.4)path('#12253391',[[z,-1.99],[z,1.991]],.022);
    label('U.S. AIR FORCE',-11.116,.433,.645,'#202934')
   },2.1);
   for(let s of sides){
    foil(s,[[.01,1.32,-10.04,.904,.711],[8.37,.82,-3.998,4.874,.491],[17.91,.074,2.893,9.49,.344],[22.03,-.432,5.869,11.427,.241],[27.61,-1.076,9.89,14.049,.126],[28.2,-1.154,10.325,14.261,.088]],c,{motion:'aileron'});
    hull([[-23.042,.061,-.81,-.915],[-22.73,.352,-.738,-1.286],[-22.08,.451,-.768,-1.514],[-21.36,.416,-.854,-1.52],[-20.516,.116,-1,-1.256]],D,.783,s*.694);
    for(let j=0;j<3;j++)line(0x354352,[s*1.798,.801,-14.92+.21*j],[s*1.822,.544,-14.92+.21*j],.041)
    for(let x of [8.22,17.834]){
     let y=1.243-.068*x,z=-10.04+x*.723;foil(s,[[x,y-1.565,z-3.141,z+1.921,.136],[x,y,z,z+3.46,.198]],c,{fin:true});
     for(let k of [-1,1]){fan9(group,s*x+k*.831,y-1.809,z-4.165,.531,28,.33);duct(s*x+k*.831,y-1.809,[[z-3.864,.01],[z-3.907,.489,K],[z-4.636,.541,D],[z-4.617,.717,S],[z-3.116,.741,c],[z-.141,.548,c],[z+.083,.416,D],[z+.019,.013,K]].map(([a,b,c])=>[a,b*1.076,c]))}
    }
    foil(s,[[0,1.259,12.652,21.08,.36],[8.1,1.46,19.788,22.816,.069]],c,{motion:'elevator'});
    for(let z of [-6.532,5.649])for(let d of [-.324,.324])wheel(s*.856,z+d*1.91,.524,[s*.67,-1.662,z]);
    wheel(s*21.66,8.16,.268,[s*21.57,-.394,8.997])
   }
   foil(1,[[0,1.012,7.62,21.273,.357],[0,3.019,13.923,21.836,.316],[0,8.328,18.308,22.656,.121],[0,9.069,18.982,22.776,.076]],c,{fin:true,band:i=>i===3?e:null})
  }
 }

 else {
 if(id===14){
  const skin=0x5e6f7e,light=0x94a5b0,dark=0x3d4b5b;
  stance=1.769;
  hull([[-7.85,.013,-.158,-.17],[-7.62,.174,-.07,-.241],[-7.173,.405,.083,-.419],[-6.469,.685,.242,-.567],[-5.546,.815,.461,-.657],[-4.32,.971,.604,-.773],[-3.129,1.242,.798,-.873],[-2.49,1.361,.958,-.866],[-1.479,1.659,.976,-.913],[.32,1.773,.972,-.976],[2.31,1.692,.939,-.88],[4.192,1.537,.831,-.812],[5.543,1.127,.753,-.799],[6.144,.843,.716,-.744],[6.882,.698,.573,-.636]],skin,1,0,(path,label)=>{
   path('#76818c',[[-8,1],[-5.53,.869],[-5.795,.05],[-5.624,-1],[-8,-1]]);
   path('#414d59',[[-5.536,.811],[-3.829,.381],[-2.309,.71],[-1.721,1.129],[-5.411,1.12]]);
   path('#48525e',[[-5.56,-.554],[-2.32,-.914],[4.728,-.646],[7,-.681],[7,-1.4],[-5.81,-1.33]]);
   for(let z of [-5.57,-4.691,-2.339,-1.867,-.657,.609,2.127,3.69,4.533,5.827])path('#a1a9b178',[[z,-.838],[z,.12],[z+.299,.347],[z,.612],[z,1.128]],.017);
   label('041',-4.93,-.037,.176,'#b6bec3')
  },1.19,b,true);
  glass([[-5.482,.131,.521,.422],[-5.089,.392,.857,.428],[-4.627,.501,1.134,.441],[-4.076,.538,1.307,.497],[-3.61,.522,1.337,.578],[-2.94,.479,1.228,.792],[-2.429,.384,1.067,.923]],[0x1a202d,0x434452,0x977456,0xe1bb87],dark,[[5,dark,.045]]);
  for(let s of sides){
   intake(s,[[.816,.356,-3.58],[1.666,.346,-2.931],[1.375,-.688,-2.586],[.845,-.676,-3.244]],[[.698,.738,.067],[1.902,.317,.224],[1.524,-.722,.248],[.624,-.842,.211]],skin,light);
   let outer=[[.549,.073,-5.447,4.976,.235],[1.145,.281,-3.639,5.36,.272],[1.717,.351,-2.939,5.815,.152],[2.057,.354,-1.799,3.697,.145],[4.391,.258,.337,2.968,.082],[5.35,.219,1.213,2.58,.031]];foil(s,outer.slice(0,4),skin,{edge:light});foil(s,outer.slice(3),skin,{motion:'aileron',edge:light,hinge:.783,band:(i,j)=>j===10?dark:j===3?light:null});
   foil(s,[[.644,.02,2.117,6.871,.275],[1.304,.056,2.681,7.198,.154],[1.718,.088,3.577,6.671,.061]],skin,{edge:light});
   foil(s,[[1.14,.027,4.021,7.798,.102],[2.059,-.123,4.898,7.634,.082],[3.429,-.362,6.063,6.751,.029]],skin,{edge:light,motion:'elevator',band:(i,j)=>j===10?light:null});
   foil(s,[[1.142,.074,2.825,6.521,.164],[1.533,.973,3.558,6.398,.12],[2.264,2.179,4.639,6.551,.058],[2.346,2.361,4.866,6.483,.033]],dark,{fin:true,edge:light,band:(i,j)=>i===3||j===10?G:null});
   nav(s,5.321,.222,1.258,.046);leg(s*1.117,.946,.339,[s*1.049,-.591,.747]);
   line(light,[s*1.699,.373,-2.941],[s*2.155,.373,-1.313],.019)
  }
  nozzle(0,-.03,7.381,.872);leg(0,-4.183,.269,[0,-.749,-4.059]);
  roundel(-3.948,.389,1.479,.267,0x747d89)
 }
 if([11,12,15,17,18].includes(id)){
  const eagle=id===12,raptor=id===18,delta=id===15,solo=id===11,navy=id===17,twin=p.n===2,l=p.L*.5,x=p.B*.5;
  const skin=serial>19?p.paint:solo?0xe6eaee:navy?0x102f72:delta?0x819ab5:raptor?0x697887:0x899baa,edge=serial>19?p.trim:solo?0xbd2433:navy?0xffbf17:delta?0x516784:raptor?0x9da9b5:0x586f85;
  // Independent spanwise profiles. The fin bases follow each rear fuselage.
  const sizes={
   11:[-.34,.411,.145,.324,.034,0,.55,.24,.667,0,.55,.429,.989,.791,-.536,.224,1.23,.156],
   12:[-.225,.595,.21,.345,.031,.342,.466,.29,.585,.023,.638,.506,1,.834,-.54,.204,1.19,.177],
   15:[-.415,.841,.6,.753,-.019,0,.515,.275,.699,0,0,0,0,0,-.57,.19,1.135,.142],
   17:[-.209,.476,.106,.337,.056,.28,.413,.284,.571,.337,.625,.483,.997,.77,-.553,.216,1.284,.167],
   18:[-.397,.577,.236,.395,.026,.373,.384,.277,.575,.45,.669,.448,.999,.791,-.546,.189,1.337,.169],
   43:[-.306,.846,.48,.63,-.041,0,.514,.162,.601,0,0,0,0,0,-.508,.219,1.225,.14],
   44:[-.439,.714,.415,.58,.006,0,.458,.229,.583,0,0,0,0,0,-.488,.211,1.227,.135],
   45:[-.27,.781,.434,.598,.001,0,.53,.223,.577,0,0,0,0,0,-.529,.219,1.253,.127],
   46:[-.172,.37,.188,.35,.072,.305,.415,.376,.646,.102,.577,.517,1,.818,-.49,.267,1.326,.261],
   47:[-.159,.437,.163,.342,-.05,0,.436,.406,.66,0,.557,.538,.989,.779,-.528,.196,1.044,.118],
   48:[-.244,.443,.113,.366,-.057,0,.5,.228,.56,0,.464,.622,.987,.818,-.465,.267,1.339,.16],
   49:[-.289,.51,.184,.339,.029,.347,.439,.287,.59,.082,.634,.415,.983,.731,-.523,.191,1.29,.251]
  };
  let [root,te,start,end,wingH,finX,finTop,finSweep,tipZ,finRake,span,tle,tte,tailTip,canopy,canL,canH,offset]=sizes[serial];

  stance=({11:1.697,12:1.936,15:1.667,17:1.863,18:1.788,43:1.832,44:1.693,45:1.608,46:1.956,47:1.31,48:1.29,49:1.991})[serial];
  if(serial===49){span=.534;finX=.314;finSweep=.253;tipZ=.645;offset=.298}
  if(serial===47){offset=.092;finX=0;canL=.204;canopy=-.435}
  if(serial===48){canL=.291;canopy=-.369}
  if(serial===46){offset=.341;finX=.268;finTop=.352}
  if(navy){span=.532;finX=.224;finSweep=.38;canL=.232;canopy=-.546;canH=1.318;wingH=.031}
  if(serial===18)span=.55;
  let z=l*canopy,u=l*canL;
  // Nose length, section widths and roof / keel / jet pipe stations, in metres.
  const sections={
   11:[-.757,.437,.569,.837,.921,.756,.527,.655,.696,.571,.638,.659,.743],
   12:[-.723,.576,.727,1.324,1.69,1.373,.579,.768,.819,.553,.839,.791,.737],
   15:[-.699,.407,.599,.798,.873,.818,.437,.681,.846,.695,.683,.844,.819],
   17:[-.692,.479,.619,.932,1.262,1.166,.528,.644,.726,.598,.652,.688,.596],
   18:[-.74,.662,.776,1.685,1.863,1.536,.481,.658,.923,.697,.806,.803,.617],
   43:[-.706,.474,.616,.857,1.015,1.112,.498,.659,.776,.741,.632,.737,.497],
   44:[-.747,.499,.627,.886,1.179,1.049,.511,.727,.889,.717,.713,.667,.591],
   45:[-.718,.405,.534,.688,.776,.657,.443,.627,.706,.591,.526,.629,.537],
   46:[-.758,.592,.691,.97,1.27,1.306,.538,.751,.837,.571,.841,.697,.474],
   47:[-.721,.332,.427,.498,.742,.731,.327,.474,.581,.429,.415,.496,.338],
   48:[-.801,.375,.455,.562,.618,.506,.327,.448,.628,.461,.529,.556,.397],
   49:[-.675,.474,.637,.861,1.063,.974,.531,.663,.867,.528,.683,.562,.398]
  };
  const [rad,fore,cab,shoulder,belt,waist,brow,arch,ridge,aft,depth,base,tail]=sections[serial];
  // Station tables for the chine and dorsal profile, aligned with each cockpit sill.
  const fronts72={
   11:[[-1,.017,-.159,-.19],[-.942,.141,-.016,-.279],[-.841,.324,.222,-.392],[-.73,.494,.394,-.496],[-.619,.539,.466,-.534],[-.375,.62,.507,-.629],[-.22,.748,.721,-.659],[-.009,.828,.695,-.754],[.317,.806,.694,-.766],[.615,.732,.637,-.769],[.842,.674,.562,-.703],[.922,.581,.469,-.601]],
   12:[[-1,.01,-.109,-.128],[-.931,.234,.099,-.357],[-.821,.479,.309,-.556],[-.752,.597,.442,-.644],[-.633,.654,.547,-.73],[-.45,.723,.591,-.781],[-.301,.978,.841,-.807],[-.164,1.366,.781,-.769],[.236,1.532,.66,-.619],[.568,1.415,.557,-.584],[.821,1.079,.424,-.419],[.904,.536,.271,-.319]],
   15:[[-1,.008,-.102,-.117],[-.89,.218,.104,-.339],[-.72,.437,.362,-.48],[-.61,.521,.442,-.587],[-.472,.628,.538,-.714],[-.321,.703,.739,-.716],[-.089,.814,.778,-.829],[.224,.902,.762,-.842],[.578,.838,.697,-.806],[.832,.699,.612,-.739],[.919,.662,.486,-.627]],
   17:[[-1,.018,-.101,-.137],[-.961,.149,.019,-.241],[-.889,.289,.172,-.369],[-.824,.412,.311,-.47],[-.711,.503,.429,-.521],[-.531,.562,.477,-.58],[-.382,.695,.566,-.617],[-.249,.833,.739,-.666],[-.017,1.048,.686,-.598],[.316,1.322,.576,-.586],[.622,1.214,.455,-.611],[.769,1.095,.374,-.548],[.904,.549,.186,-.289]],
   18:[[-1,.021,-.111,-.127],[-.931,.301,.052,-.317],[-.838,.59,.284,-.511],[-.711,.824,.503,-.719],[-.574,.908,.548,-.781],[-.413,1.021,.603,-.833],[-.309,1.357,.882,-.859],[-.154,1.863,.899,-.864],[.23,1.991,.849,-.789],[.553,1.622,.694,-.599],[.731,1.483,.521,-.498],[.868,1.327,.329,-.428]],
   43:[[-1,.02,-.174,-.213],[-.919,.213,.009,-.382],[-.804,.365,.231,-.432],[-.71,.478,.394,-.497],[-.595,.547,.479,-.569],[-.398,.705,.589,-.647],[-.26,.812,.778,-.707],[-.047,.911,.823,-.767],[.289,1.003,.81,-.773],[.596,1.125,.699,-.648],[.848,.925,.468,-.577],[.914,.597,.282,-.391]],
   44:[[-1,.011,-.184,-.199],[-.926,.172,-.026,-.315],[-.785,.401,.274,-.492],[-.681,.523,.399,-.562],[-.571,.581,.517,-.583],[-.417,.71,.584,-.643],[-.222,.837,.889,-.634],[.029,1.087,.809,-.61],[.253,1.262,.708,-.647],[.641,1.071,.527,-.623],[.82,.924,.413,-.499],[.901,.516,.285,-.29]],
   45:[[-1,.011,-.059,-.08],[-.896,.226,.134,-.289],[-.798,.369,.282,-.459],[-.655,.476,.409,-.549],[-.46,.547,.531,-.571],[-.313,.611,.714,-.622],[-.186,.752,.753,-.63],[.263,.774,.659,-.652],[.591,.701,.612,-.637],[.831,.574,.48,-.583],[.917,.478,.411,-.493]],
   46:[[-1,.01,-.153,-.183],[-.946,.227,.036,-.381],[-.851,.456,.301,-.571],[-.753,.577,.439,-.671],[-.626,.641,.564,-.777],[-.327,.72,.576,-.79],[-.197,.903,.869,-.584],[-.095,1.283,.691,-.476],[.159,1.422,.532,-.428],[.578,1.289,.287,-.311],[.84,1.121,.227,-.254],[.964,.576,.063,-.129]],
   47:[[-1,.013,-.109,-.13],[-.839,.229,.093,-.294],[-.689,.341,.273,-.411],[-.512,.411,.367,-.448],[-.304,.469,.43,-.488],[-.174,.524,.557,-.507],[.117,.627,.573,-.559],[.356,.603,.543,-.457],[.676,.68,.462,-.451],[.889,.395,.226,-.278]],
   48:[[-1,.033,-.17,-.234],[-.965,.152,-.043,-.315],[-.869,.294,.179,-.408],[-.751,.403,.275,-.453],[-.559,.463,.404,-.511],[-.25,.516,.492,-.563],[-.089,.557,.623,-.559],[.022,.613,.829,-.546],[.277,.581,.749,-.56],[.592,.558,.509,-.463],[.873,.414,.328,-.459],[.938,.357,.232,-.371]],
   49:[[-1,.016,-.29,-.335],[-.903,.218,-.049,-.474],[-.783,.412,.231,-.581],[-.658,.549,.404,-.598],[-.566,.629,.512,-.689],[-.375,.748,.626,-.646],[-.216,.871,.871,-.481],[.059,1.043,.771,-.261],[.368,1.012,.541,-.222],[.705,.742,.41,-.209],[.866,.495,.331,-.227],[1.027,.31,.22,-.206]]
  };
  const lines=fronts72[serial];
  if(serial===46){canH=1.54;canopy=-.509;z=l*canopy;u=.242*l}
  if(serial===48){canH=1.57;z=-.353*l;u=.284*l}
  if(serial===49)lines.push([1.102,.206,.105,-.194],[1.128,.034,.025,-.057]);
  // Radome taper into the front canopy station. Preserve the fuselage centre at the join.
  const [round,drop,reach,rootBias,tipBias]=({
   11:[1.137,.051,.97,.187,-.164],12:[.953,.024,1.04,.09,-.188],15:[1.134,.049,.959,.232,.191],17:[1.084,.039,.994,.244,.064],18:[.883,.028,1.041,.315,.163],
   43:[1.128,.085,.971,.427,-.083],44:[1.041,.064,1.017,.146,-.178],45:[1.136,.017,.994,.283,-.031],46:[1.134,.119,.979,.196,.251],
   47:[1.04,.057,1.043,.236,-.051],48:[1.223,.101,.958,.249,.019],49:[1.108,.088,1.033,.297,.115]
  })[serial];
  for(const q of lines){
    let u=1-smooth(-.845,-.554,q[0]),t=smooth(-1,-.889,q[0])*u;
    q[1]*=1+(round-1)*t;
    for(let i of [2,3])q[i]=q[i]*(1+(round-1)*t)-drop*u;
    q[0]+=u*(1-reach)*.55
  }
  const [sill,glassLength,foreWidth,foreLift,deckRise,beam,keel,glassRise]=({
   11:[-.499,.196,.904,.063,-.049,.919,.92,1.072],12:[-.506,.193,.957,-.044,.021,.986,1.023,.919],
   15:[-.524,.157,.871,.082,.078,.965,.94,.887],17:[-.491,.178,.907,.045,.087,1.039,1.109,1.055],
   18:[-.514,.163,1.095,.025,.126,1.101,1.033,.942],43:[-.482,.176,.942,.094,.077,1.04,1.022,1.076],
   44:[-.504,.179,.859,.023,.097,1.073,.946,1.022],45:[-.469,.168,.887,-.023,.041,.925,.959,.988],
   46:[-.453,.232,.913,.083,.138,1.074,1.09,.981],47:[-.429,.146,.863,.037,.075,.856,.872,.99],
   48:[-.354,.235,.879,-.029,.034,.963,1.02,1.128],49:[-.475,.176,1.05,.012,.168,1.146,1.118,1.104]
  })[serial];
  z=l*sill;u=l*glassLength;
  for(let q of lines){
   let k=1-smooth(-.79,-.476,q[0]),mid=smooth(-.532,-.165,q[0])*(1-smooth(.21,.852,q[0]));
   q[1]*=1+k*(foreWidth-1)+mid*(beam-1);
   q[2]+=foreLift*k+mid*deckRise;
   q[3]+=foreLift*k+mid*(keel-1)*q[3];
   if(serial===49&&q[0]>.84){q[1]*=.807;q[0]=.84+.572*(q[0]-.84)}
   if(serial===48){
    let slope=smooth(-.28,.012,q[0])*(1-smooth(.023,.62,q[0]));
    q[2]-=.161*slope;q[1]*=.914+.051*smooth(.2,.8,q[0])
   }
   if(serial===46)q[2]+=.039*smooth(-.6,-.25,q[0])*(1-smooth(-.17,.131,q[0]))
  }
  hull(lines.map(([a,r,h,d])=>[l*a,r,h,d]),skin,navy?.945:serial===43?.769:serial===49?.92:serial===48?.986:serial===47?.907:eagle?.717:.872,0,(path,label)=>{
   for(let i=0;i<12;i++){
    let u=l*(-.41+i*.097);
    path('#111d2e61',[[u,.966],[u+.16,.66],[u+.112,.612],[u+.263,.474]],.011);
    path('#c9d4de56',[[u+.018,.958],[u+.178,.66],[u+.13,.612]],.009)
   }
   if(serial===48){
    path('#fff9f0',[[-5.45,-.02],[-2.76,-.079],[-1.979,-.008],[.568,-.304],[3.969,-.107],[.659,-.464],[-1.996,-.134],[-2.774,-.153]]);
    label('ROYAL AIR FORCE',.018,-.039,.225,'white')
   }

   let c=C(edge).getStyle();
   if(navy){
    path(c,[[-l,.3],[-l*.826,.095],[-l*.827,-.117],[-l*.956,-.206],[-l,-.21]]);
    path('#081c3e',[[-l*.828,.334],[-l*.556,.246],[z+u*1.496,.828],[-l*.62,1]]);
    path(c,[[-l*.844,.075],[-l*.59,-.152],[l*.53,-.005],[l*.459,-.112],[-l*.576,-.293],[-l*.84,-.008]]);
    label('Flightline',-2.83,.176,.239,c)
   }else if(serial!==48)path(serial===45?'#70777a':c,[[-l,1],[-l*.762,1],[-l*.751,-1],[-l,-1]]);
   if(!navy&&serial!==48)path(solo?'#1a2c4c':navy?c:'#415467',[[-l*.78,.294],[z,.173],[z+u*1.389,.53],[z+u*1.788,.779],[-l*.724,.958]]);
   if(serial===15)for(let a of [-.429,-.106,.284,.633])path('#58728c',[[a*l,1],[a*l-.767,.2],[a*l+.741,-.628],[a*l+1.167,.163],[a*l+2.136,.766]]);
   if(serial===43){
    path('#4a627d',[[-6.11,.49],[-4.57,.307],[-2.116,.564],[-1.71,.965],[-5.36,.984]]);
    label('ZK 414',1.399,.41,.171,'#18283a')
   }
   if(serial===49){
    for(let q of [-.447,.074,.394])path('#456d95',[[l*q,.796],[l*q+1.688,.555],[l*q+1.239,.217],[l*q+2.001,-.006],[l*q+2.166,.801]]);
    path('#b3c6d0',[[-8.06,-.197],[-.503,-.561],[6.327,-.278],[7,-1],[-8.32,-1]])
   }
   if(serial===46){
    path('#1f2632',[[-7.271,.468],[-5.402,.275],[-2.256,.479],[-1.19,.917],[-5.823,.842]]);
    path('#dfb344',[[3.37,.449],[5.773,.03],[5.993,.45]])
   }
   if(solo)path(c,[[-l*.75,.101],[-l*.225,-.199],[l*.77,-.184],[-l*.044,-.379],[-l*.369,-.374]]);
   for(let j of [-.748,-.694,-.513,-.441,-.386,-.291,-.048,.187,.547,.759])path('#34415466',[[j*l,-.76],[j*l,.109],[j*l+.267,.469],[j*l+.203,.848]],.012);
   if(serial===47)for(let x of [-3.615,-1.427,2.591])path('#829bb9',[[x-.886,.716],[x,.085],[x-.659,-.533],[x+.42,-.653],[x+.062,.013],[x+1.127,.691]]);
   if(serial===44)path('#c42738',[[-5.781,.065],[1.531,-.187],[4.816,.612],[5.524,.526],[1.817,-.339],[-4.519,-.082]]);
   if(serial===45)for(let j=0;j<5;j++)path('#192431',[[-2+j*.579,.891],[-1.734+j*.579,.888],[-2.079+j*.579,.037]]);
   if(serial===46)path('#292d3b',[[-7.37,.23],[-4.497,.407],[-.636,.478],[-.33,.961],[-7.83,.874]]);
   if(!navy&&serial!==48)label(navy?'FLIGHTLINE':solo?'FALCONS':'0'+(id+23),-.541*l,-.019,.207,navy?'#fec727':'#26394f')
  },1.13,b,raptor);
  const [top8,wide8,low8,aft8,gold8]=({
    11:[1.239,.474,.421,.039,1],12:[1.448,.569,.513,.04,0],15:[1.227,.472,.429,.041,0],17:[1.216,.486,.412,.017,0],18:[1.383,.563,.417,.098,1],
    43:[1.31,.511,.494,.048,1],44:[1.399,.52,.515,.099,0],45:[1.242,.472,.432,.104,0],46:[1.572,.55,.521,.098,0],47:[1.017,.38,.331,.043,0],48:[1.209,.469,.377,.047,0],49:[1.529,.56,.494,.098,0]
   })[serial];
  const tandem8=serial===46||serial===48;
  if(serial===49){z=-.487*l;u=.214*l}
  if(serial===43){z=-.539*l;u=.223*l}
  if(serial===44){z=-.51*l;u=.234*l}
  if(serial===47){z=-.461*l;u=.176*l}
  const panes8=[[-1,.161,.139,.074],[-.789,.597,.503,-.022],[-.513,.879,.818,-.038],[-.206,.992,.965,-.014],[.125,1,1,.056],[.391,.947,tandem8?.987:.923,.079],[.728,.891,tandem8?.844:.681,.136],[1,.631,.364,.253]];
  const [length72,width72,rise72,peak72]=({
    11:[1.091,.94,.973,-.089],12:[1.119,.964,.94,-.072],15:[.981,.923,.914,.164],17:[.974,.933,.928,-.046],18:[1.066,.981,.91,-.028],
    43:[.952,.914,.897,.104],44:[1.014,.916,.91,.151],45:[.918,.96,.917,.087],46:[1.097,.967,.962,-.064],47:[.883,.875,.866,.164],48:[1.036,.883,.873,.026],49:[1.013,.948,.963,-.06]
  })[serial];
  u*=.91+.09*length72;
  const bowl8=panes8.map(([t,r,h,y])=>[z+(t+peak72*(1-t*t))*u,r*wide8*width72,low8+h*(top8-low8)*rise72*glassRise+t*(serial===48?.128:serial===46?.098:aft8),low8+y]);
  let arcs8=tandem8?[[2,D,.038],[4,skin,.042],[6,D,.029]]:solo||raptor?[[6,D,.026]]:[[2,skin,.035],[6,D,.021]];
  glass(bowl8,gold8?[0x151c29,0x344052,0x96704c,0xe6c687]:blue,D,arcs8);
  hull([[z+.31*u,.72*wide8,top8*.621,arch*.651],[z+.92*u,.803*wide8,top8*.697,.291],[z+1.21*u,.92*wide8,top8*.648,.349],[z+1.84*u,.773*wide8,ridge*.978,.433],[z+2.72*u,.443*wide8,ridge*.921,.41]],skin,.91);
  for(let s of sides){
   const p=[s*wide8*.961,top8*.577,z-u*.473];
   b.orb(0x242d36,...p,.038,.065,.103);
   line(0x2d363e,p,[s*wide8*.923,top8*.637,z-u*.492],.016)
  }

  if(serial===11){
   duct(0,-.603,[[-2.539,.02],[-2.663,.521,K],[-3.16,.596,D],[-3.241,.639,W],[-3.084,.703,W],[-2.646,.729,W],[-.532,.652,W],[2.536,.417,G],[3.472,.009,skin]].map(([z,r,c])=>[z,r*.739,c]));
   b.orb(W,0,-.478,-1.298,.528,.545,1.376);
   b.orb(K,0,-.703,-2.922,.399,.308,.035)
  }
  for(let s of sides){
   let y=l*wingH;
   let wing=[[.371,y-.068,l*root,l*te,.151],[x*.345,y,x*.345/x*l*(start-root)+l*root,l*mix(te,end,.345),.174],[x*.602,y-.057,l*mix(root,start,.602),l*mix(te,end,.602),.117],[x*.923,y-.128,l*mix(root,start,.923),l*mix(te,end,.923),.063],[x,y-.137,l*start,l*end,.038]];
   if(serial===48){
    const white=0xfdfbf6;
    b.quad(white,[s*.511,.12,-2.98],[s*.613,.14,-.91],[s*.603,-.037,-.86],[s*.51,.035,-2.98]);
   }
   if(delta&&serial>19){
    let foreplane={
      43:[[.423,.121,-4.739,-2.843,.089],[1.091,.13,-4.288,-2.896,.077],[2.463,.079,-3.483,-2.89,.023]],
      44:[[.513,.367,-3.263,-1.158,.075],[1.061,.59,-2.667,-1.322,.062],[2.113,.862,-1.787,-1.455,.027]],
      45:[[.451,.198,-3.046,-1.341,.061],[.934,.239,-2.853,-1.362,.051],[2.242,.299,-2.136,-1.372,.028]]
    }[serial];
    foil(s,foreplane,skin,{edge:serial===45?edge:skin,tip:edge});
    if(twin)offset=serial===43?.132:.14
   }
   if(serial===46||serial===49){
    foil(s,[[.42,.241,-.595*l,.569*l,.242],[1.72,.31,-.287*l,.635*l,.168],[x*.354,.164,-.132*l,.413*l,.087]],skin,{edge});
   }
   if(delta){wing[0][2]-=.88;wing[0][3]=l*.892;wing[1][2]-=.44}
   if(serial===43)wing=[[.43,.013,-3.62,5.41,.213],[1.07,.019,-3.042,5.216,.176],[2.77,.027,-.03,5.067,.138],[4.99,.008,3.11,4.91,.068],[x,.01,3.79,4.91,.027]];
   if(serial===44)wing=[[.42,.052,-4.1,4.71,.236],[1.47,.039,-2.69,4.62,.194],[3.39,-.087,.496,4.38,.1],[4.86,-.206,2.389,4.27,.051],[x,-.236,3.031,4.24,.017]];
   if(serial===45)wing=[[.41,.012,-2.58,4.24,.183],[1.18,.024,-1.76,4.21,.148],[2.53,-.023,.797,4.191,.108],[3.541,-.066,2.24,4.105,.052],[x,-.082,3.157,4.05,.035]];
   if(serial===15)wing=[[.39,.003,-3.69,5.947,.212],[1.03,.015,-2.56,5.527,.17],[2.361,.013,-.193,5.396,.12],[4.12,.017,2.949,5.106,.073],[x,.027,4.232,4.917,.029]];
   if(serial===47)wing=[[.33,0,-1.156,2.857,.129],[.758,0,-.935,2.727,.107],[2.346,-.086,.061,2.692,.074],[3.687,-.151,1.036,2.548,.046],[x,-.153,1.392,2.467,.026]];
   if(serial===46)wing=[[1.44,.202,-1.758,2.334,.204],[2.49,.21,-1.332,2.468,.187],[4.752,.112,-.289,2.986,.118],[8.819,-.059,1.534,3.57,.071],[x,-.107,2.005,3.655,.014]];
   if(serial===49)wing=[[.916,.11,-2.776,5.68,.22],[2.51,.186,-1.77,5.183,.18],[3.49,.176,-.32,5.103,.141],[6.68,.08,3.017,5.13,.085],[x,.021,3.829,5.014,.032]];
   if(serial===48)wing=[[.397,-.267,-1.52,1.46,.154],[1.06,-.213,-1.225,1.432,.116],[2.42,-.147,-.536,1.45,.086],[4.38,-.009,.492,1.526,.054],[x,.013,.791,1.419,.018]];
   if(navy)wing=[[.573,.181,-2.159,3.528,.199],[1.65,.296,-1.593,3.434,.176],[2.275,.257,-1.105,3.382,.139],[4.429,.099,.217,3.064,.092],[5.871,-.006,1.116,2.884,.052],[x,-.023,1.282,2.793,.029]];
   if(serial===11)wing=[[.46,.136,-2.32,3.275,.157],[1.19,.15,-1.686,3.049,.122],[2.33,.128,-.714,2.897,.103],[4.71,.071,1.191,2.567,.054],[x,.067,1.422,2.511,.031]];
   if(serial===12)wing=[[1.034,.246,-2.687,4.961,.254],[1.876,.306,-2.027,4.808,.21],[3.541,.308,-.428,4.62,.148],[5.749,.262,1.75,4.26,.103],[x,.251,2.496,3.195,.022]];
   if(serial===18)wing=[[.649,.214,-3.931,6.183,.212],[2.09,.295,-2.645,6.04,.186],[3.375,.307,-1.285,5.463,.14],[6.68,.257,2.003,3.937,.067],[x,.254,2.148,3.786,.028]];
   for(let row of wing){
    let t=row[0]/x;
    row[2]-=rootBias*(1-t)**2+tipBias*t**3;
    row[3]+=rootBias*.46*Math.sin(PI*t)-tipBias*.597*t*t
   }
   const outlines={
    11:[[-2.11,3.118],[-1.491,3.052],[-.52,2.91],[1.493,2.67],[1.731,2.647]],
    12:[[-2.703,4.926],[-1.874,4.955],[-.213,4.796],[1.999,4.659],[2.716,3.524]],
    15:[[-3.557,5.452],[-2.416,5.442],[-.216,5.425],[2.718,5.363],[4.431,5.309]],
    17:[[-2.136,3.343],[-1.456,3.29],[-1.045,3.241],[.336,3.095],[1.257,2.951],[1.386,2.93]],
    18:[[-4.061,5.921],[-2.621,5.78],[-1.409,5.292],[1.728,3.671],[2.092,3.13]],
    43:[[-3.488,5.293],[-2.342,5.281],[.362,5.239],[3.713,5.167],[4.47,5.147]],
    44:[[-4.311,4.539],[-2.478,4.523],[.354,4.514],[2.521,4.367],[3.317,4.244]],
    45:[[-2.265,4.118],[-1.235,4.121],[.798,4.089],[2.286,3.794],[3.204,3.552]],
    46:[[-1.976,2.683],[-1.336,2.76],[-.168,2.838],[1.558,2.982],[1.863,2.93]],
    47:[[-1.279,2.634],[-1.041,2.633],[-.231,2.633],[.432,2.469],[.67,2.134]],
    48:[[-1.169,1.817],[-.943,1.851],[-.289,1.914],[.659,1.982],[.883,1.89]],
    49:[[-3.252,5.347],[-1.828,5.291],[-.767,5.239],[2.768,5.129],[3.438,5.124]]
   }[serial];
   wing.forEach((q,i)=>{[q[2],q[3]]=outlines[i]});
   let style={edge:raptor?edge:skin,band:(i,j)=>i===2&&serial>=43&&j<=3?edge:j===10?C(skin).multiplyScalar(.74):i===2&&navy?edge:i===2&&solo?0x153e71:null};
   if(serial===48)style.band=(i,j)=>j<=2?W:skin;
   if(serial===43||serial===44||serial===45)style.band=(i,j)=>j===10?C(skin).multiplyScalar(.79):null;
   if(serial===49)style.band=(i,j,k)=>k===1&&(i===2&&j<7||i===4&&j>7)?0x486e95:j<3?0xc6d0da:null;
   if(navy)style.band=(i,j)=>i===3||j<=2?edge:j===10?0x0a235b:null;
   if(serial===46){
    let panel=new Batch();foil(s,wing,skin,{...style,target:panel});
    panel.orb(s>0?0x1da066:0xee4c31,s*x,-.107,2.117,.077,.06,.103);
    let m=panel.mesh(satin);m.position.set(s*1.965,.202,-.296);m.geometry.translate(-m.position.x,-.202,.296);m.name='sweep';m.userData.side=s;group.add(m)
   }else{
   foil(s,wing.slice(0,3),skin,{...style,motion:'flap'});foil(s,wing.slice(2),skin,{...style,motion:'aileron'});
   nav(s,x,wing.at(-1)[1],wing.at(-1)[2],.045)}
   if(serial===11||navy){const [,h,le,te]=wing.at(-1);line(navy?edge:G,[s*x,h,le-.194],[s*x,h,te+.092],.046)}
   if(navy){
    foil(s,[[.953,-.132,4.814,8.381,.113],[1.661,-.211,5.036,8.374,.098],[2.947,-.324,6.276,7.901,.057],[3.352,-.391,6.669,7.731,.032],[3.447,-.417,7.184,7.538,.016]],skin,{motion:'elevator',edge,tip:edge});
    foil(s,[[.432,.091,-5.689,2.317,.086],[.678,.113,-4.589,2.238,.098],[.918,.191,-3.906,2.029,.088],[1.42,.272,-2.435,1.934,.071],[1.731,.288,-1.512,1.83,.051],[2.219,.257,-1.072,1.558,.021]],skin,{edge});
    line(edge,[s*1.35,.309,-2.683],[s*1.712,.324,-1.553],.018)
   }
   if(!delta&&!navy){
    const stab={
     11:[[.42,-.145,3.156,7.309],[1.414,-.203,4.032,7.344],[2.777,-.277,5.531,7.007],[2.974,-.286,5.741,6.493]],
     12:[[1.31,-.103,4.73,9.239],[2.362,-.122,5.611,9.338],[3.94,-.176,7.246,9.406],[4.283,-.19,7.642,8.547]],
     18:[[1.006,-.149,4.435,9.201],[2.34,-.183,5.109,9.213],[4.067,-.223,6.688,8.231],[4.381,-.238,7.009,7.827]],
     46:[[1.521,-.189,5.207,9.347],[2.201,-.221,5.733,9.4],[4.693,-.262,7.885,9.321],[5.061,-.277,8.216,8.692]],
     47:[[.409,.063,3.463,6.987],[.936,.073,3.936,6.82],[2.204,.089,5.006,6.339],[2.298,.092,5.094,6.283]],
     48:[[.156,.167,3.352,5.681],[.727,.023,3.747,5.639],[2.12,-.366,4.723,5.611],[2.308,-.416,4.879,5.59]],
     49:[[1.13,-.07,4.972,9.821],[2.69,-.099,6.382,9.883],[4.41,-.156,8.239,9.817],[4.69,-.163,8.557,9.321]]
    }[serial];
    foil(s,stab.map((r,i)=>[...r,[.116,.088,.043,.018][i]]),skin,{edge,motion:'elevator',tip:edge});
    let le=navy?-.676:solo?-.673:raptor?-.521:-.427;
    foil(s,[[.358,.013,l*le,.32*l,.085],[.961,y,le*l+1.627,.289*l,.124],[x*.442,y-.043,l*mix(root,start,.431),l*.259,.073]],skin,{edge:navy?edge:skin})
   }
   if(twin&&serial!==47&&!delta||s===1){
    if(twin&&!delta){
     let a=s*x*finX;
     hull([[l*(finSweep-.063),.036,.073,-.036],[l*(finSweep+.076),.183,.262,-.114],[l*.634,.196,.242,-.223],[l*.843,.105,.148,-.17],[l*.909,.008,-.061,-.078]],skin,.831,a)
    }
    let rows=[[0,finSweep,.831,.125],[.253,finSweep+.093,.877,.112],[.746,tipZ-.071,.836,.068],[.803,tipZ-.052,.83,.055],[.938,tipZ-.016,.821,.045],[1,tipZ,.813,.023]].map(([f,a,h,r])=>[x*finX+f*finRake*l*finTop,f*finTop*l*(serial===49?.727:navy?.816:raptor?.862:serial===47?.817:serial===48?.793:delta?.832:.872)+.034,(a+(navy?.086:serial===49?.13:.01)*(1-f))*l,h*l,r]);
    if(navy)rows=[[1.263,.074,3.207,6.536,.129],[1.439,.544,3.833,6.716,.098],[1.916,1.851,4.991,6.822,.054],[1.977,2.026,5.112,6.811,.036],[2.041,2.25,5.338,6.769,.021]];
    else if(serial===46)rows=[[2.321,.05,3.431,7.299,.153],[2.398,.816,4.217,7.51,.127],[2.612,3.231,5.847,7.314,.063],[2.633,3.406,6.081,7.294,.028]];
    else if(serial===49)rows=[[2.287,.104,3.271,8.728,.177],[2.342,.902,4.135,8.798,.143],[2.431,3.313,6.267,8.044,.079],[2.436,3.487,6.399,8.017,.039]];
    else if(serial===18)rows=[[2.26,.1,3.714,7.116,.165],[2.472,.71,4.109,7.47,.116],[3.493,3.057,6.065,7.953,.047],[3.573,3.21,6.179,7.785,.025]];
    else if(serial===43)rows=[[0,.24,.991,6.31,.218],[0,1.044,2.303,6.421,.176],[0,3.357,4.533,6.117,.071],[0,3.581,4.796,6.08,.039]];
    else if(serial===11)rows=[[0,.29,1.385,6.346,.131],[0,.871,2.98,6.306,.098],[0,3.235,4.939,6.489,.064],[0,3.36,5.038,6.447,.028]];
    const fins72={
     12:[[2.172,.077,2.426,7.076,.149],[2.179,.971,3.662,7.2,.114],[2.213,3.678,5.327,7.708,.061],[2.218,3.874,5.475,7.598,.032]],
     15:[[0,.35,.611,6.196,.166],[0,1.036,2.241,6.228,.137],[0,3.295,4.622,6.317,.055],[0,3.38,4.71,6.233,.032]],
     44:[[0,.344,.144,6.134,.169],[0,1.151,2.013,6.278,.129],[0,3.069,4.426,6.017,.046],[0,3.299,4.667,5.876,.023]],
     45:[[0,.221,1.046,5.772,.126],[0,.916,2.034,5.859,.102],[0,3.004,3.581,5.962,.044],[0,3.143,3.671,5.849,.026]],
     47:[[0,.219,2.206,6.344,.104],[0,.683,3.361,6.333,.083],[0,2.331,4.621,6.274,.046],[0,2.462,4.733,6.242,.021]],
     48:[[0,.197,1.376,4.994,.111],[0,.859,2.041,5.05,.092],[0,2.404,3.43,4.963,.047],[0,2.597,3.62,4.891,.031]]
    };
    if(fins72[serial])rows=fins72[serial];

    if(navy||raptor||serial===49||serial===12){
     let base=rows[0][1];
     for(let q of rows){q[1]=base+(q[1]-base)*(navy?.896:raptor?.94:serial===12?.963:.916);q[2]+=(q[3]-q[2])*(navy?.092:.049)}
    }
    const [height,baseLe,topLe,topTe,cant]=({
     11:[3.38,.811,5.118,6.446,0],12:[3.697,2.701,5.493,7.913,.014],15:[3.521,.201,4.854,6.363,0],
     17:[2.569,3.566,5.341,6.677,.359],18:[3.305,3.187,6.01,7.749,.409],
     43:[3.487,.273,4.687,6.212,0],44:[3.621,-.245,4.257,5.803,0],45:[2.976,1.093,3.919,5.696,0],
     46:[2.94,3.736,5.852,7.43,.117],47:[2.791,1.806,4.857,6.237,0],48:[2.566,1.412,4.031,5.231,0],49:[3.775,3.131,6.41,8.375,.049]
    })[serial];
    let last=rows.at(-1),front=topLe-last[2],back=topTe-last[3],start=baseLe-rows[0][2],x0=rows[0][0],h0=rows[0][1],dy=last[1]-h0;
    for(let q of rows){let t=(q[1]-h0)/dy;q[0]=x0+cant*t*(height-h0);q[1]=mix(h0,height,t);q[2]+=start*(1-t)**3+t*front;q[3]+=t*back}
    if(navy)foil(s,rows,W,{fin:true,band:(i,j)=>i===4?edge:null});
    else foil(s,rows,serial>=43?skin:solo?0x152e59:navy?skin:edge,{fin:true,band:(i,j)=>i===5?edge:i===3&&!raptor?(serial>19?edge:W):j===10?C(skin).multiplyScalar(.673):null})
   }
   if(!solo||serial>=47){
    let v=serial===49?-.192:serial===46?-.341:eagle?-.393:navy?-.319:delta?-.421:-.366,m=raptor?1.78:eagle?1.713:navy?1.456:serial===47?.946:serial===48?.884:1.252;
    if(serial===43){
     intake(s,[[.018,-.366,-3.96],[.986,-.421,-3.56],[.813,-1.023,-3.34],[.016,-1.032,-3.77]],[[.011,.32,1.286],[1.088,.314,1.36],[1.144,-.74,1.347],[.013,-.811,1.156]],skin,G)
    }else if(delta||serial===47||serial===48){
     let d=serial===44?.471:serial===45?.347:serial===15?.427:serial===47?.264:.247;
     let f=serial===44?-2.747:serial===47?-2.419:serial===48?-1.557:v*l,o=s*(cab+.535*d),y=serial===44?-.31:serial===48?-.119:-.086;
     hull([[f,d*.68,y+d*.85,y-d],[f+.259,d*.97,y+d,y-d*1.16],[.078,d*1.12,y+d*1.13,y-d*1.18],[l*.634,d*.494,y+d*.733,y-d*.925]],skin,serial===45?.576:.929,o);
     if(serial!==45){
      const x=Math.abs(o);
      intake(s,[[x-.53*d,y+.84*d,f-.132],[x+.68*d,y+.71*d,f-.074],[x+.71*d,y-.86*d,f],[x-.58*d,y-.949*d,f-.084]],[[x-d,y+d,f+.43],[x+.975*d,y+.9*d,f+.43],[x+d,y-d,f+.46],[x-.72*d,y-d,f+.45]],skin,G)
     }
     if(serial===45)intake(s,[[.512,.229,-3.166],[1.041,.168,-2.976],[.981,-.446,-2.731],[.499,-.484,-2.883]],[[.49,.362,.821],[1.072,.339,.842],[1.044,-.511,.891],[.491,-.53,.918]],skin,G);
     if(serial===15)b.orb(edge,s*.607,y,f-.087,.142,.427,.357)
    }else{
     const low=serial===49||serial===46,h=low?-.16:.284,i=low?serial===49?-1.069:-1.114:-.625,j=low?serial===49?.94:1.041:.639;
     if(low)m=serial===49?1.996:2.211;
     intake(s,[[j,h,v*l],[m,h-.017,v*l+(eagle?.053:.692)],[m-.102,i,v*l+(raptor?1.237:.693)],[j+.027,i,v*l+.613]],[[j-.185,h+.251,2.319],[m,h+.094,2.401],[m-.071,i+.101,2.672],[j-.116,i+.031,2.686]],skin,edge)
    }
   }

   if(serial===11){
    foil(s,[[.41,.109,-4.747,-.31,.081],[.768,.138,-3.657,.066,.081],[1.35,.156,-1.823,.292,.044],[1.665,.123,-1.247,.329,.023]],skin,{edge:W});
    foil(s,[[.361,-.446,2.313,3.971,.048],[.501,-1.01,3.318,3.918,.018]],G,{fin:true})
   }
   if(serial===49||serial===46){
    let q=serial===49?1.498:1.649;
    hull([[-1.21,.556,-.036,-1.132],[1.421,.708,.157,-1.098],[4.62,.789,.465,-.968],[7.964,.641,.464,-.691]],skin,.753,s*q);
    foil(s,[[q,-.421,4.904,7.07,.085],[q+.322,-1.327,6.233,7.496,.021]],skin,{fin:true})
   }
   if(twin){
    let x0=s*offset*4.843;
    hull([[-.136,.438,.222,-.523],[.241,.765,.546,-.777],[.647,.721,.543,-.752],[.869,.695,.449,-.645]].map(([u,r,h,d])=>[u*l,r*(serial===47?.613:delta?.856:1),h*(serial===47?.71:1),d*(serial===47?.62:1)]),skin,.85,x0,null,2,b,raptor);
    if(raptor){
     let z=.913*l+.912,y=-.079;
     (group.userData.exits9??=[]).push([x0,y,z,.658,.239]);
     b.box(K,x0,y,z-1.304,1.414,.617,.144);
     for(let sign of [-1,1]){
      for(let i=0;i<12;i++){
       let pt=(t,k,h=0)=>[x0+(.122*(i+t)-.732)*(1-k*.06),y+sign*(.402-.104*k+h),z-1.817*(1-k)-.29*Math.abs((i+t)/6-1)];
       for(let [a,u,c] of [[0,.06,0x191f27],[.06,.87,i%3===1?0x656467:0x58575e],[.87,1,0x85878c]]){
        b.quad(c,pt(a,0),pt(u,0),pt(u,1),pt(a,1));
        b.quad(0x958b80,pt(a,1),pt(u,1),pt(u,1,-.057),pt(a,1,-.057));
        b.quad(0x322e31,pt(a,1,-.057),pt(u,1,-.057),pt(u,.264,-.068),pt(a,.264,-.068))
       }
      }
      b.box(0x373741,x0+sign*.678,y,z-1.012,.063,.575,1.422)
     }
    }else nozzle(x0,-.091,l*.987,serial===47?.426:delta?.624:.731)
   }
   let ax=({11:.145,12:.187,15:.161,17:.168,18:.193,43:.161,44:.154,45:.13,46:.211,47:.183,48:.16,49:.253})[serial];
   leg(s*l*(serial===49?.224:navy?.193:serial===46?.245:serial===11?.171:serial===48?.196:.163),l*ax,serial===49?.422:serial===48?.238:serial===47?.258:serial===45?.28:.338,[s*(serial===49?1.13:.699),-.428,(ax+.041)*l])
  }
  if(!twin)nozzle(0,-.086,.997*l,serial===48?.468:serial===45?.616:.748);
  leg(0,l*(serial===11?-.274:-.483),.262,[0,serial===11?-.986:-.467,l*(serial===11?-.254:-.434)])
 }
 if(id===16||id===19||id===2){
  const spit=serial===19,extra=id===2,hurricane=serial===35,gull=serial===36,radial=gull||p.type==='radial',base=serial>=35?p.paint:extra?0xd71524:spit?0x69744d:0xb9c6d1;
  const stripe=serial>=35?p.trim:extra?0x182033:spit?0x495964:0xb51522;
  const l=p.L*.5,x=p.B*.5;
  const rake=group.userData.rake=extra?.224:gull?.253:.232;
  let axle=extra?-.944:gull?-1.59:radial?-1.465:-1.39,wz=l*(extra?-.373:({16:-.297,19:-.346,35:-.354,36:-.277,37:-.283,38:-.298,39:-.311,40:-.279,41:-.35,42:-.308})[serial]),rr=extra?.163:.312;
  stance=-axle*Math.cos(rake)+wz*Math.sin(rake)+rr;
  // Cowl, windscreen, sill, rear spine and fin root are independent.
  const profile72={
   2:[[-.906,.199,.167,-.137],[-.896,.332,.175,-.18],[-.868,.407,.211,-.237],[-.803,.432,.234,-.337],[-.667,.438,.257,-.398],[-.445,.439,.303,-.435],[-.22,.418,.326,-.438],[-.11,.411,.338,-.422],[.113,.394,.324,-.374],[.217,.371,.556,-.322],[.266,.349,.55,-.297],[.433,.294,.455,-.215],[.698,.182,.307,-.087],[.813,.126,.249,-.042],[.936,.065,.191,.012],[.99,.011,.123,.072]],
   16:[[-.879,.244,.251,-.268],[-.84,.355,.36,-.406],[-.696,.414,.455,-.466],[-.501,.433,.486,-.539],[-.301,.484,.523,-.592],[-.061,.539,.483,-.669],[.18,.488,.43,-.563],[.367,.388,.371,-.429],[.614,.241,.269,-.194],[.831,.13,.198,-.074],[.972,.03,.118,.054]],
   19:[[-.875,.257,.289,-.247],[-.859,.331,.324,-.322],[-.789,.393,.354,-.397],[-.571,.411,.419,-.474],[-.336,.432,.484,-.55],[-.102,.467,.511,-.546],[.067,.469,.606,-.502],[.177,.445,.816,-.464],[.326,.375,.693,-.369],[.568,.248,.47,-.198],[.812,.128,.283,-.059],[.975,.016,.135,.076]],
   35:[[-.909,.243,.272,-.242],[-.832,.368,.394,-.348],[-.669,.423,.45,-.45],[-.472,.454,.521,-.552],[-.314,.479,.573,-.595],[-.134,.499,.577,-.592],[.048,.489,.663,-.571],[.134,.471,.906,-.511],[.308,.411,.751,-.369],[.548,.293,.524,-.248],[.799,.149,.336,-.058],[.981,.02,.151,.063]],
   36:[[-.894,.572,.584,-.584],[-.866,.682,.68,-.675],[-.82,.699,.706,-.699],[-.59,.691,.693,-.699],[-.508,.61,.58,-.597],[-.313,.581,.521,-.617],[-.137,.584,.589,-.646],[.068,.63,.652,-.665],[.286,.581,.491,-.543],[.64,.311,.33,-.257],[.824,.19,.278,-.086],[.967,.069,.172,.024]],
   37:[[-.895,.593,.581,-.618],[-.861,.746,.693,-.794],[-.721,.759,.725,-.833],[-.607,.736,.697,-.817],[-.534,.671,.583,-.799],[-.307,.674,.637,-.814],[-.074,.69,.711,-.837],[.119,.681,.972,-.813],[.213,.641,1.035,-.737],[.438,.501,.819,-.535],[.616,.331,.578,-.358],[.849,.173,.334,-.133],[.988,.041,.147,.076]],
   38:[[-.891,.518,.567,-.529],[-.846,.664,.698,-.683],[-.632,.662,.694,-.707],[-.51,.626,.651,-.734],[-.323,.597,.669,-.847],[-.093,.656,.764,-.902],[.108,.642,.975,-.794],[.228,.563,.949,-.667],[.448,.414,.694,-.379],[.71,.221,.454,-.139],[.856,.128,.39,-.029],[.98,.022,.169,.026]],
   39:[[-.899,.462,.48,-.474],[-.853,.594,.599,-.589],[-.678,.598,.594,-.592],[-.591,.522,.515,-.504],[-.428,.425,.444,-.473],[-.239,.454,.489,-.577],[.061,.476,.538,-.512],[.288,.453,.464,-.404],[.499,.318,.371,-.269],[.806,.154,.26,-.071],[.97,.018,.139,.096]],
   40:[[-.897,.232,.237,-.231],[-.801,.347,.308,-.328],[-.544,.428,.358,-.41],[-.378,.451,.406,-.52],[-.177,.471,.451,-.597],[.094,.45,.46,-.495],[.323,.359,.416,-.398],[.578,.253,.331,-.234],[.799,.14,.251,-.086],[.975,.033,.138,.062]],
   41:[[-.905,.311,.269,-.511],[-.831,.409,.363,-.671],[-.671,.441,.444,-.694],[-.506,.457,.466,-.635],[-.267,.48,.511,-.578],[-.071,.503,.499,-.554],[.108,.506,.815,-.473],[.275,.426,.731,-.429],[.566,.28,.548,-.254],[.817,.154,.347,-.067],[.947,.066,.267,.086]],
   42:[[-.892,.568,.574,-.567],[-.823,.656,.672,-.665],[-.675,.681,.68,-.689],[-.472,.664,.638,-.681],[-.31,.623,.599,-.73],[-.142,.606,.61,-.743],[.115,.553,.51,-.626],[.421,.415,.387,-.409],[.756,.19,.304,-.154],[.976,.05,.192,-.012]]
  };
  const rows=profile72[serial];
  const [nosefull,roofline,keel,shoulders]=({
    2:[1,1,1,1],16:[1.136,1.042,1.169,1.048],19:[1.065,1.121,1.08,1.058],
    35:[1.101,1.06,1.093,1.034],36:[1.041,1.069,1.076,1.071],37:[1.069,1.079,1.09,1.054],
    38:[1.08,1.06,1.071,1.094],39:[1.043,1.033,1.038,1.018],40:[1.09,1.133,1.16,1.015],41:[1.068,1.062,1.075,1.039],42:[1.04,1.047,1.052,1.073]
  })[serial];
  for(let row of rows){
    let t=row[0],w=smooth(-.94,-.775,t)*(1-smooth(-.454,-.183,t));
    row[1]*=1+w*(nosefull-1)+(shoulders-1)*smooth(-.503,-.136,t)*(1-smooth(.132,.441,t));
    row[2]*=1+w*(roofline-1);row[3]*=1+w*(keel-1);
  }
  if(!extra){
   // Front cowl depth, topside line, lower fairing depth, canopy sill and rear spine.
   const [chin,topline,lower,deck,hump,width]=({
    16:[.043,.064,.011,.071,.143,.019],19:[.011,.093,.021,.066,.112,.035],
    35:[.046,.078,.048,.066,.109,.053],36:[-.015,.041,.097,.114,.167,.039],
    37:[.032,.028,.049,.084,.128,.028],38:[.046,.061,.113,.14,.101,.067],
    39:[.044,.031,.062,.117,.135,.068],40:[.033,.066,.034,.052,.092,.039],
    41:[.078,.042,.016,.061,.079,.027],42:[.016,.048,.082,.089,.121,.048]
   })[serial];
   for(let row of rows){
    const t=row[0],nose=1-smooth(-.66,-.355,t),cockpit=smooth(-.61,-.176,t)*(1-smooth(.233,.713,t));
    row[1]+=width*cockpit;
    row[2]+=topline*nose+deck*cockpit+hump*smooth(.072,.401,t)*(1-smooth(.426,.939,t));
    row[3]-=chin*nose+lower*cockpit;
    if(radial&&t<-.6)row[1]*=.966
   }
  }
  if(!extra&&serial!==16){
   // Width, dorsal height and lower line measured independently along each airframe.
   const templates={
    19:[[-.875,.277,.291,-.269],[-.835,.358,.384,-.327],[-.735,.397,.458,-.405],[-.533,.415,.503,-.487],[-.319,.438,.565,-.558],[-.143,.468,.583,-.573],[.058,.466,.584,-.527],[.16,.427,.825,-.479],[.228,.403,.883,-.434],[.395,.327,.724,-.331],[.648,.217,.478,-.158],[.837,.109,.287,-.062],[.975,.021,.119,.07]],
    35:[[-.909,.267,.302,-.265],[-.846,.374,.433,-.358],[-.722,.419,.493,-.428],[-.493,.461,.556,-.583],[-.313,.477,.612,-.657],[-.128,.501,.639,-.654],[.058,.49,.647,-.589],[.168,.454,.971,-.507],[.225,.413,.924,-.445],[.468,.32,.649,-.284],[.751,.18,.399,-.101],[.971,.034,.203,.027]],
    36:[[-.894,.596,.61,-.595],[-.872,.679,.692,-.694],[-.828,.702,.717,-.721],[-.604,.698,.711,-.736],[-.554,.677,.662,-.711],[-.472,.599,.579,-.596],[-.211,.601,.615,-.676],[.034,.636,.682,-.743],[.183,.627,.679,-.671],[.384,.523,.565,-.511],[.641,.328,.39,-.265],[.839,.18,.254,-.061],[.978,.04,.18,.057]]
   };
   if(templates[serial])rows.splice(0,rows.length,...templates[serial]);
   else{
    const [neck,waist,belly,top,spine]=({37:[.98,1.03,1.09,.951,.065],38:[1.046,1.018,.97,.963,.077],39:[.976,.933,.965,.979,-.03],40:[.959,.916,.895,.927,-.018],41:[1,.961,.955,.953,.046],42:[1.036,.989,1.013,.967,-.06]})[serial];
    for(const row of rows){
     const t=row[0],f=smooth(-.635,-.261,t),q=smooth(.06,.26,t)*(1-smooth(.26,.81,t));
     row[1]*=mix(neck,waist,f);row[2]=top*row[2]+spine*q;row[3]*=mix(1,belly,f)
    }
   }
  }
  const loft7={1:rows[2][1],10:({2:.357,16:.563,19:.548,35:.655,36:.712,37:.788,38:.851,39:.593,40:.511,41:.549,42:.624})[serial]};
  if(serial===41)hull([[-4.44,.19,-.033,-.278],[-4.024,.371,-.17,-.764],[-3.36,.414,-.235,-.79],[-1.93,.266,-.21,-.531]],base,.693);
  hull(rows.map(([t,r,h,d])=>[t*l,r,h,d]),base,radial?.984:serial===16?.734:spit?.918:.846,0,(path,label,g)=>{
   if(extra){
    path('#f7f3e8',[[-3.21,.217],[-1.427,-.236],[.227,-.133],[3.4,.191],[.231,-.352],[-1.538,-.377]]);
    path('#181d26',[[-3.21,.127],[-1.574,-.318],[.237,-.241],[3.4,.171],[3.14,-.634],[-3.253,-.592]]);
    for(let j=0;j<7;j++)for(let k=0;k<5;k++)if((k+j)%2)g.fillStyle='#f8f5f1',g.fillRect(-2.761+j*.113,-.034+k*.113,.114,.114);
    label('G-EXTR',1.48,.14,.205,'white')
   }else{
    for(let j=0;j<15;j++){
     let z=l*(-.832+j*.117);
     for(let k=0;k<15;k++){g.fillStyle='#18243080';g.fillRect(z,-.55+.081*k,.012,.012)}
     path('#23344352',[[z,-.665],[z,.786]],.005)
    }
    if(serial>=35){
     if(serial===37||serial===42){g.fillStyle=serial===37?'#c82329':'#243c46';g.fillRect(-5.14,-1.1,1.128,2.3)}
     if(serial===39){g.fillStyle='#222934';g.fillRect(-4.24,-.748,1.591,1.572)}
     if(serial===38){path('#466889',[[-5.1,-.611],[.427,-.449],[5.22,.222],[4.783,.412],[-5.203,-.036]])}
     if(serial===40||serial===41)for(let t of [-2.88,.38,2.886])path(serial===40?'#555f66':'#ab915a',[[t-.666,.86],[t,.151],[t-.734,-.469],[t+.332,-.468],[t+1.049,.917]]);
     if(hurricane)for(let z of [-3,-.72,2.1])path('#4d5d3b',[[z-.9,.9],[z,.3],[z-.28,-.45],[z+.94,-.247],[z+.58,.954]]);
     path(gull?'#6c91ac':serial===38?'#cfd9df':serial===39?'#c7c9b5':'#b9c0c0',[[-5,-.4],[5,.14],[5,-1],[-5,-1]]);
     if([35,39,42].includes(serial)){
      for(let [r,c] of (serial===39?[[.355,'#e9e6d3'],[.323,'#a12227']]:[[.353,'#edc445'],[.319,'#152a49'],[.19,'#f4f3e8'],[.105,'#a82328']])){
       g.fillStyle=c;g.beginPath();g.arc(1.64,.153,r,0,TAU);g.fill()
      }
      if(hurricane){label('RF',.885,.133,.427,'#e5e4d9');label('E',2.327,.141,.431,'#e5e4d9')}
     }else if(serial!==40){
      g.fillStyle='#17263d';g.fillRect(.958,-.027,1.489,.354);
      g.fillStyle='#f8f5e9';g.fillRect(.993,.022,1.413,.261);
      g.fillStyle='#17263d';g.beginPath();g.arc(1.696,.151,.371,0,TAU);g.fill()
     }
     if([36,37,38,40,41].includes(serial))path(serial===40?'#ac2530':'#fbfaf0',Array.from({length:10},(_,i)=>[1.696+Math.sin(i*PI/5)*(i%2?.132:.339),.15+Math.cos(i*PI/5)*(i%2?.132:.339)]));
     label(String(102+serial),2.557,.17,.228,serial===39?'#98211f':'white');label('FL',-2.1,.12,.132,'white')
    }else if(spit){
     for(let z of [-3.968,-2.038,.515,3.153])path('#485766',[[z-.45,.71],[z,.323],[z-.411,-.204],[z+.774,-.178],[z+1.364,.424],[z+1.046,.698]]);
     path('#b3c0c9',[[-4.71,-.39],[-1.5,-.429],[4.852,.117],[4.866,-.941],[-4.997,-.897]])
    }else{
     path('#454931',[[-4.3,.174],[-3.093,.219],[-.55,.329],[.7,.633],[-4.74,.707]]);
     g.fillStyle='#b91024';g.fillRect(-5,-.7,1.435,1.5)
    }
    if(serial===16||spit)for(let i=0;i<5;i++){g.fillStyle=i%2?'#152030':'#f6f4ea';g.fillRect(.976+i*.257,-.626,.258,.612)}
    if(serial===16){
     g.fillStyle='#162a40';g.fillRect(.821,.031,1.498,.32);
     g.fillStyle='#edeee7';g.fillRect(.864,.071,1.41,.232);
     g.fillStyle='#162a40';g.beginPath();g.arc(1.573,.171,.334,0,TAU);g.fill();
     path('#f8f7e8',Array.from({length:10},(_,i)=>[1.573+Math.sin(i*PI/5)*(i%2?.122:.309),.171+Math.cos(i*PI/5)*(i%2?.122:.309)]));
    }
    if(spit)for(let [r,c] of [[.302,'#dfa52f'],[.271,'#122c59'],[.167,'#ecebe3'],[.087,'#b92527']]){
     g.fillStyle=c;g.beginPath();g.arc(1.489,.145,r,0,TAU);g.fill()
    }
    let text=spit?'#e4e5cf':'#1c232c';
    if(serial<20){label(spit?'DW':'HO',.712,.132,.428,text);label(spit?'K':'M',2.077,.128,.43,text)}
   }
   for(let t of [-.688,-.436,-.287,.346,.631,.778])path('#18283366',[[t*l,-.576],[t*l,.532]],.008)
  },.993);
  let m=({2:.063,35:.045,36:.107,37:-.006,38:-.077,39:-.104,40:.031,41:-.061,42:.011,19:.031,16:-.019})[serial]??-.051,cz=l*m,cL=({2:.653,35:.716,36:.787,37:.916,38:.842,39:1.095,40:.694,41:.83,42:.79,19:.732,16:.926})[serial]??.919;
  const roofHeight={2:.696,16:1.024,19:1.104,35:1.094,36:1.143,37:1.356,38:1.353,39:1.066,40:.935,41:1.052,42:1.114}[serial];
  let hood=[[-1,.144,.48,.432],[-.599,.298,.823,.396],[-.318,.324,.954,.403],[.153,.329,.978,.421],[.63,.292,spit||hurricane?.94:.762,.436],[1,.142,spit||hurricane?.768:.524,spit||hurricane?.727:.494 ]].map(([q,r,h,y])=>{
   let floor=loft7[10]-.121,t=serial===35||serial===38||serial===37||serial===41?[.153,.917,1,1,.967,.671]:serial===39?[.202,.842,.999,1,.919,.4]:spit?[.157,.873,.98,1,.895,.592]:serial===16||gull?[.18,.767,.979,1,.674,.162]:[.18,.864,.99,1,.792,.364];
   let h1=mix(floor,roofHeight,t[[-1,-.599,-.318,.153,.63,1].indexOf(q)]);
   return [cz+q*cL,r*(extra?.91:serial===38?1.175:radial?1.085:1.035),h1,floor+(q===1?.083:0)]
  });
  if(extra){
   hood=[[-.478,.156,.372,.311],[-.316,.267,.499,.306],[-.068,.331,.647,.292],[.196,.352,.701,.284],[.448,.339,.683,.292],[.631,.301,.622,.369],[.786,.253,.574,.516]];
   for(let s of sides){
    b.orb(K,.271*s,.052,-3.004,.102,.072,.054,0,-s*.369);
    line(S,[.43*s,-.106,-2.671],[.432*s,-.103,-1.541],.008);
    for(let j=0;j<4;j++)line(D,[.426*s,-.056,-1.763+j*.083],[.411*s,-.198,-1.81+j*.083],.013)
   }
   hull([[-2.94,.112,-.16,-.269],[-2.756,.166,-.211,-.359],[-2.445,.157,-.281,-.382],[-2.017,.099,-.314,-.394]],base,.665);
   b.orb(K,0,-.226,-2.938,.107,.044,.012)
  }
  if(!extra){
   // Hood profiles from the side elevation. Front screen, sliding section, rear fairing.
   const [sill,ys]=({
    16:[.504,[.13,.634,.929,1,.701,.052]],19:[.591,[.13,.942,.991,1,.948,.704]],
    35:[.668,[.146,.961,1,1,.985,.742]],36:[.673,[.09,.708,.934,1,.713,.185]],
    37:[.802,[.103,.748,.969,1,.861,.683]],38:[.848,[.048,.778,1,.987,.961,.646]],
    39:[.551,[.082,.856,1,1,.915,.201]],40:[.504,[.072,.727,.967,1,.796,.107]],
    41:[.583,[.109,.814,.998,1,.931,.63]],42:[.615,[.086,.734,.937,1,.799,.116]]
   })[serial];
   hood.forEach((v,i)=>{
    v[2]=mix(sill,roofHeight,ys[i]);v[3]=sill-.023+(i===5?.018:0);
    v[1]*=serial===35?.918:serial===19?.946:serial===38?1.067:1
   })
  }
  if(spit)hood=[[-.78,.148,.63,.558],[-.441,.279,1.018,.568],[-.293,.326,1.058,.562],[.133,.341,1.086,.562],[.457,.306,1.045,.573],[.951,.195,.889,.624]];
  if(hurricane)hood=[[-.697,.183,.716,.611],[-.401,.286,1.049,.614],[-.239,.319,1.084,.622],[.149,.327,1.092,.623],[.518,.314,1.076,.638],[.946,.241,.967,.684]];
  if(gull)hood=[[-.339,.161,.717,.606],[-.024,.327,1.14,.641],[.301,.39,1.247,.626],[.644,.401,1.243,.638],[1.03,.343,1.077,.627],[1.566,.106,.677,.615]];
  glass(hood,blue,base,extra?[[5,F,.016]]:serial===16||gull||serial===42?[[1,D,.026]]:serial===39||serial===38||hurricane||serial===37||serial===41?[[1,base,.024],[2,base,.024],[3,base,.025],[4,base,.022]]:[[1,D,.029],[4,base,.035]]);
  if(hurricane||serial===39||serial===38)for(let s of sides){
   for(let i=1;i<4;i++)line(base,[s*hood[i][1]*.934,hood[i][2]-.097,hood[i][0]],[s*hood[i+1][1]*.934,hood[i+1][2]-.097,hood[i+1][0]],.015)
  }
  if(hurricane){
   for(let v of [-1,1])for(let z of [-.362,-.069,.263]){
    line(base,[v*.311,.498,cz+z],[v*.256,.916,cz+z],.018)
   }
  }
  if(hurricane||serial===40||serial===16){
   const [pos,end,width,low]=hurricane?[-.206,1.081,.471,-.819]:serial===40?[-.164,1.233,.298,-.747]:[-.914,1.619,.392,-.868];
   hull([[pos-.101,width*.82,-.496,low+.178],[pos+.094,width,-.426,low+.021],[(end+pos)*.5,width,-.337,low],[end,width*.69,-.218,low+.267],[end+.27,.097,-.216,-.293]],hurricane?0x929e9d:base,.563);
   b.box(0x1c252b,0,low+.237,pos-.112,1.48*width,.162,.023);
   for(let j=-4;j<=4;j++)b.box(0x485358,width*.151*j,low+.239,pos-.13,.014,.158,.016)
  }
  if(!extra){
   let z=({36:1.552,37:1.664,38:1.632,39:1.731,41:1.474})[serial]??1.26;
   const row=rows.find(r=>r[0]*l>=z);
   if(![16,40,42].includes(serial)){
    line(D,[0,row[2]-.01,z],[0,row[2]+.56,z+.082],.022);
    if(serial!==19)line(G,[0,row[2]+.557,z+.082],[0,serial===38?1.837:1.475,l*.837],.0045)
   }
  }
  if(serial===41){
   b.orb(K,0,-.395,-4.419,.242,.137,.04);
   for(let d of sides)line(G,[d*.151,-.482,-4.457],[d*.118,-.293,-4.444],.014)
  }
  let pz=-l*(radial?.93:spit?.877:serial===16?.882:.908),r=({2:1.004,16:1.679,19:1.633,35:1.625,36:1.924,37:1.844,38:1.703,39:1.527,40:1.513,41:1.611,42:1.775})[serial];
  if(radial){
   let r=loft7[1],scale=r/.7;
   duct(0,0,[[pz+.17,.004],[pz+.17,.557,K],[pz+.056,.557,D],[pz+.039,.602,S],[pz+.055,.654,base],[pz+.142,.691,base],[pz+.357,.702,base]].map(([z,v,c])=>[z,v*scale,c]));
   const cylinders=[36,37,38,42].includes(serial)?9:7;
   for(let i=0;i<cylinders;i++){
    let a=i*TAU/cylinders,pt=(q,d,z)=>[r*(q*Math.sin(a)+d*Math.cos(a)),r*(q*Math.cos(a)-d*Math.sin(a)),pz+z];
    line(0x26232a,pt(.229,0,.147),pt(.687,0,.147),r*.116);
    for(let j=0;j<5;j++)line(0x686566,pt(.435+j*.048,-.105,.077),pt(.435+j*.048,.105,.077),r*.017);
    for(let t of [-1,1])line(0x9c9990,pt(.184,.035*t,.06),pt(.687,.081*t,.059),r*.014)
   }
  }
  if(spit)for(let s of sides){
   const x=s*1.627;hull([[-.62,.26,-.226,-.528],[-.52,.332,-.221,-.588],[.44,.351,-.211,-.581],[.697,.29,-.204,-.416]],0x98a4a1,.53,x);
   b.box(K,x,-.427,-.624,.462,.165,.027)
  }
  let long=({2:.33,16:.585,19:.652,35:.494,36:.237,37:.23,38:.199,39:.46,40:.51,41:.537,42:.553})[serial];
  let boss=({2:.173,16:.349,19:.329,35:.347,36:.143,37:.169,38:.139,39:.241,40:.289,41:.306,42:.292})[serial];
  hull([[0,.026],[.034,.212],[.133,.438],[.331,.699],[.618,.911],[.94,1],[1.047,.984],[1.162,.973]].map(([u,w])=>[pz+(u-1)*long,w*boss,.019+w*boss,.019-w*boss]),extra?F:spit?K:stripe,1);
  let fan=new Batch();
  let bladeCount=extra||hurricane||gull||serial===39||serial===38||serial===40||serial===41?3:serial===42?5:4;for(let j=0;j<bladeCount;j++){
   let a=j*TAU/bladeCount;
   const shape=[[.066,.022,0],[.206,.047,-.01],[.408,.062,-.004],[.681,.051,.024],[.887,.037,.042],[.941,.031,.047],[.985,.017,.051],[1,.004,.054]];
   const blade=(i,s,f)=>{
    let [k,h,o]=shape[i];
    h*=({2:.883,16:1.19,19:.86,35:1.064,36:1.34,37:1.495,38:1.247,39:.903,40:.881,41:1.038,42:.97})[serial];
    let v=o*(serial===19?.202:serial===16?.444:serial===2?1.466:.734)+h*s;
    return [r*(k*Math.cos(a)-v*Math.sin(a)),r*(k*Math.sin(a)+v*Math.cos(a)),r*(.007*f+s*h*(.68-.51*k))]
   };
   for(let i=1;i<shape.length;i++)for(let f of [-1,1]){
    fan.quad(i>5?0xffbd39:K,blade(i-1,-1,f),blade(i-1,1,f),blade(i,1,f),blade(i,-1,f));
    fan.quad(i>5?0xffbd39:0x384046,blade(i-1,f,1),blade(i-1,f,-1),blade(i,f,-1),blade(i,f,1))
   }
  }
  let blades=fan.mesh(satin);blades.position.set(0,.018,pz);blades.name='prop';group.add(blades);
  for(let s of sides){
   if(!extra&&!radial){
    const start=hurricane?-.724:spit?-.746:serial===16?-.715:-.75,count=hurricane?3:6;
    for(let j=0;j<count;j++){
     let d=start+j*(count===3?.079:.038),x=({16:.408,19:.389,35:.411,40:.383,41:.429})[serial]+j*.004;
     let radius=count===3?.084:.061,z=l*d;
     join(b,0x745744,[s*(x-.042),.104,z],[s*(x+.078),.084,z+.15],radius);
     b.orb(K,s*(x+.079),.084,z+.162,radius*.82,radius*.71,.019,0,s*.552)
    }
   }
   const rows=Array.from({length:25},(_,i)=>{
    let t=i/24,wing=(spit?2.409:gull?2.497:extra?1.39:hurricane?2.66:serial===37?2.79:serial===38?2.688:serial===39?2.303:2.439),tip=smooth(.919,1,t);
    let chord=wing*(spit?Math.sqrt(1-.9997*t*t):gull?1-.19*t-.54*Math.max(0,t-.31)-.203*tip:hurricane?1-.76*Math.max(0,t-.28)-.288*tip:extra?1-.54*t-.102*tip:1-.41*t-.19*tip);
    let z=spit?-.742-.376*chord+.31*t*t:gull?-1.815+.31*t+.94*Math.max(0,t-.316)+.262*tip:hurricane?-1.798+.98*Math.max(0,t-.24)+.467*tip:-(extra?.32:.338)*l+.588*t+.196*tip;
    if(serial===16){chord=2.298*(1-.52*t-.317*tip);z=-1.696+.447*t+.393*tip}
    if(extra){z=-1.281+.52*t+.023*tip;chord=1.534-.692*t-.041*tip}
    if([37,38,39,40,41,42].includes(serial)){
     const [a,b1,q,sweep,dx]=({37:[.178,.139,.68,.61,-1.81],38:[.036,.879,.64,.8,-1.805],39:[.067,.45,.47,.81,-1.868],40:[.053,.904,.695,.78,-1.533],41:[.11,.39,.625,.662,-1.814],42:[.19,.73,.65,.871,-1.799]})[serial];
     let u=clamp((t-a)/(1-a),0,1);
     chord=wing*mix(Math.sqrt(1-.998*u*u),1-q*u-.219*smooth(.905,1,u),b1);
     z=dx+sweep*u+(.99-.732*b1)*smooth(.867,1,t)
    }
    if(spit){
     const oval=Math.sqrt(Math.max(.0004,1-t*t));
     chord=2.543*oval*(1-.088*t);z=-.653+.337*t*t-.393*chord;
    }
    if(hurricane){
     const u=Math.max(0,(t-.268)/.732);
     z=-1.854+.919*u+.347*smooth(.902,1,t);chord=2.692-1.69*u-.71*smooth(.91,1,t)
    }
    if(serial===16){
     const u=Math.max(0,(t-.146)/.854);
     z=-1.766+.181*smooth(.135,.205,t)+.452*u+.19*smooth(.941,1,t);
     chord=2.44-.205*smooth(.135,.205,t)-1.136*u-.42*smooth(.936,1,t)
    }
    if(gull){z=-1.793+.593*Math.min(t,.29)+1.26*Math.max(0,t-.29)+.347*tip;chord=2.68-.664*Math.min(t,.29)-2.35*Math.max(0,t-.29)-.664*tip}
    if(serial===37){chord=2.914*Math.sqrt(1-.997*t*t)*(1-.194*t);z=-.787+.513*t*t-.368*chord}
    if(serial===39){chord=2.512-1.28*t-.908*smooth(.827,1,t);z=-1.788+.713*t+.467*smooth(.855,1,t)}
    if(serial===16){z-=.152+.078*t;chord+=.087*t+.186*tip}
    if(spit){z=-.772+.283*t*t-.378*chord;chord*=1.056-.08*t}
    if(hurricane){z-=.135;chord+=.177*t}
    if(gull){z-=.29*(1-t);chord+=.108-.287*t+.21*tip}
    if(serial===37){z-=.237-.085*t;chord*=.995-.061*t}
    if(serial===38){z=-2.024+.867*t+.249*tip;chord=2.839-1.603*t-.37*tip}
    if(serial===39){z=-1.965+.869*t+.525*smooth(.835,1,t);chord=2.675-1.262*t-1.147*smooth(.856,1,t)}
    if(serial===40){z=-1.565+.631*t+.304*tip;chord=2.13-1.11*t-.704*tip}
    if(serial===41){z=-1.973+.607*t+.442*tip;chord=2.616-1.257*t-.83*tip}
    if(serial===42){z=-1.961+.938*t+.416*tip;chord=2.871-1.537*t-1.018*tip}
    if(spit){
     let ellipse=Math.sqrt(1-.9995*t*t);
     chord=(2.486-.106*t)*ellipse+.093*(1-smooth(.72,1,t));
     z=-.682+.241*t*t-.412*chord
    }
    if(hurricane){let u=smooth(.891,1,t);z=-1.981+1.117*Math.max(0,t-.27)+.237*u;chord=2.743-2.127*Math.max(0,t-.268)-.756*u}
    if(gull){let u=Math.max(0,t-.285);z=-2.013+.438*t+.814*u+.287*tip;chord=2.761-.579*t-1.527*u-.705*tip}
    let y=gull?-.188-2.566*Math.min(.285,t)+1.395*Math.max(0,t-.285):extra?-.165+.006*t:-.356+(spit?.564:.48)*Math.max(0,t-.117);
    return [t*x,y,z,z+chord,(extra?.119:spit?.124:gull?.161:hurricane?.184:.158)*(1-.673*t-.273*tip)]
   });
   function band(i,j,k){
    if(extra)return i>=22?K:i===21||i>=14&&i<=17&&j<6?W:i>1&&i<21&&j===10?0x25202e:base;
    if(serial===39&&j<=3&&i<13)return 0xffb832;
    if(serial===42&&(i===10||i===12||i===14))return 0xf0ebdc;
    if(i===24)return stripe;
    if(j<=3&&spit&&i>11)return 0xf9b937;
    if((serial===16||spit)&&i>6&&i<12)return i%2?W:extra?K:0x202635;
    if(j===9||i%6===0&&j===10)return C(base).multiplyScalar(.62);
    if(!extra&&k<0)return gull?0x526e87:0xa8b4bc;
    if(spit||hurricane)return base;
    return null
   }

   foil(s,rows.slice(0,7),base,{band,motion:extra?'aileron':'flap'});foil(s,rows.slice(6),base,{motion:'aileron',band:(i,j,k)=>band(i+6,j,k)});
   if(!extra){
    const cx=gull?.644:spit?.584:.647;
    hull([[-1.496,.072,-.151,-.257],[-.897,.257,-.098,-.517],[.203,.249,-.125,-.465],[.931,.154,-.231,-.364],[1.61,.019,-.282,-.307]],base,.865,s*cx*.627);
    if(radial){
     for(let i=1;i<14;i++){
      let t=i*PI/14,r=loft7[1];
      let q=PI/14,at=(t,k)=>[s*r*Math.sin(t)*(1+k*.054),r*Math.cos(t)*(1+k*.054),l*(-.677+k*.097)];
      b.quad(i%2?base:C(base).multiplyScalar(.825),at(t,0),at(t+q,0),at(t+q*.966,1),at(t,1));
      line(0x263341,at(t,0),at(t,1),.009)
     }
    }
   }
   let e=({2:1.251,16:1.81,19:1.667,35:1.687,36:1.998,37:1.944,38:1.992,39:1.78,40:1.619,41:1.728,42:1.841})[serial];
   foil(s,extra?[[.02,.164,.542*l,.935*l,.069],[1.091,.177,.713*l,.934*l,.043],[1.243,.182,.744*l,.92*l,.029],[1.276,.184,.76*l,.89*l,.014]]:[[0,.15,.551*l,.94*l,.092],[e*.624,.174,.648*l,.955*l,.059],[e*.906,.188,.752*l,.929*l,.038],[e,.195,.823*l,.887*l,.012]],base,{motion:'elevator',tip:stripe});
   let wx=s*(spit?.93:extra?.945:gull?1.59:hurricane?1.276:serial===40?1.384:serial===16?1.777:1.692);
   wheel(wx,wz,rr,[wx*(extra?.242:spit?1.207:.79),extra?-.236:-.207,wz+.316],extra?F:0);
   if(extra)foil(s,[[.191,-.303,wz+.011,wz+.49,.051],[.936,-.924,wz-.102,wz+.128,.033]],F,{fin:true,target:w});
   else w.box(S,wx+s*.154,axle+.378,wz+.113,.048,.774,.352,.36,0,s*(spit?-.226:.319))
  }
  let tail=spit||hurricane?[[0,.537,.983],[.234,.632,.999],[.506,.706,.991],[.72,.754,.975],[.881,.794,.945],[.966,.822,.916],[1,.847,.885]]:gull||radial?[[0,.493,.969],[.212,.576,.997],[.527,.692,.998],[.737,.745,.979],[.912,.788,.931],[1,.83,.898]]:[[0,.452,.993],[.414,.704,.988],[.862,.798,.978],[.954,.821,.961],[1,.86,.922]];
  const emp={
   2:[1.114,.503,.742,.908,.99,.039],16:[1.612,.375,.748,.929,.988,.037],19:[1.316,.547,.839,.874,.989,.14],35:[1.356,.469,.809,.924,.993,.07],36:[1.737,.568,.812,.86,.992,.142],37:[1.747,.382,.764,.924,1,.081],38:[1.789,.435,.714,.891,.992,.115],39:[1.476,.469,.768,.843,1,.134],40:[1.344,.579,.772,.929,.984,.065],41:[1.524,.564,.789,.907,1,.148],42:[1.731,.447,.791,.924,.998,.071]
  }[serial];
  let [height,lead,topL,topR,back,round]=emp;
  const tips72={
   2:[[0,.5,.994],[.119,.608,.986],[.318,.669,.967],[.935,.739,.916],[.988,.75,.906],[1,.767,.891]],
   16:[[0,.394,.97],[.149,.525,.979],[.29,.668,.988],[.711,.733,.938],[.933,.765,.904],[.984,.776,.883],[1,.794,.859]],
   19:[[0,.59,.946],[.189,.647,.993],[.344,.69,.999],[.619,.729,.985],[.861,.787,.944],[.964,.821,.912],[1,.856,.875]],
   35:[[0,.514,.956],[.233,.661,.991],[.744,.743,.982],[.904,.773,.953],[.993,.807,.899],[1,.824,.879]],
   36:[[0,.515,.974],[.233,.677,.997],[.657,.741,.991],[.802,.766,.964],[.911,.801,.935],[.981,.831,.879],[1,.845,.86]],
   37:[[0,.432,.941],[.126,.626,.987],[.651,.739,.967],[.873,.763,.94],[.97,.802,.894],[1,.838,.864]],
   38:[[0,.548,.99],[.218,.631,.992],[.532,.704,.997],[.922,.771,.987],[.986,.786,.951],[1,.809,.921]],
   39:[[0,.409,.972],[.231,.573,.991],[.527,.683,.995],[.845,.76,.964],[.959,.795,.932],[1,.839,.887]],
   40:[[0,.567,.986],[.25,.659,.997],[.87,.748,.977],[.983,.786,.943],[1,.809,.901]],
   41:[[0,.477,.961],[.218,.673,.998],[.593,.717,.989],[.807,.762,.95],[.947,.798,.922],[1,.829,.859]],
   42:[[0,.413,.981],[.224,.576,.99],[.751,.721,.988],[.931,.775,.97],[1,.813,.911]]
  };
  tail=fairing(tips72[serial],3);
  foil(1,tail.map(([q,a,h])=>[0,.109+q*height,a*l,h*l,.089-q*.065]),extra?F:stripe,{fin:true,band:(i,j)=>i===2&&extra?W:spit&&j===10?base:i>=17&&serial===37?W:null});
  let ty=(l*.847*Math.sin(rake)+.102-stance)/Math.cos(rake);
  join(w,D,[0,.146,l*.768],[0,ty,l*.847],.04);w.add(tireGeo,K,0,ty,l*.847,.102,.102,.125,0,PI/2);w.tube(S,0,ty,l*.847,.049,.092,.049,0,0,PI/2)
 }

 }
 const gear=w.mesh(satin);gear.name='gear';group.add(b.mesh(satin),lit.mesh(glow),gear);group.userData.gearH=stance;
 for(let m of group.children){m.castShadow=true;m.receiveShadow=true}return group
}

const workshop={};
function customSurface(group,p){
 const entries=workshop[p.id];if(!entries)return;
 const body=new Batch(),bounds=new T.Box3();
 for(let [colour,data] of entries){
  const a=new Float32Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer),g=new T.BufferGeometry();
  for(let i=0;i<a.length;i+=3){let y=a[i+1];a[i+1]=a[i+2];a[i+2]=-y;bounds.expandByPoint(V().fromArray(a,i))}
  g.setAttribute('position',new T.BufferAttribute(a,3));g.computeVertexNormals();body.add(g,colour)
 }
 let span=bounds.getSize(V());if(!span.x||!span.z)return;
 const m=body.mesh(satin),centre=bounds.getCenter(V());
 m.geometry.translate(-centre.x,-centre.y+span.y*.14,-centre.z);
 m.geometry.scale(p.B/span.x,p.B/span.x,p.L/span.z);m.castShadow=m.receiveShadow=true;
 group.remove(...group.children.filter(m=>m.name!=='gear'));group.add(m)
}

function smoothSkin(obj){
 for(let m of obj.children){
  if(!m.geometry||m.name==='gear'||m.name==='prop'||m.material!==satin&&m.material.name!=='Skin')continue;
  const g=m.geometry,{position:v,normal:n}=g.attributes;
  let bins=new Map();
  for(let i=0;i<v.count;i++){
   let key=Math.round(v.getX(i)*1000)+'/'+Math.round(v.getY(i)*1000)+'/'+Math.round(v.getZ(i)*1000),a=bins.get(key);
   if(a)a.push(i);else bins.set(key,[i])
  }
  let src=n.clone();
  for(let list of bins.values())if(list.length>1&&list.length<36)for(let i of list){
   let orig=V().fromBufferAttribute(src,i),avg=orig.clone();
   for(let k of list)if(k!==i){let v=V().fromBufferAttribute(src,k);if(v.dot(orig)>.77)avg.add(v)}
   avg.normalize();n.setXYZ(i,avg.x,avg.y,avg.z)
  }
 }
}
function burn7(){
 if(!reheat7(P))return message('No afterburner fitted');
 st.boost=!st.boost;message(st.boost?'Reheat armed · advance power above 83%':'Reheat off')
}
function action7(){
 if(st.tug7||P.id!==34&&P.id!==46||st.ground&&others.size&&[...others.values()].some(o=>o.kind===55&&o.ground&&o.pos.distanceTo(plane.position)<160)){
  if(connection?.readyState!==1||!self)return message('Join Public sky for aerotow');
  if(!st.tug7&&(!st.ground||st.speed>1.5||fight))return message('Park in peaceful mode for tow');
  connection.send(Uint8Array.of(7));return
 }
 st.specialOn=!st.specialOn;
 message(P.id===34?(st.specialOn?'Droop nose · 12.5°':'Nose rising'):(st.specialOn?'Wings sweeping aft':'Wings extending'))
}
function attach7(obj,p){
 if(!reheat7(p)&&p.id!==51)return;
 const exits=obj.userData.exits9||[];
 // Integrate emission through a filled volume so looking straight into the
 // nozzle shows a hot centre. The mesh is only the integration boundary.
 const geo=new T.BoxGeometry(3.4,3.4,1);geo.translate(0,0,.5);
 const mat=new T.ShaderMaterial({uniforms:{clock:uni.clock,flatJet:{value:p.id===18?1:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`varying vec3 entry;varying vec3 localEye;
 void main(){
  entry=position;localEye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`varying vec3 entry;varying vec3 localEye;uniform float clock,flatJet;
 void main(){
  vec3 ray=normalize(entry-localEye);
  vec3 bound=vec3(1.7,1.7,.5);
  vec3 endp=(mix(-bound,bound,step(vec3(0.),ray))+vec3(0.,0.,.5)-entry)/(ray+vec3(.000001));
  float ds=max(0.,min(min(endp.x,endp.y),endp.z))/22.;
  vec3 energy=vec3(0.);
  float shift=clock*29.;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  for(int i=0;i<22;i++){
   vec3 p=entry+ray*((float(i)+.19+.62*jitter)*ds);
   float t=clamp(p.z,0.,1.);
   vec2 q=p.xy+t*t*.113*vec2(sin(t*31.-shift),cos(shift*.811-t*24.));
   float turbulence=sin(9.*q.x+23.*t-shift*.76)*sin(13.*q.y-39.*t+shift);
   float rad=mix(length(q),sqrt(sqrt(dot(q*q,q*q))),flatJet*(1.-smoothstep(.02,.49,t)));
   float cycle=fract(4.28*t+.728*t*t+.382);
   float pinch=abs(2.*cycle-1.);
   float dia=1.-pinch;
   float width=.976-.558*t+.065*pinch+t*.145*turbulence;
   float f=rad/max(.17,width);
   float haze=exp(-2.21*f*f);
   float cone=1.-smoothstep(.461,1.068,f);
   float diamond=pow(max(0.,dia-f*1.4),1.3);
   float hot=exp(-14.*t);
   float fade=pow(1.-t,1.12)*(1.-smoothstep(.74,1.,t));
   vec3 plume=mix(vec3(.039,.146,.89),vec3(.614,.204,.026),smoothstep(.046,.59,t));
   vec3 light9=plume*(cone*.82+haze*.64)+vec3(.824,.346,.077)*cone*(.36+hot*1.36)
    +vec3(.955,.727,.569)*diamond*2.02+vec3(1.,.41,.097)*hot*(.49*cone+.57*haze);
   energy+=light9*fade*ds*(.925+.17*turbulence);
  }
  gl_FragColor=vec4(1.-exp(-energy*vec3(1.43,1.23,.93)),1.);
 }`});
 for(let [x,y,z,rx,ry] of exits){
  const m=new T.Mesh(geo,mat);m.name='burn7';m.visible=false;m.userData={rx,ry};m.position.set(x,y,z-Math.min(rx,ry)*.34);obj.add(m)
 }
}

function animate7(obj,p,u,heat){
 for(let m of obj.children){
  if(m.name==='sweep')m.rotation.y=-m.userData.side*u*.778;
  if(m.name==='visor')m.rotation.x=-u*.218;
  if(m.name==='burn7'){
   m.visible=heat>.041&&!(obj===plane&&flight&&st?.tail);let {rx,ry}=m.userData;
   let length=Math.sqrt(rx*ry)*(p.id===51?14:p.id===34?7.1:p.id===18?12:9.84);
   m.scale.set(rx,ry,length*heat*(1+.027*Math.sin(clock*113+m.position.x*9)+.018*Math.sin(clock*87)))
  }
 }
}

function model(id){
 if(planes.has(id)){
  const entry=planes.get(id);planes.delete(id);planes.set(id,entry);return entry.clone()
 }
 if(planes.size>8){
  const busy=new Set([selection,...[...others.values()].map(o=>o.kind)]);
  for(const [k,entry] of planes){
   if(planes.size<9)break;if(busy.has(k))continue;
   for(const m of entry.children){
    if(m.name==='prop')rotors61.get(m.geometry)?.[1].dispose();m.geometry?.dispose();
    if(m.material&&![satin,matte,glow].includes(m.material)){m.material.map?.dispose();m.material.dispose()}
   }
   planes.delete(k)
  }
 }
 const template=makeModel(id),p=fleet[id];
 customSurface(template,p);smoothSkin(template);finish61(template,p);
 if(p.id===21)template.scale.y=1.06;
 if(p.id===13)template.scale.y=1.012;
 if(p.id===10)template.scale.y=.984;
 if(p.id===47)template.scale.y=.929;
 if(p.id===48)template.scale.y=.91;
 template.userData.gearH*=template.scale.y;
 // Use one physical metre per scene unit, including winglets and spinner.
 const bounds=new T.Box3().setFromObject(template,true).getSize(V());
 template.scale.set(p.B/bounds.x,template.scale.y,p.L/bounds.z);
 const gear7=template.getObjectByName('gear').geometry.attributes.position;
 function floor7(ang){
  let f=Infinity,a=Infinity;
  for(let i=0;i<gear7.count;i++){
   let z=gear7.getZ(i)*template.scale.z,y=gear7.getY(i)*template.scale.y*Math.cos(ang)-z*Math.sin(ang);
   if(z>p.L*.21)a=Math.min(a,y);else f=Math.min(f,y)
  }
  return [f,a]
 }
 if(template.userData.rake){
  let lo=0,hi=.49;for(let k=0;k<14;k++){let t=(lo+hi)*.5,[f,a]=floor7(t);if(a>f)lo=t;else hi=t}
  template.userData.rake=(lo+hi)*.5
 }
 template.userData.gearH=-Math.min(...floor7(template.userData.rake||0));
 attach7(template,p);planes.set(id,template);return template.clone()
}
function makeModel(id){
 if(id>=50||[2,4,7].includes(fleet[id].base)||fleet[id].base>=10)return showcase(fleet[id]);
 const p=fleet[id],{L,B,n,paint:A,trim:D,type:t,jet}=p,l=L/2,b=B/2,delta=t==='delta',rear=t==='rear',heavy=t==='heavy',high=t==='high',sport=t==='sport',bi=t==='bi',single=n===1,gl=t==='glide',classic=t==='classic';
 const [beam,root,chord,tip,backsweep,dihedral,fin,track,stance]=dimensions[id],r=L*beam,gearH=r*stance;
 const W=0xe7edf1,N=0x132c43,G=0x365e75,S=0xc7d3dd,M=0x8999a7,K=0x121a23,skin=sport||bi?A:classic?0xcbd0d6:id===13?0x788475:W;
 const group=new T.Group(),body=new Batch(),wheels=new Batch(),lights=new Batch(),fans=[];
 loft(p,r,l,group);
 const baseZ=root*l,ch=chord*l,back=backsweep*l,wingY=high?(single?(id===22?1.062:1.231):id===29?.942:id===8?.911:.854)*r:bi?-.62*r:sport?-.105*r:gl?.27*r:-.574*r;
 const planHeight73=i=>({0:11.76,3:19.38,9:17.01,24:12.51,25:11.76,26:18.52,27:24.09,28:13.56,30:10.57})[i]-gearH||undefined;
 const tTail=rear||gl||p.base===8||id===23,top=planHeight73(id)??fin*l;
 // Each row sets span, leading edge, trailing edge, height and thickness profile.
 const stationSet73={
 3:[[0,18.12,35.82,-1.98,14.3],[3.25,21.04,35.82,-1.966,13.515],[5.1,22.82,36.5,-1.841,11.75],[10.4,27.71,38.312,-1.531,8.409],[11.68,28.92,38.657,-1.414,7.993],[13.12,30.272,38.897,-1.271,7.382],[16.6,33.402,40.80,-.916,6.259],[20.1,36.51,42.71,-.557,5.25],[23.69,39.77,44.7,-.172,4.349],[26.52,42.24,46.288,.142,3.654],[29.21,44.573,47.734,.382,2.783],[30.7,45.835,48.53,.554,2.39],[31.48,46.51,48.86,.636,1.977]]
 };
 // Straight centre boxes, inboard trailing edge breaks, tip rake and vertical flex.
 // The A321 keeps the A320 half-wing and translates it with the forward plug.
 const narrow73=[[0,11.42,19.86,-1.252,7.08],[1.98,12.54,19.862,-1.212,6.178],[3.28,13.29,20.055,-1.098,5.63],[5.75,14.684,20.424,-.848,4.52],[6.29,14.99,20.51,-.791,4.254],[7.21,15.51,20.626,-.698,3.937],[8.32,16.139,20.93,-.584,3.592],[10.31,17.265,21.49,-.386,2.984],[12.57,18.55,22.112,-.151,2.491],[14.51,19.636,22.673,.04,2.174],[16.01,20.505,23.103,.224,1.733],[16.69,20.898,23.305,.302,1.603],[16.97,21.086,23.37,.349,1.453]];
 stationSet73[0]=narrow73;
 stationSet73[25]=narrow73.map(([x,a,d,y,h])=>[x,a+4.27,d+4.27,y,h]);
 // Half-span stations and approximate sections for each independent planform.
 Object.assign(stationSet73,{
 9:[[0,17.49,33.44,-1.749,13.74],[2.89,19.628,33.44,-1.658,12.874],[4.9,21.07,33.512,-1.518,11.03],[7.1,22.714,33.589,-1.347,9.57],[9.91,24.84,33.68,-1.109,7.81],[11.64,26.066,33.99,-.979,6.963],[14.27,28.015,35.011,-.716,5.712],[18.21,30.933,36.658,-.245,4.512],[21.82,33.616,38.11,.27,3.34],[24.65,35.722,39.28,.827,2.581],[27.62,37.97,40.69,1.53,1.853],[28.32,38.674,41.16,1.772,1.581],[29.33,40.195,42.147,2.102,1.194],[29.921,41.858,42.978,2.387,.68],[30.05,42.963,43.36,2.481,.28]],
 24:[[0,12.65,22.25,-1.256,8.01],[1.88,13.691,22.25,-1.268,7.87],[3.73,14.733,22.413,-1.138,6.25],[5.76,15.876,22.544,-.903,5.273],[7.24,16.717,22.645,-.752,4.514],[8.81,17.61,22.773,-.58,3.85],[10.309,18.453,23.171,-.421,3.409],[12.37,19.619,23.79,-.197,2.896],[14.701,20.929,24.494,.006,2.543],[15.79,21.542,24.819,.119,2.21],[16.53,21.982,25.04,.225,1.875],[16.94,22.265,25.17,.371,1.749]],
 26:[[0,23.77,40.63,-1.994,15.92],[3.1,26.21,40.63,-1.86,13.14],[5.46,28.038,40.616,-1.711,10.898],[8.1,30.135,40.62,-1.369,8.895],[9.65,31.35,40.68,-1.206,7.487],[11.81,33.06,41.526,-.99,6.677],[15.57,36.021,43.046,-.612,5.549],[19.211,38.91,44.553,-.164,4.231],[22.661,41.603,45.99,.296,3.163],[26.09,44.306,47.455,.771,2.235],[29.5,46.989,48.807,1.264,1.572],[30.98,48.702,49.798,1.507,.802],[32.4,50.732,51.076,1.826,.257]],
 27:[[0,19.615,40.295,-2.129,20.14],[3.6,22.287,40.12,-2.088,16.308],[6.274,24.27,40.483,-1.839,14.745],[9,26.29,40.84,-1.562,12.273],[11.91,28.461,41.279,-1.23,10.788],[14.983,30.73,41.707,-.864,9.245],[17.41,32.521,42.262,-.59,7.97],[21.21,35.34,43.837,-.2,6.688],[25.8,38.77,45.741,.3,5.006],[29.77,41.655,47.328,.836,4.16],[33.74,44.714,49.004,1.506,3.252],[36.2,46.52,50.03,2.105,2.676],[38.3,48.082,50.92,2.674,2.11],[39.78,49.286,51.61,3.191,1.643]],
 28:[[0,14.157,25.721,-1.283,10.11],[1.88,15.247,25.721,-1.164,8.719],[3.75,16.34,25.899,-1.005,7.355],[5.29,17.23,26.031,-.869,6.338],[7.05,18.25,26.194,-.721,5.364],[8.12,18.874,26.38,-.603,4.911],[10.2,20.066,26.841,-.372,4.206],[12.95,21.671,27.493,-.121,3.467],[15.56,23.167,28.093,.158,2.744],[17.63,24.368,28.584,.372,2.313],[18.66,24.97,28.821,.495,2.102],[19.025,25.247,28.78,.543,1.94]],
 30:[[0,12.444,19.239,-1.158,5.611],[1.53,13.24,19.239,-1.061,5.237],[3.32,14.165,19.456,-.887,4.481],[4.89,14.975,19.66,-.734,3.839],[6.05,15.572,19.847,-.621,3.343],[7.84,16.495,20.25,-.446,2.843],[9.17,17.175,20.587,-.299,2.417],[10.796,18.021,20.99,-.127,2.11],[12.44,18.882,21.36,.053,1.781],[13.28,19.316,21.543,.135,1.51],[13.76,19.556,21.674,.199,1.367]]
 });
 // A moderate loaded shape on the Dreamliner, straighter on the twin aisle 777.
 if(id===9||id===26||id===27){
  for(const row of stationSet73[id]){
   const t=row[0]/b;
   if(id===9){
    row[3]-=.4*t**3;
    row[1]+=.57*smooth(.677,1,t)-.454*(1-t);
    row[2]+=.549*smooth(.729,1,t)-.556*smooth(.422,.732,t)*(1-smooth(.74,.98,t))
   }else if(id===26){
    row[3]+=.987*t**3;row[1]+=.584*t**1.996;row[2]+=.49*t**3
   }else{
    row[3]+=.72*t**2;row[1]-=.833*(1-t)**2;row[2]-=.477*t*(1-t)
   }
  }
 }
 const raw73=stationSet73[id],planSpan73=raw73?.at(-1)[0]||b;
 const plan73=raw73?.map(([x,le,te,h,w])=>[x/planSpan73,le-l,te-l,h,w,(te-le)*(.031-.047*x/planSpan73)]);
 const engines73=({0:[[5.75,11.59,-1.935,1.029]],25:[[5.79,15.61,-1.94,1.227]],9:[[9.91,20.06,-3.076,1.812]],24:[[5.76,12.792,-2.038,1.054]],26:[[9.65,26.16,-3.362,1.854]],27:[[11.91,23.2,-3.691,1.83],[25.8,34.1,-2.373,1.83]],28:[[7.05,14.893,-2.267,1.265]],30:[[4.89,12.227,-1.74,.893]],3:[[11.68,22.84,-3.062,1.428],[21,31.46,-2.272,1.428]]})[id];
 function section73(t){
  let i=1;while(i<plan73.length-1&&plan73[i][0]<t)i++;
  let a=plan73[i-1],b=plan73[i];
  return a.slice(1).map((n,j)=>mix(n,b[j+1],(t-a[0])/(b[0]-a[0])))
 }

 const rise=u=>plan73?section73(u)[2]-wingY:b*dihedral*(.58*u+.42*u*u);
 function pod(x,y,z,radius,stations){
  // Continuous nacelle cross sections with rounded lip and recessed duct.
  const steps=48;
  function at(i,j){let [len,width]=stations[i],a=TAU*j/steps;
    const flute=id===9&&i>=14&&i<=16?.203*(.5+.5*Math.cos(16*a)):0;
    let bot=width*Math.sin(a);
    if(id===24)bot=Math.max(-.836,bot);
    return [x+radius*width*Math.cos(a),y+radius*bot,z+radius*(len+flute)*(id===3?1.256:rear?(id===5?1.798:id===31?1.482:1.782):id===28?1.193:id===9?1.132:id===26?1.12:1)]}
  for(let i=1;i<stations.length;i++)for(let j=0;j<steps;j++){
   body.quad(stations[i][2],at(i-1,j),at(i-1,j+1),at(i,j+1),at(i,j));
   let z1=clamp((stations[i-1][0]+1.45)*.314,0,1),z2=clamp((stations[i][0]+1.45)*.314,0,1);
   if(z1<z2)skinUV(body,p,[[z1,j/steps],[z1,(j+1)/steps],[z2,(j+1)/steps],[z2,j/steps]],2);
   for(let k=0;k<4;k++){
    let m=k<2?i-1:i,a=TAU*(j+(k===1||k===2?1:0))/steps,u=stations[Math.max(0,m-1)],v=stations[Math.min(stations.length-1,m+1)];
    const norm=V((v[0]-u[0])*Math.cos(a),(v[0]-u[0])*Math.sin(a),u[1]-v[1]).normalize();
    body.n.splice(body.n.length-12+k*3,3,norm.x,norm.y,norm.z)
   }
  }
 }
  const point=(sg,u,ch,ht,base)=>[sg*u,ht,base+ch];
 function foil(s,y,start,span,root,tip,sweep,rise,col,winglet=false){
 let edges=[[0,.011],[.006,.036],[.025,.059],[.065,.083],[.12,.103],[.21,.119],[.29,.121],[.45,.109],[.68,.068],[1,0],[.68,-.012],[.38,-.025],[.15,-.023],[.055,-.017],[.013,-.006],[0,.011]];
 const hingeIndex=8;
 for(let [a,b0] of span===b&&plan73?plan73.slice(1).map((a,i)=>[plan73[i][0],a[0]]):[[0,.08],[.08,.16],[.16,.33],[.33,.47],[.47,.64],[.64,.84],[.84,.9],[.9,.94],[.94,.976],[.976,1]]){
 function pt(u,k){
   let [x,h]=edges[k],main=span===b;
   if(main&&plan73){
    const [le,te,ref,th,tw]=section73(u);
    let dz=te-le,camber=.009*dz*Math.sin(PI*x)*(1-u);
    return [s*planSpan73*u,ref+(h-.048)*th+camber+tw*(.31-x),le+dz*x]
   }
   if(!main&&plan73&&id!==3){
    const [hspan,leading,trailing,rake,tipChord,rise,level]=({
     0:[6.226,29.85,35.433,5.55,1.674,1.19,.741],25:[6.226,36.79,42.373,5.55,1.674,1.19,.741],
     9:[9.91,49.2,57.32,10.039,2.012,1.706,1.21],
     24:[7.132,31.416,37.579,6.257,1.533,.768,.812],
     26:[10.733,59.412,69.318,11.257,2.74,1.183,1.242],
     27:[15.277,54.391,66.39,13.182,4.883,2.01,1.567],
     28:[7.502,37.349,44.876,7.472,1.865,1.046,.789],
     30:[6.061,28.098,33.924,5.948,1.768,1.112,.901]
    })[id];
    const le=leading+u*rake,te=mix(trailing,leading+rake+tipChord,u);
    return [s*hspan*u,level+rise*u+(h-.048)*(te-le)*.737,mix(le,te,x)-l]
   }
   if(!main&&id===3){
    let le=58.34+8.91*u,te=64.29+5.58*u;
    return [s*11.085*u,1.747+1.047*u+(h-.048)*(te-le)*.815,mix(le,te,x)-l];
   }
   let f=p.base===1&&main&&id!==23?Math.max(0,(u-.47)/.53):u;
   if(main&&(id===1||id===20||id===22||id===23)){
    let [a,d,k,ts,off,dx,dy]=({1:[-1.802,-.147,.47,1.112,.462,.098,.044],20:[-1.499,-.028,.479,.997,.331,.127,.055],22:[-2.542,.122,.527,1.574,.853,.218,.119],23:[-1.833,1.215,.264,.896,1.369,.077,.132]})[id];
    let out=clamp((u-k)/(1-k),0,1),round=smooth(id===23?.953:.905,1,u);
    let le=a+off*out+round*dx,te=d+(a+off+ts-d)*out-round*dy;
    return [s*u*span,y+rise*u+(te-le)*(h*.865-.039+.008*Math.sin(PI*x)),mix(le,te,x)]
   }
   let chord=mix(root,tip,f),bend=0;
   if(main&&id===20){chord-=.012*l*smooth(.763,1,u);bend=.038*l*smooth(.85,1,u)}
   if(main&&id===22){chord+=.031*l*(1-smooth(.474,1,u));bend=.019*l*smooth(.881,1,u)}
   if(main&&id===23){bend=.016*l*smooth(.785,1,u)}
   if(main&&jet&&!delta){
    let knee=id===3?.33:id===27?.305:id===24?.34:rear?.219:.358;
    chord-=root*(rear?.101:id===9?.13:heavy?.139:.158)*Math.min(u/knee,(1-u)/(1-knee));
    if(id===9||id===26){bend=l*(id===9?.083:.052)*smooth(.81,1,u);chord-=bend*.379}
   }
   if(main&&delta){
    const ys=[[0,-.649,.73],[.049,-.597,.726],[.09,-.497,.719],[.15,-.283,.711],[.23,-.108,.704],[.35,.049,.69],[.51,.205,.68],[.71,.374,.669],[.85,.477,.663],[.94,.55,.659],[.98,.597,.658],[1,.641,.657]];
    let i=1;while(i<ys.length-1&&ys[i][0]<u)i++;let j=ys[i-1],k0=ys[i];const [,leading,trailing]=j.map((a,k)=>mix(a,k0[k],(u-j[0])/(k0[0]-j[0])));
    bend=l*leading-start-sweep*u;chord=l*(trailing-leading)
   }
   if(main&&(id===8||id===29||id===6)){
    const knee=id===8?.315:id===29?.339:.638,t=Math.max(0,(u-knee)/(1-knee));
    chord=mix(root,tip,t)+(id===6?.006:id===8?.022:.027)*l*(1-t)*smooth(0,knee,u);
    bend=(id===29?.014:id===8?.011:.021)*l*t+sweep*(t-u)+.06*l*smooth(.901,1,u);chord-=.06*l*smooth(.901,1,u)
   }
   if(main&&rear){
    let t=smooth(.08,.481,u);
    let change=(id===5?.085:id===31?.096:.078)*l*(1-u);
    bend=-change*(1-t);chord+=change*(1-t)-.028*l*(1-u)*t
   }
   if(main&&classic){
    const t=clamp((u-.293)/.707,0,1);
    bend=l*(.336*t-.382*u+.079*smooth(.892,1,u));
    chord=l*(.464-.246*t-.196*smooth(.871,1,u));bend+=l*.065*smooth(.84,1,u)
   }
   let h0=main&&delta?span*(.018*Math.sin(PI*u)-.032*u*u):rise*(.716*u+.284*u*u)+(main&&id===9?span*.043*u**4:main&&id===27?span*.023*u**3:0);
   return point(s,u*span,chord*x,y+h0+(main&&delta?(h-.038)*Math.min(4.63,.244*chord)*(1-.42*u):h*chord*(main?.758:.65)),start+sweep*u+bend)
  }
 const elevator=span<b*.6&&a>=.16&&b0<=.94;let movable=elevator||span===b&&a>=.16&&b0<=.84;
 function section(mesh,u,v,j,color,pivot){
  let vs=[[u,j],[v,j],[v,j+1],[u,j+1]];
  const at=(x,k)=>V(...pt(x,k));
  mesh.quad(color,...vs.map(([x,k])=>at(x,k).sub(pivot).toArray()));
  skinUV(mesh,p,vs.map(([x,k])=>[x,edges[k][0]]));
  for(let [i,[x,k]] of vs.entries()){
   const along=at(v,k).sub(at(u,k));
   let i0=k===0?edges.length-2:k-1,i1=k===edges.length-1?1:k+1;
   if(k===9){i0=j===8?8:9;i1=j===8?9:10}
   let n=along.cross(at(x,i1).sub(at(x,i0))).normalize();
   mesh.n.splice(mesh.n.length-12+i*3,3,n.x,n.y,n.z)
  }
 }
 for(let j=0;j<edges.length-1;j++)if(!movable||j!==8&&j!==9)section(body,a,b0,j,a>=.976?A:a>=.94&&single?D:j<=1?M:j===8?S:jet?0xcbd4da:col,V());
 if(movable){
  const pivot=V(...pt(a,hingeIndex)),hinge=V(...pt(b0,hingeIndex)).sub(pivot).normalize(),part=new Batch();
  for(let j of [8,9])section(part,a+.0004,b0-.0004,j,sport||bi||gl?skin:j===8?0xd2dde1:0x939ea7,pivot);
  part.quad(0x566573,...[[a,8],[b0,8],[b0,10],[a,10]].map(([x,j])=>V(...pt(x,j)).sub(pivot).toArray()));
  let obj=part.mesh(satin);obj.position.copy(pivot);obj.name=elevator?'elevator':a>=.64?'aileron':'flap';obj.userData={s,axis:hinge.toArray()};group.add(obj)
 }
  if(b0===1){for(let i=1;i<edges.length-2;i++)body.quad(A,pt(1,0),pt(1,i),pt(1,i+1),pt(1,0))}
 }
 if(winglet&&id===23){
  const v=(t,edge)=>[s*span*(1+.021*t),y+rise+.86*t,-.392+.453*t+edge*(.69-.413*t)];
  for(let i=0;i<5;i++)body.quad(i===4?D:A,v(i/5,0),v(i/5,1),v((i+1)/5,1),v((i+1)/5,0))
 }else if(winglet&&id===3){
  const top=[[31.48,.636,46.51,48.86],[31.59,.667,46.57,48.92],[31.686,.813,46.691,49.129],[32.12,1.768,48.72,50.43],[32.22,1.914,48.975,50.78]];
  for(let i=1;i<top.length;i++)for(let f of [-1,1]){
   function tipPoint73([u,y,le,te],t){return [s*(u+f*.052*Math.sin(PI*t)),y,mix(le,te,t)-l]}
   for(let j=0;j<6;j++)body.quad(i===4?D:j===0?M:0x183960,tipPoint73(top[i-1],j/6),tipPoint73(top[i],j/6),tipPoint73(top[i],(j+1)/6),tipPoint73(top[i-1],(j+1)/6))
  }
 }else if(plan73&&[0,24,25,27,30].includes(id)){
  let [a,d,y]=section73(1),w=b-planSpan73,H=id===24?2.407:id===27?1.265:id===30?1.51:2.29;
  const wingtip=(t,f)=>{
    let at=mix(a,d,f);
    if(id===27)return [s*(planSpan73+w*Math.abs(t)),y+t*H,at+Math.abs(t)*(1.049-.678*f)];
    return [s*(planSpan73+w*(.71*Math.sin(t*PI/2)+.29*t)),y+H*t**1.57,at+(d-a)*(.914-.721*f)*t**1.47]
  };
  for(let i=id===27?-6:0;i<10;i++)for(let j of [0,.092]){
    let edge=j?1:.092;
    body.quad(j?id===0?A:i>7?D:A:M,wingtip(i/10,j),wingtip(i/10,edge),wingtip((i+1)/10,edge),wingtip((i+1)/10,j))
  }
 }else if(winglet&&!plan73){
 const w=(t,edge)=>[s*span*(1+(id===3?.017:.038)*Math.sin(PI*t*.5)+.017*t),y+rise+span*(id===3?.071:id===24?.148:rear?(id===5?.063:id===31?.081:.078):id===30?.094:.127)*t**1.72,start+sweep+(id===23?.016*l:0)+tip*(edge?1+.19*t:.798*t)];
 for(let i=0;i<10;i++)body.quad(i>7?D:A,w(i/10,0),w((i+1)/10,0),w((i+1)/10,1),w(i/10,1))
 }
 }
 for(let s of [-1,1]){
  foil(s,wingY,baseZ,b,ch,tip*l,back,dihedral*b,skin,jet&&!delta&&p.base!==9&&id!==27||id===23||gl);
  const tie=(c,a,b,w)=>join(body,c,a,b,r*w);
  if(bi){
    foil(s,r*1.93,-.493*l,b*1.045,.475*l,.332*l,.092*l,.014*b,A);
    for(const u of [.29,.746])for(const k of [0,1]){
     const pos=(upper,h)=>[s*b*(u+(upper?.017:0)),upper?r*1.97:wingY+rise(u),l*((upper?-.493:root)+.078*u+.07+h*.22)];
     tie(D,pos(false,k),pos(true,k),.039);tie(N,pos(false,k),pos(true,1-k),.009);
     if(u===.29)tie(D,[s*r*.667,.52*r,(-.26+.24*k)*l],pos(true,k),.037)
    }
  }
  if(high&&L<17)for(let k of [0])tie(k?M:W,[s*r*.65,-r*(id===1||id===20?.593:.72),l*((id===1?-.141:id===20?-.127:id===22?-.118:.04)-k*.15)],[s*b*.577,wingY+rise(.577),l*(root+.12+k*.156)],k?.024:.047);
  if(!delta){
   let span=b*(tTail?.439:single?.354:id===3?.344:id===9?.334:id===27?.383:id===0?.35:classic?.338:.38);
   foil(s,tTail?top*.984:r*(classic?.35:id===6?1.364:.515),l*(tTail?(rear?.682:.643):id===6?.622:.585),span,l*(tTail?(rear?.248:.292):single?.332:id===6?.305:.344),l*(jet?.083:.135),l*(tTail?(rear?.312:.187):jet?.302:id===6?.048:.166),span*(tTail?.009:jet?.134:.042),skin);
  }
  if(id===6){
    tie(M,[s*.763*r,-.684*r,.014*l],[s*track*b,-gearH+.42*r,.091*l],.049);
    body.orb(A,s*.597*r,-.707*r,.012*l,.37*r,.268*r,.089*l)
  }
  if(delta){
   lights.orb(s===1?0x4affcd:0xff2626,s*b,wingY-b*.032,l*.637,.045,.045,.091)
  }else if([1,20,22,23].includes(id)){
   const pos=({1:-1.155,20:-.987,22:-1.54,23:-.327})[id];
   lights.orb(s===1?0x4affcd:0xff2626,s*b,wingY+rise(1),pos,.035,.042,.074);
   if(id===1||id===20){
    let end=id===1?-1.802:-1.499;
    lights.orb(0xfff9dc,s*b*.475,wingY+rise(.475)-.048,end,.086,.046,.04)
   }
  }else if(plan73){
   let [le,te,y]=section73(1);
   lights.orb(s===1?0x54ffbe:0xff2614,s*planSpan73,y+.041,le+.1*(te-le),.084,.069,.16);
   [le,te,y]=section73(.185);
   lights.orb(0xfff9df,s*planSpan73*.185,y,le,.115,.092,.088)
  }else{
  lights.orb(s===1?0x54ffbe:0xff2614,s*b,wingY+rise(1)+l*tip*.04+(id===9?b*.043:id===27?b*.023:0),baseZ+back+.17*tip*l+(id===9?.083:id===26?.052:id===23?.016:0)*l,r*.042,r*.038,r*.076);
  lights.orb(0xfff9df,s*b*.21,wingY+rise(.21)+ch*.021,baseZ+back*.21,.068*r,.052*r,.038*r);
  }

  if(!single)for(let k=0;k<n/2;k++){
    const placement=engines73?.[k],split=placement?placement[0]/planSpan73:rear?(id===31?1.862:id===32?1.862:1.878)*r/b:delta?.314+.149*k:high&&n===4?.302+.31*k:.316+.297*k;
    const x=s*(placement?placement[0]:b*split),rr=placement?placement[3]:r*(rear?(id===5?.755:id===31?.793:.788):delta?.646:id===27?.51:heavy?.421:id===26?.621:id===9?.626:id===25?.698:id===28?.708:id===30?.674:id===24?.598:jet?.647:classic?.684:id===6?.437:id===29?.467:.419);
    const yy=placement?placement[2]:rear?r*(id===5?.602:id===31?.419:.492):wingY+rise(split)+(jet?(delta?-.51:id===26?-.768:id===9?-.803:heavy?-.675:id===25?-.608:id===0?-.619:-.676):high?(id===6?-.144:id===8?-.29:-.326):.38)*r;
    const zz=placement?placement[1]-l+1.461*rr*(id===3?1.256:id===9?1.132:id===26?1.12:1):rear?(id===31?.525:id===5?.521:.534)*l:delta?.397*l:baseZ+split*back+(jet?-.057:.041)*l;
    if(delta){
     let mouth=.144+.006*k,tail=.671;
     // Rounded rectangular ramp inlet blends into a circular reheat can.
     let last;
     for(let [z,wide,depth,exp,clr] of [[mouth+.044,0,0,.41,K],[mouth+.033,.8,.59,.33,K],[mouth,.901,.682,.29,K],[mouth,.97,.736,.31,M],[mouth+.012,.998,.768,.302,S],[.32,1,.817,.338,skin],[.514,.986,.852,.408,S],[.589,.972,.891,.62,M],[tail,.925,.902,.978,0x515962]]){
      const warp=a=>Math.sign(a)*Math.abs(a)**exp;
      let ring=[];
      for(let j=0;j<=32;j++){
       let a=j*TAU/32,v=warp(Math.cos(a)),u=warp(Math.sin(a));
       ring.push([x+rr*wide*u,yy+rr*depth*v,z*l+(.19*v+.06*s*u)*rr*(1-smooth(.17,.29,z))]);
       if(j&&last)body.quad(clr,last[j-1],last[j],ring[j],ring[j-1])
      }
      last=ring
     }
     body.quad(0x313946,...[[-1,.56],[1,.56],[1,.05],[-1,.05]].map(([u,h])=>[x+.86*u*rr,yy+rr*h,mouth*l+rr*(1.01-1.31*h)]));
     (group.userData.exits9??=[]).push([x,yy,tail*l+1.16*rr,.742*rr,.742*rr]);
     pod(x,yy,tail*l,rr,[[-.31,.886],[.31,.934,0x434755],[.4,.951,M],[1.12,.85,0x303339],[1.16,.746,M],[.51,.701,K],[.51,0,K]]);
    }else if(jet){
     if(placement){
       const [le,te,ry]=section73(split),base=yy+rr*.73;
       // Sectioned strut rises from the casing into the leading edge.
       let stations=[[zz-.78*rr,yy+.983*rr,.018],[zz-.25*rr,yy+1.129*rr,.117],[le-.32*rr,ry-.079*rr,.149],[le+rr*.546,ry+.104*rr,.13],[le+rr*1.924,ry+.082*rr,.026]];
       let place=(i,k,sg)=>[x+sg*rr*stations[i][2]*(k?.7:1),k?stations[i][1]:mix(base,ry-.325*rr,smooth(1,4,i)),stations[i][0]];
       for(let i=0;i<4;i++){
        for(let f of [-1,1])body.quad(i===0?M:S,place(i,0,f),place(i,1,f),place(i+1,1,f),place(i+1,0,f));
        for(let k of [0,1])body.quad(k?S:M,place(i,k,-1),place(i,k,1),place(i+1,k,1),place(i+1,k,-1));
       }
     }else if(rear){
       const p=(u,v,h)=>[mix(s*.69*r,x,u),yy+r*(.11*(u-1)+h),zz+rr*(v+.72*(u-1))];
       for(let h of [-.056,.056])body.quad(skin,p(0,-1,h),p(1,-.71,h),p(1,.45,h),p(0,1,h));
       for(let j of [-1,1])body.quad(M,p(0,j,-.056),p(0,j,.056),p(1,j<0?-.71:.45,.056),p(1,j<0?-.71:.45,-.056))
     }
     else{
       let y=wingY+rise(split);
       for(let side of [-1,1]){
        let ring=[[.041,.75],[.056,1.018],[.479,1.229],[1.204,1.462],[2.426,1.514],[2.26,1.271],[1.08,.756]];
        for(let n=0;n<ring.length;n++){
         const at=(i,scale)=>[x+side*rr*.123*scale,yy+rr*ring[i][1],zz+rr*ring[i][0]];
         body.quad(S,at(n,1),at((n+1)%ring.length,1),at((n+1)%ring.length,0),at(n,0));
         body.quad(W,at(n,1),at((n+1)%ring.length,1),at(3,1),at(3,1))
        }
       }
     }
     const paint=rear?W:id===3?0x162f58:id===27?0xeeeae2:A;
     // Rounded inlet lip, fan casing, metal bands, two recessed contours and exhaust cone.
     pod(x,yy,zz,rr,[[-.914,.84],[-1.251,.861,0x17242d],[-1.413,.89,0x667886],[-1.461,.917,0xdde1e2],[-1.448,.952,0xedf3f8],[-1.403,.977,0xc0cdd3],[-1.323,.994,0x95a5b3],[-1.258,1.007,0xc6ced5],[-1.235,1.008,0x4f5c65],[-.916,1.033,paint],[-.594,1.041,paint],[.046,1.018,paint],[.061,1.016,0x65707b],[.695,.941,paint],[.788,.914,0x9da6ae],[.826,.91,0x525b64],[.742,.85,0x38414a],[.146,.801,K],[.142,.62,0x111926],[.697,.599,0x44474a],[1.036,.537,0x66666a],[1.327,.477,0x767579],[1.345,.476,S],[1.352,.418,0x49484c],[1.019,.394,K],[.998,.014,K]]);
     const stretch=id===3?1.256:rear?(id===5?1.798:id===31?1.482:1.782):id===28?1.193:id===9?1.132:id===26?1.12:1;
     fan9(group,x,yy,zz-1.065*rr*stretch,.846*rr,({0:36,3:38,5:24,9:18,24:24,25:18,26:22,27:24,28:22,30:24,31:22,32:20})[id]||24,id===9||id===26?.734:.369);
     // Strakes, core vent vanes, drain rail, exhaust sectors and rear flange.
     for(let j=0;j<28;j++){
      let pt=(a,h,t)=>[x+h*rr*Math.sin(TAU*(j+a)/28),yy+h*rr*Math.cos(TAU*(j+a)/28),zz+t*rr*stretch];
      body.quad(0x36404a,pt(0,.624,.18),pt(.53,.798,.17),pt(.92,.839,.598),pt(.25,.614,.581));
      body.quad(j%2?0x656771:0x55555c,pt(.02,.54,1.038),pt(.982,.54,1.038),pt(.91,.479,1.304),pt(.087,.479,1.304));
      body.quad(0xa5a6a7,pt(.05,.48,1.305),pt(.96,.48,1.305),pt(.96,.48,1.321),pt(.05,.48,1.321))
     }
     if(!rear){
      let rail=(t,h)=>[x-s*rr*h*.939,yy+rr*h*.351,zz+rr*t*stretch];
      body.quad(paint,rail(-.96,1),rail(-.457,1.264),rail(-.173,1.252),rail(-.123,1));
      join(body,0x83878b,rail(-.96,1),rail(-.457,1.264),.011*rr)
     }
     pod(x,yy,zz,rr,[[.961,.294],[1.282,.289,0x272a31],[1.7,.173,0x52545c],[1.965,.038,0x363940],[1.966,0,0x252d35]]);

    }else{
     const edge=classic?A:D;
     if(classic){
       pod(x,yy,zz,rr,[[-2.211,.008],[-2.201,.786,0x182330],[-2.383,.828,K],[-2.46,.934,S],[-2.276,1.077,A],[-1.979,1.104,S],[-1.42,1.109,skin],[-.211,1.038,skin],[.032,.997,D],[.12,.99,S],[1.97,.761,skin],[3.421,.021,skin]]);
       for(let j=0;j<12;j++)body.orb(M,x+rr*.528*Math.sin(j*PI/6),yy+rr*.528*Math.cos(j*PI/6),zz-2.245*rr,.113*rr,.148*rr,.07*rr);
       fans.push([x,yy,zz-2.552*rr,1.771,3]);continue
     }
     pod(x,yy,zz,rr,[[-1.925,.032],[-1.87,.546,K],[-1.817,.786,edge],[-1.518,.936,skin],[-.96,1,skin],[.51,.921,skin],[1.65,.703,skin],[2.46,.482,skin],[3.415,.007,skin]]);
     body.orb(K,x,yy-rr*.48,zz-1.85*rr,.42*rr,.21*rr,.09*rr);
     body.tube(0x474a4d,x+s*.75*rr,yy-rr*.474,zz+.77*rr,.153*rr,rr*1.59,.153*rr,1.41);
     fans.push([x,yy,zz-2.13*rr,id===6?1.316:id===8?1.963:id===29?2.053:Math.min(b*(n===4?.137:.165),r*1.495),classic||id===6?3:p.base===8?6:4])
    }
  }
 }
 // A separate tail marking wraps the fin without intersecting the rudder.
 let tIndex=id%5;
 let outline=classic?[[0,.472,.98],[.184,.55,.99],[.382,.63,1],[.617,.687,.996],[.826,.737,.981],[.948,.786,.939],[1,.846,.882]]:
 single&&id!==23?[[0,.485,.99],[.151,.603,.993],[.29,.679,.995],[.571,.744,.996],[.893,.803,.993],[.986,.833,.981],[1,.862,.966]]:
 tTail?[[0,.358,.974],[.158,.494,.978],[.25,.538,.975],[.54,.616,.976],[.803,.706,.987],[.95,.755,.991],[1,.778,.978]]:
 id===3?[[0,.407,.944],[.136,.476,.949],[.237,.543,.947],[.365,.575,.952],[.643,.673,.968],[.901,.758,.977],[1,.797,.971]]:
 [[0,.362,.927],[.131,.455,.937],[.228,.508,.939],[.366,.567,.946],[.66,.689,.965],[.96,.808,.982],[1,.836,.975]];
 // Root fillet, break, cap and rudder line for each vertical tail.
 const tail72={
  0:[.385,.526,.801,.934,.976],1:[.441,.628,.813,.837,.996],3:[.399,.548,.802,.926,.971],
  5:[.485,.61,.755,.819,.998],6:[.334,.489,.693,.843,.892],8:[.32,.501,.728,.795,.948],
  9:[.418,.578,.809,.954,.98],20:[.41,.581,.823,.826,.994],22:[.388,.569,.731,.901,.933],
  23:[.342,.526,.754,.795,.966],24:[.309,.525,.802,.928,.972],25:[.473,.601,.828,.94,.971],
  26:[.431,.555,.802,.93,.992],27:[.338,.475,.754,.923,.953],28:[.342,.518,.788,.89,.955],
  29:[.394,.564,.753,.809,.945],30:[.31,.512,.762,.891,.943],31:[.317,.498,.741,.755,.977],
  32:[.37,.589,.803,.826,.992],34:[.258,.491,.763,.818,.932]
 };
 if(tail72[id]){
  const [base,knee,cap,rootEnd,tipEnd]=tail72[id];
  outline=outline.map(([f,a,e])=>{
   const le=f<.19?mix(base,knee,Math.pow(f/.19,.687)):mix(knee,cap,(f-.19)/.81);
   return [f,le+(f>.98?.019:0),mix(rootEnd,tipEnd,f)-(f>.98?.011:0)]
  })
 }

 if(plan73&&id!==3){
   const [base,knee,peak,trailing,cap]=({
    0:[.403,.532,.844,.897,.987],25:[.484,.602,.86,.908,.997],9:[.391,.558,.852,.882,.969],
    24:[.278,.568,.862,.858,.995],26:[.408,.601,.852,.89,.986],27:[.27,.46,.789,.84,.963],
    28:[.346,.537,.86,.831,.994],30:[.35,.545,.844,.833,.982]
   })[id];
   outline=[[0,base,trailing],[.175,mix(base,knee,.371),trailing],[.221,mix(base,knee,.756),trailing+.002],[.272,knee,trailing+.004],[.37,mix(knee,peak,.137),mix(trailing,cap,.117)],[.961,peak-.021,cap],[.994,peak-.009,cap-.001],[1,peak,cap-.009]]
 }
 if(id===3)outline=[[1.45,51.2,65.44],[3.56,52.5,66.72],[3.79,54.27,66.92],[4.44,55.67,67.18],[5.39,56.97,67.55],[10,62.49,69.55],[13.52,66.15,70.67],[13.71,66.46,70.61]].map(([m,a,b])=>[(m-.249*r)/(top-.249*r),a/l-1,b/l-1]);
 for(let s of [-1,1]){
  function fp(i,j){
   let [f,start,end]=outline[i],width=(single?.104:.129)*r*(1-.693*f);
   return [s*width*(.04+.966*Math.sin(PI*Math.pow(j,.73))**.67),mix(.249*r,top,f),l*mix(start,end,j)]
  }
  for(let i=1;i<outline.length;i++)for(let [a,b0] of [[0,.008],[.008,.031],[.031,.073],[.073,.151],[.151,.252],[.252,.439],[.439,.594],[.594,.72],[.72,.729],[.729,.9],[.9,1]]){
   let color=a===.72?0x273446:jFin(i,a);
   body.quad(color,fp(i-1,a),fp(i,a),fp(i,b0),fp(i-1,b0));
   skinUV(body,p,[[a,1-outline[i-1][0]],[a,1-outline[i][0]],[b0,1-outline[i][0]],[b0,1-outline[i-1][0]]],1);
   if(i===outline.length-1)body.quad(A,fp(i,a),fp(i,b0),[0,top,fp(i,b0)[2]],[0,top,fp(i,a)[2]])
  }
  function jFin(i,j){
   if(j<.008)return 0x9fa8b0;
   if(single||classic)return i===4?A:i===3||i===6?D:W;
   if(!single)return 0xffffff;
   return i===6?A:id%2?A:D
  }
 }

 if(id===20)for(let s of [-1,1])join(body,D,[s*.37*r,-.134*r,-.911*l],[s*.556*r,-.199*r,-.912*l],.023);
 if(id===1||id===20)for(let s of [-1,1]){
  join(body,0x657583,[s*.361*r,-.623*r,-.82*l],[s*.483*r,-.951*r,-.732*l],.041);
  body.orb(0x102132,s*.482*r,-.941*r,-.733*l,.049,.042,.046);
  join(body,W,[s*.877*r,-.385*r,-.198*l],[s*1.099*r,-.391*r,-.198*l],.014);
  join(body,0x4c5360,[s*.926*r,.515*r,-.674*l],[s*.94*r,.454*r,-.602*l],.027);
  body.orb(W,s*.467*r,.078*r,-.915*l,.271*r,.166*r,.016*l);
  body.orb(K,s*.459*r,.082*r,-.926*l,.228*r,.122*r,.009*l);
  join(body,W,[s*r*.141,r*1.255,-.178*l],[s*r*.357,r*1.721,-.102*l],.024)
 }
 if(id===22||id===23){
  const shell=(rows,col,pow)=>{
    let prev;
    for(let [z,w,top,base] of fairing(rows,3)){
     let ring=[],f=n=>Math.sign(n)*Math.abs(n)**pow;
     for(let j=0;j<=24;j++){
      let a=TAU*j/24;
      ring.push([r*w*f(Math.sin(a)),r*mix(base,top,(1+f(Math.cos(a)))/2),z*l]);
      if(prev&&j)body.quad(col,prev[j-1],prev[j],ring[j],ring[j-1])
     }
     prev=ring
    }
  };
  if(id===22)shell([[-.495,.035,-.858,-.896],[-.353,.605,-.78,-1.161],[-.209,.71,-.822,-1.278],[.195,.68,-.824,-1.278],[.369,.533,-.666,-1.017],[.501,.038,-.533,-.59]],0x31475a,.48);
  shell([[-.924,.198,-.109,-.391],[-.901,.26,-.096,-.469],[-.803,.322,-.124,-.577],[-.68,.163,-.32,-.652]],skin,.69);
  shell([[-.925,.171,-.155,-.366],[-.928,.159,-.162,-.35],[-.929,.003,-.236,-.253]],K,.62);
  for(let a of [-1,1]){
   let z=id===23?-.716:-.662;
   join(body,0x615750,[a*.458*r,-.187*r,z*l],[a*.738*r,-.283*r,(z+.077)*l],.091*r);
   join(body,K,[a*.738*r,-.283*r,(z+.077)*l],[a*.745*r,-.286*r,(z+.081)*l],.074*r)
  }
 }
 if(single){
  const q=Math.min(b*.247,r*(gl?1.45:1.626));
  fans.push([0,bi?-.048*r:0,(gl?-1.049:bi?-.91:-.941)*l,q,id===23?5:id===22?4:gl||bi||id===10||p.base===1?2:3]);
  if(!gl&&![1,20,22,23].includes(id))for(let s of [-1,1]){
   body.orb(N,s*r*.442,-.065*r,-.87*l,.219*r,.134*r,.039*l);
   if(id!==1&&id!==20)for(let j=0;j<3;j++)body.orb(N,s*r*(.84+j*.015),-.067*r,l*(-.668+.041*j),r*.026,r*.246,.011*l)
  }
 }
 for(let [x,y,z,rr,count] of fans){
  body.orb(S,x,y,z+.058*rr,rr*.162,rr*.162,rr*.213);
  body.orb(jet?M:bi?D:A,x,y,z-.071*rr,rr*.156,rr*.156,rr*.226);
  let h=new Batch();
  for(let i=0;i<count;i++){
   let a=i*TAU/count;
   function off(u,k){return [rr*(u*Math.cos(a)-k*Math.sin(a)),rr*(u*Math.sin(a)+k*Math.cos(a)),rr*k*(.834-.654*u)]}
   const blade=[[.097,.026,0],[.46,.076,.017],[.812,.062,.064],[.91,.045,.091],[.945,.041,.105],[.99,.032,.13],[1,.009,.15]];
   for(let j=1;j<blade.length;j++){
    let [u,w,c]=blade[j-1],[v,q,m]=blade[j];
    const twist=id===8||id===29||id===23?.95:id===22?.7:id===1||id===20?.129:.304;
    const chord=count>=5?.822:count===2?.69:id===33?1.133:.915;
    c*=twist;m*=twist;w*=chord;q*=chord;
    const color=j===4?W:j>=5?0xffbd32:K;
    const p0=off(u,c-w),p1=off(u,c+w),p2=off(v,m+q),p3=off(v,m-q);
    h.quad(color,p0,p1,p2,p3);
    for(let [a,b] of [[p0,p3],[p1,p2]])h.quad(color,a,b,[b[0],b[1],b[2]+rr*.021],[a[0],a[1],a[2]+rr*.021])
   }
  }
  let fan=h.mesh(satin);fan.position.set(x,y,z);fan.name='prop';group.add(fan)
 }
 for(let s of [-1,0,1]){
  if(classic&&!s){
   group.userData.rake=.195;
   join(wheels,M,[0,.016*r,l*.756],[0,-.334*r,l*.809],.083);wheels.add(tireGeo,K,0,-.334*r,l*.809,.213,.213,.31,0,PI/2);
   continue
  }
  let x=s*b*(id===29?.316:id===33?.316:track),z=l*(classic?-.214:s?delta?.222:rear?.169:.095:single?-.563:delta?-.465:id===3?-.806:-.71),w=id===3?(s?.619:.522):r*(s?id===6?.358:id===29?.369:id===10?.438:single?.314:heavy?.16:jet?.217:.263:single?.225:.163);
  if(plan73){
   const [front,main,half,diam,nose]=({
    0:[5.07,17.71,3.795,.565,.404],25:[5.07,21.98,3.795,.565,.404],3:[7.75,31.80,5.50,.619,.522],9:[5.39,31.41,4.9,.686,.491],
    24:[5.21,20.81,2.86,.568,.355],26:[5.49,36.71,5.49,.693,.52],27:[5.57,34.17,6.277,.682,.531],28:[5.19,23.47,3.64,.603,.413],30:[4.74,18.50,3.07,.484,.334]
   })[id];
   z=(s?main:front)-l;x=s*half;w=s?diam:nose
  }
  if(id===6){w=s?.406:.311;z=s?.745:-5.281}
  if(id===8){w=s?.431:.293;z=s?1.01:-10.288}
  if(id===29){w=s?.484:.351;z=s?.89:-12.75}
  if(id===33){w=.561;z=-2.983}
  if(id===22){w=s?.301:.225;z=s?.579:-3.912}
  if(id===23){w=s?.31:.242;z=s?.553:-4.774}
  if(id===1||id===20){
   z=s?(id===1?-.043:-.232):(id===1?-2.646:-2.234);
   w=id===1?(s?.196:.158):(s?.204:.159)
  }
  const axle=-gearH+w,leg=s?[x*(single?.41:id===8?.557:id===29||classic?1:id===6?.23:high?.469:.788),single?-.67*r:id===29||classic?wingY-.32*r:high?-.61*r:wingY+.122*r,z-.061*l]:[0,-.589*r,z+.02*l];
  const link=[x,axle,z],axles=s?(id===26?3:heavy||id===9||id===28||id===13||delta?2:1):1,dual=(jet&&!rear||L>22)&&!gl;
  join(wheels,S,leg,link,r*(s?(high?.116:.083):.061));
  join(wheels,0x64727e,[leg[0],leg[1],leg[2]+r*.456],[x,axle+r*.315,z],r*.036);
  if(!single){
   const fork=V(...leg).lerp(V(...link),.564);
   join(wheels,0x67717b,leg,fork.toArray(),w*.351);
   join(wheels,0xb9c7cf,fork.toArray(),link,w*.228);
   for(let q of [-1,1]){
    const pivot=[x+q*.34*w,axle+.638*w,z+.677*w];
    join(wheels,M,pivot,link,.081*w);join(wheels,W,pivot,fork.toArray(),.079*w)
   }
  }
  if(s&&id===29){
   join(wheels,M,[x,wingY,z],[x,axle,z],r*.131);
   join(wheels,S,[x,wingY,z+r*1.126],[x,axle+r*.535,z],r*.084)
  }
  if(!s&&jet){
   for(let side of [-1,1])wheels.box(0xc7d2db,side*.296*r,-r*.989,z-.133*r,.024*r,.279*r,.574*r,0,0,side*.161);
   wheels.orb(0xf7edcf,0,axle+w*1.111,z-.175*w,.181*w,.181*w,.119*w)
  }
  if(s&&jet)wheels.box(W,x*1.049,axle+r*.465,z,r*.052,r*.49,r*.369);
  if(id===1){
    wheels.orb(W,x,axle+w*.433,z+.271*w,w*.72,w*.83,w*1.876,.077);
    wheels.orb(A,x,axle+w*.49,z+.239*w,w*.731,w*.118,w*1.631,.077)
  }
  if(id===8&&s)body.orb(0xabc5ca,x*.587,-r*.754,z-.031*l,.497*r,.31*r,.201*l);
  if(id===13&&s)body.orb(skin,x*.889,-r*.636,z,r*.571,r*.422,l*.311);
  for(let k=0;k<axles;k++){
   let v=z+(k-(axles-1)/2)*w*2.24;
   wheels.tube(M,x,axle,v,w*.177,w*(dual?1.847:.927),w*.177,0,0,PI/2);
   if(axles>1)join(wheels,M,link,[x,axle,v+.008],w*.225);
   for(let sign of (dual?[-1,1]:[0])){
    const X=x+sign*w*.55;
    wheels.add(tireGeo,K,X,axle,v,w,w,w*1.385,0,PI/2);
    wheels.tube(0x1d2329,X,axle,v,w*.803,w*.547,w*.803,0,0,PI/2);
    wheels.tube(S,X,axle,v,w*.512,w*.568,w*.512,0,0,PI/2);
    wheels.tube(M,X,axle,v,w*.248,w*.615,w*.248,0,0,PI/2);
    let dx=Math.sign(sign||s||1);
    for(let t=0;t<8;t++){
     let a=t*TAU/8;
     wheels.add(rodGeo,0x374354,X+dx*w*.299,axle+Math.sin(a)*w*.373,v+Math.cos(a)*w*.373,w*.056,w*.046,w*.056,0,0,PI/2)
    }
   }
  }
 }
 lights.orb(0xff401d,0,(id===1||id===20?1.247:single?1.381:id===18?1.313:1.012)*r,id===1||id===20?-.137*l:.086*l,.042*r,.042*r,.058*r);
 lights.orb(0xfffcdf,0,top,.961*l,.037*r,.032*r,.045*r);
 if(!single){
  for(let s of [-1,1]){
   if(jet&&!delta&&id!==3){
    let tailHeight=id===27?1.312:1;
    for(let z of [-.349,.132,.288]){
     let h=r*tailHeight;
     body.box(M,0,h+.054*r,l*z,.023*r,.152*r,r*.163,-.18);
     body.orb(W,0,h+.114*r,l*z+.022*r,.017*r,.075*r,.058*r,-.33)
    }
    const offset=(id===27?.609:.551)*r;
    body.orb(S,s*.208*r,offset,.924*l,.074*r,.076*r,.049*l);
    body.orb(K,0,.523*r,.994*l,.071*r,.069*r,.013*l)
   }
  }
  if(id===3){body.orb(K,0,2.282,68.61-l,.359,.333,.176)}else if(!high)body.box(S,0,(id===27?1.337:1.045)*r,.334*l,.034*r,.175*r,.16*r);if(!high&&id!==3)body.orb(W,0,(id===27?1.29:1)*r,.19*l,.23*r,.085*r,.343*r)}
 if(heavy)for(let s of [-1,1]){
  let x=s*(id===3?1.92:2.65),h=-gearH+(id===3?.619:.682),z=id===3?34.87-l:37.049-l;
  join(wheels,S,[x,-r*.76,z-.242*r],[x,h,z],.055*r);
  join(wheels,M,[x,h,z-.226*r],[x,h,z+.226*r],.042*r);
  for(let j of [-1,1])for(let k of (id===3?[-1,1]:[-2,0,2])){
   let wr=id===3?.619:.682;wheels.add(tireGeo,K,x+j*.55*wr,h,z+k*1.12*wr,wr,wr,wr*1.385,0,PI/2);
   wheels.tube(S,x+j*.55*wr,h,z+k*1.12*wr,.52*wr,.58*wr,.52*wr,0,0,PI/2)
  }
 }
 if(plan73){
  const [a0,b0]=section73(.12);
  body.orb(id===3?0x152f54:0xbac7cd,0,-.876*r,(a0+b0)*.5,r*1.144,r*.25,.643*(b0-a0));
  for(let s of [-1,1])for(let u of [ .221,.389,.528,.708,.863]){
   const [a,d,h,th,tw]=section73(u);
   let len=Math.min((d-a)*.235,.813*r),t=Math.min(.069*r,len*.106);
   body.orb(0x9eabb9,s*planSpan73*u,h-th*.06-.074*r-tw*.38,d-.494*len,t,t*1.322,len,.016)
  }
 }else if(jet&&!delta){
  body.orb(0xd5dadf,0,-.878*r,l*.023,r*1.145,r*.294,.306*l);
  for(let s of [-1,1]){
   for(let u of [.288,.486,.671,.779]){
    let knee=id===3?.33:id===27?.305:id===24?.34:rear?.219:.358;
    let chord=mix(ch,l*tip,u)-ch*(rear?.101:id===9?.13:heavy?.139:.158)*Math.min(u/knee,(1-u)/(1-knee));
    let ht=wingY+b*dihedral*(.716*u+.284*u*u)+(id===9?b*.043*u**4:id===27?b*.023*u**3:0),z=baseZ+back*u+.828*chord;
    body.orb(0xb1bac1,s*b*u,ht-.032*r,z,.066*r,.092*r,.261*chord,-.019);
   }
   lights.orb(0xfff3bb,s*b*.153,wingY+rise(.153)+.003*l,baseZ+back*.153,.074*r,.063*r,.061*r);
  }
  body.tube(0x253041,0,r*.435,.998*l,.054*r,.037*r,.054*r,PI/2);
 }
 const gear=wheels.mesh(satin);gear.name='gear';group.add(body.mesh(satin),lights.mesh(glow),gear);group.userData.gearH=gearH;
 for(let m of group.children){m.castShadow=true;m.receiveShadow=true}return group
}

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const canvas=$('#view'),scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.14,78000);
let renderer;
try{renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})}catch(e){$('#problem').hidden=false;throw e}
const bounce9=new T.DirectionalLight(0xffdfbe,1.98);
bounce9.position.set(-.74,.433,-.52);scene.add(bounce9);
const sun=new T.DirectionalLight(0xfff1d5,2.45),hemi=new T.HemisphereLight(0xc6ddff,0x6a7690,1.81);
scene.add(sun,hemi);
const uni={dir:{value:V(-.8,.45,-.6).normalize()},skyTop:{value:C(0x1a73bf)},haze:{value:C(0xdcebf9)},sunlight:{value:C(0xffeed1)},clock:{value:0},tint:{value:1}};
const sky=new T.Mesh(new T.SphereGeometry(76400,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:uni,
vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 ray;uniform vec3 dir,skyTop,haze,sunlight;uniform sampler2D veil;uniform float clock,inside7;
void main(){vec3 n=normalize(ray);float curvature7=sqrt(max(0.,2.*cameraPosition.y/6371000.));float h=max(n.y+curvature7,0.);float l=max(0.,dot(n,dir));vec3 base=mix(haze,skyTop,1.-exp(-h*26.));vec2 uv=n.xz/max(.055,h+.028)*vec2(.026,.052)+clock*.00022;
 float a=texture2D(veil,uv).r*.66+texture2D(veil,uv*3.2).r*.34;
 base=mix(base,vec3(.014,.086,.173),smoothstep(.001,.009,-n.y-curvature7)*smoothstep(6500.,18500.,cameraPosition.y));
 base+=vec3(.126,.168,.206)*exp(-abs(n.y+curvature7)*41.)*smoothstep(4200.,17300.,cameraPosition.y);
 float high=smoothstep(.03,.237,h);
 base=mix(base,skyTop*.49,high*.84);
 float glow=pow(l,13.);
 base=mix(base,vec3(1.,.54,.245),.25*pow(l,39.)*exp(-h*4.));
 // The distant sky is clear above the same low layer we fly through.
 base+=sunlight*(.005*pow(l,5.)+.164*pow(l,147.)+1.26*pow(l,463.)+3.*smoothstep(.99976,.99989,l));
 gl_FragColor=vec4(mix(base,vec3(.833,.877,.91),inside7),1.);
#include <colorspace_fragment>
}`}));
sky.renderOrder=-100;scene.add(sky);
const sea=new T.Mesh(new T.PlaneGeometry(98000,98000),new T.ShaderMaterial({uniforms:uni,vertexShader:`varying vec3 pt;void main(){pt=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
fragmentShader:`varying vec3 pt;uniform vec3 dir,skyTop,haze,sunlight;uniform float clock,tint;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1199,.1069));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=cameraPosition-pt;float dist=length(v);v/=dist;
vec2 uv=pt.xz;
 float a=noise(uv*vec2(.068,.253)+vec2(clock*.23,clock*.57))-.5;
 float b=noise(uv*vec2(.024,.046)-clock*.21)-.5;
 float c=noise(uv*.0016+a*.044);
 float chop=hash(floor(uv/(.6+.00117*dist)+clock*.5))-.5;
 float wind=noise(uv*.00032)*.7+.4;
 vec3 n=normalize(vec3((.154*a+.083*chop)*wind,.99,(.272*b+.145*a+.13*chop)*wind));
 float l=max(0.,dot(reflect(-v,n),dir));
 float rim=pow(1.-max(0.,dot(n,v)),4.);
 vec3 color=mix(vec3(.0005,.009,.081),vec3(.002,.114,.304),clamp(.09+c*.41+b*.19+a*.2,0.,1.))*tint;
 color=mix(color,skyTop+.095,.37*rim);color+=sunlight*(.083*pow(l,60.)+.283*pow(l,296.)+3.1*pow(l,1940.));
 color=mix(color,mix(haze,vec3(.014,.086,.173),smoothstep(6500.,18500.,cameraPosition.y)),1.-exp(-dist*dist*.00000000148));gl_FragColor=vec4(color,1.);
#include <colorspace_fragment>
}`}));
sea.rotation.x=-PI/2;scene.add(sea);
scene.fog=new T.FogExp2(0xdcebf9,.000041);
// Five hubs, seven regional airports, ten reef strips and one mountain shelf.
const airports=[
 ['ALD','Alder Bay',0,0,19,4800,0],
 ['TOR','Torvik',0,-69500,44,4520,60],
 ['EAS','Eastwatch',69500,0,61,4650,160],
 ['HAV','Haven Sound',0,69500,26,4380,180],
 ['PNT','Pointe Verde',-69500,0,15,4490,140],
 ['SKY','Skye Ridge',-31000,-34500,348,3080,90],
 ['BRI','Brindle Cay',32000,-32000,8,3080,30],
 ['LUM','Lumen Reef',-34500,30800,12,3080,110],
 ['SOL','Solvik',35400,35800,110,3080,300],
 ['KEL','Kestrel',-34000,-1500,76,3080,30],
 ['NOR','Northreach',6000,-35200,43,3080,120],
 ['VIA','Port Vela',34000,2600,21,3080,10],
 ['ASH','Ash Key',-50300,-44600,6,473,70],
 ['TID','Low Tide',-18700,-57800,4,465,10],
 ['KIT','Kite Rock',25700,-58900,17,383,150],
 ['SND','Sandpiper',53400,-26100,7,499,90],
 ['COR','Coral Key',58400,28500,5,375,100],
 ['FIN','Finch Atoll',28100,57200,5,495,30],
 ['PEA','Pearl Cay',-21800,59600,9,359,60],
 ['FAR','Far Lantern',-54200,32400,14,545,140],
 ['RUM','Rum Point',-17900,14600,11,318,110],
 ['FOX','Fox Island',16800,-13400,6,450,80],
 ['CRG','Crag Pass',4200,35200,1640,149,20]
].map(([code,name,x,z,h,run,heading],i)=>{
 const tier=i<5?0:i<12?1:i<22?2:3;
 return {code,name,x,z,h,run,heading,tier,width:tier<2?[60,45][tier]:tier===3?9:18+(i%4)*3,kind:['Hub','Regional','Short','Alpine'][tier],aim:tier<2?283:tier===3?26:Math.round(run*.135)}
});
const islands=airports.map((a,i)=>{
 let [cx,cz]=world(a,a.tier===0?3380:a.tier===1?2110:a.tier===3?1750:0,0);
 if(a.tier===2)return [cx,cz,480+i%3*94,490+i%4*69,46+i%5*28];
 if(a.tier===3)return [cx,cz,5420,6030,3260];
 return [cx,cz,a.tier?4920:7230,a.tier?5020:7860,[2620,3310,2200,1840,2770,2580,745,890,2400,1540,1850,1410][i]]
});
islands.push([-12600,38100,3770,6300,1880],[15300,26700,3480,3900,1520],[-48400,-20600,3980,4300,2210],[41400,16500,4020,5100,1820],[-8400,-20300,3450,3040,1140],[42000,-50500,4200,2550,880],[-40900,51800,2780,3690,790]);
// Volcanic spurs and reef cays off Alder, away from the approach corridor.
islands.push([3220,-7640,2530,2130,1210],[3240,-9630,1470,1540,661],[-6630,-2690,1110,1490,354],[-7980,-945,2220,1500,851],[-1370,16670,6270,2740,1680],[-8290,19870,8310,3290,1720],[-1800,-8060,1190,1330,729],[-2450,-7070,1600,1170,786]);
const farTiles=[],airside=[];
const copses=[];const sc=new Batch(),beams=new Batch(),trees=new Batch(),stones=new Batch();
function coords(a,x,z){let t=a.heading*R,c=Math.cos(t),s=Math.sin(t);return [(x-a.x)*c+(z-a.z)*s,(z-a.z)*c-(x-a.x)*s]}
function world(a,x,z){let t=a.heading*R;return [a.x+Math.cos(t)*x-Math.sin(t)*z,a.z+Math.sin(t)*x+Math.cos(t)*z]}
function hash(x,y){let i=Math.imul(x,1597334677)^Math.imul(y,3812015801);i=Math.imul(i^i>>>15,2246822519);return ((i^i>>>13)>>>0)/4294967296}
function noise(x,y){let a=Math.floor(x),b=Math.floor(y),u=smooth(0,1,x-a),v=smooth(0,1,y-b);return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v)}
// Auxiliary fields retain the existing IDs of all islands and ships.
const extras91=[
 ['BRK','Brookvale',8340,-610,73,1920],['FEN','Fen Point',8090,931,105,1620],
 ['PIE','Eastwatch Pier',10090,0,14,2480],['LAG','Lagoon Field',8290,-135,62,1430],['PAL','Las Palmas',8070,340,87,2010]
].map(([code,name,u,v,h,run],i)=>{
 let a=airports[i],[x,z]=world(a,u,v),pier=i===2;
 return {code,name,x,z,h,run,pier,heading:(a.heading+(pier?90:0))%360,width:pier?42:32,tier:5,kind:pier?'Pier':'Island',aim:170}
});
function relief(x,z,ix){
 let [ox,oz,rx,rz,peak]=islands[ix],a=airports[ix],dx=(x-ox)/rx,dz=(z-oz)/rz;
 let n=noise(x*.00062,z*.00062),n2=noise(x*.00135,z*.00135),n3=noise(x*.0033,z*.0033);
 let edge=1-Math.hypot(dx,dz)+.28*(n-.55)+.12*(n2-.5)+.05*(n3-.5);
 const warp=noise(.000291*x+35,.000291*z)-.5;
 let ridge=0,weight=.676;
 for(let f of [.000252,.000531,.00113,.00226]){
   let q=2*noise(x*f+71+warp*.61,z*f+ix*7-warp*.41)-1;
   ridge+=weight*(1-Math.sqrt(q*q+.052)+.228);weight*=.377
 }
 // Broad island spines with lower, branching foothills. The fine grain
 // belongs to the material, not the elevation of each individual vertex.
 let swale=dx*.721+dz*.411+warp*.463+.093*Math.sin(6.4*dz+ix);
 let rib=Math.exp(-swale*swale*8.35);
 let apron=smooth(.047,.897,edge);
 let flutes=Math.abs(2*noise(x*.00091+warp*.53,z*.00076+rise9(dx,dz)+n2*.18)-1);
 function rise9(a,b){return a*.42+b*.74}
 let mtn=.048+.265*rib+.383*ridge+.117*(n-.5)+.051*(n2-.5)+.027*(n3-.5)+.179*(.42-flutes)+.104*(.5-Math.abs(noise(.00247*x+n2*.35,.00209*z+n*.44)*2-1));
 let h=edge<0?Math.max(-180,edge*680):edge*103+peak*apron*(ix>=12&&ix<22?.911:mtn);

 if(a){
  let [u,v]=coords(a,x,z),long=Math.abs(v)-a.run*.5;
  if(a.tier===2){
   // Short reefs have sand and a small grass margin at either end.
   let limit=Math.max((Math.abs(u)-74)/244,(long-38)/92);
   let rim=1-smooth(.18,1,limit);
   h=mix(h*.65,Math.min(h,a.h-4-(long-26)*.19),smooth(28,122,long)*(1-smooth(81,264,Math.abs(u))));
   h=mix(h,a.h+Math.min(0,31-long)*.115,rim);
  }else if(a.tier===3){
   // A shelf above an open valley. Keep the approaches falling away into it.
   let runout=Math.max(0,long-61),rise=Math.max(0,u-101),drop=Math.max(0,-u-48);
   let distance=Math.hypot(u,v),spurs=(n-.52)*.227+(n2-.44)*.092+(n3-.5)*.028+(ridge-.73)*.47;
   let spine=rise*(.78+spurs)+Math.min(0,u*.15);
   let valley=drop*(.94+spurs*.6)+runout*(.38+spurs*.39);
   let shelf=a.h+Math.min(1360,spine)-Math.min(1300,valley);
   h=mix(shelf,h,smooth(1150,2900,distance));
   let corridor=(1-smooth(95+runout*.06,705+runout*.245,Math.abs(u)))*(1-smooth(3500,5450,runout));
   h=mix(h,Math.min(h,a.h-Math.min(1210,runout*(.28+.21*n))),corridor);
   h=mix(a.h,h,smooth(0,1,Math.max((-u-54)/84,(u-100)/102,(long-58)/106)))
  }else{
   h=mix(a.h,h,smooth(0,1,Math.max((Math.abs(u)-(u>0&&a.tier===0?1260:774))/(a.tier===0?2350:1740),(long-460)/1610)));
   let beyond=Math.max(0,long),corridor=1-smooth(288+.079*beyond,1050+.175*beyond,Math.abs(u));
   h=mix(h,Math.min(h,a.h+Math.max(0,beyond-300)*.021),corridor*(1-smooth(5700,8700,beyond)))
  }
 }
 if(ix<5){
  const f=extras91[ix],[u,v]=coords(f,x,z),gap=Math.abs(v)-f.run*.5;
  const [across,along]=coords(a,x,z);
  // Cut tidal rivers through the outer valleys. Sea shader fills the beds.
  if(along>980){
   let spine=4460+528*Math.sin(.00126*along+ix)+239*Math.sin(.00265*along+ix);
   let delta=Math.abs(across-spine),wide=98+smooth(2450,7400,along)*145;
   let amount=smooth(1050,1850,along);
   h=mix(h,Math.min(h,7+.15*Math.max(0,delta-wide)),amount*(1-smooth(wide,wide+1125,delta)));
   h=mix(h,-14,amount*(1-smooth(wide*.79,wide+103,delta)))
  }
  let blend=1-smooth(0,1,Math.max((Math.abs(u)-214)/1270,(gap-209)/1430));
  h=mix(h,f.h,blend);
  h=mix(h,Math.min(h,f.h+Math.max(0,gap-170)*.036),(1-smooth(230,852,Math.abs(u)))*(1-smooth(260,3580,gap)));
  if(f.pier){
   let coast=v+135+Math.sin(u*.008)*73;
   h=mix(h,-101,(1-smooth(-722,52,coast))*(1-smooth(535,1630,Math.abs(u))))
  }
 }
 return h<3460?h:3460+550*Math.tanh((h-3460)/550)
}
let patches=[];
const ships7=[];
function land(x,z){
 let pier=extras91[2];
 if(Math.abs(x-pier.x)<1500&&Math.abs(z-pier.z)<1500){
  const [u,v]=coords(pier,x,z);if(Math.abs(u)<=pier.width*.5&&Math.abs(v)<=pier.run*.5)return pier.h
 }
 for(let a of ships7){
  if(Math.abs(a.x-x)>237||Math.abs(a.z-z)>237)continue;
  const [u,v]=coords(a,x,z);if(Math.abs(u)<a.width/2&&Math.abs(v)<a.run/2)return a.h
 }
 let best=0;
 for(let a of patches){
 let u=(x-a.x)/a.s,v=(z-a.z)/a.s;if(u<0||v<0||u>=a.w||v>=a.h)continue;
 let i=Math.floor(u),j=Math.floor(v),k=i+j*(a.w+1);u-=i;v-=j;
 let p=a.grid,m=a.w+1;
 best=Math.max(best,u+v<=1?p[k]+(p[k+1]-p[k])*u+(p[k+m]-p[k])*v:p[k+m+1]+(p[k+m]-p[k+m+1])*(1-u)+(p[k+1]-p[k+m+1])*(1-v))
 }return best
}
// A tile of layered, periodic noise breaks up the ground at both low and high altitude.
const tile=512,grain=new Uint8Array(tile*tile*4);
function grainNoise(x,y,n){
 const a=x|0,b=y|0,u=smooth(0,1,x-a),v=smooth(0,1,y-b);
 return mix(mix(hash(a,b),hash((a+1)%n,b),u),mix(hash(a,(b+1)%n),hash((a+1)%n,(b+1)%n),u),v);
}
for(let j=0;j<tile;j++)for(let i=0;i<tile;i++){
 let l=0;
 for(let f of [5,12,28,67,128,256])l+=grainNoise(i*f/tile,j*f/tile,f)-.5;
 let val=clamp(212+l*38+hash(i,j)*16,114,255),o=(j*tile+i)*4;grain[o]=grain[o+1]=grain[o+2]=val;grain[o+3]=255;
}
const terrainTex=new T.DataTexture(grain,tile,tile,T.RGBAFormat);
terrainTex.wrapS=terrainTex.wrapT=T.RepeatWrapping;terrainTex.generateMipmaps=true;terrainTex.magFilter=T.LinearFilter;terrainTex.minFilter=T.LinearMipmapLinearFilter;terrainTex.needsUpdate=true;
uni.veil={value:terrainTex};uni.inside7={value:0};
const landMat=new T.MeshLambertMaterial({map:terrainTex,vertexColors:true,side:T.DoubleSide});
landMat.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
 float d9=length(vViewPosition);
 float air9=1.-exp(-d9*.000068);
 outgoingLight=mix(outgoingLight,vec3(.011,.075,.165),air9*.628);
 #include <opaque_fragment>`).replace('#include <map_fragment>' ,`
 vec2 p=vMapUv;
 float rock=texture2D(map,p*vec2(3.4,1.3)).r;
 float detail=texture2D(map,p*16.).r;
 float folds=texture2D(map,p*.28).r;
 float strata=texture2D(map,p*vec2(1.7,9.2)+rock*.046).r;
 float grit=texture2D(map,p*96.).r;
 float rough=clamp((rock*.47+detail*.54+folds*.93+strata*.67+grit*.42-1.31)*.73,.33,1.22);
 float vein=texture2D(map,p*vec2(7.,2.)+.312*folds+.093*rock).r;
 float crags=smoothstep(.769,.957,vein*.63+strata*.37);
 float canopy=smoothstep(.741,.945,grit*.54+detail*.46);
 vec3 sunlit=mix(vec3(.46,.621,.711),vec3(1.44,1.31,.82),crags);
 diffuseColor.rgb*=rough*sunlit*(.38+.93*canopy)*(.49+.65*smoothstep(.68,.919,folds));
 
 `)
};
// Split foliage into a small number of instanced stands. Their silhouettes
// have transparent gaps, avoiding a triangle per leaf on integrated GPUs.
const forestTiles=[];
function sap7(patch,k,detail){
 const mesh=new Batch(),trunk=new T.CylinderGeometry(.021,.042,.73,5),leaf=new T.IcosahedronGeometry(1,0);
 mesh.add(trunk,0x604633,0,.327,0,1,1,1);
 if(k){
  mesh.add(leaf,0x35552c,0,.622,0,.351,.334,.304);
  if(!detail)mesh.add(leaf,0x497337,.126,.787,-.076,.229,.304,.24,0,1.8,.21);
  if(detail)for(let j=0;j<6;j++){
   let a=j*2.4;
   let x=.214*Math.sin(a),z=.208*Math.cos(a),h=.483+j*.072;
   mesh.add(leaf,j<2?0x355632:j<4?0x4b712e:0x648638,x,h,z,.204,.221,.198,0,a,.31);
   mesh.add(leaf,j<3?0x486833:0x6b893e,x*1.34,h+.105,z*1.343,.146,.135,.127,.21,a,.19);
   if(j<4)mesh.add(trunk,0x685144,x*.5,.436,z*.5,.5,.41,.5,.73*Math.cos(a),0,-.726*Math.sin(a))
  }
 }else for(let j=0;j<(detail?5:2);j++)mesh.add(pineGeo,j%2?0x335f41:0x285135,0,.432+j*(detail?.103:.216),0,.259-j*.034,.578,.259-j*.034,0,j*2.34);
 let geo=mesh.mesh(matte).geometry;
 let obj=new T.InstancedMesh(geo,matte,patch.length);
 patch.forEach(([x,y,z,h],i)=>{
  const m=new T.Matrix4().makeRotationY(i*2.41),spread=(.871+.426*hash(i,71))*h;m.scale(V(spread,h,spread));m.setPosition(x,y-.315,z);
  obj.setMatrixAt(i,m);obj.setColorAt(i,C(0xe5f3cf).multiplyScalar(.612+.558*hash(i,6)))
 });scene.add(obj);return obj
}

const reefMat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
reefMat.onBeforeCompile=q=>{
 q.uniforms.waves9=uni.veil;q.uniforms.t9=uni.clock;q.uniforms.l9=uni.tint;
 q.vertexShader='varying vec2 shore9;\n'+q.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshore9=(modelMatrix*vec4(position,1.)).xz;');
 q.fragmentShader='uniform sampler2D waves9;uniform float l9,t9;varying vec2 shore9;\n'+q.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 float lace=texture2D(waves9,shore9*.0019+t9*.001).r;
 float surf=texture2D(waves9,shore9*.012-t9*.013).r;
 diffuseColor.rgb*=l9*mix(.59,1.16,smoothstep(.66,1.,lace));
 diffuseColor.a*=smoothstep(.55,.94,lace*.58+surf*.42);
 diffuseColor.rgb+=smoothstep(.68,.78,diffuseColor.a)*smoothstep(.84,.99,surf)*.7;
 `)
};
for(let [ix,[cx,cz,rx,rz]] of islands.entries()){
 const s=ix===0?54:ix<5?77:ix<12?73:ix<22?11:ix===22?49:ix>=30&&ix<34||ix>=36?33:112,w=Math.ceil(rx*2.55/s),h=Math.ceil(rz*2.55/s),x=cx-w*s/2,z=cz-h*s/2;
 const geo=new T.PlaneGeometry(s*w,s*h,w,h);geo.rotateX(-PI/2);let pos=geo.attributes.position;
 let grid=new Float32Array(pos.count),col=[],foam=[],deep=new T.Color(0x2396a3);
 patches.push({x,z,w,h,s,grid});
 for(let k=0;k<pos.count;k++){
 let u=cx+pos.getX(k),v=cz+pos.getZ(k),l=relief(u,v,ix);pos.setY(k,l);grid[k]=l;
 let variance=noise(.00184*u,.00184*v),e=l+variance*105;
 let c=C(0xffe0a8).lerp(C(0x7f9733),smooth(4,18,l)).lerp(C(0x527729),smooth(40,550,e)).lerp(C(0x325e29),smooth(500,1050,e)).lerp(C(0x3d503e),smooth(980,1850,e)).lerp(C(0xb7b8a8),smooth(2350,2935,e+variance*142));
 if(ix>=5&&ix<10&&l>1&&l<540)c.lerp(C([0xcabe73,0x425c45,0x64ac7b,0x779e55,0x575c51][ix-5]),.52);
 if(ix>=12&&ix<22)c.lerp(C(0x66a761),smooth(2,8,l)*.59);
 if(ix<12&&l>5&&l<330){
  let a=airports[ix],[east,north]=coords(a,u,v);
  if(Math.abs(east)>755||Math.abs(north)>a.run*.5+510){
   let parcel=hash(Math.floor((east+north*.17)/366),Math.floor((north-east*.17)/236));
   c.lerp(C(parcel<.31?0xb09f65:parcel<.58?0x728e3c:0x4b743a),.46*(1-smooth(125,335,l)))
  }
 }
 if(ix===22)c.lerp(C(0x808272),1-smooth(1650,2080,l));
 c.multiplyScalar(.777+.311*variance+rand()*.053);col.push(c.r,c.g,c.b);
 let shore=deep.clone().lerp(C(0x09d3d4),smooth(-93,0,l)).lerp(C(0xfffdd9),smooth(-15,2,l));foam.push(shore.r,shore.g,shore.b,l>0||l< -67?0:.81*smooth(-67,-6,l))
 }
 if(ix<12||ix>22){
  const temps=grid.slice(),d=w+1;
  for(let pass=0;pass<1;pass++){
   temps.set(grid);
   for(let i=d;i<pos.count-d;i++){
    const l=temps[i];if(i%d===0||i%d===w||l<12)continue;
    const v=airports[ix];if(v&&l<v.h+6||ix<5&&l===extras91[ix].h)continue;
    const f=(temps[i-d]+temps[i+d]+temps[i-1]+temps[i+1]+l*4)/8;
    grid[i]=mix(l,f,smooth(12,100,l));pos.setY(i,grid[i])
   }
  }
 }
 geo.computeVertexNormals();
 // Static horizon scan for terrain self-shadow and occluded valleys.
 for(let i=0;i<pos.count;i++){
   const n=geo.attributes.normal.getY(i),e=grid[i],u=pos.getX(i),v=pos.getZ(i);
   const steep=1-smooth(.48,.896,n),variation=noise(u*.011,v*.011);
   let k=C(0x7b776d).lerp(C(0x434951),variation*.75);
   const grit=steep*smooth(48,280,e);
   let ridge=0,cover=0;
   if(e>23){
    let a=i%(w+1),b=(i/(w+1))|0;
    for(let d of [1,2,4,7,11,17,25,37,55]){
     const x=a-Math.round(.211*d);
     if(x<0||b+d>h)break;
     let slope=(grid[(b+d)*(w+1)+x]-e)/(d*s);
     ridge=Math.max(ridge,slope);cover+=clamp(slope,0,1);
    }
   }
   const shade=smooth(.127,.273,ridge)*smooth(25,135,e);
   let sunward=clamp(.19+geo.attributes.normal.getZ(i)-.21*geo.attributes.normal.getX(i),0,1);
   for(let j=0;j<3;j++){
    let c=mix(col[i*3+j],[k.r,k.g,k.b][j],grit*.756);
    col[i*3+j]=c*(1+sunward*[1.62,.921,.128][j])*(1-clamp(cover*.066,0,.42))*mix(1,[.179,.26,.478][j],shade)+shade*[.001,.008,.017][j]
   }
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
 for(let k=0;k<pos.count;k++)geo.attributes.uv.setXY(k,pos.getX(k)/1280,(pos.getZ(k)+pos.getY(k)*.55)/1280);
 let m=new T.Mesh(geo,landMat);m.position.set(cx,0,cz);scene.add(m);
 let strip=new T.BufferGeometry().setAttribute("position",pos.clone()),ids=[];for(let j=0;j<geo.index.count;j+=3){let [a,b,c]=[geo.index.array[j],geo.index.array[j+1],geo.index.array[j+2]];if(foam[a*4+3]||foam[b*4+3]||foam[c*4+3])ids.push(a,b,c)}strip.setIndex(ids);let ips=strip.attributes.position;for(let k=0;k<ips.count;k++)ips.setY(k,.32);
 for(let j=0;j<ips.count;j++)ips.setY(j,.24);
 strip.setAttribute('color',new T.Float32BufferAttribute(foam,4));let sh=new T.Mesh(strip,reefMat);sh.position.copy(m.position);scene.add(sh);let distant=new T.BufferGeometry(),idxFar=[];
 for(let [name,attr] of Object.entries(geo.attributes))distant.setAttribute(name,attr);
 for(let row=0;row<h;row+=4)for(let col=0;col<w;col+=4){
   let a=row*(w+1)+col,b=a+Math.min(w-col,4),d=a+Math.min(h-row,4)*(w+1);
   idxFar.push(a,d,b,d,b+d-a,b)
 }
 distant.setIndex(idxFar);
 farTiles.push({cx,cz,m,sh,geo,distant,near:ix>=12&&ix<22?6200:18400});
 const copse=[[],[]];
 for(let j=0;j<(ix<5?5020:ix<12?2640:ix<22?49:1680);j++){
  let u=cx+(rand()-.5)*2*rx,v=cz+(rand()-.5)*2*rz,H=land(u,v);
  const canopy=noise(u*.0027,v*.0027)*.61+noise(u*.00076+ix,v*.00076)*.39;
  const limit=822+noise(u*.00098,v*.00098)*383;
  if(H<7||H>limit||canopy<.43)continue;
  if(ix<5){let [u1,v1]=coords(extras91[ix],u,v);if(Math.abs(u1)<387&&Math.abs(v1)<extras91[ix].run/2+1880)continue}
  if(airports[ix]){
   let [a,b]=coords(airports[ix],u,v);
   if(a>(ix>=12?-129:-755)&&a<(ix>=12?129:ix<5?1200:763)&&Math.abs(b)<airports[ix].run*.5+525)continue
  }
  let k=(9+rand()*14)*(1-.43*smooth(520,limit,H)),decid=H<526&&noise(.0018*u,.0018*v+17)>.439;
  for(let m=0;m<7;m++){
   let xx=u+(hash(j,m+71)-.5)*117,zz=v+(hash(m+17,j)-.5)*114,size=k*(.566+.533*hash(j+3,m));
   let y=land(xx,zz);
   if(y<=5||y>limit||Math.abs(y-land(xx+11,zz))>4.3||Math.abs(y-land(xx,zz-11))>4.3)continue;
   if(airports[ix]){
    const a=airports[ix],[cross,long]=coords(a,xx,zz);
    if(Math.abs(cross)<(a.tier===2?74:195)&&Math.abs(long)<a.run*.5+1530)continue
   }
   copse[decid?1:0].push([xx,y,zz,size])
  }
 }

 copse.forEach((patch,k)=>{
  if(!patch.length)return;
  const obj=sap7(patch,k,false);copses.push({x:cx,z:cz,obj})
 })
}
// Set runway layers slightly apart to remain visible on long approaches.
// Asphalt aggregate, pavement joints and touchdown rubber. Reuse one mipmapped texture.
function tarmac(){
 let cv=document.createElement('canvas');cv.width=512;cv.height=1536;
 let c=cv.getContext('2d'),buf=c.createImageData(512,1536);
 for(let y=0;y<1536;y++)for(let x=0;x<512;x++){
  const a=(x+y*512)*4,r=hash(x,y)-.5;
  let v=87+22*r+2.15*Math.sin(x*.081)+7*noise(x*.013,y*.007)+14*(noise(x*.048,y*.035)-.5)+6*(noise(.011*x,.004*y)-.5)+3*hash(x,0);
  buf.data[a]=v-6;buf.data[a+1]=v-3;buf.data[a+2]=v;buf.data[a+3]=255
 }
 c.putImageData(buf,0,0);
 for(let i=0;i<8;i++){
   c.fillStyle='rgba(0,0,0,.22)';c.fillRect(i*64,0,1,1536);
   for(let j=0;j<18;j++){let y=hash(i,j)*1536;c.fillStyle='rgba(5,11,13,.18)';c.fillRect(i*64,y,64,.8)}
 }
 for(let i=1;i<59;i++){
   let sign=i%2?1:-1,x=256+(14+37*hash(47,i))*sign;
   c.fillStyle='rgba(10,13,18,'+(.045+.088*hash(i,6))+')';c.fillRect(x,hash(i,9)*1560-100,1+hash(i,2)*4,72+hash(i,8)*420)
 }
 for(let i=0;i<430;i++){
  let x=18+hash(i,256)*462,y=hash(882,i)*1536;
  c.strokeStyle='#14182155';c.lineWidth=.65;c.beginPath();c.moveTo(x,y);
  for(let j=0;j<8;j++)c.lineTo(x+(hash(j,i)-.5)*8+j,y+j*4.75);c.stroke()
 }
 let t=new T.CanvasTexture(cv);t.wrapT=T.RepeatWrapping;t.repeat.y=22;t.anisotropy=8;t.colorSpace=T.SRGBColorSpace;
 return new T.MeshLambertMaterial({map:t})
}
const surface=tarmac(),fieldProps=[],papis=[];
const mats8=new Map();
function asphalt8(a){
 const key=a.tier;
 if(mats8.has(key))return mats8.get(key);
 const mat=new T.MeshLambertMaterial({map:surface.map});
 mat.customProgramCacheKey=()=> 'asphalt8-'+key;
 mat.onBeforeCompile=shader=>{
  shader.uniforms.aggregate8={value:terrainTex};
  shader.fragmentShader='uniform sampler2D aggregate8;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 q8=vec2(vMapUv.x,vMapUv.y/22.);
    float halfWidth8=${(a.width*.5).toFixed(1)};
    float x8=abs(q8.x-.5)*halfWidth8*2.;
    float z8=min(q8.y,1.-q8.y)*${a.run.toFixed(1)};
    float wear8=texture2D(aggregate8,q8*vec2(1.4,89.)).r;
    float fine8=texture2D(aggregate8,q8*vec2(13.,721.)).r;
    vec3 tar8=texture2D(map,vMapUv).rgb;
    float patch8=texture2D(aggregate8,q8*vec2(4.,17.)).r;
    tar8*=.74+.217*wear8+.227*patch8;
    float grain8=clamp(fine8*1.23,.37,1.24);
    float pitch8=fract(z8*8.);
    float groove8=1.-.115*(1.-smoothstep(.0,.337,pitch8))*(1.-smoothstep(.15,.72,fwidth(z8)*8.));
    float aa8=clamp(fwidth(x8),.017,.43);
    float az8=clamp(fwidth(z8),.051,4.);
    float side8=1.-smoothstep(.42-aa8,.42+aa8,abs(x8-halfWidth8+1.03));
    float centre8=(1.-smoothstep(.39-aa8,.39+aa8,x8))*(1.-smoothstep(14.95-az8,14.95+az8,abs(mod(z8-120.,60.)-30.)))*smoothstep(110.,116.,z8);
    float target8=(1.-smoothstep(2.92-aa8,2.92+aa8,abs(x8-12.18)))*(1.-smoothstep(22.-az8,22.+az8,abs(z8-323.)));
    float threshold8=(1.-smoothstep(.9-aa8,.9+aa8,abs(mod(x8,3.6)-1.8)))*step(x8,halfWidth8-2.)*(1.-smoothstep(15.-az8,15.+az8,abs(z8-22.)));
    float bars8=0.;
    for(int i=0;i<4;i++){
     float zc=i==0?150.:i==1?450.:i==2?600.:750.;
     float nx=i==0?3.:i==1?2.:1.;
     float xm=x8-10.;
     float m=(1.-smoothstep(.799-aa8,.799+aa8,abs(mod(xm,3.08)-1.54)))*step(.01,xm)*step(xm,nx*3.08);
     bars8=max(bars8,m*(1.-smoothstep(11.55-az8,11.55+az8,abs(z8-zc))));
    }
    float paint8=max(max(centre8,side8),max(threshold8,max(bars8,target8)));
    float streak8=texture2D(aggregate8,q8*vec2(9.1,2.61)).r;
    float skid8=smoothstep(84.,299.,z8)*(1.-smoothstep(430.,1050.,z8));
    float wheel8=exp(-pow(abs(x8-3.74)*.401,2.))+.26*exp(-x8*x8);
    float rubber8=clamp((.517+2.19*(.835-streak8))*(.71+wear8*.284)*skid8*wheel8,.0,.76);
    vec3 surface8=mix(tar8,vec3(.814,.796,.717)*(.31+.772*wear8),paint8);
    diffuseColor.rgb*=surface8*grain8*groove8*(1.-rubber8);
  `)
 };
 mats8.set(key,mat);return mat
}

function litSign(a,x,z,text,yaw){
 const cv=document.createElement('canvas');cv.width=256;cv.height=64;let g=cv.getContext('2d');
 g.fillStyle='#191e21';g.fillRect(0,0,256,64);g.fillStyle='#f8bb32';g.fillRect(4,4,248,56);
 g.fillStyle='#1b1b16';g.font='bold 46px Arial';g.textAlign='center';g.fillText(text,128,49);
 let m=new T.Mesh(new T.BoxGeometry(5.4,1.35,.22),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv)}));
 let [u,v]=world(a,x,z);m.position.set(u,a.h+1.2,v);m.rotation.y=yaw;scene.add(m);airside.push({a,m})
}
const shadow8=new T.CircleGeometry(1,12);shadow8.rotateX(-PI/2);
const shade8=new T.MeshBasicMaterial({color:0x14251e,transparent:true,opacity:.336,depthWrite:false});
shade8.onBeforeCompile=g=>{
 g.vertexShader='varying vec2 ground8;\n'+g.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nground8=position.xz;');
 g.fragmentShader='varying vec2 ground8;\n'+g.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a*=1.-smoothstep(.08,1.,length(ground8));\n#include <opaque_fragment>')
};
const runwayTags=[];
function airfieldDetails(a,idx){
 const A=new Batch(),metal=new Batch(),rail=0x687571;
 const H=a.h,half=a.run*.5,warm=[0,2,4,6,7].includes(idx);
 const pt=(x,h,z)=>{let [u,v]=world(a,x,z);return [u,H+h,v]};
 const bar=(c,x,y,z,w,h,l)=>A.box(c,...pt(x,y,z),w,h,l,0,-a.heading*R);
 const points=[[],[]];
 for(let j=0;j<780;j++){
  let along=(hash(j,812)-.5)*(a.run+550),across=-(167+hash(j,438)*512);
  if(j%4===0)across=380+hash(j,92)*253;
  if(j%3!==0){
   let master=j-j%3;
   across=master%4?-(167+hash(master,438)*512):380+hash(master,92)*253;
   across+=29*(hash(75,j)-.5);
   along=(hash(master,812)-.5)*(a.run+550)+39*(hash(25,j)-.5)
  }
  if(across<0&&across>-508&&Math.abs(along)<356||across>0&&Math.abs(along)<(idx>=5?392:1450)||noise(across*.005,along*.005)<.54||Math.abs(across+430)<68)continue;
  let [x,z]=world(a,across,along),h=8+16*hash(j,77);
  points[warm&&hash(j,15)<.81?1:0].push([x,land(x,z)-.24,z,h])
 }
 points.forEach((ps,k)=>{
  if(!ps.length)return;
  let cards=sap7(ps,k,true);forestTiles.push({a,m:cards});
  const under=new T.InstancedMesh(shadow8,shade8,ps.length);
  for(let [i,[x,y,z,h]] of ps.entries()){
   let mat=new T.Matrix4().makeRotationY(-.788);mat.scale(V(h*.481,1,h*.867));mat.setPosition(x+h*.214,H+.139,z+h*.203);under.setMatrixAt(i,mat)
  }
  scene.add(under);forestTiles.push({a,m:under})
 });
 // Leaning trunks and individual arching fronds outside the airport fence.
 if(warm)for(let i=0;i<(idx===6?62:33);i++){
  let u=-137-hash(i,91)*28,v=(hash(i,58)-.5)*a.run,h=10+hash(i,8)*9,lean=hash(i,81)*3-1.5;
  const center=pt(u+lean,h,v);
  join(A,0x775135,pt(u,0,v),pt(u+lean*.26,h*.52,v),.245);
  join(A,0x987348,pt(u+lean*.26,h*.52,v),center,.184);
  for(let j=0;j<11;j++){
    const angle=j*2.4+i,cs=Math.cos(angle),sn=Math.sin(angle),f=3.4+2.25*hash(j,i);
    let at=(t,d)=>{let w=d*Math.sin(t*PI)*.625;return [center[0]+cs*t*f-sn*w,center[1]+t*(5+j*.27)-t*t*(4.5+hash(i,j)*4)-Math.abs(w)*.48,center[2]+sn*t*f+cs*w]};
    for(let k=0;k<4;k++)for(let s of [-1,1]){
      let t=k/4;A.quad(s===1?0x396236:j%3?0x628632:0x769b45,at(t,0),at(t,s),at(t+.25,s),at(t+.25,0))
    }
  }
 }
 // A continuous perimeter with mesh panels and open sight lines on final.
 for(let side of [1,-1]){
  let x=side>0?333:-113;
  for(let k of [.34,2.69])bar(rail,x,k,0,.088,.095,a.run+608);
  for(let z=-half-304;z<=half+304;z+=15)bar(rail,x,1.41,z,.123,2.9,.123);
  for(let z=-half-304;z<half+304;z+=9){
   for(let dir of [-1,1])metal.quad(rail,pt(x,.27,z),pt(x,.27,z+.061),pt(x,2.68,z+dir*2+.061),pt(x,2.68,z+dir*2))
  }
  const end=side*(half+304);
  for(let [mid,len] of [[-85,56],[195,276]])for(let k of [.34,2.69])bar(rail,mid,k,end,len,.1,.1);
  for(let x=-113;x<=333;x+=9)if(Math.abs(x)>56)bar(rail,x,1.435,end,.123,2.87,.123);
  // Approach crossbars, threshold bars and alternating windsock sleeves.
  for(let j=1;j<=8;j++)for(let q of [-1,1]){
    bar(0x696b6b,q*1.6,.58,side*(half+28*j),.111,1.09,.12);
    bar(0xeae2cc,q*13,.87,side*(half+168),.2,1.7,.21)
  }
  if(idx<5){
    bar(0xebede6,-78,5.71,side*840,.165,11.42,.165);
    for(let i=0;i<6;i++)join(A,i%2?0xff5415:0xf7f4e9,pt(-78+i*.85,11-i*.21,840*side),pt(-77.15+i*.85,10.79-i*.21,840*side),.733-.082*i)
  }
 }
 // Apron markings, ramp equipment, service buildings and parked tugs.
 for(let j=0;j<6;j++){
   const z=(j-3)*57+28,x=idx<5?189:171;
   for(let q of [-1,1])bar(0xf9c753,x,.335,z+q*15,30,.037,.23);
   bar(0xe5dfcb,x+15,.339,z,.226,.04,30);
   bar(j%2?0xffbd23:0xe9ebe9,x+4,1.34,z+9,3,1.58,6);bar(0x2a414b,x+4,2.48,z+10,2.82,1.12,2.35);
   bar(0xe9ece6,x+4,3.1,z+10,3.06,.19,2.52);
   for(let q of [-1,1])for(let k of [-1,1])bar(0x212a30,x+4+q*1.34,.773,z+9+1.77*k,.55,.92,1.03)
 }
 for(let i=0;i<3;i++){
   const z=-half+455+79*i;
   bar(0xc5c9be,225,6,z,57,12,66);bar(0x566b76,225,12.51,z,61,1.11,69);
   bar(0x334754,196,5.74,z,1.46,10.33,55);
   for(let j=0;j<6;j++)bar(0xc9d2d0,195,5.64,z+j*8.8-22,.66,10.53,.28)
 }
 // Ramp roads, stand numbers, equipment, service traffic and lighting.
 for(let s of [-1,1]){
  bar(0x454848,317,.18,s*half*.446,13,.24,half*.919);
  for(let k=0;k<half*.91;k+=21)bar(0xeee7cd,317,.327,k*s,.29,.025,9);
  for(let k=0;k<12;k++){
   let z=s*(51+hash(k+idx,81)*half*.829),x=317+3*s;
   bar([0x587888,0xfaf2d4,0x8d3b32][k%3],x,1.06,z,2,.99,4.6);bar(0x2c4348,x,1.83,z,1.87,.751,2.8);
   for(let t of [-1,1])bar(0x171f22,x+t,.679,z,.22,.54,3.66)
  }
 }
 for(let i=0;i<8;i++){
  let x=idx<5?179:160,z=-362+i*101;
  for(let j=0;j<3;j++){
   let u=x+4*j;bar(0x303d47,u,.865,z,3.22,.841,2.37);bar(j===1?0xe5a43e:0xd5d7ce,u,1.71,z,2.94,1.28,2.22)
  }
  bar(0xf1e7c9,x+8,.352,z+4,21,.069,.27)
 }
 for(let i=-3;i<=3;i++){
  let x=idx<5?249:198,z=i*96+38;
  bar(0x818d91,x,11,z,.52,22,.52);bar(0x414954,x,22,z,1.01,1.32,6);
  for(let k of [-2,0,2])bar(0xfff3cb,x-.54,22,z+k,.23,1.09,1.54)
 }
 for(let i=0;i<16;i++){
  let u=-191-i%4*83,v=(Math.floor(i/4)-1.5)*174;
  bar(0x63676a,u,.14,v,4,.15,151);
  for(let s of [-1,1]){
   let w=17+10*hash(i,32),h=6+6*hash(i,idx);
   bar(0xd5d0bb,u+25*s,h*.5,v,w,h,43);bar(0x697982,u+25*s,h,v,w+1,.93,44)
  }
 }

 const mesh=A.mesh(),fence=metal.mesh();scene.add(mesh,fence);forestTiles.push({a,m:mesh},{a,m:fence})
}

const cragRock=new T.DodecahedronGeometry(1,0);
function shortField(a,idx){
 const local=new Batch(),lights=new Batch(),yaw=-a.heading*R,half=a.run/2,r=a.width/2,crag=a.tier===3;
 const pt=(x,y,z)=>{let [u,v]=world(a,x,z);return [u,a.h+y,v]};
 function box(c,x,y,z,w,h,d,on=false){(on?lights:local).box(c,...pt(x,y,z),w,h,d,0,yaw)}
 const stripe=(x,z,w,d,c=0xf3f1e5)=>box(c,x,.54,z,w,.02,d,true);
 if(a.pier){
  let len=half-60,mid=-half+len/2;
  box(0x929997,0,-1.31,mid,a.width+3,2.42,len);
  for(let u of [-1,1]){
   box(0x5d6365,u*(r-3),-2.8,mid,3.3,3.86,len);
   box(0xe5decd,u*(r+.93),.063,mid,.9,.54,len)
  }
  for(let z=-half+3;z<-62;z+=33){
   box(0x848682,0,-4.6,z,a.width,2,5);
   for(let x of [-r+4,0,r-4]){
    box(0x70777a,x,-11,z,3.5,18,3.5);box(0x434c51,x,-13.3,z,5.4,4,5.4)
   }
  }
 }
 let pavement=new T.Mesh(new T.PlaneGeometry(a.width,a.run),surface);
 pavement.rotation.order='YXZ';pavement.rotation.set(-PI/2,yaw,0);pavement.position.set(a.x,a.h+.48,a.z);pavement.receiveShadow=true;
 box(0x7a7262,0,.16,0,a.width+1.45,.56,a.run);
 for(let z=-half+35;z<=half-35;z+=21)stripe(0,z,.35,10);
 for(let s of [-1,1]){
  stripe(s*(r-.48),0,.21,a.run-2);
  for(let x of [-1,1])for(let k=0;k<3;k++)stripe(x*(.23+k*.245)*r,s*(half-5),r*.133,7);
  for(let j=0;j<=Math.ceil(a.run/28);j++){
   let z=mix(-half,half,j/Math.ceil(a.run/28));
   box(0x2e3339,s*(r+.54),.68,z,.288,.51,.288);box(0xfff0b6,s*(r+.54),.97,z,.34,.15,.34,true)
  }
  for(let j=-2;j<=2;j++)box(0x53ffaf,j*r*.42,.69,s*(half+.8),.54,.36,.46,true);
  let cv=document.createElement('canvas');cv.width=cv.height=128;
  let g=cv.getContext('2d');g.fillStyle='#f8f5e5';g.font='bold 93px Arial';g.textAlign='center';g.fillText(pad((a.heading/10+(s<0?18:0))%36||36),64,100);
  let tex=new T.CanvasTexture(cv);tex.anisotropy=4;
  let mesh=new T.Mesh(new T.PlaneGeometry(r*1.13,10),new T.MeshBasicMaterial({map:tex,alphaTest:.28}));
  mesh.position.set(...pt(0,.57,s*(half-16)));mesh.rotation.order='YXZ';mesh.rotation.set(-PI/2,yaw+(s<0?PI:0),0,'YXZ');scene.add(mesh);airside.push({a,m:mesh});
  if(!crag)for(let j=0;j<4;j++){
   let x=-s*(r+5+j*2.1),z=s*(half-a.aim);
   box(0xe1dbc7,x,.81,z,1.72,.97,1);
   let m=new T.Mesh(new T.BoxGeometry(1.57,.51,.19),new T.MeshBasicMaterial({color:0xff2720}));
   m.position.set(...pt(x,1,z+s*.548));m.rotation.y=yaw;scene.add(m);papis.push({m,a,s,j})
  }
 }
 box(0x928f81,r+20,.144,0,44,.418,62);
 let accent=crag?0xb3432d:[0xb45835,0x307788,0x2e6159][idx%3];
 for(let k of [-1,1]){
  let x=r+35,z=k*14;
  box(0xd8d0bb,x,3,z,14,6,19);box(accent,x,6.19,z,15,.58,20);
  box(0x29434a,x-7,2.78,z,.232,5,15);
  for(let i=-3;i<4;i++)box(0xa8b4ad,x-7.12,2.78,z+2*i,.14,5,.095);
  stripe(r+17,z,14,.27,0xffcb44)
 }
 for(let k=0;k<6;k++)box(k%2?0xfff9eb:0xe65e28,r+21,1+k*1.5,41,.127,1.5,.127);
 for(let k=0;k<7;k++)join(local,k%2?0xfe682e:0xfff9eb,pt(r+21+k*.59,9-k*.122,41),pt(r+21+(k+1)*.59,9-(k+1)*.122,41),.47-.044*k);
 if(crag){
  for(let n=0;n<116;n++){
   let across=127+hash(n,84)*390,along=(hash(n,18)-.5)*547;
   let [u,v]=world(a,across,along),y=land(u,v),r=8+hash(n,5)*18;
   local.add(cragRock,n%2?0x766f66:0x56595a,u,y-r*.48,v,r,r*(.72+hash(n,1)),r*1.34,0,hash(n,6)*PI,.37)
  }
  for(let n=0;n<496;n++){
   let u=n%4?104+hash(n,71)*546:-97-hash(n,312)*481,v=(hash(n,141)-.5)*1580;
   let [x,z]=world(a,u,v),y=land(x,z),r=7+hash(n,30)*14;
   if(y>1780||y<480||Math.abs(y-land(x+12,z))>6.6||Math.abs(y-land(x,z+12))>6.6)continue;
   local.add(pineGeo,n%2?0x25443b:0x365343,x,y+r*.28,z,r*.186,r*1.24,r*.186,0,n*2.39);
   local.add(pineGeo,0x4d6a54,x,y+r*.73,z,r*.128,r*.74,r*.128,0,n)
  }
  for(let i=-7;i<=7;i++)for(let j=0;j<3;j++)box(j%2?0x5a4d44:0x746757,-16-j*1.69,-4.3-j*7,i*11,3.4,9,11);
  for(let i=-6;i<=6;i++)box(i%2?0xff7926:0xfff9eb,-15,.87,i*12,.26,1.8,.26)
 }else{
  for(let i=0;i<27;i++){
   let u=(i%2?-1:1)*(r+22+hash(i,idx)*61),v=(hash(i,283)-.5)*(a.run-23);
   if(u>0&&Math.abs(v)<57)continue;
   let [x,z]=world(a,u,v),y=land(x,z);if(y<2)continue;
   let h=7+hash(17,i)*9,tip=[x+1.8,y+h,z];
   join(local,0x775c3e,[x,y-.37,z],tip,.235);
   for(let j=0;j<10;j++){
    let q=j*2.4+i,dx=Math.sin(q),dz=Math.cos(q),t=[x+1.8+dx*5,y+h-1.4,z+dz*5];
    local.quad(j%2?0x537734:0x38623c,tip,[x+1.8+dx*2-dz*.66,y+h+1,z+dz*2+dx*.66],t,[x+1.8+dx*2+dz*.66,y+h+1,z+dz*2-dx*.66])
   }
  }
 }
 let group=new T.Group();group.add(local.mesh(),lights.mesh(glow),pavement);scene.add(group);fieldProps.push({a,group})
}

function airport(a,idx){
 if(a.tier>=2)return shortField(a,idx);
 airfieldDetails(a,idx);
 const len=a.run,H=a.h,yaw=-a.heading*R;
 let local=new Batch(),lamps=new Batch();
 function bx(c,x,y,z,w,h,d,lit=false){let [u,v]=world(a,x,z);(lit?lamps:local).box(c,u,H+y,v,w,h,d,0,yaw)}
 let pavement=new T.Mesh(new T.PlaneGeometry(a.width,len),asphalt8(a));
 pavement.rotation.order='YXZ';pavement.rotation.set(-PI/2,yaw,0);pavement.position.set(a.x,H+.48,a.z);pavement.receiveShadow=true;scene.add(pavement);airside.push({a,m:pavement});
 function line(x,z,w,d,c=0xf2eee0){bx(c,x,.536,z,w,.024,d,true)}
 bx(0x676562,0,.204,0,a.width+10,.4,len);
 for(let sign of [-1,1]){
  let r=a.width*.5;
  bx(0x393936,sign*(r+.16),.421,0,.35,.042,len);
  for(let j=0;j<7;j++){
   let c=j%2?0x869858:0x81934f;
   bx(c,sign*(r+10+j*9),.021,0,9,.081,len+164)
  }
  for(let z=-len/2+45;z<len/2;z+=60){
   bx(0x40474a,sign*(r+2.415),.418,z,.477,.067,1.18);
   bx(0x767674,sign*(r+2.415),.463,z,.331,.046,.938)
  }
 }
 bx(0x605d59,145,.12,0,28,.46,len-120);
 bx(0x999790,222,.09,0,174,.42,935);
 for(let i=-1;i<=1;i++){
   const z=i*(len*.5-94);
   bx(0x5b5b57,85,.14,z,110,.48,35);
   for(let j=0;j<4;j++)line(64+j*.9,z,.33,29,0xffc753);
   line(101,z,77,.39,0xfcd268);
   litSign(a,47,z+20,'A'+(2-i)+'  →',yaw);
   for(let n=0;n<12;n++){
    let angle=(n+.5)/12*PI/2,u=123+22*Math.sin(angle),v=z+(i===-1?1:-1)*22*(1-Math.cos(angle)),q=world(a,u,v);
    lamps.box(0xffcc52,q[0],H+.55,q[1],3.1,.03,.43,0,yaw+angle*(i===-1?-1:1))
   }
 }
 line(145,0,.48,len-120,0xffcc55);

 for(let s of [-1,1]){

  for(let z=-len/2+5;z<len/2;z+=38){
    bx(0x33302a,(a.width*.5+1.25)*s,.63,z,.53,.52,.53);
    bx(0xffffd4,(a.width*.5+1.25)*s,1,z,.56,.36,.56,true);
    bx(0x718dff,145+13.5*s,.59,z,.53,.47,.53,true);
    if(s===1)bx(Math.abs(z)>len/2-680&&Math.round(z/38)%2?0xff654c:0xede7d6,0,.505,z,.173,.037,.215,true)
  }
  for(let i=-6;i<=6;i++)if(i){

   bx(0x6afeb1,i*a.width*.073,1,s*(len/2-5),.9,.36,.75,true)
  }

  for(let k=1;k<=9;k++)bx(0xffdc99,0,1,s*(len/2+k*28),k===6?26:4,.58,.86,true);
  // Angular runway stencils in a 6 x 10 grid.
  let cv=document.createElement('canvas');cv.width=cv.height=512;let ctx=cv.getContext('2d');
  ctx.scale(32,44);ctx.translate(1,.83);ctx.fillStyle='#e3e2d4';
  let number=pad(((a.heading/10+(s<0?18:0))%36)||36);
  const bands=['abcedf','bc','abged','abgcd','fgbc','afgcd','afgcde','abc','abcdefg','abfgcd'];
  for(let c of number){
   let seq=bands[+c];ctx.save();if(c==='1')ctx.translate(-2,0);
   for(let [id,x,y,w,h] of [['a',.52,0,4.96,1.21],['b',4.56,.4,1.44,4.54],['c',4.56,4.97,1.44,4.64],['d',.48,8.79,5.04,1.21],['e',0,4.96,1.43,4.62],['f',0,.42,1.43,4.56],['g',.52,4.39,4.96,1.22]]){
    if(seq.includes(id))ctx.fillRect(x,y,w,h)
   }
   ctx.restore();ctx.translate(8,0)
  }
  let tex=new T.CanvasTexture(cv);tex.anisotropy=8;tex.colorSpace=T.SRGBColorSpace;
  let mesh=new T.Mesh(new T.PlaneGeometry(18.6,33),new T.MeshLambertMaterial({map:tex,transparent:true,alphaTest:.32,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));let [x,z]=world(a,0,s*(len/2-74));

  mesh.position.set(x,H+.493,z);mesh.rotation.order='YXZ';mesh.rotation.x=-PI/2;mesh.rotation.y=yaw+(s<0?PI:0);scene.add(mesh);airside.push({a,m:mesh});
  for(let j=0;j<4;j++){
   let u=-s*(44+7.6*j),v=s*(len/2-283),[xx,zz]=world(a,u,v);
   bx(0xe5e8d9,u,1.28,v,3.36,1.09,1.86);
   for(let q of [-1,1])bx(0x353c43,u+q,.52,v,.18,1.04,.19);
   let m=new T.Mesh(new T.BoxGeometry(3.12,.986,.25),new T.MeshBasicMaterial({color:0xff2921}));
   [xx,zz]=world(a,u,v+s*1.075);m.position.set(xx,H+1.33,zz);m.rotation.y=yaw;papis.push({m,a,s,j});scene.add(m)
  }
 }
 if(idx>=5){
  // Regional terminals, hangars, windsocks and five island landmarks.
  let accent=[0xe26b34,0x34749a,0x17a88f,0x6e8954,0x963b42][(idx-5)%5];
  for(let j=-1;j<=1;j++){
   bx(0xe2ded6,231,7,71*j,48,14,66);bx(accent,231,15,71*j,52,2,69);
   bx(0x2b546c,206,7,71*j,2,9,60);
   for(let i=-4;i<=4;i++)bx(0xbacec8,205,7,71*j+i*7,.6,10,.38)
  }
  for(let n=0;n<4;n++){
   let z=170+72*n;
   bx(0xd0d6d6,210,9,z,61,18,61);bx(0x475863,179,8,z,2,15,49);
   bx(accent,210,18,z,63,2,64);line(169,z,42,.56,0xffce4d)
  }
  bx(0xdde0ce,172,16,-163,10,32,10);bx(0x1f4055,172,34,-163,18,6,18);bx(accent,172,38,-163,20,2,20);
  bx(0xf53b20,172,41,-163,1.5,3,1.5,true);
  for(let q of [-1,1]){
   bx(0xededed,58,6,710*q,.26,12,.26);
   for(let i=0;i<6;i++)bx(i%2?0xf1ede2:0xff5018,58+i*.87,11.7-i*.17,710*q,1,1.7-i*.19,1.7-i*.19)
  }
  for(let n=0;n<39;n++){
    let u=390+n%6*54,v=(Math.floor(n/6)-4)*65,h=4+hash(n,idx)*6;
    bx(0xe6decc,u,h*.5,v,25,h,21);bx(n%2?accent:0x657481,u,h,v,28,1.3,24)
  }
  if(idx===6)for(let i=0;i<13;i++){
   let q=world(a,-445,820);local.tube(i===12?0x382936:i%3?0xf1ede1:0xcb4836,q[0],H+3+i*6,q[1],i>10?9:10-i*.37,6,i>10?9:10-i*.37);
   bx(0xffefac,-445,69,820,16,5,16,true)
  }
  if(idx===5)for(let i=0;i<4;i++){let q=world(a,-408,485-i*225);bx(0xd5d6db,-408,17,485-i*225,14,34,14);local.orb(0xf7f9fc,q[0],H+42,q[1],21,21,21)}
  if(idx===7)for(let i=0;i<6;i++){
   bx(accent,-405,30,212*i-560,7,60,8);bx(0xf4e6cf,-405,62,212*i-560,102,4,6);bx(0x404951,-405,49,212*i-560,13,9,11)
  }
  if(idx===8)for(let i=0;i<21;i++)bx(i%2?0xf6efdc:0xcf3630,-462,4+i*8,370,11-i*.42,8,11-i*.42);
  let group=new T.Group();group.add(local.mesh(),lamps.mesh(glow));scene.add(group);fieldProps.push({a,group});return
 }
 // Terminal with a glass curtain wall, apron gates, floodlights and maintenance hangars.
 for(let i=-3;i<=3;i++){
   let z=i*89;
   bx(0xdcdcdc,292,12,z,64,23.9,88);
   bx(0x2c5465,259,13,z,2.5,17,87);
   bx(0x83939b,292,25,z,79,2,88);
   for(let j=-4;j<=4;j++)bx(0xb9c3c6,257.5,13,z+j*9.3,.82,18,.52);
   for(let h of [6,14,21])bx(0xc6d0cf,257,h,z,1.1,.54,87);
   bx(0xb8b8b2,243,6,z,30,4,4);bx(0x566672,227,6,z,4,6,7);
   bx(0xeff1e8,243,8.1,z,33,.18,4.2);
   line(201,z,.4,59,0xfec54b);line(201,z-29,15,.46,0xfec54b);
   bx(0x474948,253,13,z+33,.52,26,.52);bx(0xfff2d4,253,26,z+33,4,.68,2,true);
   if(i%2===0){
    const apron=model(i===0?0:8);
    apron.position.set(...[world(a,198,z)[0],H+apron.userData.gearH+.36,world(a,198,z)[1]]);
    apron.rotation.y=yaw-Math.PI/2;apron.traverse(m=>{m.castShadow=false;m.receiveShadow=false});
    scene.add(apron);forestTiles.push({a,m:apron})
   }
 }
 for(let i=0;i<5;i++){
   let z=545+i*111;
   bx(0xd3d3cf,235,14,z,94,28,96);bx(0x52616a,235,29,z,98,2,102);
   bx(0x33444c,187,11,z,3,22,83);bx(0xeb912e,185,23,z,4,1.7,92);
   for(let k=-4;k<=4;k++)bx(0xacb7ba,185,11,z+k*9,.6,21,.48);
   bx(0x92928c,194,.1,z,74,.29,96)
 }
 for(let [y,w,h,c] of [[31,13,62,0xd9d9ce],[5,32,9,0x7e929a],[52,17,4,0x283644],[58,24,5,0x354651],[64,25,8,0x215169],[69,30,2,0xe5e6e3],[71,19,2,0x24344b],[81,.7,22,0xe15a37]])bx(c,225,y,387,w,h,w);
 bx(0xff381c,225,92,387,1.6,1.2,1.6,true);
 for(let side of [-1,1]){
  bx(0x837d60,side*38,.11,0,4,.19,len);
  for(let z=-len/2;z<len/2;z+=271){
   let h=.982+hash(Math.floor(z),idx)*.53;
   for(let j=0;j<6;j++)bx(j%2?0xeceee8:0xe2371a,side*84,.25+j*h/6,z,.253,h/6,.253)
  }
 }
 // Connected blocks on the airfield terrace. Every building has its own
 // lot and a nine-point foundation check against the collision mesh.
 for(let row=-6;row<=6;row++){
  const z=row*199;
  bx(0x636663,736,.164,z,770,.138,13);
  for(let k=0;k<22;k++)bx(0xbcbba7,362+k*35,.246,z,12,.016,.21)
 }
 for(let col=0;col<=7;col++){
  let u=351+col*109;
  bx(0x52595c,u,.205,0,12,.109,2402);
  for(let k=0;k<72;k++)bx(0xbdb9a5,u,.28,k*33-1178,.29,.023,12);
  if(col===7)continue;
  for(let row=-6;row<6;row++)for(let j=0;j<3;j++){
   const seed=(row+7)*113+col*11+j+idx*1177;
   if(hash(seed,41)<.243)continue;
   const x=u+54+(hash(seed,4)-.5)*20,z=row*199+39+j*60;
   let w=34+21*hash(seed,5),d=25+18*hash(seed,27);
   let low=Infinity,high=-Infinity;
   for(let i of [-1,0,1])for(let k of [-1,0,1]){
    let h=land(...world(a,x+(w*.5+4)*i,z+(d*.5+4)*k));
    low=Math.min(h,low);high=Math.max(h,high)
   }
   if(high-low>1.04||low<3||Math.abs(high-H)>.82)continue;
   let t=hash(seed,18),central=Math.exp(-Math.pow((x-815)/294,2)-Math.pow((z-252)/576,2));
   const floors=2+Math.floor(t*t*(4+19*central)),h=3.65*floors,base=high-H;
   let wall=[0xd4c8b6,0xa8b2b5,0xbda99b,0xdddace,0x9aa5a8,0xc8c4b5][seed%6],dark=seed%3===0?0x354c58:0x53636a;
   bx(0x979892,x,base+.13,z,w+6,.43,d+6);
   bx(wall,x,base+h/2,z,w,h,d);
   bx(seed%6?0x737979:0x9b6551,x,base+h,z,w+.83,.79,d+.83);
   bx(0xa8b0af,x-w*.23,base+h+1.34,z+d*.19,w*.33,2.14,d*.27);
   if(floors>6)bx(0x626e77,x+w*.18,base+h+2.16,z-d*.15,6,4.19,6);
   for(let k=0;k<floors;k++)bx(dark,x,base+2.3+k*3.65,z,w+.19,1.8,d+.19);
   for(let n of [-2,-1,0,1,2])bx(wall,x,base+h*.5,z+d*.222*n,w+.35,h,1.26);
   for(let n of [-1,0,1])bx(wall,x+w*.35*n,base+h*.5,z,1.42,h,d+.37)
  }
 }

 let group=new T.Group();group.add(local.mesh(),lamps.mesh(glow));scene.add(group);fieldProps.push({a,group})
}
airports.forEach(airport);
// Static, unassisted carrier decks. Chart, ground sampling and runway selection share the same coordinates.
for(let [code,name,x,z,heading] of [['CV1','Kestrel Deck',8200,-9600,30],['CV2','Meridian Deck',-23200,15700,310],['CV3','North Star Deck',42200,23600,190]]){
 const a={code,name,x,z,h:19,run:318,width:63,heading,tier:4,kind:'Carrier',aim:38};
 ships7.push(a);airports.push(a);
 const b=new Batch(),lights=new Batch();
 function bx(c,x,y,z,w,h,d,m=b){let [u,v]=world(a,x,z);m.box(c,u,y,v,w,h,d,0,-heading*R)}
 bx(0x505d67,0,6,0,39,18,288);bx(0x77818b,0,13,0,53,8,306);
 bx(0x343e46,0,18.35,0,63,2.26,318);
 for(let s of [-1,1]){
  bx(0xc4cccd,s*15,19.51,0,.244,.04,316);
  bx(0xe3a84b,s*19.2,19.51,0,.283,.04,316);
  for(let j=-152;j<=152;j+=8){
   bx(0x769cac,s*31.61,16,j,2.1,2.2,5.86);
   bx(0xf1f9f9,s*15.3,19.588,j,.194,.186,.434,lights);
   if(s>0)bx(0xe3e6e3,0,19.529,j,.467,.04,4.937)
  }
  for(let j=0;j<4;j++)bx(0xcbd1ce,s*(3+j*3),19.537,149,1.36,.052,13)
 }
 for(let [y,w,h,d,c] of [[25,10,12,36,0x7e8a93],[33,8,7,25,0x98a1a5],[37,11,2,29,0x274157],[39,12,2,30,0xc7c8c3],[45,4,11,6,0x87929a],[55,.75,17,.75,0x878e96]])bx(c,25,y,-16,w,h,d);
 for(let j of [-1,1]){let [u,v]=world(a,25,-16+j*8);b.orb(0xe4e9e6,u,42,v,2.232,2.232,2.232)}
 let group=new T.Group();group.add(b.mesh(matte),lights.mesh(glow));scene.add(group);fieldProps.push({a,group})
}

const rotors=[];
for(let i=0;i<12;i++){
 const x=-1370-i*136,z=3450+Math.sin(i*.7)*300,h=land(x,z);
 sc.tube(0xdedfd9,x,h+54,z,3,111,3);let b=new Batch();b.orb(0xeeeee5,0,0,0,6,6,6);
 for(let j=0;j<3;j++){let a=TAU*j/3;b.orb(0xfcfcf9,Math.cos(a)*24,Math.sin(a)*24,0,25,2.2,1,0,0,a)}
 let fan=b.mesh();fan.position.set(x,h+110,z);rotors.push(fan);scene.add(fan)
}
for(let a of extras91){airports.push(a);shortField(a,airports.length-1)}
scene.add(sc.mesh(),beams.mesh(glow));
let climate7=0;
const haze7=C(0xffffff),blue7=C(0xffffff),weatherNames=['Calm','Breeze','Showers','Overcast'];
function cycle7(){climate7=(climate7+1)%4;$('#weather7').textContent=weatherNames[climate7];if(flight)message(weatherNames[climate7]+' · '+[0,9,17,24][climate7]+' kt from 290°')}
function wind7(s){
 const t=s.elapsed+Math.sin(s.z*.003)*.3,g=climate7*(.4*Math.sin(t*1.7)+.2*Math.sin(t*3.57)+.39*Math.sin(t*.59)),v=([0,9,17,24][climate7]/K+g)*(.68+.32*smooth(0,170,s.agl));
 return {x:.94*v,z:.342*v,gust:g,rise:g*.84}
}
// World-space lobes. The camera crosses each volume and visibility falls inside.
const banks7=[],sphere7=new T.SphereGeometry(1,12,8);
const vapour7=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,uniforms:uni,vertexShader:`
 varying vec3 local7; varying vec3 eye7;varying float dist7;
 void main(){
  local7=position;eye7=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  vec4 pt=modelMatrix*vec4(position,1.);dist7=length(cameraPosition-pt.xyz);
  gl_Position=projectionMatrix*viewMatrix*pt;
 }`,fragmentShader:`
 uniform sampler2D veil;uniform vec3 haze,sunlight,dir;
 varying vec3 local7; varying vec3 eye7;varying float dist7;
 void main(){
  vec3 ray=normalize(local7-eye7);float thick=min(length(local7-eye7),2.*dot(ray,local7));
  if(thick<.035||dist7>24500.)discard;
  float density=0.,bounce=0.,light=0.;
  for(int j=0;j<6;j++){
   vec3 p=local7-ray*(thick*(float(j)+.5)/6.);
   vec2 warp=vec2(p.x+.72*p.z,p.y+.43*p.z);
   float mass=texture2D(veil,warp*.217).r;
   float curl=texture2D(veil,(p.zy-p.xy*.57)*.72+mass*.47).r;
   float edge=texture2D(veil,warp*1.97+curl*.31).r;
   float grain=(mass-.852)*1.25+(curl-.854)*.682+(edge-.85)*.314;
   float d=smoothstep(.03,.331,.792-length(p)+grain)*smoothstep(-.619,-.368,p.y+grain*.138);
   density+=d;
   light+=d*smoothstep(-.41,.805,dot(dir,p)*.84+p.y+grain*.86);
   bounce+=d*max(0.,p.y+.28);
  }
  if(density<.015)discard;
  float tau=density*thick*.424;
  float opacity=(1.-exp(-tau))*(1.-smoothstep(12800.,24500.,dist7));
  float rim=pow(max(0.,dot(dir,ray)),5.);
  vec3 col=mix(haze*vec3(.397,.47,.581),sunlight*1.31,clamp((light+.195*bounce)/density,0.,1.));
  col+=sunlight*(.126+.923*rim)*exp(-tau*.748);
  gl_FragColor=vec4(mix(col,haze,smoothstep(5200.,23300.,dist7)),opacity);
  #include <colorspace_fragment>
 }`});
for(let i=0;i<548;i++){
 let group=new T.Group(),x=i===0?1340:(hash(i,714)-.5)*160000,z=i===0?-5310:(hash(i,178)-.5)*160000;
 if(i>0&&Math.hypot(x+2900,z+11060)<3340)z+=6890;
 let mass=.67+hash(i,932)*.56;
 group.position.set(x,946+hash(i,923)*299,z);
 for(let j=0;j<8;j++){
  let m=new T.Mesh(sphere7,vapour7),t=j/7,dy=mass*(196+hash(i+81,j)*288+382*Math.sin(PI*t)**3);
  m.position.set((t-.5)*mass*2776+hash(i,j)*173,dy*.51,(hash(i,j+61)-.5)*1240*mass);
  m.scale.set(mass*(421+hash(i,j)*553),dy,mass*(496+hash(j+24,i)*446));group.add(m)
 }
 group.visible=false;scene.add(group);banks7.push({x,z,y:group.position.y,group})
}
const shower7=new T.BufferGeometry(),rainPts=[];
for(let i=0;i<1100;i++){let x=hash(i,8)*90-45,y=hash(2,i)*60-30,z=hash(i,13)*90-45;rainPts.push(x,y,z,x+.31,y-1.34,z+.15)}
shower7.setAttribute('position',new T.Float32BufferAttribute(rainPts,3));const rain7=new T.LineSegments(shower7,new T.LineBasicMaterial({transparent:true,opacity:.29,color:0xcdddea,depthWrite:false}));scene.add(rain7);
function weatherFrame7(x,y,z){
 let mist=0;
 for(let c of banks7){
  let g=c.group;
  g.position.set(c.x+clock*climate7*3.4,c.y-climate7*343,c.z+clock*climate7*1.19);
  let distance=cam.position.distanceToSquared(g.position);g.visible=distance<25500**2;
  if(g.visible&&distance<4300**2)for(let m of g.children){
   let d=cam.position.clone().sub(g.position).sub(m.position).divide(m.scale).length();
   mist=Math.max(mist,(1-smooth(.411,.869,d))*smooth(-.605,-.326,(cam.position.y-g.position.y-m.position.y)/m.scale.y))
  }
 }
 if(climate7===3)mist=Math.max(mist,.898*smooth(964,1264,y)*(1-smooth(1720,2066,y)));
 uni.inside7.value=mist;let veil=(1-smooth(1630,3720,y))*climate7/3;
 uni.skyTop.value.copy(blue7).lerp(C(0x8396a7),veil).lerp(C(0x03091a),smooth(5800,24100,y));
 uni.haze.value.copy(haze7).lerp(C(0xa7b4bf),veil).lerp(C(0x49658c),smooth(9810,28500,y));
 scene.fog.color.copy(uni.haze.value).lerp(C(0xe4ebee),mist);scene.fog.density=.000041+veil*veil*.00024+.0207*mist;
 bounce9.intensity=uni.tint.value*(1-.8*veil)*1.92;sun.intensity=(uni.tint.value<.8?3.96:4.27)*(1-.56*veil-.286*mist);
 rain7.visible=climate7===2&&y<1479;rain7.position.copy(cam.position);rain7.position.y-=clock*34%14
}

function timeOfDay(evening){
 uni.dir.value.set(-.186,evening?.059:.098,.977).normalize();sun.position.copy(uni.dir.value);
 uni.skyTop.value.set(evening?0x291953:0x013779);uni.haze.value.set(evening?0xfdb988:0xc1ddff);scene.fog.color.copy(uni.haze.value);
 uni.sunlight.value.set(evening?0xffac60:0xffdfbb);sun.color.copy(uni.sunlight.value);sun.intensity=evening?3:2.9;
 hemi.intensity=evening?1.32:1.59;uni.tint.value=evening?.57:1;
 haze7.copy(uni.haze.value);blue7.copy(uni.skyTop.value)
}
function scenery(x,y,z){
 sea.position.set(x,0,z);weatherFrame7(x,y,z);
 for(let t of farTiles){let d=Math.hypot(x-t.cx,z-t.cz);t.m.visible=d<49200;t.m.geometry=d<t.near?t.geo:t.distant;t.sh.visible=d<t.near}
 for(let {a,m} of airside)m.visible=Math.hypot(x-a.x,z-a.z)<14700;

 for(let {a,group} of fieldProps)group.visible=Math.abs(x-a.x)<14700&&Math.abs(z-a.z)<14700;
 for(let {a,m} of forestTiles)m.visible=Math.hypot(x-a.x,z-a.z)<5900;
 for(let {m,a,s,j} of papis){
  const distance=(z-m.position.z)*Math.cos(a.heading*R)-(x-m.position.x)*Math.sin(a.heading*R);
  m.visible=distance*s>0&&Math.abs(distance)<6000;
  if(m.visible){
   let d=Math.abs(distance),eye=flight?st.y+.53+plane.userData.gearH+P.L*.048:y;
   let angle=Math.atan2(eye-m.position.y,d)/R;
   m.material.color.set(angle>[3.5,3+1/6,3-1/6,2.5][j]?0xfffee7:0xff2108);
   m.scale.set(Math.max(1,d/1990),Math.max(1,d/505),1)
 }
 }
 for(let t of copses){
  t.obj.visible=Math.abs(x-t.x)<11500&&Math.abs(z-t.z)<11500;
  if(t.obj.visible)t.obj.count=Math.floor(t.obj.instanceMatrix.count*(flight?resolution<.91?.69:1:.22))
 }
}

const K=1.94384,FT=3.28084,keys=new Set(),has=k=>keys.has(k),axis=(a,b)=>Number(has(a))-Number(has(b)),hasTouch=navigator.maxTouchPoints>0;
let touchMode=hasTouch&&Boolean(window.matchMedia?.('(pointer: coarse)').matches);
let plane,P,gear,props,st,flight=false,blocked=false,finished=false,view=0,rollStick=0,pitchStick=0,orbit=0,tilt=.25,drag=null,zoom=1,scale=1,W=1,H=1,clock=0,popup='',alertTime=0;
const save=arcade?.save??((k,v)=>{try{localStorage.setItem('fl-'+k,v)}catch{}}),read=arcade?.read??((k,v)=>{try{return localStorage.getItem('fl-'+k)??v}catch{return v}});
let selection=clamp(+read('plane',0)||0,0,55),logged=Number(read('landings',0)),best=Number(read('best',0));
const hud=$('#hud'),ctx=hud.getContext('2d');
let resolution=1;
if(renderer.shadowMap){
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00013;sun.shadow.normalBias=.012;scene.add(sun.target)
}
function resize(){
 W=innerWidth;H=innerHeight;scale=Math.min(1.35,devicePixelRatio||1,Math.sqrt(1850000/(W*H)));
 renderer.setPixelRatio(scale*resolution);renderer.setSize(W,H,false);hud.width=Math.round(W*scale);hud.height=Math.round(H*scale);ctx.setTransform(scale,0,0,scale,0,0);
 cam.aspect=W/H;cam.updateProjectionMatrix()
}
window.addEventListener('resize',resize);resize();
// Attitude rates are integrated separately from the flight path. Distances are metres.
const lag=(a,b,k,dt)=>a+(b-a)*(-Math.expm1(-k*dt));
for(let p of fleet){
 const aerobatic=p.type==='sport'||p.type==='bi'||p.military&&p.id!==13||p.id===51,business=p.type==='rear',transport=(p.L>=18||p.type==="classic")&&p.type!=="glide"&&!business;
 const weight=clamp((p.L-7)/48,0,1);
 Object.assign(p,{aerobatic,weight,
  limit:aerobatic?Infinity:(transport?67:business?85:90)*R,
  rollSpeed:(aerobatic?(p.type==='bi'?130:198):p.type==='glide'?42:transport?mix(49,25,weight):business?61:76)*R,
  pitchSpeed:(aerobatic?52:transport?mix(23,12,weight):29)*R,
  maxPitch:(aerobatic?82:transport?31:48)*R,
  thrust:p.id===55?0:p.id===50?2.43:p.id===51?16:p.id===52?6.6:p.id===53||p.id===54?3.8:p.fast?(p.id===10?5.7:8.4):p.jet?mix(5.1,3.66,weight):aerobatic?5.1:3.48,
  vr:Math.ceil(p.vs*1.06),reference:Math.ceil(p.vs*1.23)})
}
let assist=read('controls3','1')!=='0',shortThrow=read('fine','0')==='1';
function spawn(p,a,start=1){
 const final=start===2,ground=start===1;
 const [x,z]=world(a,0,ground?a.run/2-Math.min(154,a.run*.077):final?a.run/2+3100:a.run/2+3900);
 const v=ground?0:final?p.reference/K:Math.min(velocity(p)*.76,Math.max(89,p.vs/K*1.83));
 const path=final?-.0508:0;
 const s={x,z,y:a.h+(ground?0:final?(3100+a.aim)*.05084:720),head:a.heading*R,bank:0,pitch:path,climb:Math.sin(path)*v,speed:v,path,
 throttle:0,engine:0,gear:start!==0,flap:final?2:ground?1:0,ground,ap:false,
 hold:0,nav:false,orbiting:false,powerAuto:false,pitchTrim:null,targetBank:0,stall:false,airTime:0,distance:0,arrived:false,landing:null,dest:airports.indexOf(a),brake:false,reverse:false,reversePower:0,
 pitchRate:0,rollRate:0,yawRate:0,trim:final?path:0,load:1,alpha:0,gearTravel:start===0?1:0,flapTravel:final?2:ground?1:0,spool:0,
 spring:0,lastV:0,elapsed:0,agl:0};
 if(!ground){s.throttle=s.engine=clamp((dragForce(s,p)+9.81*Math.sin(path))/p.thrust,.05,1);s.alpha=trimAngle(s,p);s.pitch+=s.alpha}
 return s
}
// The integrator stores true airspeed. Lift, stall and control authority use dynamic pressure.
const density7=y=>y<11000?Math.pow(1-2.25577e-5*Math.max(y,0),4.25588):.2971*Math.exp(-(y-11000)/6342);
function reheat7(p){return [11,12,14,15,17,18,34,43,44,45,46,47,49].includes(p.id);}
const fixed7=p=>[1,2,4,6,7,20,21,22,50,55].includes(p.id);
const indicated7=s=>Math.max(0,s.speed+(s.ground?s.headWind||0:0))*Math.sqrt(density7(s.y));
function velocity(p){return p.kt/K*1.095}
function trimAngle(s,p){
 let q=(p.vs/K)/Math.max(9,indicated7(s));
 return R*clamp(.75+5.7*q*q-s.flapTravel*.59,-.45,7.5)
}
function dragForce(s,p){
 const ratio=indicated7(s)/velocity(p);
 if(p.id===55)return (s.ground?.106:.27+.24*ratio**2)+(s.brake?3.5:0);
 const dragRise=(p.jet?1.3:2.2)*smooth(p.fast||p.id===34?1.18:.91,p.fast||p.id===34?1.95:1.1,s.speed/Math.max(293,340-.0038*s.y));
 const compress=p.id===51?.42:1;
 
 return compress*(p.thrust*ratio**2*(1-.107*(s.special7||0)*(p.id===46?1:0))+dragRise)+(s.ground?(s.grass?1.09+Math.min(1.78,.00051*s.speed*s.speed):.22):.17+.43*(1-s.gearTravel)+.26*s.flapTravel+.20*clamp(s.load*s.load-1,0,6))+(s.brake?s.ground?5.7-.89*p.weight:3.6:0)
}
// The geometry cache remains intact. Only the current flight's mesh is cut.
const fractured=new Map(),falling=[];
const spans8=[1,.764,.482,.179],capacity8=[1,.884,.603,.071];
const localPlane8=()=>plane,localCuts8=()=>fractured;
function clearPeer8(o){
 if(!o.cuts)return;
 for(let [m,g] of o.cuts){m.geometry.dispose();m.geometry=g}
 o.cuts.clear()
}
function shapePeer8(o,bits){
 if((o.broken||0)===bits)return;
 clearPeer8(o);o.cuts??=new Map();o.broken=bits;
 if(bits&3)cut8('port',bits&3,o);
 if(bits&12)cut8('starboard',(bits>>2)&3,o);
 if(bits&32)cut8('tail',1,o);else if(bits&16)cut8('wheel',1,o)
}
function cut8(part,stage,remote=null){
 const plane=remote?.model??localPlane8(),P=remote?fleet[remote.kind]:fleet[selection],fractured=remote?.cuts??localCuts8();
 if(!plane||!flight)return;
 plane.updateMatrixWorld(true);
 const L=P.L,B=P.B,side=part==='port'?-1:part==='starboard'?1:0,cut=spans8[stage];
 let pieces=[],box=new T.Box3();
 for(let m of plane.children){
  if(!m.isMesh||m.name==='burn7'||m.name==='scar'||part==='wheel'&&m.name!=='gear'||side&&m.name==='gear'&&(stage!==3||P.fast||P.type==='heavy'))continue;
  const old=m.geometry,attr=old.attributes,idx=old.index?.array,pos=attr.position;if(!pos?.count)continue;
  const n=pos.count,delta=new Float32Array(n),v=V();
  let max=-Infinity;
  for(let i=0;i<n;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(m.matrix).multiply(plane.scale);
   delta[i]=side?Math.min(v.x*side-B*.5*cut,.205*L+.41*Math.abs(v.x)-v.z):v.z-(part==='wheel'?.258:.236)*L;
   max=Math.max(max,delta[i])
  }
  if(max<=0)continue;
  const keep=[],drop=[],inter=[];
  for(let i=0;i<(idx?.length??n);i+=3){
   let a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
   let hits=+(delta[a]>0)+ +(delta[b]>0)+ +(delta[c]>0);
   if(!hits){keep.push(a,b,c);continue}
   if(hits===3){drop.push(a,b,c);continue}
   let p=[],q=[];
   for(let [j,k] of [[a,b],[b,c],[c,a]]){
    (delta[j]>0?q:p).push(j);
    if((delta[j]>0)!==(delta[k]>0)){
     let index=n+inter.length;inter.push([j,k,delta[j]/(delta[j]-delta[k])]);p.push(index);q.push(index)
    }
   }
   for(let [ids,arr] of [[p,keep],[q,drop]])for(let j=2;j<ids.length;j++)arr.push(ids[0],ids[j-1],ids[j])
  }
  if(!drop.length)continue;
  let intact=new T.BufferGeometry(),broken=new T.BufferGeometry();
  for(let [name,att] of Object.entries(attr)){
   let d=att.itemSize,buf=new Float32Array((n+inter.length)*d);buf.set(att.array);
   let o=n*d;for(let [a,b,u] of inter)for(let k=0;k<d;k++)buf[o++]=mix(att.array[a*d+k],att.array[b*d+k],u);
   const rebuilt=new T.BufferAttribute(buf,d);intact.setAttribute(name,rebuilt);broken.setAttribute(name,rebuilt)
  }
  intact.setIndex(keep);broken.setIndex(drop);
  if(!fractured.has(m))fractured.set(m,old);else old.dispose();
  m.geometry=intact;
  if(!remote&&m.visible){
   let piece=new T.Mesh(broken,m.material);
   m.matrixWorld.decompose(piece.position,piece.quaternion,piece.scale);piece.frustumCulled=false;
   let pt=V();for(let k of drop)box.expandByPoint(pt.fromBufferAttribute(broken.attributes.position,k).applyMatrix4(m.matrixWorld));
   pieces.push(piece);scene.add(piece)
  }else broken.dispose()
 }
 if(pieces.length){
  let centre=box.getCenter(V()),d=st.track??st.head;
  let vel=V(Math.sin(d)*st.speed*.91,st.climb,-Math.cos(d)*st.speed*.91).add(V(side*3,1.4,side?0:4).applyQuaternion(plane.quaternion));
  falling.push({centre,vel,t:0,rot:new T.Quaternion(),spin:V(.77,side*1.52,side?side*2.39:1.16),pieces:pieces.map(m=>({m,rel:m.position.clone().sub(centre),q:m.quaternion.clone()}))});
  for(let j=0;j<7;j++)puff(centre,V(j%3-1,j*.65,Math.sin(j)*2),.15+.05*j,.62+j*.06,j%2?0x6f6b68:0xe5c18c)
 }
}
function debris8(dt,remove=false){
 for(let i=falling.length-1;i>=0;i--){
  let b=falling[i];b.t+=dt;
  if(remove||b.t>6){
   for(let {m} of b.pieces){scene.remove(m);m.geometry.dispose()}
   falling.splice(i,1);continue
  }
  b.vel.y-=9.81*dt;b.vel.multiplyScalar(Math.exp(-dt*.541));b.centre.addScaledVector(b.vel,dt);
  let h=land(b.centre.x,b.centre.z)+.19;
  if(b.centre.y<h){b.centre.y=h;b.vel.y=Math.max(0,-b.vel.y*.29);b.vel.multiplyScalar(Math.exp(-dt*2.4));b.spin.multiplyScalar(Math.exp(-dt*2.58))}
  b.rot.premultiply(new T.Quaternion().setFromAxisAngle(b.spin.clone().normalize(),b.spin.length()*dt));
  for(let a of b.pieces){
   a.m.position.copy(a.rel).applyQuaternion(b.rot).add(b.centre);a.m.quaternion.multiplyQuaternions(b.rot,a.q)
  }
 }
}
function resetCuts8(){
 for(let [m,g] of fractured){m.geometry.dispose();m.geometry=g}
 fractured.clear();debris8(0,true)
}
function lose8(s,p,key,level){
 if((s[key]||0)>=level)return;
 s[key]=level;disengage(s);if(level===3&&!p.fast&&p.type!=='heavy')s.damageWheel7=true;s.pitchTrim=null;
 if(key==='tail'){s.pitchRate=Math.min(s.pitchRate,-.117);s.tailHit7=true}
 if(key==='wheel')s.tailHit7=true;
 if(s===st){
  cut8(key,level);
  const msg=key==='tail'?'Tail separated · elevator and rudder lost':key==='wheel'?'Tailwheel torn off':(key==='port'?'Left':'Right')+['',' wingtip lost',' outer wing lost',' wing torn off'][level];
  message(msg,2.7);thump8(key==='wheel'?.48:1)
 }
}
function strike8(s,p,severity){
 if(s.tail||p.id===53)return;
 s.tailHit7=true;
 if(severity>7.75){lose8(s,p,'tail',1);return}
 if([2,4,16,19,33,35,36,37,38,39,40,41,42,50,52,55].includes(p.id)&&severity>2.06){lose8(s,p,'wheel',1);return}
 if(s===st){message('Tail scrape',1.16);thump8(.3)}
}
function contact8(s,p){
 if(s.ground||s.agl>Math.max(p.B,p.L)*.78+4||s.airTime<.26)return;
 const q=bodyQ(s),foot=s===st?plane.userData.gearH:p.L*.093;
 const probe=(x,y,z)=>{
  const pt=V(x,y,z).applyQuaternion(q);
  return s.y+foot+pt.y-land(s.x+pt.x,s.z+pt.z)
 };
 let drop=Math.max(0,-s.climb);
 for(let side of [-1,1]){
  let key=side<0?'port':'starboard',level=s[key]||0;
  if(level===3)continue;
  for(let f of [.948,.73,.57,.436,.291,.186]){
   if(f>spans8[level])continue;
   let wingY=p.type==='high'?foot*.399:p.fast?.06:-foot*.31;
   let extent=p.B*.5*f;
   let z=p.L*(p.fast?.127*f-.049:p.jet?.271*f-.106:-.051);
   let gap=probe(side*extent,wingY+extent*(p.fast?.009:p.jet?.071:.043),z);
   if(gap>0)continue;
   const speed=drop+Math.max(0,side*s.rollRate)*extent+Math.max(0,-gap)*2.9;
   let next=speed>10.7||f<.45?3:speed>5.45||f<.755?2:1;
   lose8(s,p,key,next);
   s.rollRate-=side*.31;s.speed*=1-.016*next;break
  }
 }
 if(!s.tail&&p.id!==53&&s.pitch>.086){
  const aft=probe(0,foot*.093,p.L*.413);
  if(aft<-.031&&(!s.scrape8||s.elapsed>s.scrape8+.29)){
   s.scrape8=s.elapsed;strike8(s,p,drop+Math.max(0,s.pitchRate)*p.L*.37-aft*2.74);s.pitchRate=Math.min(0,s.pitchRate)
  }
 }
}

function physics(s,p,u,dt){
 const left8=capacity8[s.port||0],right8=capacity8[s.starboard||0],lost=2-left8-right8;
 if(s.tail||lost){disengage(s);s.pitchTrim=null;if(s.tail){s.pitchTrim=null;s.trim=0;s.pedal=0}}
 if(s.tail)u={...u,pitch:0,rudder:0};
 const before=s.y,fine=(shortThrow||has('ShiftLeft')||has('ShiftRight'))?.43:1;
 s.elapsed+=dt;
 // Weight the first fraction of a digital press for precise changes in attitude.
 // The real axis returns to neutral immediately, leaving damping to the airframe.
 const input=u;
 for(let key of ['bank','pitch','rudder']){
   let dir=input[key],field=key+'Throw',v=s[field]||0;
   s[field]=dir===0?0:lag(v*dir<0?0:v,dir,key==='rudder'?6.7:9,dt);
 }
 u={...input,
   bank:input.bank*(.49+.51*Math.abs(s.bankThrow)),
   pitch:input.pitch*(.61+.39*Math.abs(s.pitchThrow)),
   rudder:input.rudder*(.45+.55*Math.abs(s.rudderThrow))};
 s.pedal=lag(s.pedal||0,u.rudder*fine,8,dt);
 // Arcade reverse is hold-to-use. Keep the same spool across touchdown.
 s.reverse=p.id!==55&&!!u.reverse;
 if(s.reverse)s.powerAuto=false;
 s.reversePower=s.reverse?lag(s.reversePower,1,p.jet?2.3:3.8,dt):0;
 s.throttle=s.reverse?0:clamp(s.throttle+u.power*.40*dt,0,1);
 s.engine=s.reverse?0:lag(s.engine,s.throttle,p.jet?1.72:3.4,dt);
 s.gearTravel=clamp(s.gearTravel+(s.gear?-1:1)*dt*.58,0,1);
 s.flapTravel=lag(s.flapTravel,s.flap,2.2,dt);
 s.brake=u.brake;
 if(p.id===55){s.engine=s.throttle=s.reversePower=0;s.reverse=false}
 if(fixed7(p)){s.gear=true;s.gearTravel=0}
 const rho=density7(s.y),rootRho=Math.sqrt(rho);
 const weather=wind7(s);
 s.headWind=-weather.x*Math.sin(s.head)+weather.z*Math.cos(s.head);
 s.reheat=lag(s.reheat||0,reheat7(p)&&s.boost&&s.engine>.83&&!s.reverse?1:0,3.28,dt);
 s.special7=lag(s.special7||0,s.specialOn?1:0,1.12,dt);
 if(p.id===51){s.fuel7=Math.max(0,(s.fuel7??162)-dt*s.engine);if(!s.fuel7)s.engine=s.throttle=0}
 const equivalent=indicated7(s);
 if(p.id===55&&equivalent*K>151){s.stress7=(s.stress7||0)+dt*(equivalent*K/151)**3;if(s.stress7>.432)return 'Wing failure · VNE'}
 else s.stress7=0;
 s.spring=lag(s.spring,0,4,dt);
 const vmin=(p.vs/K)*(1-.078*s.flapTravel)*(p.id===46?1+s.special7*.225:1)/rootRho,authority=clamp(s.speed/vmin,.06,1.2),vmax=velocity(p)/rootRho;
 if(!lost&&!s.tail)flightDirector(s,p,u,dt);
 const reverseFactor=s.ground?.73:.59;
 const thrustScale=p.id===51?1:Math.pow(rho,p.id===52?.52:p.fast?.642:p.jet?.706:.953);
 const a=p.thrust*thrustScale*(1+.568*s.reheat)*(s.reverse?-reverseFactor*s.reversePower:s.engine*(1-.085*Math.max(0,(s.damage||0)-1)))-dragForce(s,p)-9.81*Math.sin(s.ground?0:s.path);
 const extraDrag=(lost*.99+(s.tail?.731:0)+(s.wheel?.086:0))*clamp((s.speed/vmin)**2,0,12);
 s.speed=Math.max(0,s.speed+dt*(a-extraDrag));
 if(s.ground&&s.brake&&s.speed<.85)s.speed=0;
 if(p.id===55&&s.tug7&&!s.tail)towStep7(s,dt);
 if(s.wheel&&s.ground&&s.speed>1){s.head+=.037*dt;s.speed=Math.max(0,s.speed-1.49*dt)}
 if(s.damageWheel7&&s.ground&&s.speed>4){s.head+=dt*.109;s.speed=Math.max(0,s.speed-1.95*dt)}
 s.lastV=lag(s.lastV,a,3,dt);
 if(s.ground){
   const tiller=clamp(u.rudder+(assist?.78:.41)*u.bank,-1,1);
   s.yawRate=lag(s.yawRate,tiller*clamp(s.speed*.06,0,1)*(.57/(1+.061*s.speed+.001*s.speed*s.speed))*fine,7.5,dt);
   s.head+=s.yawRate*dt;
   let rotate=equivalent*K/p.vr;
   const wheelLimit=([50,4,2,16,19,33,35,36,37,38,39,40,41,42].includes(p.id)?10:p.L>25?11:15)*R;
   let rotation=assist?smooth(.83,1.06,rotate)*.175*Math.max(0,u.pitch):smooth(.18,.914,rotate)*.326*clamp(u.pitch,-.108,1);
   if(p.id===55&&s.tug7&&rotate>.83)rotation=Math.max(rotation,.126);
   let raw=lag(s.pitch,rotation,3.65,dt);
   if(!assist&&raw>wheelLimit&&rotate>.51&&!s.tail){
    if(!s.scuff8){strike8(s,p,1.61+Math.max(0,(raw-s.pitch)/dt)*p.L*.149);s.spring=.132;s.pitchRate=0}
    s.scuff8=(s.scuff8||0)+dt;
    if(!s.wheel&&s.scuff8>.32&&!s.dragged8){s.dragged8=true;strike8(s,p,4.2)}
    if(s.scuff8>1.67&&rotate>.929&&s.speed>36)strike8(s,p,8)
   }else s.scuff8=0;
   s.pitch=Math.min(raw,wheelLimit);
   s.bank=0;s.path=0;s.slip=s.slipDrag9=0;s.track=null;s.rBody=s.spin=0;s.alpha=s.pitch;s.load=1;s.stall=false;
   if(!s.reverse&&!s.brake&&!s.tail&&equivalent*K>=p.vr*(assist?1:.948)/Math.sqrt(1-lost*.5)&&s.pitch>.054){
     s.ground=false;s.grass=s.paved=false;s.remaining=null;s.airTime=0;s.landing=null;s.arrived=false;s.y+=.085;
     s.bounced7=false;s.speed=Math.max(0,s.speed+s.headWind);s.path=clamp(s.pitch-trimAngle(s,p),.018,.04);s.pitch=trimAngle(s,p)+s.path;s.trim=assist?.12:0;s.departure=s.y;s.rollRate=s.pitchRate=0
   }
 }else{
   s.airTime+=dt;
   let response=(1-.23*p.weight)*(.73+.27*rootRho),rate=(1-.43*smooth(.64,1.18,s.speed/vmax))*(s.tailHit7?.76:1);
   if(lost||s.tail||!assist&&!s.ap)freeFlight(s,p,u,dt,vmin,rate,response,authority,fine);
   else {
   s.track=null;s.spin=0;s.rBody=0;s.slip=s.slipDrag9=0;
   cockpitRoll(s,p,u,dt,rate,response,authority,fine);
   if(!assist)directorFlight(s,p,u,dt,vmin,rate,response,authority,fine);
   else {
   let upright=Math.cos(s.bank),tilt=Math.sin(s.bank);
   s.stall=s.speed<vmin*(.96+.09*tilt*tilt);
   const control=p.aerobatic?upright:1;
   const glideLoss=clamp((.33-s.engine)*.35,0,.09)*smooth(1.28,1,s.speed/vmin);
   let neutral=s.ap?holdPath(s,p)+.026*tilt*tilt:s.trim-glideLoss;
   // Positive climb after rotation until 1,200 ft above the field or pilot override.
   if(s.trim>0){
    if(!assist||s.ap||u.pitch<0||s.throttle<.64||s.y-s.departure>366||s.airTime>65)s.trim=0;
    else s.trim=lag(s.trim,clamp(.06+(s.speed/vmin-1)*.23,.03,.155),2,dt)
   }else if(u.pitch&&s.trim<0)s.trim=0;
   const alpha0=trimAngle(s,p);
   let target=u.pitch*p.pitchSpeed*fine*rate*authority*control;
   if(u.pitch>0&&!p.aerobatic&&!s.ap){
     let ceiling=clamp(.17+.18*(s.speed/vmin-1),.164,.41);
     target*=1-.93*smooth(ceiling-.055,ceiling+.045,s.pitch)
   }
   if(!u.pitch&&(assist||s.ap)&&(!p.aerobatic||upright>.75||s.ap)){
      target=clamp((neutral+alpha0-s.pitch)*1.04,-p.pitchSpeed*.67,p.pitchSpeed*.67)
   }
   if(s.stall&&s.ap)disengage(s);
   if(s.stall)target=Math.min(target,-.22*(1-smooth(.72,1,s.speed/vmin))-.022);
   s.pitchRate=lag(s.pitchRate,target,(u.pitch?6.5:10)*response,dt);
   s.pitch=clamp(s.pitch+dt*s.pitchRate,-p.maxPitch,p.maxPitch);
   // Limit turn load by available lift instead of dividing by zero at knife edge.
   const speedLift=clamp((s.speed/vmin)**2,0,p.aerobatic?6.5:3.4);
   const normal=clamp(1/Math.max(.34,Math.abs(upright)),1,speedLift+1);
   let bankTurn=9.81*tilt*normal/Math.max(12,s.speed)*clamp(authority,.3,1);
   if(p.aerobatic)bankTurn=9.81*tilt*(1+u.pitch*2.95)/Math.max(13,s.speed);
   s.yawRate=lag(s.yawRate,bankTurn+u.rudder*fine*(.17-.092*p.weight)*authority,4.1,dt);
   s.head+=s.yawRate*dt;
   let liftDeficit=clamp(1-speedLift*Math.max(.05,upright),0,1);
   let sink=clamp((1-s.speed/vmin)*1.55,0,1.02);
   let pathTarget=s.pitch-alpha0-sink-.026*tilt*tilt-.063*liftDeficit;
   if(p.aerobatic)pathTarget=s.pitch-alpha0*upright-sink-.052*(1-upright);
   const rateLimit=9.81/Math.max(14,s.speed);
   let change=clamp((pathTarget-s.path)*(3.35-p.weight),-rateLimit*(p.aerobatic?4.8:2.15),rateLimit*clamp(speedLift-.48,.18,p.aerobatic?5.5:1.75));
   s.load=lag(s.load,clamp((Math.cos(s.path)+change/rateLimit)/Math.max(.45,Math.abs(upright)),-3,6),4,dt);
   s.path=clamp(s.path+change*dt,-1.5,1.49);s.alpha=s.pitch-s.path;
   if(s.pitch-s.path>.22)s.pitch=s.path+.22;
   if(s.pitch-s.path<-.17)s.pitch=s.path-.17
   }
 }
 }
 s.head=wrap(s.head);
 const horizontal=s.speed*Math.cos(s.path),track=s.ground?s.head:(s.track??s.head);
 s.x+=Math.sin(track)*horizontal*dt;s.z-=Math.cos(track)*horizontal*dt;s.distance+=s.speed*dt;
 if(!s.ground){
  s.x+=weather.x*dt;s.z+=weather.z*dt;
  if(weather.gust){s.bank+=weather.gust*.055*dt;s.pitch+=weather.gust*.014*dt}
  if(s.tailHit7)s.pitch-=.012*dt;
 }
 if(Math.abs(s.x)>98000||Math.abs(s.z)>98000){s.x=clamp(s.x,-97998,97998);s.z=clamp(s.z,-97998,97998);s.head=Math.atan2(-s.x,s.z);s.bank=0;s.track=null;disengage(s);s.turned=true}
 if(!s.ground){s.y+=dt*(s.speed*Math.sin(s.path)+weather.rise);s.climb=dt?(s.y-before)/dt:s.climb}else s.climb=0;
 const floor=land(s.x,s.z);s.agl=Math.max(0,s.y-floor);
 contact8(s,p);
 if(s.ground&&s.y>floor+1.94){s.ground=false;s.airTime=0;s.path=-.025;s.track=s.head;s.remaining=null}
 if(!s.ground&&s.y<floor-2.28)return ships7.some(a=>Math.hypot(a.x-s.x,a.z-s.z)<186)?'Deck collision':'Terrain contact';
 if(s.y<=floor+.025||s.ground){
   let apt,off,along,asphalt=false;
   for(let a of airports){
    if(Math.abs(a.x-s.x)>4100||Math.abs(a.z-s.z)>4100)continue;
    let [x,z]=coords(a,s.x,s.z),u=Math.abs(x),v=Math.abs(z);
    if(v<=a.run/2&&u<=a.width*.5){apt=a;off=x;along=z;asphalt=true;break}
    if(a.tier===4)continue;
    if(a.tier<2?Math.abs(x-145)<14&&v<a.run*.5-60||Math.abs(x-222)<87&&v<467||x>0&&x<145&&Math.min(v,Math.abs(v-a.run*.5+94))<17.5:Math.abs(x-a.width*.5-20)<22&&v<31)asphalt=true
   }
   if(!apt&&floor<.12)return 'Water landing';
   if(!asphalt){
    let rise=land(s.x+2,s.z)-land(s.x-2,s.z),tilt=land(s.x,s.z+2)-land(s.x,s.z-2);
    if(Math.hypot(rise,tilt)>1.39)return 'Terrain contact'
   }
   s.grass=!asphalt;s.paved=asphalt&&!apt;
   s.remaining=apt?Math.max(0,Math.round(apt.run/2+Math.sign(Math.cos(s.head-apt.heading*R))*along)):null;
   if(!s.ground){
    if(!s.gear||s.gearTravel>.1)return 'Gear was up';
    if(s.climb< -9.2)return 'Hard impact';
    if(Math.abs(s.bank)>.88||Math.abs(s.pitch)>.73)return 'Airframe impact';
    if(Math.abs(s.bank)>.359&&(s.port||s.starboard)&&s.speed>16&&s.climb< -4.9)return 'Cartwheel';
    if(apt&&Math.abs(Math.sin(s.head-apt.heading*R))>.29)return 'Off heading';
    if(indicated7(s)>p.vs/K*1.86)return 'Too fast';
    if(s.climb< -5.7||s.tailHit7&&s.climb< -3.4){
     s.damageWheel7=true;if(s===st)message('Undercarriage damage · pulling right');
    }
    if(s.climb< -3.13&&s.airTime>.95&&!s.bounced7&&s.speed>12){
     s.path=Math.asin(clamp(-s.climb*.37/s.speed,.013,.238));s.y=floor+.057;s.bounced7=true;s.spring=.17;s.track=s.head;return ''
    }
    s.speed=Math.max(0,s.speed-s.headWind);
    if(s.airTime>2&&apt)s.landing={apt,sink:Math.max(0,-s.climb),points:clamp(Math.round(100-Math.abs(s.climb)*7-Math.abs(off)*.79-Math.abs(s.bank)*85),1,100),distance:s.distance};
    disengage(s);s.ground=true;s.throttle=0;s.bank=0;s.spring=clamp(-s.climb*.035,0,.2);s.pitchRate=s.rollRate=s.yawRate=0;s.trim=0
   }
   s.y=apt?apt.h:floor;s.climb=0;
   if(s.landing&&s.grass&&!s.landing.overrun){s.landing.overrun=true;s.landing.points=Math.max(1,s.landing.points-20)}
   if(s.landing&&s.speed<1.7&&!s.arrived){s.arrived=true;return 'Landed'}
 }
 return ''
}
let padCam=false;
function control(){
 let pad;try{pad=navigator.getGamepads?.()?.find?.(a=>a?.connected)}catch{}
 const axisPad=i=>{let n=pad?.axes[i]||0,q=clamp((Math.abs(n)-.106)/.894,0,1);return Math.sign(n)*q*(.57+.43*q*q)};
 if(pad?.buttons[0]?.pressed&&!padCam)cameraMode();padCam=!!pad?.buttons[0]?.pressed;
 return {power:axis('ArrowUp','ArrowDown')+(pad?.buttons[7]?.value||0)-(pad?.buttons[6]?.value||0),bank:clamp(axis('KeyD','KeyA')+rollStick+axisPad(0),-1,1),pitch:clamp(axis('KeyW','KeyS')+pitchStick-axisPad(1),-1,1),rudder:clamp(axis('ArrowRight','ArrowLeft')+axisPad(2),-1,1),reverse:has('KeyB'),brake:has('Space')||!!pad?.buttons[1]?.pressed}
}
function message(s,seconds=3){$('#alert').textContent=s;$('#alert').hidden=false;alertTime=seconds}
function cameraMode(){view=(view+1)%3;orbit=0;tilt=.25;zoom=1;message(['Chase','Cockpit','Wing view'][view],1.25)}
function gearSwitch(){if(fixed7(P))return message('Fixed undercarriage');if(st.ground)return message('Gear locked on runway');st.gear=!st.gear;message(st.gear?'Gear down':'Gear up',1.3)}
function flapSwitch(){st.flap=(st.flap+1)%3;message('Flaps · '+['Up','Take-off','Landing'][st.flap],1.4)}
function disengage(s){
 s.ap=false;s.nav=false;s.orbiting=false;s.outbound=0;s.caution=false;s.targetBank=0;s.pitchTrim=null;s.trim=0;s.powerAuto=false
}
function flightDirector(s,p,u,dt){
 if(!s.ap||s.ground)return;
 if(Math.abs(u.pitch)>.055||(s.nav&&(Math.abs(u.bank)>.07||Math.abs(u.rudder)>.07))||s.stall||Math.abs(s.bank)>1.29){
  disengage(s);if(s===st)message('Autopilot disconnected',1.6);return
 }
 if(!s.nav)return;
 const a=airports[s.dest],dx=a.x-s.x,dz=a.z-s.z,range=Math.hypot(dx,dz);
 let hdg=Math.atan2(dx,-dz),v=Math.max(s.speed,12);
 if(s.outbound>0){
   s.outbound=Math.max(0,s.outbound-v*dt);hdg=s.exitCourse
 }
 const radius=clamp(v*v/(9.81*Math.tan(26*R)),850,12000);
 if(!s.outbound&&range<Math.max(450,Math.min(1450,v*5))&&!s.orbiting){
   s.orbiting=true;
   s.side=(s.x*Math.cos(s.head)+s.z*Math.sin(s.head)>0)?-1:1;
   s.orbitX=s.x+s.side*radius*Math.cos(s.head);s.orbitZ=s.z+s.side*radius*Math.sin(s.head);
   s.orbitR=radius;if(s===st)message(a.code+' reached · orbiting · N to disconnect')
 }
 if(s.orbiting){
  let x=s.orbitX-s.x,z=s.orbitZ-s.z;
  hdg=Math.atan2(x,-z)+s.side*(-PI/2+Math.atan2(Math.hypot(x,z)-s.orbitR,s.orbitR*.51))
 }
 const bias=s.orbiting?s.side*Math.atan2(v*v,9.81*s.orbitR):0;
 s.targetBank=clamp(bias+wrap(hdg-s.head)*clamp(v*.029,1.31,5.4),-.52,.52);
 if(u.power||u.brake||s.reverse)s.powerAuto=false;
 if(s.powerAuto){
  const demand=(dragForce(s,p)+9.81*Math.sin(s.path)+(s.cruise/K-v)*.38)/p.thrust;
  s.throttle=lag(s.throttle,clamp(demand,0,1),2.2,dt)
 }
}
function holdPath(s,p){
 const margin=indicated7(s)*K/p.vs;
 const maxUp=clamp((margin-1.08)*.31,-.09,.13);
 return clamp((s.hold-s.y)*.34/Math.max(18,s.speed),-.135,maxUp)
}
function cockpitRoll(s,p,u,dt,rate,response,authority,fine){
 let command=u.bank*p.rollSpeed*rate*fine*clamp(authority,.35,1);
 if(s.nav)command=clamp((s.targetBank-s.bank)*1.75,-p.rollSpeed*.74,p.rollSpeed*.74);
 else if(!u.bank&&assist&&!p.aerobatic)command=clamp(-s.bank*1.18,-p.rollSpeed*.62,p.rollSpeed*.62);
 s.rollRate=lag(s.rollRate,command,(u.bank?6.7:assist?10.4:12)*response,dt);
 s.bank+=s.rollRate*dt;
 if(!assist||p.aerobatic)s.bank=wrap(s.bank);
 else if(Math.abs(s.bank)>p.limit){s.bank=Math.sign(s.bank)*p.limit;s.rollRate=0}
}
// The velocity vector and attitude are independent. Body axes in Three are
// +X starboard, +Y up, -Z forward. Rates are local radians per second.
const bodyQ=s=>new T.Quaternion().setFromEuler(new T.Euler(s.pitch,-s.head,-s.bank,'YXZ'));
function freeFlight(s,p,u,dt,vmin,rate,response,authority,fine){
 const q=bodyQ(s),v=Math.max(4,s.speed),g=9.81,pressure=(v/vmin)**2;
 const oldTrack=s.track??s.head;
 const wind=V(Math.sin(oldTrack)*Math.cos(s.path),Math.sin(s.path),-Math.cos(oldTrack)*Math.cos(s.path));
 const f=V(0,0,-1).applyQuaternion(q),up=V(0,1,0).applyQuaternion(q),right=V(1,0,0).applyQuaternion(q);
 const ahead=wind.dot(f),cross=wind.dot(right);
 const alpha=Math.atan2(-wind.dot(up),ahead),beta=Math.asin(clamp(cross,-1,1));
 const offset=R*(.75-.59*s.flapTravel),slope=R*5.7/(1-.078*s.flapTravel)**2;
 const critical=(p.fast?21:p.aerobatic?17:15)*R;
 const sep=smooth(critical*.83,critical+.102,Math.abs(alpha));
 const old=s.stall;
 s.separation=lag(s.separation||0,sep,sep>(s.separation||0)?5.8:3.2,dt);
 s.stall=s.separation>(old?.135:.418)||Math.abs(alpha)>critical;
 if(s.stall)s.pitchTrim=null;
 if(s.stall&&!old){s.recentStall=1;disengage(s);s.breakTime=.242}
 s.breakTime=Math.max(0,(s.breakTime||0)-dt);
 // Different local flow at each half-wing during yaw and roll creates an
 // asymmetric loss of lift. A straight symmetric stall has zero spin torque.
 let lever=p.B*.312/v,skew=clamp((s.rBody||0)*lever-beta*.19,-.42,.42);
 const flow=clamp(s.rollRate*lever,-.29,.29);
 function halfWing(side){
   let speed=1-side*skew,inc=Math.atan2(Math.sin(alpha)+side*flow,Math.cos(alpha)*speed);
   let cl=clamp((inc-offset)/slope,-.93,1.095);
   let drop=smooth(critical*.83,critical+.102,Math.abs(inc));
   return capacity8[(side<0?s.port:s.starboard)||0]*speed*speed*cl*(1-drop*.46-s.separation*.098)*Math.max(.08,Math.cos(inc))
 }
 const forward9=Math.max(.05,1-cross*cross);
 const left=halfWing(-1)*forward9,rightWing=halfWing(1)*forward9;
 const slipRegime=(1-smooth(.54,1.27,Math.abs(s.bank)))*(1-s.separation)*(1-smooth(.35,.87,Math.abs(alpha)));
 const pressure9=Math.min(pressure,5.5);
 const limit9=(p.fast?.15:p.jet?.14:p.aerobatic?.304:p.id===55?.293:.257)*clamp(1.59/Math.sqrt(Math.max(.6,pressure)),.37,1);
 const pedal9=s.pedal||0;
 const diff=left-rightWing,stiff=p.aerobatic?1:.58;
 const pedal=u.rudder*fine,stick=u.pitch*fine;
 const asym=clamp(.85*diff-.65*beta+.74*pedal,-1,1);
 const coupling=s.separation*smooth(.162,.792,Math.abs(alpha));
 let autorotate=s.spin||0;
 let drive=coupling*(asym*1.4+autorotate*.71)*clamp(.23+Math.max(0,stick)*.76+.51*Math.abs(pedal),0,1);
 let restoring=(pedal*autorotate<-.01?5:0)+(stick<-.04?3.7:0)+2.3*(1-coupling);
 autorotate=clamp(autorotate+dt*(drive*2.5-(1.3+restoring)*autorotate),-1,1);
 s.spin=autorotate;
 const command=u.bank*p.rollSpeed*rate*fine*clamp(authority,.24,1)*(1-.72*sep);
 const bias8=capacity8[s.port||0]-capacity8[s.starboard||0];
 const authority8=1-.5*((1-capacity8[s.port||0])+(1-capacity8[s.starboard||0]));
 let roll=command*authority8**2+clamp(diff*1.14*pressure,-2.91,2.91)*(bias8?1:0)+bias8*.298+sep*stiff*(diff*.64+autorotate*1.41);
 s.rollRate=lag(s.rollRate,roll,(u.bank?6.4:9.3)*response,dt);
 const maxRate=Math.min(p.pitchSpeed*rate*clamp(authority,.22,1),(p.fast?8.4:p.aerobatic?6.4:2.65)*g/v);
 let demand=stick*maxRate*(1-.68*sep);
 if(!stick&&s.pitchTrim!==null&&Math.abs(s.bank)<1.18&&!s.stall)demand=clamp((s.pitchTrim-s.pitch)*1.55,-.32,.32);
 // A brief pitching moment at the break, then weathercock into the airflow.
 // No scripted dive, attitude target, or forced direction of rotation.
 demand-=Math.sign(alpha)*(s.breakTime*.437+s.separation*clamp((Math.abs(alpha)-critical*.88)*(.53-.263*Math.max(0,stick)),0,.449));
 if(s.recentStall&&!stick&&!s.stall&&Math.abs(s.bank)<.91){
   demand+=clamp((s.load-1)*.185,-.035,.25)*s.recentStall;
   s.recentStall=lag(s.recentStall,0,1.1,dt)
 }
 if(stick&&!s.stall)s.recentStall=0;
 if(s.tail)demand=clamp(-.21*pressure+.98*alpha,-1.18,.806);
 s.pitchRate=lag(s.pitchRate,demand,(stick?6.9:10.8)*response,dt);
 let yawAuthority=Math.min((p.aerobatic?.64:.38)*authority,(p.aerobatic?1.64:1.16)*g/v);
 let yaw=pedal*yawAuthority+beta*(.71+sep*.45)+autorotate*stiff*1.12;
 // Fin weathercock moment and yaw damping. No heading or track lock.
 const fin9=clamp((beta+limit9*pedal9)*(1.72-.46*p.weight)*authority,-.69,.69);
 yaw=mix(yaw,fin9+autorotate*stiff*1.12,slipRegime);
 if(s.tail)yaw=beta*.084;
 yaw+=bias8*.319*Math.min(1.55,pressure);
 s.rBody=lag(s.rBody||0,yaw,6.7,dt);
 let omega=V(s.pitchRate,-s.rBody,-s.rollRate),turn=omega.length();
 if(turn>1e-9)q.multiply(new T.Quaternion().setFromAxisAngle(omega.multiplyScalar(1/turn),turn*dt)).normalize();
 const angles=new T.Euler().setFromQuaternion(q,'YXZ');
 const prior=s.head;s.head=-angles.y;s.bank=-angles.z;s.pitch=angles.x;s.yawRate=dt?wrap(s.head-prior)/dt:0;
 // Resolve lift and side force perpendicular to velocity, plus gravity.
 const lift=clamp(pressure*(left+rightWing)*.5,p.aerobatic?-5:-2,p.fast?9:p.aerobatic?7.6:3.35);
 const lateral9=s.tail?.31:p.aerobatic?.864:p.jet?.724:p.id===55?.639:.633;
 const tail9=s.tail?0:pedal9*.021;
 const fuselage9=-(lateral9*cross+tail9)*pressure9;
 const side=clamp(mix(-beta*(s.tail?.6:p.aerobatic?4.7:3.6)*Math.min(pressure,5),fuselage9,slipRegime),-2.2,2.2);
 const normal=V().crossVectors(right,wind).normalize();
 const lateral=V().crossVectors(wind,normal).normalize();
 const acc=normal.multiplyScalar(g*lift).addScaledVector(lateral,g*side);acc.y-=g;
 const along=wind.dot(acc);acc.addScaledVector(wind,-along);
 wind.addScaledVector(acc,dt/v).normalize();
 s.path=Math.atan2(wind.y,Math.hypot(wind.x,wind.z));s.track=Math.atan2(wind.x,-wind.z);
 s.load=lag(s.load,lift,6,dt);s.alpha=alpha;s.slip=beta;
 s.slipDrag9=g*pressure9*(p.jet?.51:p.id===55?.89:.779)*cross*cross;
 s.speed=Math.max(0,s.speed-dt*(Math.min(6,Math.max(0,s.load*s.load-1)*.15/Math.max(.65,pressure))+1.9*sep+mix(3*beta*beta,s.slipDrag9,slipRegime)));
}

// Coupled autopilot uses a coordinated turn and vertical-speed servo.
function directorFlight(s,p,u,dt,vmin,rate,response,authority,fine){
 const v=Math.max(s.speed,10),bank=Math.cos(s.bank),a=trimAngle(s,p);
 if(s.speed<vmin*.96||bank<.28){disengage(s);freeFlight(s,p,u,dt,vmin,rate,response,authority,fine);return}
 let path=holdPath(s,p),n=1/bank;
 s.path=lag(s.path,path,1.92,dt);
 let next=lag(s.pitch,s.path+a*n,3.72,dt);
 s.pitchRate=dt?(next-s.pitch)/dt:0;s.pitch=next;s.alpha=next-s.path;
 s.yawRate=lag(s.yawRate,9.81*Math.tan(s.bank)/v,6.4,dt);
 s.head+=dt*s.yawRate;s.load=lag(s.load,n,4.5,dt)
}
function setTrim(clear=false){
 if(clear){st.pitchTrim=null;message('Pitch trim cleared');return}
 if(assist)return message('Choose Advanced or press L for manual trim');
 if(st.ground||st.stall||Math.abs(st.bank)>1.39)return message('Set trim in stable flight');
 disengage(st);st.pitchTrim=st.pitch;st.pitchRate=0;
 message('Trim set  '+signedAngle(st.pitchTrim)+'   ·   Shift + T to clear')
}
const signedAngle=a=>(a>=0?'+':'')+(a/R).toFixed(1)+'°';
function readyForAP(){
 if(st.ground||st.stall||indicated7(st)*K<P.vs*1.085||Math.abs(st.bank)>1.2){
  message('Climb clear, reduce bank and gain airspeed');return false
 }
 return true
}
function hold(){if(P.id===55)return message('Glider · manual energy management');
 if(st.ap){disengage(st);message('Altitude hold off · manual flight');return}
 if(!readyForAP())return;
 disengage(st);st.ap=true;st.hold=st.y;
 message('ALT   '+Math.round(st.hold*FT)+' ft   ·   Steer freely, pitch to cancel')
}
// Trial paths use the same aerodynamic model. Prefer direct flight and a low cruise
// altitude, then try a longer straight departure to clear rising terrain.
function planLeg(s,p,locked=false){
 const a=airports[s.dest],distance=Math.hypot(a.x-s.x,a.z-s.z);
 const zero={bank:0,rudder:0,pitch:0,brake:false,power:0};
 const current=s.hold;
 s.exitCourse=s.head;s.orbiting=false;s.outbound=0;s.caution=false;
 let best=0,choice=null;
 for(let [out,ft] of [[0,0],[0,15100],[3500,15100],[6900,15100],[10500,15100],[15500,15100],[20700,15100]]){
  let hold=locked?current:Math.max(current,ft/FT);if(locked&&out===0&&ft)continue;
  if(ft&&out===0&&hold===current)continue;
  const trial={...s,outbound:out,hold};
  let time=0,reached=-1;
  for(;time<3900;time+=.10){
    let result=physics(trial,p,zero,.10);
    if(result||trial.turned||!trial.nav||trial.agl<Math.min(85,s.agl*.55)&&time>3)break;
    if(trial.orbiting&&reached===-1)reached=time;
    if(reached>=0&&time-reached>Math.min(135,TAU*trial.orbitR/trial.speed)){
      s.hold=hold;s.outbound=out;return
    }
    if(reached===-1&&time>60+2.7*(distance+out)/Math.max(s.cruise/K,12))break
  }
  if(time>best){choice={out,hold};best=time}
 }
 if(choice){s.hold=choice.hold;s.outbound=choice.out}
 s.caution=true
}
function navigate(){if(P.id===55)return message('Glider · fly manually to the selected field');
 if(st.nav){disengage(st);message('Autopilot disconnected');return}
 if(!readyForAP())return;
 const locked=st.ap,altitude=locked?st.hold:st.y;
 disengage(st);st.nav=st.ap=st.powerAuto=true;st.hold=altitude;
 st.cruise=Math.hypot(airports[st.dest].x-st.x,airports[st.dest].z-st.z)>16500?P.kt:clamp(Math.round(st.speed*K),Math.ceil(P.vs*1.42),P.kt);
 planLeg(st,P,locked);
 message((st.caution?'Check terrain · ':st.outbound?'Departure climb · ':'NAV   ')+airports[st.dest].code+'   ·   '+Math.round(st.hold*FT)+' ft   ·   '+st.cruise+' kt')
}
function adjustAltitude(step){
 if(!st.ap){hold();if(!st.ap)return}
 st.hold=Math.max(100,Math.round(st.hold*FT/100)*100+step)/FT;
 if(st.nav)st.caution=st.hold<airports[st.dest].h+80;
 message('Selected altitude   '+Math.round(st.hold*FT)+' ft',1.25)
}
let originalFly;
let previewGear91=false,flyby9=false,inspect8=false,flame8=false,previewR8=false,flow8=0,morph8=0;
let fixedView72='';
function bearing72(mode){
 if(mode&&flyby9){flyby9=false;inspection8()}
 fixedView72=mode;
 let [angle,pitch,scale]=({side:[2.221-PI/2,.022,1],front:[2.221-PI,.014,1],rear:[2.221,.048,1],top:[2.221-PI/2,PI/2-.014,1]})[mode]||[0,.25,1];
 orbit=angle;tilt=pitch;zoom=scale;
 for(let name of ['side','front','top','rear'])$('#'+name+'8').classList.toggle('toggled',name===mode);
}

function inspection8(toggle=false){
 if(toggle){inspect8=!inspect8;flyby9=false;previewGear91=false;if(!inspect8)run81=flame8=false}
 $('#flyby9').classList.toggle('toggled',flyby9);$('#flyby9').setAttribute('aria-pressed',String(flyby9));
 $('#home').classList.toggle('look8',inspect8);$('#inspect8').textContent=inspect8?'Exit Inspect':'Inspect';
 $('#viewstrip8').hidden=!inspect8;$('#model8').textContent=P.name;
 $('#gear91').hidden=!flyby9||fixed7(P);$('#gear91').classList.toggle('toggled',previewGear91);$('#gear91').setAttribute('aria-pressed',String(previewGear91));
 $('#run81').hidden=P.id===55;
 $('#run81').classList.toggle('toggled',run81);
 $('#run81').setAttribute('aria-pressed',String(run81));
 $('#run81').textContent=run81?'Stop engine':'Engine test';
 $('#jet8').hidden=!reheat7(P);$('#feature8').hidden=![34,46].includes(P.id);
 $('#feature8').textContent=P.id===34?'Nose · R':'Sweep · R';
 $('#jet8').classList.toggle('toggled',flame8);$('#feature8').classList.toggle('toggled',previewR8)
}
function reheatPreview8(){
 if(!reheat7(P))return;
 flame8=!flame8;inspection8(!inspect8);
 if(flame8){bearing72("");orbit=flyby9?3.52:3.09;tilt=flyby9?.289:.178;zoom=1.1}
}
function specialPreview8(){
 if(![34,46].includes(P.id))return;
 previewR8=!previewR8;inspection8(!inspect8);
 if(previewR8){bearing72("");orbit=P.id===34?.59:.189;tilt=P.id===34?.04:1.067}
}
function resetView8(){previewGear91=false;run81=false;rev81=0;bearing72("");flame8=previewR8=false;flow8=morph8=0;inspection8()}
function selectModel(i){
 selection=(i+56)%56;
 if(owns(selection))save('plane',selection);
 if(!originalFly)originalFly=$('#fly').innerHTML;
 $('#fly').innerHTML=owns(selection)?originalFly:'View crates →';P=fleet[selection];if(plane)scene.remove(plane);
 plane=model(selection);gear=plane.getObjectByName('gear');props=plane.children.filter(c=>c.name==='prop'||c.name==='compressor');scene.add(plane);
 const bits=P.name.split(' ');
 $('#name').innerHTML=bits[0]+(bits[1]?' <br><span class="nose">'+bits.slice(1).join(' ')+'</span>':'');
 $('#name').style.fontSize=P.name.split(' ').some(v=>v.length>7)?'clamp(32px,min(6vw,10vh),108px)':'';
 $('#class').textContent=(P.military?'Military':'Civil')+' · '+P.kind+(owns(selection)?'':' · '+tiers[P.rarity]+' preview');$('#count').innerHTML=pad(selection+1)+' <i>/ 56</i>';
 $('#stats').innerHTML=[['Cruise',P.kt,'KT'],['Wingspan',P.B,'M'],['Stall',P.vs,'KT']].map(([l,v,u])=>'<div><div class="micro">'+l+'</div><strong>'+v+' <small>'+u+'</small></strong></div>').join('');
 $('#boost7').hidden=!reheat7(P);
 $('#function7').textContent=P.id===34?'Nose':P.id===46?'Sweep':'Tow';
 $('#cap7').textContent=[reheat7(P)?'Q   REHEAT':'',P.id===34?'R   DROOP NOSE':P.id===46?'R   WING SWEEP':P.id===55?'R   AEROTOW · PUBLIC SKY':P.id===51?'ROCKET · 162 S AT FULL POWER':''].filter(Boolean).join('   /   ');
 let saved=inspect8?fixedView72:"";resetView8();if(saved)bearing72(saved)
}
let followHead=0,followPitch=0,followFov=56,followState;
function showPlane(dt){
 const tall=W/H<.8,size=Math.max(P.B,P.L)*(.87+.13*Math.pow(36/Math.max(P.B,P.L),.56)),s=flight?st:null;
 for(const fan of props)turn61(fan,dt,s?(s.reverse?s.reversePower:s.engine):(!inspect8||(flyby9&&!run81))?.659:sound?rev81:null);
 gear.visible=!s||s.gearTravel<.99;gear.scale.y=s?(1-s.gearTravel)*(1-s.spring)*(s.damageWheel7?.755:1):1;
 for(let m of plane.children)if(m.userData.axis){
  let d=m.name==='flap'?(s?s.flapTravel:0)*.265*m.userData.s:
    !s?0:m.name==='elevator'?clamp(-s.pitchRate/P.pitchSpeed*.48-(s.pitchTrim||0)*.14,-.405,.405)*m.userData.s:clamp(-s.rollRate/P.rollSpeed*.49,-.41,.41);
  m.quaternion.setFromAxisAngle(V(...m.userData.axis),d)
 }
 if(!s){flow8=lag(flow8,flame8?1:0,5,dt);morph8=lag(morph8,previewR8?1:0,2.24,dt)}
 animate7(plane,P,s?s.special7||0:morph8,s?(P.id===51?s.engine||0:s.reheat||0):flow8);plane.visible=!flight||view!==1;
 cam.up.set(0,1,0);cam.aspect=W/H;
 if(!s){
  const a=airports[$('#base').selectedIndex]||airports[0],[x,z]=world(a,0,a.run*.5-Math.min(154,a.run*.077));
  plane.position.set(x,a.h+plane.userData.gearH+.482,z);
  plane.rotation.set(plane.userData.rake||0,-a.heading*R,0,'YXZ');
  cam.fov=fixedView72?16:inspect8?26:29;cam.near=Math.min(6,size*.10);
  let theta=-2.221+orbit+(inspect8?0:Math.sin(clock*.126)*.105)-a.heading*R,el=clamp(tilt+.012,.014,PI/2-.001);
  let d=size*(inspect8?.908:1)*(P.military?(P.id===10||P.id===13?.826:.894):1)*(tall?1.94/(W/H):Math.max(1.33,3.15/(W/H)))*zoom*(P.type==='glide'?.844:1);
  d*=Math.tan(17*R)/Math.tan(cam.fov*.5*R);
  if(inspect8){
   const aspect=W/H,profile=fixedView72==='side',plan=fixedView72==='top',width=profile&&P.id===53?P.L*1.84:profile||plan?P.L:fixedView72?P.B:Math.max(P.L,P.B);
   const height=plan?P.B:profile?P.L*.375:fixedView72?Math.max(P.B,P.L)*.371:Math.max(P.L,P.B)*.557;
   d=zoom*Math.max(width/(aspect*.799),height/.685)/(2*Math.tan(cam.fov*.5*R));
   if(!profile&&!plan)d+=.197*P.L*zoom;
  }
  const v=V(Math.sin(theta)*Math.cos(el),Math.sin(el),Math.cos(theta)*Math.cos(el)).multiplyScalar(d);
  cam.position.copy(plane.position).add(v);cam.position.y=Math.max(cam.position.y,a.h+1.01);cam.lookAt(plane.position.clone().add(V(0,size*.036,0)));cam.setViewOffset(W,H,tall?0:flyby9?W*.059:inspect8?0:-W*.123,inspect8?0:tall?-H*.073:H*.008,W,H);
  if(!inspect8||flyby9){
   // Formation camera. The backdrop is the actual Alder coastline, at flight scale.
   const [cx,cz]=world(airports[0],-2900,-11060);
   plane.position.set(cx,1260,cz);
   plane.rotation.set(.065,-.383,.141,'YXZ');
   gear.visible=fixed7(P)||flyby9&&previewGear91;
   const az=orbit+PI,pitch=clamp(tilt-.167,-1.34,1.35);
   cam.fov=24;
   d=Math.max(P.B*.889,P.L*.847)*zoom*(tall?3.12:flyby9?3.19:4.39)/(W/H);
   d=Math.max(d,P.L*1.342,P.B*1.255);
   if(P.B>P.L*1.18)d*=1.102;
   if(flyby9&&flame8){d*=1.17;cam.clearViewOffset()}
   if(flyby9&&flame8)plane.rotation.z=-.089;
   if(P.L>P.B*1.36&&!flyby9)plane.rotation.y-=.224;
   cam.position.copy(plane.position).addScaledVector(V(Math.sin(az)*Math.cos(pitch),Math.sin(pitch),Math.cos(az)*Math.cos(pitch)),d);
   cam.lookAt(plane.position.clone().add(V(0,.035*P.L,0)));
  }
 }else{
  const compression=plane.userData.gearH*(s.spring+(s.damageWheel7?.245:0)),rotation=s.ground?Math.sin(s.pitch)*P.L*.085:0;
  plane.position.set(s.x,s.y+plane.userData.gearH+(s.grass?.01:.485)-compression+rotation,s.z);
  plane.rotation.set(s.pitch+(s.wheel&&s.ground?.058:0)+(plane.userData.rake||0)*(1-smooth(0,4,s.y-land(s.x,s.z)))*(1-smooth(5,24,s.speed)),-s.head,-s.bank,'YXZ');
  if(followState!==s){followState=s;followHead=s.track??s.head;followPitch=s.path;followFov=56}
  followHead+=wrap((s.track??s.head)-followHead)*(1-Math.exp(-dt*(s.ground?10:6.8)));
  followPitch=lag(followPitch,s.pitch*.26+s.path*.646,4.7,dt);
  followFov=lag(followFov,56+7*smooth(0,1,s.speed/velocity(P)),3,dt);
  cam.clearViewOffset();cam.fov=view===0?followFov:view===1?72:68;cam.near=view===0?Math.min(5,size*.28):view===1?1:.24;
  if(view===0&&!s.ground){
   let d=Math.max(9.5,size*(fight?1.06:1.25))*zoom*Math.max(1,1.26*H/W);
   const right=V(1,0,0).applyQuaternion(plane.quaternion),up=V(0,1,0).applyQuaternion(plane.quaternion),aft=V(0,0,1).applyQuaternion(plane.quaternion);
   const angle=tilt-(fight?.085:.045),h=d*Math.sin(angle);
   cam.position.copy(plane.position).addScaledVector(aft,d*Math.cos(angle)*Math.cos(orbit)).addScaledVector(right,d*Math.cos(angle)*Math.sin(orbit)).addScaledVector(up,h);
   cam.position.y=Math.max(land(cam.position.x,cam.position.z)+1.25,cam.position.y);
   cam.up.copy(up);cam.lookAt(plane.position.clone().addScaledVector(up,d*(fight?.154:.116)))
  }else if(view===0){
   let d=Math.max(9.5,size*1.285)*zoom*Math.max(1,1.28*H/W),el=clamp(tilt-.045-followPitch,-.85,1.42),a=orbit-followHead;
   cam.position.set(s.x+Math.sin(a)*Math.cos(el)*d,plane.position.y+Math.sin(el)*d,s.z+Math.cos(a)*Math.cos(el)*d);
   cam.position.y=Math.max(land(cam.position.x,cam.position.z)+1.65,cam.position.y);
   cam.lookAt(plane.position.clone().add(V(0,d*.112,0)));cam.rotateZ(-Math.sin(s.bank)*.105)
  }else{
   const local=v=>v.applyQuaternion(plane.quaternion).add(plane.position);
   cam.position.copy(local(view===1?V(0,.048*P.L,-.32*P.L):V(-.105*P.B,.09*P.L,-.17*P.L)));
   cam.up.set(0,1,0).applyQuaternion(plane.quaternion);
   cam.lookAt(local(view===1?V(0,(fight?.048:-.011)*P.L,-1.25*P.L):V(-P.B*.55,-.026*P.L,.13*P.L)));cam.rotateY(orbit);cam.rotateX(tilt-.25)
  }
 }
 let extent=size*(flight?1.15:.756),b=sun.shadow.camera;
 if(b.right!==extent){Object.assign(b,{left:-extent,right:extent,top:extent,bottom:-extent,near:.2,far:550});b.updateProjectionMatrix()}
 sun.target.position.copy(plane.position);sun.position.copy(plane.position).addScaledVector(uni.dir.value,235);
 scenery(plane.position.x,plane.position.y,plane.position.z);
 cam.updateProjectionMatrix();sky.position.copy(cam.position);cableFrame7()
}

let online=!!arcade||(/^https?:$/.test(location.protocol)&&window.top===window.self),publicMode=online&&read('public','1')==='1',connection=null,self=0,retryAt=0,lastSent=0,roomFull=false;
const others=new Map(),idTag=id=>'FL'+pad(id,3);
let fight=false,hp=5,score=0,coolUntil=0,nextPulse=0,downBy=0,requestAt=0;
const participants=new Map(),bursts=[];
const ticket=new Uint8Array(13);ticket[0]=70;
if(globalThis.crypto?.getRandomValues)globalThis.crypto.getRandomValues(ticket.subarray(1));
else for(let i=1;i<13;i++)ticket[i]=Math.floor(Math.random()*256);
const waitLeft=()=>Math.max(0,Math.ceil((coolUntil-Date.now())/1000));
function modeUI(){
 const enabled=flight&&!blocked&&!wreck&&publicMode&&!!P,slot=$('#arena');
 slot.hidden=!enabled;
 if(!enabled)return;
 let remaining=waitLeft(),title=!self?'Connecting…':!fight?'Peaceful  ·  X':remaining?'Dogfight  ·  '+remaining+'s':'Dogfight  ·  X';
 if($('#safety').textContent!==title)$('#safety').textContent=title;
 $('#safety').classList.toggle('armed',fight);
 $('#fire').hidden=!P.military||!fight||!touchMode;
}
function switchFight(){
 if(!flight||blocked||wreck)return;
 if(!publicMode||!self||connection?.readyState!==1)return message('Join Public sky first');
 if(fight&&waitLeft())return message('Peaceful mode available in '+waitLeft()+'s');
 if(Date.now()<requestAt)return;
 requestAt=Date.now()+380;
 connection.send(Uint8Array.of(fight?2:1))
}
function clearArena(){
 if(st)st.tug7=0;cable7.visible=false;
 participants.clear();fight=false;
 for(const item of bursts)scene.remove(item.mesh);bursts.length=0;
 modeUI()
}
let ping8=-1;
const pulseGeometry=new T.CylinderGeometry(.53,.102,1,9);
const glow8=new T.CylinderGeometry(1.22,.222,1,9);
const vapor8=[0x42efff,0xffa94a,0xff4e39].map(color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.24,blending:T.AdditiveBlending,depthWrite:false}));
const trails=[0x6ffaff,0xffaa4e,0xff5c40].map(c=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:.93,depthWrite:false}));
function flash(a){
 const mine=a.pulse===self,source=mine?plane:others.get(a.pulse)?.model;
 if(mine&&a.hit)ping8=clock;
 if(mine){if(a.down&&a.hit)credit(75,'Dogfight win');coolUntil=Date.now()+30000;if(a.hit)message(a.down?'Downed '+idTag(a.hit):'Hit · '+idTag(a.hit),.58)}
 if(a.hit===self){coolUntil=Date.now()+30000;message('Hit · '+hp+' shields',.64)}
 if(source){
  const direction=V(0,0,-1).applyQuaternion(source.quaternion);
  const kind=mine?P:fleet[others.get(a.pulse).kind],pair=kind.id%3!==0;
  for(let side of pair?[-1,1]:[0]){
  const origin=V(side*kind.B*(.148+(kind.id%4)*.038),kind.L*-.018,kind.L*(side?-.061:-.38)).applyQuaternion(source.quaternion).add(source.position);
  const mesh=new T.Mesh(pulseGeometry,trails[mine?0:a.hit===self?2:1]);
  mesh.add(new T.Mesh(glow8,vapor8[mine?0:a.hit===self?2:1]));
  mesh.quaternion.setFromUnitVectors(V(0,1,0),direction);scene.add(mesh);
  bursts.push({start:origin,direction,mesh,age:0,range:a.range})}
 }
 if(a.down&&a.hit===self){downBy=a.pulse;impact('Shot down')}
}
function battleEvent(a){
 if(a.arena){
   if(a.active)participants.set(a.arena,a.hp);else participants.delete(a.arena);
   if(a.arena===self){
    const changed=fight!==a.active;
    fight=a.active;hp=a.hp;score=a.score||0;coolUntil=Date.now()+(a.wait||0);
    if(a.active){st.damage=5-hp;wear(plane,P,st.damage)}
    if(changed){orbit=0;tilt=.25;message(fight?(P.military?'Dogfight on · Hold E to fire':'Dogfight on · Unarmed · You can be hit'):'Peaceful mode on',2)}
    modeUI()
   }
 }else if(a.pulse)flash(a)
}
function battleStep(dt){
 modeUI();
 if(fight&&P.military&&self&&connection?.readyState===1&&has('KeyE')&&!st.ground&&Date.now()>nextPulse){
   nextPulse=Date.now()+215;connection.send(Uint8Array.of(3))
 }
 for(let i=bursts.length-1;i>=0;i--){
   let b=bursts[i];b.age+=dt;
   if(b.age>.34){scene.remove(b.mesh);bursts.splice(i,1);continue}
   let u=Math.min(1,b.age/.34),start=b.range*u,len=Math.min(b.range*.19,84);
   b.mesh.position.copy(b.start).addScaledVector(b.direction,start+len*.5);let width=(.953+u)*(1-smooth(.66,1,u));b.mesh.scale.set(width,len,width)
 }
}
function battleHUD(){
 if(!fight||!self)return;
 let yy=(W>790?H*.03+101:W<=520?H*.08+80:101);
 panel(W*.025,yy-13,128,26,glass);
 for(let j=0;j<5;j++){ctx.fillStyle=j<hp?mint:'#556371';ctx.fillRect(W*.025+8+j*15,yy-4,12,8)}
 text('× '+score,W*.025+102,yy,12,white);
 if(st.ground||view===2||!P.military)return;
 aimCircle();
 let center=V(0,0,-600).applyQuaternion(plane.quaternion).add(plane.position).project(cam);
 if(center.z>1)return;
 let x=(1+center.x)*W/2,y=(1-center.y)*H/2;
 ctx.save();ctx.translate(x,y);ctx.lineWidth=1.65;ctx.strokeStyle='#b6ffdd';ctx.shadowColor='#0b243a';ctx.shadowBlur=4;
 for(let i=0;i<4;i++){
  ctx.beginPath();ctx.arc(0,0,14,.22,1.35);ctx.stroke();ctx.rotate(PI/2)
 }
 if(clock-ping8<.39){
   let r=(clock-ping8)/.39;ctx.strokeStyle='#fff1a8';ctx.lineWidth=2.6;ctx.globalAlpha=1-r;
   for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(5+r*9,5+r*9);ctx.lineTo(12+r*13,12+r*13);ctx.stroke();ctx.rotate(PI/2)}
   ctx.globalAlpha=1
  }
  ctx.fillStyle='#ecfff8';ctx.fillRect(-1.5,-1.5,3,3);ctx.restore()
}

function badge(){
 $('#mode').textContent=publicMode?(flight?(self?'Live · '+(1+others.size)+'/20':roomFull?'Full · solo':'Connecting'):'Public sky'):'Solo';$('#mode').classList.toggle('up',publicMode)
}
function drop(id){participants.delete(id);let a=others.get(id);if(a){clearPeer8(a);scene.remove(a.model)}others.delete(id)}
function disconnect(){
 if(st)st.tug7=0;cable7.visible=false;
 let c=connection;connection=null;c?.close();self=0;clearArena();for(const id of others.keys())drop(id);badge()
}
function connect(){
 if(!flight||blocked||connection||!publicMode||clock<retryAt||wreck)return;
 let c;try{c=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/airspace')}catch{retryAt=clock+8;return}
 connection=c;c.binaryType='arraybuffer';badge();
 c.onmessage=e=>{
   if(c!==connection)return;
   if(typeof e.data==='string'){
    let a=JSON.parse(e.data);if(a.tow!==undefined){link7(a.tow);return}if(a.id){self=a.id;c.send(ticket);roomFull=false;if(alertTime<=0)message('Connected to Alder Isles · '+idTag(self),2)}else if(a.left)drop(a.left);else battleEvent(a);
   }else{
   let d=new DataView(e.data);
   for(let i=0;i+20<=d.byteLength;i+=20){
    let id=d.getUint8(i),kind=d.getUint8(i+1)&63;if(id===self||!fleet[kind])continue;
    let other=others.get(id);
    if(!other||other.kind!==kind){
     if(other)drop(id);other={kind,model:model(kind),pos:V(),q:new T.Quaternion(),vel:V(),last:-100};for(let m of other.model.children)m.castShadow=false;scene.add(other.model);others.set(id,other)
    }
    const flags=d.getUint8(i+18);other.boost=!!(flags&2);other.action=!!(flags&4);shapePeer8(other,(flags>>4)|((d.getUint8(i+1)&192)>>2));
    let pos=V(d.getInt32(i+2,true)/10,d.getUint16(i+10,true)/(flags&8?1:4)+other.model.userData.gearH+.53,d.getInt32(i+6,true)/10);
    other.q.setFromEuler(new T.Euler(d.getInt16(i+14,true)/10000,-d.getInt16(i+12,true)/10000,-d.getInt16(i+16,true)/10000,'YXZ'));
    if(clock-other.last>2||pos.distanceTo(other.pos)>850){other.model.position.copy(pos);other.model.quaternion.copy(other.q);other.vel.set(0,0,0)}
    else other.vel.subVectors(pos,other.pos).multiplyScalar(1/Math.max(.075,clock-other.last)).clampLength(0,650);
    other.ground=!!d.getUint8(i+19);other.last=clock;other.pos.copy(pos);wear(other.model,fleet[kind],5-(participants.get(id)??5));other.model.getObjectByName('gear').visible=!!(flags&1)
   }}
   badge()
 };
 c.onclose=e=>{if(c!==connection)return;roomFull=e.code===4001;disconnect();retryAt=clock+(roomFull?25:4)};
 c.onerror=()=>c.close()
}
const cable7=new T.Line(new T.BufferGeometry().setFromPoints([V(),V(),V()]),new T.LineBasicMaterial({color:0xffc851}));
cable7.visible=false;cable7.frustumCulled=false;scene.add(cable7);
function link7(n){
 st.tug7=n===-2?0:n;st.taut7=false;st.towTime=0;
 message(n===-2?'Both pilots need to be parked in peaceful mode':n===-1?'Waiting for a tow partner · R cancels':n?'Linked to '+idTag(n)+' · R releases':'Tow released',4)
}
function towStep7(s,dt){
 const tug=others.get(s.tug7);if(!tug)return;
 const target=tug.pos.clone().addScaledVector(tug.vel,Math.min(.22,clock-tug.last));
 target.y-=tug.model.userData.gearH+.53;
 const heading=V(0,0,-1).applyQuaternion(tug.q);heading.y=0;heading.normalize();
 if(!s.taut7){
  if(!s.ground)return;
  let at=target.clone().addScaledVector(heading,-44);
  s.x=at.x;s.z=at.z;s.head=Math.atan2(heading.x,-heading.z);s.taut7=true
 }
 const d=target.clone().sub(V(s.x,s.y,s.z)),length=d.length(),pull=d.normalize(),rate=tug.vel.dot(pull)-s.speed;
 if(length>129||clock-tug.last>1.65){
  if(connection?.readyState===1)connection.send(Uint8Array.of(8));link7(0);return
 }
 let force=clamp(2.38*(length-43.8)+1.59*rate,0,65);
 if(!s.brake||!s.ground)s.speed+=dt*force;
 if(length>38){
  let az=Math.atan2(pull.x,-pull.z);s.head+=wrap(az-s.head)*dt*(s.ground?3.9:1.69);
  if(!s.ground){
   let h=clamp(Math.atan2(pull.y,Math.hypot(pull.x,pull.z)),-.441,.6);
   s.pitch=lag(s.pitch,h+trimAngle(s,fleet[55]),3.6,dt);
   s.path=lag(s.path,h,3.6,dt);
   s.track=s.head
  }
 }
}
function cableFrame7(){
 const peer=st&&others.get(st.tug7);cable7.visible=!!(flight&&peer);
 if(!cable7.visible)return;
 const a=P.id===55?plane:peer.model,b=P.id===55?peer.model:plane;
 let pa=a.position.clone().add(V(0,0,-4).applyQuaternion(a.quaternion)),pb=b.position.clone().add(V(0,0,(P.id===55?fleet[peer.kind]:P).L*.424).applyQuaternion(b.quaternion));
 let m=pa.clone().lerp(pb,.5);m.y-=st.ground?.25:1.21;
 let v=cable7.geometry.attributes.position;[pa,m,pb].forEach((p,i)=>v.setXYZ(i,p.x,p.y,p.z));v.needsUpdate=true
}

function transmit(dt){
 battleStep(dt);
 connect();
 if(connection?.readyState===1&&self&&clock-lastSent>=.098&&connection.bufferedAmount<4000){
  lastSent=clock;let b=new ArrayBuffer(20),d=new DataView(b);d.setUint8(0,128|(st.port||0)|((st.starboard||0)<<2)|(st.wheel?16:0)|(st.tail?32:0));
  d.setUint8(1,selection);
  d.setInt32(2,Math.round(st.x*10),true);d.setInt32(6,Math.round(st.z*10),true);d.setUint16(10,clamp(Math.round(st.y*(st.y>16000?1:4)),0,65535),true);
  for(let [i,v] of [st.head,plane.userData.rake?plane.rotation.x:st.pitch,st.bank].entries())d.setInt16(12+i*2,Math.round(v*10000),true);
  d.setUint8(18,(st.gear?1:0)|(st.reheat>.4?2:0)|(st.specialOn?4:0)|(st.y>16000?8:0));d.setUint8(19,st.ground?1:0);connection.send(b)
 }
 for(let [id,o] of others){
  if(clock-o.last>4){drop(id);continue}
  o.model.position.lerp(o.pos.clone().addScaledVector(o.vel,Math.min(.9,clock-o.last)),1-Math.exp(-dt*10));
  o.model.quaternion.slerp(o.q,1-Math.exp(-dt*12));o.model.visible=o.model.position.distanceTo(plane.position)>P.L*.72;
  animate7(o.model,fleet[o.kind],o.action?1:0,o.boost&&!(o.broken&32)?1:0);
  for(let part of o.model.children)if(part.name==='prop'||part.name==='compressor')turn61(part,dt,.53);
 }
}
// Flightline 8.1. Archive excerpts are cut, equalised and levelled before packing.
// The table uses 24 kHz source frames. Blend the tail into the head after decoding
// so that encoder delay and block padding never recur on the Web Audio clock.
const cuts81=[["sky", 1260, 55842, 5880, 0.911], ["climb", 65502, 62891, 5880, 0.954], ["radial", 136793, 57818, 5880, 0.416], ["four", 203011, 63501, 5880, 0.174], ["merlin", 274912, 52688, 5880, 0.104], ["dash", 336000, 70144, 5880, 0.162], ["idle", 414544, 57824, 5880, 0.282], ["cabin", 480768, 66985, 5880, 0.718], ["fan", 556153, 69076, 5880, 0.367], ["airliner", 633629, 72776, 5880, 0.336], ["dry", 714805, 70793, 5880, 0.187], ["hot", 793998, 66722, 5880, 0.097], ["blade", 869120, 56494, 5880, 0.357]];
const recordings81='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tJf84Aczhtn0Nf8aMYBf9qn+MU0x4MUNdf8ug8zIPhijyQv/0uXZiUsOeuLQf/+ZRwnkZSsNuuG2DiX//9pVDSiWBIsMGma6tn///oq6tsyOLmyPKwsZhWzJb////oehiST7Ynk6zKJUqta3i26+0GuINf/////zwLmo0MOdIpD/82TEjzYL0qWXmngBXZyn8ynSjkYlUfSWDrNdW9YVswoWf///////wbhOBCwvBdhOyoC+FdL0HMLSKWRQtASMlYkgk47RoGzJC3i26+0GuIMHEsHXUVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82TEOQAAA0gBwAAAVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82TEfAAAA0gAAAAAVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/82TEfAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=';
// idle sample, running sample, pitch at power, prop / core texture, secondary pitch.
// Each row corresponds to a hangar slot. The glider has no motor channels.
const voices81=[
 ['idle','airliner',1,'cabin',1],['sky','climb',1,'four',1.073],['sky','climb',1.086,'blade',.942],['idle','airliner',.79,'fan',.794],
 ['sky','climb',1.112,'radial',1.347],['idle','fan',1.188,'airliner',1.16],['dash','blade',.868,'four',1.326],['sky','climb',.956,'four',1.172],
 ['dash','four',1.27,'blade',.779],['idle','airliner',.917,'cabin',.86],['idle','fan',1.267,'dry',.951],['idle','dry',1.083,'fan',1.27],
 ['idle','dry',.937,'airliner',.914],['dash','four',.925,'radial',1.186],['idle','dry',.831,'airliner',.859],['idle','dry',1.15,'fan',1.123],
 ['radial','merlin',1.066,'blade',.971],['idle','dry',1.014,'fan',1.185],['idle','dry',.867,'airliner',.76],['radial','merlin',1.012,'blade',1.091],
 ['sky','climb',1.042,'four',1.018],['sky','climb',.943,'blade',.781],['dash','blade',.978,'climb',1.103],['dash','four',1.483,'blade',.948],
 ['idle','airliner',1.082,'cabin',1.126],['idle','fan',.923,'cabin',.932],['idle','airliner',.736,'cabin',.761],['idle','airliner',.817,'cabin',.733],
 ['idle','airliner',.915,'fan',1.019],['dash','four',1.388,'blade',.856],['idle','fan',1.017,'airliner',1.161],['idle','fan',1.308,'airliner',1.25],
 ['idle','fan',1.107,'cabin',1.235],['radial','four',1.083,'blade',.717],['idle','dry',.901,'fan',.885],['radial','merlin',.957,'four',1.281],
 ['radial','blade',1.035,'four',1.348],['radial','blade',.932,'four',1.233],['radial','blade',.985,'four',1.296],['radial','blade',1.152,'four',1.411],
 ['radial','merlin',1.145,'four',1.313],['radial','merlin',.92,'blade',.826],['radial','blade',1.19,'four',1.36],['idle','dry',1.118,'fan',1.066],
 ['idle','dry',1.063,'airliner',1.138],['idle','dry',1.18,'fan',1.216],['idle','dry',.926,'airliner',.792],['idle','dry',1.262,'fan',1.291],
 ['idle','fan',1.36,'dry',1.239],['idle','dry',.899,'airliner',.864],['sky','climb',.841,'radial',.887],['hot','hot',.771,'dry',.749],
 ['idle','fan',1.033,'dry',.911],['idle','airliner',.85,'dry',.79],['idle','fan',.883,'dry',1.037],null
];
let sound=false,audio,gain,inside7,noise8,impactBus8,lastMix8=-1,prevSound8,master81;
let soundPlane91=null,start91=-99,run81=false,rev81=0,volume81=.72,failed81=false,ready81=false,silenced81=false;
const bank81=new Map(),channels81=new Map();
function unpack81(decoded){
 const pcm=decoded.getChannelData(0),scale=decoded.sampleRate/24000;
 for(const [name,start,len,overlap,r] of cuts81){
  let base=Math.round(start*scale),n=Math.round(len*scale),m=Math.round(overlap*scale);
  if(base+n+m>pcm.length)throw Error('Short audio bank');
  const buf=audio.createBuffer(1,n,decoded.sampleRate),d=buf.getChannelData(0);
  d.set(pcm.subarray(base,base+n));
  for(let j=0;j<m;j++){
   const u=.5-.5*Math.cos(PI*j/m),v=1-u;
   d[j]=(d[j]*u+pcm[base+n+j]*v)/Math.sqrt(u*u+v*v+2*r*u*v)
  }
  bank81.set(name,buf)
 }
 ready81=true
}
function audioToggle(){
 if(!audio){
  if(!window.AudioContext)return message('Audio unavailable');
  audio=new AudioContext();gain=audio.createGain();gain.gain.value=0;
  inside7=audio.createBiquadFilter();inside7.type='lowpass';inside7.Q.value=-2;
  const bus=audio.createDynamicsCompressor();
  bus.threshold.value=-13;bus.knee.value=10;bus.ratio.value=5;bus.attack.value=.004;bus.release.value=.24;
  gain.connect(inside7);inside7.connect(bus);impactBus8=bus;
  master81=audio.createGain();master81.gain.value=volume81;bus.connect(master81);master81.connect(audio.destination);
  noise8=audio.createBuffer(1,Math.ceil(audio.sampleRate*3.787),audio.sampleRate);
  const a=noise8.getChannelData(0);
  for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  bank81.set('wind',noise8);
  audio.decodeAudioData(Uint8Array.from(atob(recordings81),c=>c.charCodeAt(0)).buffer).then(unpack81).catch(()=>{
   failed81=true;message('Engine recordings could not load. Using backup sound.',4)
  })
 }
 audio.resume().catch(()=>{});sound=!sound;
 if(!sound)run81=false;
 $('#sound').textContent=sound?'Sound on':'Sound off';
 $('#sound').setAttribute('aria-pressed',String(sound));
 if(flight)message($('#sound').textContent,1);
 if(!flight)inspection8();
 if(!sound)quiet81()
}
function quiet81(){
 soundPlane91=null;
 if(!audio)return;
 gain.gain.setTargetAtTime(0,audio.currentTime,.035);
 for(const v of channels81.values())v.src.stop(audio.currentTime+.22);
 channels81.clear();silenced81=true;prevSound8=null
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet81()});
function layer81(slot,sample,rate,volume,hz,pan,lagTime=.12,type='lowpass',q=-1){
 if(volume<.0005)return;
 if(!bank81.has(sample)){
  if(!failed81)return;
  sample='wind';type='bandpass';q=1.4;hz=170*rate;volume*=2.13
 }
 const t=audio.currentTime,key=slot+':'+sample;
 let v=channels81.get(key);
 if(!v){
  const src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain(),p=audio.createStereoPanner();
  src.buffer=bank81.get(sample);src.loop=true;src.playbackRate.value=rate;
  f.type=type;f.frequency.value=hz;f.Q.value=q;g.gain.value=0;p.pan.value=pan;
  src.connect(f);f.connect(g);g.connect(p);p.connect(gain);
  src.start(0,Math.random()*src.buffer.duration);
  v={src,f,g,p};channels81.set(key,v)
 }
 v.t=t;
 v.src.playbackRate.setTargetAtTime(clamp(rate,.26,2.9),t,lagTime);
 v.g.gain.setTargetAtTime(volume,t,Math.min(lagTime,.11));
 v.f.frequency.setTargetAtTime(hz,t,.081);v.p.pan.setTargetAtTime(pan,t,.064)
}
function nearby81(inside){
 let other,d=1050;
 for(const o of others.values()){
  if(!o.model.visible||!voices81[o.kind]||clock-o.last>1.5)continue;
  let r=o.model.position.distanceTo(plane.position);
  if(r<d){other=o;d=r}
 }
 if(!other)return;
 const dir=other.model.position.clone().sub(plane.position).normalize();
 const relative=V(Math.sin(st.head)*Math.cos(st.path),Math.sin(st.path),-Math.cos(st.head)*Math.cos(st.path)).multiplyScalar(st.speed).sub(other.vel);
 const pan=dir.dot(V(1,0,0).applyQuaternion(cam.quaternion));
 const doppler=clamp(1+dir.dot(relative)/570,.66,1.47);
 const [lo,hi,pitch]=voices81[other.kind],idle=other.ground&&other.vel.length()<10;
 const level=(inside?.25:.76)*(1-smooth(90,1050,d))/(1+d/188);
 layer81('traffic',idle?lo:other.boost?'hot':hi,pitch*doppler,(idle?.31:1)*level,7800/(1+d/237),clamp(pan,-1,1),.063)
}
// Individual idle spectra. Turbine beds are band-limited, slowly beating
// components at whole cycle counts. Each one loops at a seamless phase.
function spool91(id){
 const name='fan91-'+id;
 if(bank81.has(name))return name;
 const [bass,core,blade,edge]=({
  10:[43,108,511,.19],11:[66,174,417,.087],12:[58,136,371,.063],
  14:[39,91,242,.041],15:[67,179,497,.12],17:[64,157,433,.094],18:[44,105,289,.048],
  34:[51,161,549,.12],43:[59,153,467,.13],44:[62,144,397,.08],45:[64,168,531,.101],
  46:[51,121,329,.072],47:[83,188,596,.138],48:[75,176,531,.116],49:[45,101,289,.058],
  52:[49,106,266,.052],53:[36,86,211,.034],54:[42,133,361,.105]
 })[id]||[47+id%11,98+(id*7)%34,253+id*3,.067];
 const sr=12000,buf=audio.createBuffer(1,4*sr,sr),d=buf.getChannelData(0);
 const tones=[[bass,.095],[bass+1.25,.038],[core,.052],[core*2,.017],[blade,.17*edge],[blade+3.5,.094*edge]];
 for(let j=0;j<d.length;j++){
  const t=TAU*j/sr;
  let v=0;
  for(let [f,w] of tones)v+=w*Math.sin(f*t+.19*Math.sin(.75*t)+.07*Math.sin(1.25*t+f));
  d[j]=v*(.9+.064*Math.sin(t*.5))
 }
 bank81.set(name,buf);return name
}
// Inertia starter and intermittent cylinder catches under the recorded engine.
function crank91(id){
 const name='start91',v12=[16,19,35,40,41].includes(id),radial=id>=36&&id<=42||id===33;
 const sr=24000,buf=audio.createBuffer(1,Math.floor(sr*2.46),sr),d=buf.getChannelData(0);
 let phase=0,rot=0,k=0,seed=23417+id,lp=0;
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1;
 for(let j=0;j<d.length;j++){
  let t=j/sr,s=smooth(.3,1.59,t);
  rot+=TAU*(67+215*smooth(0,.66,t))/sr;
  lp+=.165*(noise()-lp);
  d[j]+=(.046*Math.sin(rot)+.11*lp)*smooth(0,.07,t)*(1-smooth(.48,1.22,t));
  phase+=(3+s*(v12?48:radial?30:21))/sr;
  if(phase>=1){
   phase--;k++;
   if(k===2||k===5)continue;
   const amp=(k<3?.104:.186+.155*noise())*(1-smooth(1.15,2.21,t));
   let rumble=0;
   for(let n=0;n<sr*.152&&j+n<d.length;n++){
    let u=n/sr;
    rumble+=.113*(noise()-rumble);
    d[j+n]+=amp*(1-Math.exp(-u*2400))*Math.exp(-u*34)*(Math.sin(TAU*((v12?92:76)*u-122*u*u))+.52*Math.sin(1142*u)+rumble*1.36)
   }
  }
 }
 bank81.set(name,buf);
 const src=audio.createBufferSource(),g=audio.createGain();src.buffer=buf;
 g.gain.value=.65;src.connect(g);g.connect(gain);src.start();
 channels81.set(name,{src,g,t:audio.currentTime})
}
function soundUpdate(){
 if(!audio||audio.currentTime-lastMix8<.033)return;
 const t=audio.currentTime,dt=clamp(t-lastMix8,.01,.11);
 lastMix8=t;
 if(!sound||blocked||document.hidden||wreck){if(!silenced81)quiet81();return}
 if(!flight&&(!inspect8||!run81&&!flame8)){if(!silenced81)quiet81();rev81=0;return}
 silenced81=false;
 const s=flight?st:null,inside=flight&&view===1,wing=flight&&view===2,id=P.id;
 const shape=voices81[id],turbine=shape?.[0]==='dash',jet=shape?.[0]==='idle',rocket=id===51;
 const reverse=s?.reversePower||0,heat=s?s.reheat||0:flow8;
 rev81=lag(rev81,(run81||flame8)&&!s?1:0,jet?1.64:3.2,dt);
 const target=s||P;
 if(soundPlane91!==target){
  for(const v of channels81.values()){v.g.gain.setTargetAtTime(0,t,.029);v.src.stop(t+.14)}
  channels81.clear();soundPlane91=target;
  const start=shape&&!jet&&!turbine&&!rocket&&(!s||s.ground&&s.speed<2);
  start91=start?t:t-8;if(start)crank91(id);
 }
 if(t-start91<2.45&&channels81.has('start91'))channels81.get('start91').t=t;
 const catch91=smooth(.48,1.83,t-start91);
 const e=clamp(s?s.reverse?reverse:s.engine:rev81*catch91,0,1);
 const power=jet?Math.sqrt(e):turbine?Math.pow(e,.59):e;
 const thrust=clamp(e*(1-.069*Math.max(0,(s?.damage||0)-1)),0,1);
 const aft=inside?.23:wing?.35:(1+Math.cos(flight?orbit:orbit-2.221))/2;
 const pan=inside?0:wing?.34:.19*Math.sin(orbit-(flight?0:2.221));
 gain.gain.setTargetAtTime(flight?(inside?.56:.822):.556,t,.075);
 inside7.frequency.setTargetAtTime(inside?1380:7890,t,.129);
 if(s&&prevSound8?.s===s){
  if(s.ground&&!prevSound8.ground)thump8(clamp(.18+(s.spring||0)*3,.12,.867));
  if(s.gearTravel!==prevSound8.gear&&(s.gearTravel===0||s.gearTravel===1))thump8(.256,true);
  if(s.flap!==prevSound8.flap)thump8(.092,true)
 }
 prevSound8={s,ground:s?.ground,heat,gear:s?.gearTravel,flap:s?.flap};
 if(shape){
  const [lo,hi,k,texture,second]=shape;
  const wobble=1+.0028*Math.sin(t*2.33+id)+.0016*Math.sin(t*4.213);
  const idlePitch=k*wobble*(jet?.81+.91*power:turbine?.77+.43*power:.9+1.03*power);
  const cruisePitch=k*wobble*(jet?.664+.363*power:turbine?.721+.31*power:.497+.547*power);
  const loud=rocket?thrust:(.21+.79*thrust)*(1-.12*(s?.tailHit7||0));
  const main=rocket?e:jet?smooth(.053,.938,e):smooth(.015,.91,e);
  const speedLag=jet?.242:turbine?.184:.088;
  if(jet){
   const bright=id===10,deep=[14,18,52,53].includes(id);
   const onset=1-.79*main;
   layer81('shaft',spool91(id),.847+.592*power,(bright?.57:deep?.41:.395)*onset,1250,pan,.247);
   layer81('low',deep?'dry':bright?'fan':P.fast?'hot':'cabin',(.545+.39*power)*k,(deep?.429:bright?.272:.31)*onset,deep?364:bright?936:523,pan-.122,.29);
   layer81('core',bright?'airliner':hi,cruisePitch*(deep?.88:bright?.834:1),(.742+.241*aft)*Math.sqrt(main)*loud*(1-.29*heat),deep?1750+1350*e:bright?1840+2250*e:2320+2700*e,pan,.285)
  }else{
   if(!rocket)layer81('idle',lo,idlePitch,(.397+.145*power)*(1-main*.93)*catch91,3960,pan,.115);
   layer81('core',hi,cruisePitch,(.91+.25*aft)*Math.sqrt(main)*loud*(1-.27*heat)*catch91,3550+5130*power,pan,speedLag)
  }
  if(P.n>=2){
   const bend=1+(P.n===2?.012:.022)+.003*Math.sin(t*1.4);
   layer81('pair',id===10?'airliner':hi,cruisePitch*bend*(id===10?.834:1),Math.sqrt(main)*loud*(P.n>2?.453:.34)*(jet?.639:catch91),jet?2700:5322+2900*power,clamp(pan-.58,-1,1),speedLag*1.47)
  }
  const cabin=inside&&jet&&!P.fast;
  const accent=jet?.163+.234*(1-aft):turbine?.444:.323;
  layer81('body',texture,second*(jet?.634+.381*power:turbine?.714+.31*power:.52+.51*power),loud*accent*(cabin?1.31:1)*catch91,jet?1480+1370*e:2450+2800*e,pan+.167,speedLag*1.24);
  if(jet||turbine){
   layer81('intake',jet?'fan':'idle',(.67+power*.514)*second,(jet?.074*e:.041+.097*e)*(1.18-.69*aft),1180+2170*power,pan-.162,.267,'bandpass',.71);
   if(heat>.001&&reheat7(P)){
    layer81('plume','hot',.985*k+.049*heat,heat*(.833+.61*aft),5400+3350*aft,pan,.058);
    layer81('rumble','dry',.63*k,.76*heat,311,pan-.11,.19)
   }
  }
  if(reverse>.001)layer81('reverse','airliner',.7+.53*reverse,reverse*1.33,6740,-.119,.089);
 }
 const flow=s?clamp(indicated7(s)/154,0,1.68):0;
 const rush=shape?flow:flight?clamp(flow*3.3,0,1.75):.18;
 const buffet=(s?.stall?.72:0)+(s?.gear?.33:0)+.14*(s?.flapTravel||0);
 for(let sign of [-1,1]){
  layer81('air'+sign,'wind',.92+.081*sign,(.099+.289*rush+.219*buffet)*rush*(1+.056*Math.sin(1.31*t+sign)),418+695*rush+240*sign+.3*reverse*2000,.74*sign,.12,'bandpass',.685)
 }
 if(s?.ground&&s.speed>1){
  const v=clamp(s.speed/44,0,1.5);
  layer81('roll','wind',.39+.48*v,(s.grass?1.49:.83)*v*(1+.134*Math.sin(s.distance*.916)),115+92*v,0,.047);
  if(s.brake)layer81('brakes','wind',.8,.245*v,1700,0,.071,'bandpass',1.3)
 }
 if(s&&others.size)nearby81(inside);
 for(const [key,v] of channels81)if(v.t!==t){
  v.g.gain.setTargetAtTime(0,t,.061);v.src.stop(t+.359);channels81.delete(key)
 }
}
function thump8(amount,bright=false){
 if(!audio||!sound||!noise8||document.hidden)return;
 let t=audio.currentTime;
 for(let i of [0,1]){
  let src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();
  src.buffer=noise8;src.playbackRate.value=i?.88:.61;f.type=i?'bandpass':'lowpass';
  f.frequency.setValueAtTime(i?bright?2800:1252:453,t);
  f.frequency.exponentialRampToValueAtTime(i?420:69,t+.325);
  g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(Math.max(.002,(i?.172:1.18)*amount),t+.012);
  g.gain.exponentialRampToValueAtTime(.001,t+(i?.173:.514));
  src.connect(f);f.connect(g);g.connect(impactBus8);src.start(t,i+.272,.68)
 }
}


const mint='#b5f1db',orange='#ff8a42',white='#f6fcff',glass='rgba(11,20,27,.82)';
function panel(x,y,w,h,fill=glass,rad=2){
 ctx.beginPath();ctx.roundRect(x,y,w,h,rad);ctx.fillStyle=fill;ctx.fill()
}
function text(s,x,y,size=14,color=white,align='center',font='Manrope'){
 ctx.fillStyle=color;ctx.font='800 '+size+'px '+font+',sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y)
}
function line(x,y,a,b,color=white,width=1){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()
}
function disk(x,y,r,c,outline){
 ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=c;ctx.fill();if(outline){ctx.lineWidth=1.5;ctx.strokeStyle=outline;ctx.stroke()}
}
const ice='#a9dcff',gold='#ffd863',navy='#06111d';
function tape(x,y,value,step,units,w=64,h=164,small=false){
 const dir=units==='KT'?1:-1;
 ctx.save();ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,5);ctx.clip();
 panel(x-w/2,y-h/2,w,h,small?'#142333e6':'#031627aa',5);
 const dx=x+dir*(w/2-1);
 for(let i=-8;i<=8;i++){
  const v=(Math.round(value/step)+i)*step,dy=y+(value-v)*h/(step*11);
  if(v<0)continue;
  let major=v%(step*2)===0;
  line(dx,dy,dx-dir*(major?10:5),dy,major?white:ice);
  if(major)text(v,x-dir*4,dy,small?11:13,white,'center','Barlow')
 }
 if(dir===1&&(st.ground||st.flap===2)){
  let vr=st.ground?P.vr:P.reference,yy=y+(value-vr)*h/(step*11);
  line(x-w/2,yy,x+w/2,yy,mint,2)
 }
 ctx.restore();panel(x-w/2-3,y-16,w+6,32,navy,4);
 text(Math.round(value),x,y-1,small?22:26,dir>0&&st.stall?orange:mint,'center','Barlow');
 text(units,x,y-h/2-10,10,white)
}
function cockpit(){
 const s=st,k=Math.min(W/910,H/685,1.6),h=H/k,w=W/k,hdg=((s.head/R)+360)%360;
 ctx.save();ctx.translate(W/2,H);ctx.scale(k,k);
 let shell=ctx.createLinearGradient(0,-230,0,0);
 for(let [t,c] of [[0,'#88939a'],[.05,'#2e3a41'],[.1,'#0b151f'],[.19,'#384454'],[.7,'#222d39'],[1,'#131c27']])shell.addColorStop(t,c);
 for(let side of [-1,1]){
  let ax=side*w*.435,bx=side*w*.319;
  line(ax,-100,bx,-h,'#101921',33);line(ax-side*6,-100,bx-side*6,-h,'#53626b',9);
  line(ax+side*12,-100,bx+side*12,-h,'#7f898e',2);
 }
 panel(-w*.53,-150,w*1.06,195,'#0d161e',0);
 panel(-474,-224,948,296,shell,82);
 for(let side of [-1,1]){
  for(let i=0;i<9;i++)line(side*313,-206+i*2,side*388,-206+i*2,i%2?'#0d151b':'#465359',1.5);
  for(let y of [-174,-28]){
   disk(side*408,y,6,'#141c20','#536472');line(side*408-3,y+2,side*408+3,y-2,'#819299',1.3)
  }
 }
 panel(-211,-218,422,23,'#101820',4);
 text('FLIGHTLINE     /     '+P.name.toUpperCase(),-198,-207,10,'#afc3d3','left');
 text(s.nav?'NAV + ALT':s.ap?'ALT HOLD':s.pitchTrim!==null?'TRIM '+signedAngle(s.pitchTrim):s.trim>0&&assist?'CLIMB':assist?'ASSIST':'ADVANCED',155,-207,10,mint);
 for(let [x,width] of [[-385,315],[-54,253],[215,170]]){
  panel(x-4,-188,width+8,191,'#697884');panel(x-3,-187,width+6,191,'#0b1016');panel(x+4,-180,width-8,179,'#112333')
 }
 ctx.save();ctx.beginPath();ctx.rect(-317,-178,178,153);ctx.clip();ctx.translate(-228,-96);ctx.rotate(-s.bank);
 ctx.translate(0,s.pitch/R*2.7);panel(-300,-435,600,435,'#297fb8',0);panel(-300,0,600,435,'#996744',0);line(-250,0,250,0,white,2);
 for(let i=-85;i<=85;i+=5)if(i){
  let y=-i*2.7,l=i%10?15:31;line(-l,y,l,y);
  if(!(i%10))text(Math.abs(i),l+10,y,10)
 }
 ctx.restore();
 for(let j=-60;j<=60;j+=10){
   const u=j*R;line(-228+66*Math.sin(u),-96-66*Math.cos(u),-228+73*Math.sin(u),-96-73*Math.cos(u),white,j%30?1:2)
 }
 for(let side of [-1,1]){
  line(-228+side*15,-96,-228+side*47,-96,gold,4);line(-228+side*15,-96,-228+side*15,-89,gold,4)
 }
 disk(-228,-96,3,gold);
 tape(-351,-95,s.speed*K,5,'KT',54,126,true);tape(-104,-95,s.y*FT,50,'FT',54,126,true);
 text('RA   '+Math.round(s.agl*FT),-302,-15,11,mint,'left');text('VS   '+Math.round(s.climb*197),-151,-15,11,ice,'right');
 ctx.save();ctx.beginPath();ctx.rect(-49,-179,243,171);ctx.clip();ctx.translate(72,-85);
 for(let r of [29,59,86]){ctx.strokeStyle='#577080';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke()}
 ctx.save();ctx.rotate(-s.head);const dist=86/22500;
 const target=airports[s.dest];
 ctx.setLineDash([5,4]);line(0,0,(target.x-s.x)*dist,(target.z-s.z)*dist,orange,2);ctx.setLineDash([]);
 for(let a of airports){
  const x=(a.x-s.x)*dist,z=(a.z-s.z)*dist;ctx.save();ctx.translate(x,z);ctx.rotate(s.head);
  disk(0,0,3,a===target?orange:ice);text(a.code,8,-7,10,a===target?gold:white,'left');ctx.restore()
 }
 for(let o of others.values())disk((o.pos.x-s.x)*dist,(o.pos.z-s.z)*dist,3,mint);
 ctx.restore();line(0,-11,0,8,white,3);line(-9,0,9,0,white,3);line(-4,7,4,7,white,2);
 panel(-120,-94,242,20,navy);text('HDG   '+pad(Math.round(hdg)%360,3)+'°',-112,-84,11,mint,'left');text('12 NM',112,-84,10,ice,'right');ctx.restore();
 text(target.code+'    '+(Math.hypot(s.x-target.x,s.z-target.z)/1852).toFixed(1)+' NM',72,-17,11,gold);
 text(P.jet?'ENG    /    N1':'ENG    /    RPM',300,-163,10,ice);
 for(let i=0;i<2;i++){
  const x=264+i*70,y=-122,t=s.reverse?s.reversePower:i?s.throttle:s.engine;
  for(let c of [false,true]){ctx.beginPath();ctx.arc(x,y,23,PI*.76,PI*(.76+1.48*(c?t:1)));ctx.strokeStyle=c?mint:'#355060';ctx.lineWidth=4;ctx.stroke()}
  text(Math.round(t*100),x,y,18,white,'center','Barlow');text(s.reverse?'REV':i?'POWER':'OUTPUT',x,y+23,9,ice)
 }
 for(let [i,title,value] of [[0,'GEAR',s.gearTravel>.01&&s.gearTravel<.99?'MOVING':s.gear?'DOWN':'UP'],[1,'FLAPS',['UP','T/O','FULL'][s.flap]],[2,'LOAD',s.load.toFixed(1)+' G']]){
  text(title,233,-75+i*24,10,ice,'left');text(value,366,-75+i*24,11,mint,'right')
 }
 ctx.restore()
}
function drawHUD(){
 const s=st;ctx.clearRect(0,0,W,H);const thin=W<790,short=H<510,wx=W/2,hy=H/2;
 // Keep individual PAPI lamps readable below the pixel size of a bulb.
 if(!s.ground&&view!==2)for(let {a,m,s:side,j} of papis){
  if(j||!m.visible)continue;
  let [offset,long]=coords(a,s.x,s.z),d=long*side-a.run*.5+a.aim;
  if(d<330||d>4900||Math.abs(offset)>d*.19||s.y-a.h>d*.18)continue;
  let pos=m.position.clone().project(cam),q=papis.find(o=>o.a===a&&o.s===side&&o.j===1).m.position.clone().project(cam);
  if(pos.z>1||pos.z<0||Math.abs(pos.x)>1||Math.abs(pos.y)>1)continue;
  let dx=(q.x-pos.x)*wx,dy=(pos.y-q.y)*hy,k=Math.max(1,4.5/Math.max(.01,Math.hypot(dx,dy)));
  ctx.save();ctx.globalAlpha=smooth(330,560,d)*smooth(4900,3200,d);
  for(let lamp of papis)if(lamp.a===a&&lamp.s===side){
   let white=lamp.m.material.color.g>.5;
   ctx.fillStyle=white?'#fffce8':'#ff2c0a';ctx.shadowColor=white?'#ffebbc':'#ff3514';ctx.shadowBlur=4;
   ctx.beginPath();ctx.arc(wx*(1+pos.x)+dx*k*lamp.j,hy*(1-pos.y)+dy*k*lamp.j,1.68,0,TAU);ctx.fill()
  }
  ctx.restore()
 }
 if(view===1)cockpit();
 let a=airports[s.dest],x=a.x-s.x,z=a.z-s.z,dist=Math.hypot(x,z),course=wrap(Math.atan2(x,-z)-s.head);
 let g=(s.head/R+360)%360;let by=short?11:22;if(W>=672){
 let bar=thin?150:266;
 panel(wx-bar/2,by,bar,35);
 for(let i=Math.round(g)-40;i<=Math.round(g)+40;i++)if(!(i%5)){
  let X=wx+(i-g)*3.8;if(Math.abs(X-wx)>bar/2-12)continue;
  line(X,by+5,X,by+(i%10?9:13),'#ffffffaa');
  if(i%10===0)text(['N','E','S','W'][((i+360)%360)/90]||pad((i+360)%360,3),X,by+23,10)
 }
 let to=wx+clamp(course/R*3.8,9-bar/2,bar/2-9);
 panel(to-4,by+1,8,5,orange,2);
 panel(wx-21,by-3,42,39,'#f3f8fb');text(pad(Math.round(g)%360,3),wx,by+17,19,'#122133','center','Barlow');
 }
 const large=W>=800&&H>475;
 if(view!==1||!large){
  if(large){
   tape(W*.025+39,hy,s.speed*K,5,'KT',72,176);
   tape(W*.975-39,hy,s.y*FT,50,'FT',72,176);
   for(let [x,str] of [[W*.025+39,(s.reverse?'REV  ':'PWR  ')+Math.round((s.reverse?s.reversePower:s.throttle)*100)+'%'],[W*.975-39,Math.round(s.climb*196.85)+' FPM']]){
    panel(x-36,hy+94,72,23);text(str,x,hy+105,10,mint)
   }
   panel(W*.025+3,hy+121,72,4,glass,2);panel(W*.025+3,hy+121,72*(s.reverse?s.reversePower:s.throttle),4,orange,2)
  }else{
   let y=H*.376;
   for(let [x,n,u,v] of [[45,s.speed*K,'KT',Math.round((s.reverse?s.reversePower:s.throttle)*100)+(s.reverse?'% REV':'% PWR')],[W-45,s.y*FT,'FT',Math.round(s.climb*197)+' FPM']]){
    panel(x-36,y-28,72,56);text(Math.round(n)+' '+u,x,y-9,17,white,'center','Barlow');text(v,x,y+13,10,mint)
   }
  }
 }
 if($('#pilot').classList.contains('active')!==s.ap)$('#pilot').classList.toggle('active',s.ap);
 if(!s.ground||!assist){
  const str=s.ap?(s.nav?(s.orbiting?'ORBIT ':s.outbound?'OUTBOUND ':'NAV ')+a.code+'    /    ':'')+'ALT   '+Math.round(s.hold*FT)+' FT'+(s.nav&&s.powerAuto?'    /    '+s.cruise+' KT':''):!assist?'ADV    /    PITCH  '+signedAngle(s.pitch)+'    /    TRIM  '+(s.pitchTrim===null?'OFF':signedAngle(s.pitchTrim)):null;
  const yy=by+(W<672?45:61);
  if(str){
   const wid=Math.min(W-20,Math.max(188,str.length*6.6+14));
   panel(wx-wid/2,yy-11,wid,22,glass);text(str,wx,yy,W<500?9:11,s.ap?mint:white)
  }
  if(!s.ground&&view===0&&large&&(!str||alertTime<=0)){
   let y=yy+(str?26:0);
   panel(wx-87,y-10,174,20,glass);
   text('BANK  '+Math.round(s.bank/R)+'°    /    '+s.load.toFixed(1)+' G'+(!assist?'   /   α '+(s.alpha/R).toFixed(1)+'°':''),wx,y,10)
  }
 }
 if(!s.ground&&!assist&&!s.ap&&(!short||Math.abs(s.slip||0)>.025)){
  const q=clamp((s.slip||0)/R,-90,90),x=wx,y=H-(short?85:116);
  const col=Math.abs(q)>2?'#ffcc83':mint,dx=clamp(q*2.38,-43,43);
  panel(x-79,y-12,158,24,glass);
  line(x-69,y,x+23,y,'#e6f4ff77');
  for(let k of [-1,1])line(x-23+6*k,y-5,x-23+6*k,y+5,white);
  ctx.fillStyle=col;ctx.beginPath();ctx.arc(x-23+dx,y,3.7,0,TAU);ctx.fill();
  text('β '+(q>0.49?'+':'')+Math.round(q)+'°',x+51,y+1,11,col)
 }
 const status=publicMode?(self?idTag(self)+'  /  '+(others.size+1)+' ONLINE':roomFull?'FULL · SOLO':'RECONNECTING'):'SOLO';
 panel(W*.025,by,thin?104:176,short?31:40);text(status,W*.025+(thin?52:88),by+(short?15:20),thin?9:12,mint);
 const y=H-(short?26:43),bits=[s.gearTravel>.015&&s.gearTravel<.985?'GEAR …':s.gear?'GEAR ↓':'GEAR ↑','FLAP '+s.flap,s.nav?'NAV':s.ap?'ALT HOLD':s.reverse?'REV':s.brake?'BRAKE':s.ground?s.grass?'GRASS':s.paved?'TAXI':s.remaining!=null?s.remaining+' M':'GROUND':s.trim>0&&assist?'CLIMB':assist?'ASSIST':'MANUAL'];
 if(view!==1&&(!touchMode||W>720)){panel(wx-115,y-13,230,29);text(bits.join('    /    '),wx,y+1,11)}
 if(large&&!touchMode&&view!==1){
 panel(W*.025,H-82,185,60);text(a.code+'    '+a.name,W*.025+14,H-64,13,white,'left');
 text((dist/1852).toFixed(1)+' NM   /   '+pad(Math.round((s.head/R+course/R+360)%360)%360,3)+'°   /   RWY '+pad(a.heading/10||36),W*.025+14,H-41,11,mint,'left');
 panel(W*.975-140,H-82,140,60);text('RADIO ALT',W*.975-70,H-64,10,ice);text(Math.round(s.agl*FT)+' ft',W*.975-70,H-42,20,white,'center','Barlow')
 }
 const rotate=indicated7(s)*K>=P.vr;
 let warning=!assist&&Math.abs(s.spin||0)>.35?'SPIN  ·  '+(s.spin>0?'RIGHT':'LEFT'):s.stall?'STALL  ·  EASE BACK PRESSURE':!s.ground&&!s.gear&&s.agl<70&&s.climb<-1?'LOW ALTITUDE  ·  GEAR UP':s.agl<130&&s.climb<-9?'PULL UP':Math.max(Math.abs(s.x),Math.abs(s.z))>92700?'MAP EDGE  ·  TURN BACK':'';
 let tip=s.reverse?(s.brake?'REVERSE  +  BRAKES':'REVERSE THRUST   /   Release for idle'):s.landing&&s.ground?(touchMode?'Hold brake to stop':'SPACE brakes   /   Hold B for reverse'):s.ground?rotate?(touchMode?'Rotate   /   Push the stick up':'Rotate   /   Hold W to lift off'):(s.throttle<.98?(touchMode?'Hold +':'Hold ↑')+' for power':'Full power')+'    ·    '+(touchMode?'Stick up':'W')+' at '+P.vr+' kt':s.airTime<12&&s.climb>0&&s.agl>12&&s.gear&&s.flap===1?(touchMode?'Raise gear and retract flaps':'G   Gear up      F twice   Flaps up'):'';
 if(s.ground&&s.grass)tip='GRASS   /   Increased rolling resistance';
 else if(s.ground&&s.remaining!=null&&s.landing)tip=s.remaining+' m left    ·    '+(s.brake?'Braking':'Space brakes')+(s.reverse?' + reverse':'');
 if(s.nav){
   tip=s.caution?'Check terrain   /   N to take control':s.orbiting?'Orbiting '+a.code+'   /   N to take control':'';
   if(!warning&&land(s.x+Math.sin(s.head)*s.speed*6,s.z-Math.cos(s.head)*s.speed*6)>s.y+s.climb*6-50)warning='TERRAIN   /   TAKE CONTROL'
 }
 if(s.reverse&&!s.ground){
  const low=indicated7(s)*K<P.vs*(1-.078*s.flapTravel)*1.21;
  tip=low?'LOW SPEED   /   RELEASE REV':s.brake?'AIR REV   +   AIRBRAKE':'AIR REV   /   Release for idle';
 }
 if(!tip&&s.trim>0&&assist&&!touchMode&&s.airTime>5&&s.airTime<14)tip='Climb assist    /    Tap S to level off';
 if(!s.nav&&!warning&&!tip&&s.gear&&!s.ground&&dist<8000){
  let [loc,dz]=coords(a,s.x,s.z),range=Math.abs(dz)-a.run/2+a.aim,err=s.y-a.h-range*.052;
  if(range>0&&Math.abs(loc)<range*.25&&Math.cos(s.head-a.heading*R)*Math.sign(dz)>.85){
   tip=a.code+'   /   '+(Math.abs(loc)<10?'Centred':loc*dz>0?'Fly left':'Fly right')+'   /   '+(Math.abs(err)<7?'On slope':Math.abs(Math.round(err*FT))+' ft '+(err>0?'high':'low'))+'   /   '+P.reference+' kt'
  }
 }
 if(P.id===55&&indicated7(s)*K>137)warning='VNE  /  REDUCE SPEED';
 if(s.tug7)tip=s.tug7===-1?'Waiting for tow partner  ·  R cancels':'Tow '+idTag(s.tug7)+'   /   R releases';
 else if(P.id===55&&s.ground)tip='R to request tow   /   Or start in flight';
 if(s.tailHit7&&s.ground)tip='TAIL STRIKE    /    Reduced pitch control';
 let aux=[s.tail?'TAIL LOST':s.wheel?'TAILWHEEL LOST':'',s.port?'L WING '+Math.round(100*capacity8[s.port])+'%':'',s.starboard?'R WING '+Math.round(100*capacity8[s.starboard])+'%':'',s.boost?(s.reheat>.15?'REHEAT':'AB ARMED'):'',s.specialOn?(P.id===46?'SWEPT':'NOSE DOWN'):'',s.damageWheel7?'GEAR DAMAGE':'',P.id===51?'FUEL '+Math.ceil(s.fuel7??162)+' s':'',climate7?weatherNames[climate7]+' 290° '+[0,9,17,24][climate7]+' kt':'',s.y>1800?Math.round(indicated7(s)*K)+' IAS':''].filter(Boolean).join('  ·  ');
 if(aux){let ay=H-(short?55:82),aw=Math.min(W-18,aux.length*6.43+24);panel(wx-aw/2,ay-12,aw,24,glass);text(aux,wx,ay,11,orange)}
 if(warning||tip&&(alertTime<=0||s.reverse)){
  let y=Math.max((s.ap||!assist)?(short?108:143):0,H*(short?.239:.188)),c=warning?'#ac301c':s.reverse?'#975018':rotate&&s.ground&&!s.landing?'#00674e':'#071927e8',w=Math.min(W-12,306);
  panel(wx-w/2,y-17,w,34,c);text(warning||tip,wx,y,Math.min(13,W/28),white);
  if(s.ground&&!s.landing)panel(wx-w/2,y+14,w*clamp(s.speed*K/P.vr,0,1),3,mint,1)
 }
 function marker(pos,title,color){
  const v=pos.clone().project(cam);
  if(v.z>1||v.z<0||Math.abs(v.x)>.86||Math.abs(v.y)>.69)return;
  let x=(1+v.x)*wx,y=(1-v.y)*hy;
  if(Math.abs(x-wx)<50&&Math.abs(y-hy)<44)y=hy-55;
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,5,0,TAU);ctx.stroke();let size=title.length>19?196:92;panel(x-size/2,y-28,size,19,glass,4);text(title,x,y-18,10,color)
 }
 if(!s.ground&&dist>1700&&view!==2&&Math.abs(course)>.1)marker(V(a.x,a.h+86,a.z),a.code+' · '+(dist/1852).toFixed(1)+' NM','#ffdd99');
 for(const [id,o] of others)if(o.model.visible){
   const rival=fight&&participants.has(id);
   const range=plane.position.distanceTo(o.model.position)*FT,feet=Math.round((o.model.position.y-(o.model.userData?.gearH||0)-.53)*FT);
   marker(o.model.position,idTag(id)+' · '+Math.round(range)+' ft · '+feet+' ft MSL · '+Math.round((o.vel?.length()||0)*K)+' kt',rival?'#ff9d4e':mint)
 }
 battleHUD();purseHUD();
}

function pop(title,content,mode){
 if(finished)return;
 $('#modal').hidden=false;$('#content').innerHTML=content;$('#title').textContent=title;$('.panel').scrollTop=0;popup=mode;keys.clear();rollStick=pitchStick=0;
 if(flight){blocked=true;disconnect()}modeUI()
}
function closePop(){
 popup='';$('#modal').hidden=true;blocked=false;keys.clear();rollStick=pitchStick=0;retryAt=0
}
function toggleAssist(){
 assist=!assist;save('controls3',assist?'1':'0');$('#handling').selectedIndex=assist?0:1;
 if(st){disengage(st);st.pitchRate=0;st.rollRate=0;st.rBody=0;st.track=null;st.spin=0}
 if(!flight)return;
 if(popup==='pause')overlayMenu();else message(assist?'Beginner · flight assist on':'Advanced · T captures pitch trim')
}
function overlayMenu(){
 pop('Flight paused','<p>'+P.name+' · '+(st.distance/1852).toFixed(1)+' nautical miles flown. '+(publicMode?'Pausing leaves the public sky. Resume to reconnect.':'')+'</p><div class="row"><button class="launch" id="resume">Resume</button><button class="tool" id="restart">Restart</button><button class="tool" id="leave">Hangar</button><button class="tool" id="assist">Handling · '+(assist?'Beginner':'Advanced')+'</button><button class="tool" id="fine">Sensitivity · '+(shortThrow?'Low':'Normal')+'</button><button class="tool" id="toggleSound">Sound '+(sound?'on':'off')+'</button></div><label style="display:flex;align-items:center;gap:12px;margin-top:18px;font:600 13px Manrope">Volume <input id="volume81" type="range" min="0" max="100" value="'+Math.round(volume81*100)+'" style="flex:1;accent-color:#ff6835"><output id="pct81">'+Math.round(volume81*100)+'%</output></label>','pause');
 $('#resume').onclick=closePop;$('#restart').onclick=startFlight;$('#leave').onclick=home;
 $('#assist').onclick=toggleAssist;$('#fine').onclick=()=>{shortThrow=!shortThrow;save('fine',shortThrow?'1':'0');overlayMenu()};
 $('#volume81').oninput=e=>{volume81=+e.target.value/100;$('#pct81').textContent=e.target.value+'%';if(master81)master81.gain.setTargetAtTime(volume81,audio.currentTime,.028)};
 $('#toggleSound').onclick=()=>{audioToggle();overlayMenu()}
}
function help(){
 let a=[['Peaceful / dogfight','X'],['Arcade pulses','Hold E'],['Afterburner','Q'],['Nose / sweep','R'],['Offer tow / release','R'],['Weather','O'],['Pitch up / down','W / S'],['Roll left / right','A / D'],['Rudder left / right','← / →'],['Slip · Advanced','Bank + opposite rudder'],['Throttle up / down','↑ / ↓'],['Brake / airbrake','Space'],['Reverse in air or on ground','Hold B'],['Gear / flaps','G / F'],['Fine control','Hold Shift'],['Beginner / Advanced','L'],['Set / clear pitch trim','T / Shift + T'],['Altitude hold','H'],['Select altitude ±100 ft','[ / ]'],['Navigation autopilot','N'],['Autopilot panel','J'],['Change view','C'],['Look / zoom','Drag / scroll'],['Navigation map','M'],['Sound','V'],['Toggle touch controls','Y'],['Pause / resume','Esc / P']];
 pop('Pilot notes','<p><strong>Handling · '+(assist?'Beginner':'Advanced')+'</strong>   /   Change in the hangar or press L in flight.</p><p><strong>Sideslip · Advanced</strong> Bank with A or D, then centre the roll control and hold opposite rudder. Adjust bank to steer the flight path and pitch for airspeed. Shift softens pedal input. The β gauge shows sideways motion through the air. A positive reading means motion to the right of the nose. Ease off the rudder and level the wings to recover.</p><p><strong>Aircraft systems</strong> · Q arms reheat where fitted. Advance power above 83% to light it. R moves the Concorde nose or the Tomcat wings. O changes the weather. Hold Space to run up before rolling.</p><p><strong>Aerotow</strong> · Start the ASK 21 and a tow aircraft on the same runway in Public sky. Both pilots press R while parked in peaceful mode. After linking, the tow pilot takes off. Press R again to release. The glider can also start in the air. A red warning indicates excessive airspeed.</p><p><strong>Advanced</strong> uses aircraft-relative pitch, roll and yaw with unrestricted pitch and bank. At 90° of bank, pulling turns you sideways. High angles of attack can stall the wing. Uneven lift and yaw can start a spin. Hold Shift for fine corrections. T memorises your current pitch. Release W and S and the aircraft returns to that angle. Shift + T clears trim. Airspeed, load and flaps affect the flight path. A stall can drop the nose.</p><p><strong>Public sky</strong> starts peaceful. Press X to opt into dogfights. Civilian aircraft can join unarmed and be hit. Only military aircraft can fire arcade pulses with E. Follow the circle until it turns green. Grounded and peaceful pilots are protected. Five hits end your flight. Switch back with X 30 seconds after firing or being hit.</p><p><strong>Coins</strong> come from full rolls, loops, low passes, knife-edge or inverted flight, landings and dogfight wins. Spend them on crates in the hangar to unlock 30 more aircraft.</p><p><strong>H</strong> holds altitude while you steer. <strong>M</strong> selects a destination and <strong>N</strong> engages navigation with altitude and speed control. It may climb before turning and will orbit on arrival. Check terrain and land manually. <strong>J</strong> opens the autopilot panel.</p><p>For '+P.name+', hold ↑ for full throttle and press W at '+P.vr+' kt. Raise the gear and retract flaps once climbing. In Beginner, release W after rotation for a gentle initial climb. Tap S to cancel the climb. Outside take-off and approach, letting go eases the nose towards level flight. '+(!assist?'Pitch and bank are unrestricted.':P.aerobatic?'This plane can roll through 360°. Centre the wings yourself.':'Maximum bank is '+Math.round(P.limit/R)+'°.')+' Hold Shift for smaller corrections.</p><div id="guide">'+a.map(([k,v])=>'<div>'+k+'<kbd>'+v+'</kbd></div>').join('')+'</div><p>On approach, lower gear, use two stages of flaps and aim for '+P.reference+' kt. Tap S to descend. Touch down wings level, below 1,280 ft/min, then hold Space to brake. Hold B for reverse thrust in the air or on the ground. In-flight reverse is a game feature. Airspeed drops quickly and the aircraft can stall. It overrides automatic throttle. Release B for idle, then use ↑ to restore power. Land on any marked runway. Other aircraft and scenery objects are non-solid.</p><p>Touch controls use the left stick for bank and pitch. Drag up to climb. Hold + or − to adjust power. Hold REV for reverse in flight or during rollout. On a gamepad use the left stick, triggers, A for view and B for brakes.</p><p>'+(online?'Public sky joins one room with up to 20 pilots. Opening a menu while flying pauses your flight and frees your slot.':'Solo mode. For the public sky, open flightline-isles.onrender.com in a separate tab.')+'</p>'+(online&&!arcade?'<div class="row"><a class="tool" href="/download/Flightline-7.1.html" download>Download solo HTML</a><a class="tool" href="/download/Flightline-7.1.webp" download>Download cover</a></div>':''),'help')
}
function silhouette(p){
 const [,le,root,tip,sweep,,fin]=shapes[p.type]?[0,...shapes[p.type]]:dimensions[p.id],b=35*p.B/p.L,l=35,span=Math.max(53,b*1.11),ink='#'+p.paint.toString(16).padStart(6,'0');
 let tail=p.type==='delta'||p.type==='mirage'?0:Math.min(b*.407,21),body=2*p.L*dimensions[p.id][0]*35/p.L;
 const half=[[-.25,-35],[body*.67,-31],[body,-23],[body,le*l],[b,(le+sweep)*l],[b,(le+sweep+tip)*l],[body,(le+root)*l],[body*.65,22],[tail,30],[tail,33],[body*.37,31],[0,35]];
 let shape=half.concat(half.slice().reverse().map(([x,y])=>[-x,y]));
 let engines='';
 if(p.n===1&&!p.jet)engines='<rect x="-9" y="-36" width="18" height="1.4" rx=".7" fill="'+ink+'"/>';
 else if(p.fast){
  let n=p.type==='hog'?5:3.9;
  for(let s of p.n===1?[0]:[-1,1]){
   let a=p.type==='hog'?8.15:3.6;
   engines+='<rect x="'+(s*a-n/2)+'" y="'+(p.type==='hog'?6:19)+'" width="'+n+'" height="15" rx="1.5" fill="'+ink+'"/>'
  }
 }else for(let s of [-1,1])for(let j=0;j<p.n/2;j++){
  let k=.316+.298*j,u=p.type==='rear'?body*1.39:k*b,z=p.type==='rear'?19:p.type==='delta'?14:(le+sweep*k)*l;
  engines+='<rect x="'+(s*u-1.88)+'" y="'+(z-5)+'" width="3.76" height="10" rx="1" fill="'+ink+'"/>'
 }
 return '<svg viewBox="-'+span+' -46 '+(span*2)+' 92"><g transform="rotate(25)"><polygon fill="#dfebf5" points="'+shape.map(v=>v.join(',')).join(' ')+'"/>'+engines+'<path d="M-2 18L0 34L2 18Z" fill="'+ink+'"/></g></svg>'
}
// The only currency is earned in flight. Each of 30 bits owns one unique airframe.
const tiers=['Common','Rare','Epic','Legendary'],tints=['#bed5e0','#68cdfc','#cf9cff','#ffc561'];
let coins=clamp(Math.floor(+read('coins',0)||0),0,99999999),collection=(+read('fleet6',0)||0)&0x3fffffff,earned=0,notice='',noticeTime=0,filter6='All',box6=0;
const owns=id=>id>=50||id<20||!!(collection&(1<<(id-20)));
const cash=n=>'<span class="token" aria-label="coins"></span>'+n.toLocaleString('en-GB');
function wallet(){
 $('#wallet').innerHTML=cash(coins)+' <span>Crates</span>';
}
function credit(n,label){
 if(n<1)return;
 coins=Math.min(coins+n,99999999);earned+=n;save('coins',coins);wallet();
 notice=label+'   +'+n;noticeTime=clock+2.2
}
function trick(s,u,dt){
 if(!s.trick)s.trick={roll:0,pitch:0,invert:0,edge:0,low:0,cool:0};
 const t=s.trick;
 if(s.ground||s.ap||s.agl<8||s.stall||Math.abs(s.spin||0)>.32){
  t.roll=t.pitch=t.invert=t.edge=t.low=0;return
 }
 t.cool=Math.max(0,t.cool-dt);
 const up=Math.cos(s.pitch)*Math.cos(s.bank),wing=Math.abs(Math.cos(s.pitch)*Math.sin(s.bank));
 for(const [axis,input,r] of [['roll',u.bank,s.rollRate],['pitch',u.pitch,s.pitchRate]]){
  if(Math.abs(input)>.25&&Math.abs(r)>.13)t[axis]+=r*dt;
  else t[axis]*=Math.exp(-1.6*dt);
  if(Math.abs(t[axis])>=TAU-.14){
   t[axis]=0;if(!t.cool){credit(axis==='roll'?30:65,axis==='roll'?'Full roll':'Loop');t.cool=1.2}
  }
 }
 for(let [key,ok,duration,pay,label] of [['invert',up<-.94&&Math.abs(s.path)<.24,2.5,40,'Inverted'],['edge',wing>.963&&Math.abs(s.path)<.28,2,45,'Knife edge'],['low',s.agl<26&&Math.abs(s.path)<.06&&s.speed*K>P.vs*1.22,5,30,'Low pass']]){
  t[key]=ok?t[key]+dt:0;
  if(t[key]>=duration&&!t.cool){credit(pay,label);t[key]=-5;t.cool=2}
 }
}
function purseHUD(){
 const show=clock<noticeTime;
 const x=W*.5-86,y=H*.72;
 if(show){panel(x,y,172,27,'#10232ef0');text(notice,x+9,y+14,12,'#ffcf75','left')}
 if(W>=695&&H>=455){let u=W*.025,v=H<510?58:78;panel(u,v-12,123,24,glass);disk(u+14,v,5,'#ffc15b');text(coins+'  /  +'+earned,u+114,v,12,'#ffcf76','right')}
}
function catalogue(i){
 const weight=i?[0,52,35,13]:[54,29,13,4],available=tiers.map((_,t)=>fleet.filter(p=>!owns(p.id)&&p.rarity===t));
 const w=weight.map((v,t)=>available[t].length?v:0),total=w.reduce((a,b)=>a+b,0);
 return {available,w,total,cost:i?220:100}
}
function buy(i){
 let {available,w,total,cost}=catalogue(i);
 if(!total||coins<cost||flight||popup!=='store')return;
 let t=0,r=Math.random()*total;
 while(t<3&&r>=w[t])r-=w[t++];
 const bucket=available[t],p=bucket[Math.floor(Math.random()*bucket.length)];
 if(!p||owns(p.id))return;
 coins-=cost;collection|=1<<(p.id-20);
 save('fleet6',collection);save('coins',coins);wallet();selectModel(p.id);
 pop('Added to your hangar','<div class="reveal" style="--grade:'+tints[t]+'"><strong>'+tiers[t]+' &nbsp; / &nbsp; '+pad(p.id+1)+'</strong><div data-preview="'+p.id+'">'+silhouette(p)+'</div><h2>'+p.name+'</h2><p>'+p.kind+' &nbsp; · &nbsp; '+p.kt+' KT &nbsp; · &nbsp; '+p.B+' M SPAN</p></div><div class="row"><button class="tool" id="again6">More crates</button><button class="launch" id="take6">View aircraft →</button></div>','reward');
 $('#take6').onclick=closePop;$('#again6').onclick=store6
}
function store6(){
 if(flight)return;
 pop('Aircraft crates','<div class="ledger"><b>'+cash(coins)+'</b><span>'+fleet.filter(p=>owns(p.id)).length+' / 56 owned</span><button class="tool" id="fleet6">Hangar</button></div><div class="offers">'+['Standard','Premium'].map((title,i)=>{
  let {available,w,total,cost}=catalogue(i);
  return '<section style="--grade:'+(i?'#bfa3ff':'#7ed9da')+'"><div class="case">'+silhouette(fleet[i?36:24])+'<b>FL &nbsp; / &nbsp; 0'+(i+1)+'</b></div><h3>'+title+'</h3>'+tiers.map((name,t)=>'<div class="odds" style="color:'+tints[t]+'"><span>'+name+' · '+available[t].length+' left</span><span>'+(total?+(100*w[t]/total).toFixed(1):0)+'%</span></div>').join('')+'<button class="launch" data-buy="'+i+'" '+(!total||coins<cost?'disabled':'')+'>'+(!total?'Collected':coins<cost?'Need '+(cost-coins)+' more':'Open crate')+' &nbsp; '+cash(cost)+'</button></section>'
 }).join('')+'</div><p>One new plane per crate. Odds adjust as you collect them. No duplicates or real money.</p><p>Full roll +30 · Loop +65 · Knife edge for 2s +45 · Inverted for 2.5s +40 · Low pass at 8–26 m for 5s +30 · Landing +25–75 · Dogfight win +75</p>','store');
 $$('[data-buy]').forEach(b=>b.onclick=()=>buy(+b.dataset.buy));$('#fleet6').onclick=hangar
}
// Draw visible hangar thumbnails with the actual meshes and one shared WebGL context.
const hangarLight=new T.DirectionalLight(0xfff5e9,2.3),stand=new T.Scene(),portraits=new Map();
hangarLight.position.set(-3,5,-2);stand.add(new T.HemisphereLight(0xe3f4ff,0xd4bd9e,1.74),hangarLight);
stand.background=C(0x172932);
let lastCard=-1;
function cardPass(){
 if(popup!=='hangar'&&popup!=='reward'||!renderer.getPixelRatio||clock-lastCard<.045)return;
 let tile=$$('[data-preview]').find(n=>{let box=n.getBoundingClientRect();return box.bottom>0&&box.top<H});
 if(!tile)return;
 const id=+tile.dataset.preview;
 let v=portraits.get(id);
 if(!v){
  lastCard=clock;
  const obj=model(id),p=fleet[id],size=Math.max(p.L,p.B),w=size*.71,h=size*.336;
  const lens=new T.OrthographicCamera(-w,w,h,-h,.1,size*8);
  lens.position.set(-.7,.38,-.73).normalize().multiplyScalar(size*3.2);lens.lookAt(0,size*.023,0);
  let res=Math.min(canvas.width,canvas.height*2,360),pr=renderer.getPixelRatio();
  v=document.createElement('canvas');v.width=360;v.height=180;
  stand.add(obj);renderer.setViewport(0,0,res/pr,res/(2*pr));renderer.render(stand,lens);
  v.getContext('2d').drawImage(canvas,0,canvas.height-res/2,res,res/2,0,0,360,180);
  stand.remove(obj);renderer.setViewport(0,0,W,H);
  portraits.set(id,v)
 }
 tile.replaceWith(v)
}

function hangar(){
 let list=fleet.filter(p=>filter6==='All'||(filter6==='Owned'?owns(p.id):filter6==='Locked'?!owns(p.id):p.military===(filter6==='Military')));
 let cards=list.map(p=>{
  const has=owns(p.id),tier=p.rarity<0?'Starter':tiers[p.rarity];
  return '<button data-id="'+p.id+'" style="--grade:'+(p.rarity<0?'#92b5bd':tints[p.rarity])+'" class="'+(selection===p.id?'on ':'')+(has?'':'locked')+'"><b>'+pad(p.id+1)+'</b><div data-preview="'+p.id+'">'+silhouette(p)+'</div>'+p.name+'<small>'+tier+' · '+(has?p.kt+' kt':'Preview')+'</small></button>'
 }).join('');
 pop('Aircraft hangar','<div class="ledger"><b>'+cash(coins)+'</b><span>'+fleet.filter(p=>owns(p.id)).length+' / 56 owned</span><button class="tool" id="store6">Open crates</button></div><div class="filters">'+['All','Civilian','Military','Owned','Locked'].map(f=>'<button data-tab="'+f+'" class="tool '+(f===filter6?'active':'')+'">'+f+'</button>').join('')+'</div><div id="fleet">'+(cards||'<p>Full collection</p>')+'</div>','hangar');
 $$('[data-id]').forEach(b=>b.onclick=()=>{selectModel(+b.dataset.id);closePop()});
 $$('[data-tab]').forEach(b=>b.onclick=()=>{filter6=b.dataset.tab;hangar()});
 $('#store6').onclick=store6
}

// Impact animation uses the selected plane's painted surfaces.
let wreck=null,cloud=[],nextLeak=0;
const soot=new T.MeshBasicMaterial({color:0x221f20,side:T.DoubleSide}),
 scar=new T.MeshBasicMaterial({color:0x958e7f,side:T.DoubleSide}),
 ring6=new T.CircleGeometry(1,12);
function wear(obj,p,level){
 if(obj.userData.worn===level)return;
 obj.userData.worn=level;
 for(let m of [...obj.children])if(m.name==='scar')obj.remove(m);
 if(!level)return;
 obj.updateMatrixWorld(true);
 const mx=obj.matrixWorld.clone(),inv=mx.clone().invert(),r=Math.max(.027,p.L*.004);
 for(let j=0;j<level*4;j++){
  const side=j%4===1||j%4===2?-1:1;
  const top=j%3!==0;
  let from=top?V(side*p.B*(.091+.28*((j*17%23)/23)),p.L,p.L*(.008+.12*Math.sin(3*j))):V(p.L*side,0,p.L*(.25*Math.sin(j)));
  const dir=top?V(0,-1,0):V(-side,0,0);
  let ray=new T.Raycaster(from.applyMatrix4(mx),dir.clone().transformDirection(mx));
  let q=ray.intersectObjects(obj.children.filter(m=>m.isMesh&&m.name!=='gear'&&m.name!=='scar'),false)[0];
  if(!q)continue;
  const n=q.face.normal.clone().transformDirection(q.object.matrixWorld).transformDirection(inv);
  if(n.dot(dir)>0)n.negate();
  const point=q.point.applyMatrix4(inv);
  for(let i=0;i<2;i++){
   let m=new T.Mesh(ring6,i?soot:scar);m.name='scar';m.position.copy(point).addScaledVector(n,r*(i?.14:.084));
   m.scale.set(r*(i?1:1.47),r*(i?.76:1.23),1);m.quaternion.setFromUnitVectors(V(0,0,1),n);obj.add(m)
  }
 }
}
function puff(point,v,r,life,c,opacity=.54){
 if(cloud.length>90)return;
 let m=new T.Mesh(ballGeo,new T.MeshBasicMaterial({color:c,transparent:true,opacity,depthWrite:false}));
 scene.add(m);m.position.copy(point);m.scale.setScalar(r);cloud.push({m,v,r,life,opacity,t:0})
}
function smoke(dt){
 for(let a of cloud){
  a.t+=dt;let u=Math.min(1,a.t/a.life);
  a.m.position.addScaledVector(a.v,dt);a.m.material.opacity=a.opacity*(1-u)**1.5;a.m.scale.setScalar(a.r*(1+u*3.8));
  if(u===1){scene.remove(a.m);a.m.material.dispose()}
 }
 cloud=cloud.filter(a=>a.t<a.life);
 if(!flight||wreck||clock<nextLeak)return;
 nextLeak=clock+.068;
 for(let [obj,p,damage] of [[plane,P,st.damage||0],...[...others].map(([id,o])=>[o.model,fleet[o.kind],5-(participants.get(id)??5)])]){
  if(damage<2||!obj.visible&&obj!==plane||obj.position.distanceTo(plane.position)>1600)continue;
  const from=V(p.n===1?0:(p.fast?.05:p.type==='rear'?.061:.16)*p.B,p.L*(p.fast?0:-.038),p.L*(p.fast?.42:p.type==='rear'?.315:p.n===1?-.3:.018));
  puff(from.applyQuaternion(obj.quaternion).add(obj.position),V(0,1.8,0),p.L*.026+.16,1.28,damage>=3?0x322f32:0xb3c6cb,.42)
 }
}
function tidy(){
 resetCuts8();
 if(wreck)for(let a of wreck.bits){scene.remove(a.m);a.m.geometry.dispose()}
 wreck=null;for(let a of cloud){scene.remove(a.m);a.m.material.dispose()}cloud=[];$('#skip6').hidden=true;
 if(plane){plane.visible=true;wear(plane,P,0)}
}
function impact(reason){
 if(wreck||finished||!flight)return;
 if(audio&&sound)gain.gain.setTargetAtTime(0,audio.currentTime,.17);
 wreck={reason,bits:[],t:0,hit:false,water:reason==='Water landing',spin:Math.sign(st.bank||1),v:V(Math.sin(st.track??st.head)*st.speed,st.climb,-Math.cos(st.track??st.head)*st.speed)};
 disconnect();keys.clear();hud.hidden=$('#touch').hidden=$('#alert').hidden=$('#hudbar').hidden=true;$('#skip6').hidden=false;cam.clearViewOffset();
 thump8(1);
 if(reason!=='Shot down')split6()
}
function split6(){
 const a=wreck;a.hit=true;a.t=0;
 const L=P.L,B=P.B,floor=land(st.x,st.z),midair=a.reason.includes('Wing failure');a.water=!midair&&floor<.12;
 plane.visible=true;plane.position.set(st.x,midair?st.y:Math.max(floor+L*.045,Math.min(st.y+plane.userData.gearH,floor+L*.105)),st.z);
 plane.quaternion.copy(bodyQ(st));plane.updateMatrixWorld(true);
 const centre=a.centre=plane.position.clone(),q=plane.quaternion.clone();
 a.eye=V(.78,.46,1.17).applyAxisAngle(V(0,1,0),-st.head).multiplyScalar(Math.max(12,B,L)*1.28).add(centre);
 for(let m of plane.children){
  if(!m.visible||!m.isMesh||m.name==='scar'||m.name==='burn7')continue;
  const g=m.geometry,pos=g.attributes.position,idx=g.index?.array;
  if(!pos?.count)continue;
  const groups=[[],[],[],[],[],[]];
  let tmp=V();
  for(let i=0;i<(idx?.length??pos.count);i+=3){
   let j=idx?idx[i]:i;tmp.fromBufferAttribute(pos,j).applyMatrix4(m.matrix);
   let region=m.name==='gear'?5:tmp.x<-.153*B?0:tmp.x>.153*B?1:tmp.z<-.245*L?2:tmp.z>.267*L?3:4;
   groups[region].push(j,idx?idx[i+1]:i+1,idx?idx[i+2]:i+2)
  }
  groups.forEach((ids,k)=>{
   if(!ids.length)return;
   let piece=new T.BufferGeometry();
   for(let [key,attr] of Object.entries(g.attributes))piece.setAttribute(key,attr);
   piece.setIndex(ids);piece.boundingSphere=g.boundingSphere?.clone()||null;
   let obj=new T.Mesh(piece,m.material);obj.frustumCulled=false;
   let mat=m.matrixWorld.clone();mat.decompose(obj.position,obj.quaternion,obj.scale);scene.add(obj);
   a.bits.push({m:obj,k,start:obj.position.clone().sub(centre),q:obj.quaternion.clone()})
  })
 }
 a.chunks=Array.from({length:6},(_,k)=>{
  let offset=V(...[[-B*.29,0,0],[B*.29,0,0],[0,0,-L*.34],[0,0,L*.365],[0,0,0],[0,-L*.077,0]][k]).applyQuaternion(q);
  let v=a.v.clone().multiplyScalar([.51,.48,.543,.431,.687,.295][k]).addScaledVector(offset,1.27);v.y=(k===4?.641:1.673+k%4*1.23)*clamp(.69+Math.abs(a.v.y)*.026,.55,2.243);
  if(midair){v.copy(a.v).multiplyScalar(k<2?.741:.883);v.y=k<2?2.87:-2.61;v.addScaledVector(offset,k<2?1.482:.069)}
  return {offset,x:centre.clone().add(offset),v,spin:V(.42+k*.18,.23-k*.2,k%2?2.7:-2.16).multiplyScalar(k===4?.22:1),q:new T.Quaternion()}
 });
 if(!midair)for(let j=0;j<28;j++)puff(centre,V(Math.sin(j)*10,j%9*1.74,Math.cos(j)*10),L*(.028+.014*(j%4)),1.1+.24*(j%6),a.water?0xe9faff:j%4?0x685c52:0xff7627,.84);
 plane.visible=false
}
function crashFrame(dt){
 const a=wreck;a.t+=dt;let s=st;
 if(!a.hit){
  a.v.y-=9.81*dt;a.v.multiplyScalar(Math.exp(-.072*dt));s.x+=a.v.x*dt;s.z+=a.v.z*dt;s.y+=a.v.y*dt;s.pitch=lag(s.pitch,-1.09,1.54,dt);s.bank+=dt*a.spin*2.6;
  view=0;showPlane(dt);if(cloud.length<55)puff(plane.position,V(0,3,0),P.L*.05,1.6,0x433d3a);
  if(s.y<=land(s.x,s.z))split6();else if(a.t>3.5){finish(a.reason);return}
 }else{
  for(let c of a.chunks){
   c.v.y-=9.81*dt;c.x.addScaledVector(c.v,dt);
   const floor=land(c.x.x,c.x.z)+P.L*.035;
   if(c.x.y<floor){
    if(a.water){c.v.multiplyScalar(Math.exp(-dt*3));c.v.y=-1.25}
    else{c.x.y=floor;let hit=Math.abs(c.v.y);c.v.y=hit>1.25?hit*.242:0;c.v.multiplyScalar(Math.exp(-dt*2.58));c.spin.multiplyScalar(Math.exp(-dt*4.03));
    if(hit>2.5&&cloud.length<86)puff(c.x,V(0,hit*.26,0),P.L*.064,.9,0x826e56)}
   }
   c.q.premultiply(new T.Quaternion().setFromAxisAngle(c.spin.clone().normalize(),c.spin.length()*dt))
  }
  for(let item of a.bits){
   let c=a.chunks[item.k];item.m.position.copy(item.start).sub(c.offset).applyQuaternion(c.q).add(c.x);item.m.quaternion.multiplyQuaternions(c.q,item.q)
  }
  cam.position.copy(a.eye).add(a.chunks[4].x).sub(a.centre);cam.position.y=Math.max(cam.position.y,land(cam.position.x,cam.position.z)+3);cam.up.set(0,1,0);cam.lookAt(a.chunks[4].x);cam.fov=58;cam.near=.25;cam.updateProjectionMatrix();
  if(a.t>3.15){finish(a.reason);return}
 }
 smoke(dt);renderer.render(scene,cam)
}
// Arcade pulses register instantly. Mark the current position used by the game server.
function aimCircle(){
 let best=Infinity,target=null;
 for(let [id,o] of others){
  if(!participants.has(id)||!participants.get(id)||o.ground||clock-o.last>.65)continue;
  let pos=o.pos.clone();pos.y-=o.model.userData.gearH+.53;
  const delta=pos.clone().sub(V(st.x,st.y,st.z)).applyQuaternion(plane.quaternion.clone().invert());
  let d=-delta.z,off=Math.hypot(delta.x,delta.y);
  if(d<8||d>1450||off/d>Math.min(.53,best))continue;
  best=off/d;target={pos:pos.add(V(0,plane.userData.gearH+.53,0)),hit:off<15+.047*d}
 }
 if(!target)return;
 const q=target.pos.project(cam);if(q.z>1||Math.abs(q.x)>.98||Math.abs(q.y)>.95)return;
 const x=(1+q.x)*W/2,y=(1-q.y)*H/2;
 ctx.save();ctx.lineWidth=2;ctx.strokeStyle=target.hit?'#84ffbf':'#ffb061';ctx.beginPath();ctx.arc(x,y,target.hit?17:21,0,TAU);ctx.stroke();ctx.restore()
}

function autopilotPanel(){
 const s=st;
 const tile=(id,label,sub,on)=>'<button class="tool '+(on?'active':'')+'" id="'+id+'">'+label+'<small>'+sub+'</small></button>';
 const current=airports[s.dest],alt=s.ap?s.hold:s.y;
 pop('Autopilot','<p>'+P.name+'   /   '+(assist?'Beginner':'Advanced')+'   /   '+Math.round(s.y*FT)+' ft MSL</p><div id="systems">'+
 tile('altBtn','H · Altitude hold',s.ap?'Disconnect and fly manually':'Hold altitude while steering',s.ap)+
 tile('navBtn','N · '+(s.nav?'Disconnect':'Fly to')+' '+current.code,current.name+' · '+(s.orbiting?'Orbit':s.nav?'En route':'Navigation'),s.nav)+
 tile('trimBtn',s.pitchTrim===null?'T · Set pitch trim':'Clear trim '+signedAngle(s.pitchTrim),assist?'Switch to Advanced first':'Pitch now '+signedAngle(s.pitch),s.pitchTrim!==null)+
 tile('routeBtn','M · Destination','23 airfields and 3 carrier decks',false)+'</div><div class="altbug"><button class="tool" id="subK">−1k</button><button class="tool" id="subH">−100</button><strong>'+Math.round(alt*FT)+' ft</strong><button class="tool" id="addH">+100</button><button class="tool" id="addK">+1k</button></div><p>'+ (s.ground?'Available after take-off. Select a destination before you depart.':s.caution&&s.nav?'Terrain ahead. Check altitude and take over if needed.':'Adjusting altitude engages hold. Press N for automatic routing and cruise power. ↑ or ↓ returns power to you. Steering overrides navigation. Pitch cancels altitude hold.')+'</p><div class="row"><button id="continue" class="launch">Resume</button><button id="switchMode" class="tool">Switch to '+(assist?'Advanced':'Beginner')+'</button></div>','autopilot');
 const run=fn=>()=>{closePop();fn()};
 $('#altBtn').onclick=run(hold);$('#navBtn').onclick=run(navigate);$('#trimBtn').onclick=run(()=>setTrim(s.pitchTrim!==null));
 $('#routeBtn').onclick=chart;$('#switchMode').onclick=()=>{toggleAssist();autopilotPanel()};$('#continue').onclick=closePop;
 for(let [id,n] of [['subK',-1000],['subH',-100],['addH',100],['addK',1000]])$('#'+id).onclick=()=>{if(!readyForAP()){closePop();return}adjustAltitude(n);autopilotPanel()}
}
function chart(){
 const nautical=a=>Math.hypot(a.x-st.x,a.z-st.z)/1852;
 const ordered=airports.map((a,i)=>({a,i,d:nautical(a)})).sort((x,y)=>x.a.tier-y.a.tier||x.d-y.d);
 let entries=ordered.map(({a,i,d},j)=>{
   let header=j===0||a.tier!==ordered[j-1].a.tier?'<h3>'+['Main airports','Regional airports','Short island strips','Mountain strip','Carriers','Island airfields'][a.tier]+'</h3>':'';
   return header+'<button class="tool '+(st.dest===i?'active':'')+'" data-dest="'+i+'"><b>'+a.code+'</b><span>'+a.name+'<small>RWY '+pad(a.heading/10||36)+' · '+a.run+' × '+a.width+' m</small></span><em>'+d.toFixed(1)+' NM<small>'+Math.ceil(d/P.kt*60)+' min</small></em></button>'
 }).join('');
 pop('Flight plan','<div class="plan"><div><canvas id="chart" width="810" height="810" aria-label="Airport map"></canvas><p class="chartkey">Select a runway on the map or list. Press <b>N</b> in flight for NAV. Times are at cruise.</p></div><div id="destinations">'+entries+'</div></div>','chart');
 const cv=$('#chart'),c=cv.getContext('2d'),factor=355/Math.max(72000,Math.abs(st.x),Math.abs(st.z)),X=x=>405+x*factor,Y=z=>405+z*factor;
 c.fillStyle='#102532';c.fillRect(0,0,810,810);
 for(let i=-6;i<=6;i++){
  c.fillStyle='#a4d8ee19';c.fillRect(X(i*18520),0,1,810);c.fillRect(0,Y(i*18520),810,1);
 }
 for(let patch of patches){
  for(let z=0;z<patch.h;z+=2)for(let x=0;x<patch.w;x+=2){
   let h=patch.grid[z*(patch.w+1)+x];if(h<1)continue;
   c.fillStyle=h>2000?'#b5c0b2':h>1100?'#839780':h>500?'#567766':h>180?'#396b59':'#25594f';
   c.fillRect(X(patch.x+x*patch.s),Y(patch.z+z*patch.s),2,2)
  }
 }
 c.lineWidth=2;c.font='bold 20px Arial';c.fillStyle='#a4bac3';c.fillText('N ↑',22,38);
 c.fillText('10 NM',22,784);c.fillRect(22,752,18520*factor,3);
 let target=airports[st.dest];c.setLineDash([8,6]);c.strokeStyle='#ff9b56';c.beginPath();c.moveTo(X(st.x),Y(st.z));if(st.nav&&st.outbound)c.lineTo(X(st.x+Math.sin(st.exitCourse)*st.outbound),Y(st.z-Math.cos(st.exitCourse)*st.outbound));c.lineTo(X(target.x),Y(target.z));c.stroke();c.setLineDash([]);
 for(let a of airports){
  c.save();c.translate(X(a.x),Y(a.z));
  let ink=a===target?'#ff8847':['#eff7f7','#83e7cc','#efc887','#ff9876','#84d2ff','#8ae5c3'][a.tier];
  c.font='bold 22px Barlow, Arial';c.fillStyle='#0a1924';c.beginPath();c.arc(0,0,15,0,TAU);c.fill();c.strokeStyle=ink;c.stroke();
  c.textAlign=a.x>40000?'right':'left';c.lineWidth=5;c.strokeStyle='#102532';c.strokeText(a.code,a.x>40000?-19:19,-6);
  c.fillStyle=ink;c.fillText(a.code,a.x>40000?-19:19,-6);c.rotate(a.heading*R);c.fillRect(-2,-10,4,20);c.restore()
 }
 function mark(x,z,h,color){c.save();c.translate(X(x),Y(z));c.rotate(h);c.fillStyle=color;c.beginPath();c.moveTo(0,-14);c.lineTo(9,10);c.lineTo(0,5);c.lineTo(-9,10);c.fill();c.restore()}
 for(let obj of mapPilots)mark(...obj,mint);mark(st.x,st.z,st.head,'#ff7941');
 function choose(i){st.dest=i;if(st.nav){if(nautical(airports[i])>9)st.cruise=P.kt;planLeg(st,P)}closePop();message(airports[i].name+'   /   '+airports[i].run+' m'+(st.nav?'   NAV updated':'   ·   N for autopilot'))}
 cv.onclick=e=>{
   let r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*810/r.width,y=(e.clientY-r.top)*810/r.height;
   let nearest=-1,d=38;airports.forEach((a,i)=>{let q=Math.hypot(X(a.x)-x,Y(a.z)-y);if(q<d){nearest=i;d=q}});
   if(nearest>=0)choose(nearest)
 };
 $$('[data-dest]').forEach(b=>b.onclick=()=>choose(+b.dataset.dest))
}
let mapPilots=[];
function openChart(){mapPilots=[...others.values()].map(o=>[o.pos.x,o.pos.z,-o.model.rotation.y]);chart()}
function startFlight(){
 if(inspect8){inspection8(true);resetView8()}
 if(!owns(selection)){store6();return}
 $('#alert').hidden=true;alertTime=0;
 tidy();earned=0;noticeTime=0;hp=5;
 closePop();disconnect();finished=false;$('#result').hidden=true;
 let a=airports[$('#base').selectedIndex],i=$('#start').selectedIndex;
 st=spawn(P,a,i);st.agl=st.y-land(st.x,st.z);view=0;orbit=0;tilt=.25;zoom=1;
 flight=true;if(hasTouch&&window.matchMedia?.('(any-pointer: fine)').matches&&!window.matchMedia?.('(pointer: coarse)').matches)touchMode=false;$('#home').hidden=true;hud.hidden=false;$('#hudbar').hidden=false;$('#touch').hidden=!touchMode;badge();
 modeUI();if(i!==1)message(i===2?'On glide path · aim for '+P.reference+' kt':touchMode?'Left stick to fly · + and − for power':'WASD to fly · ↑ ↓ power · ← → rudder · C view',4)
}
function home(){
 tidy();
 flight=finished=false;closePop();disconnect();$('#home').hidden=false;hud.hidden=$('#hudbar').hidden=$('#result').hidden=$('#alert').hidden=$('#touch').hidden=true;
 orbit=0;tilt=.25;zoom=1;badge()
}
function finish(reason){
 if(wreck)$('#skip6').hidden=true;
 if(reason==='Landed')credit(25+Math.round(st.landing.points*.5),'Landed');
 finished=blocked=true;disconnect();$('#alert').hidden=true;$('#result').hidden=false;
 const good=reason==='Landed',l=st.landing;
 if(reason==='Shot down'){$('#tag').textContent='Dogfight · +'+earned+' coins';$('#outcome').textContent='Shot down';$('#report').textContent=idTag(downBy)+' ended your flight. '+score+' downed this session. Choose Fly again to respawn.';return}
 if(good){logged++;best=Math.max(best,l.points);save('best',best);save('landings',logged)}
 $('#tag').textContent=(good?l.apt.name+' · Landing report':'Flight ended')+' · +'+earned+' coins';
 $('#outcome').textContent=good?l.points+' / 100':reason;
 $('#report').textContent=good?'Touchdown at '+Math.round(l.sink*196.85)+' ft/min. '+Math.round(st.distance-l.distance)+' m rollout. '+(l.overrun?'Grass overrun (−20). ':'')+logged+' landings · best '+best+'/100.':'You flew '+(st.distance/1852).toFixed(1)+' NM. '+(reason==='Terrain contact'?'Watch your radio altitude and climb early over the mountains.':'Aim for the centreline at approximately '+P.reference+' knots with gear down and wings level.')
}
function bind(id,fn){$('#'+id).onclick=fn}
$('#base').innerHTML=['Main airports','Regional airports','Short island strips','Mountain strip','Carriers','Island airfields'].map((label,i)=>'<optgroup label="'+label+'">'+airports.filter(a=>a.tier===i).map(a=>'<option>'+a.name+' · '+a.code+'</option>').join('')+'</optgroup>').join('');
function airportStrip(){
 const a=airports[$('#base').selectedIndex]||airports[0];
 $('#station').innerHTML='<b>'+a.code+'</b> &nbsp; '+a.kind+' &nbsp; / &nbsp; RWY '+pad(a.heading/10||36)+' &nbsp; '+a.run+' × '+a.width+' m &nbsp; / &nbsp; '+Math.round(a.h*FT)+' ft'
}
$('#base').onchange=airportStrip;airportStrip();
$('#handling').selectedIndex=assist?0:1;
$('#handling').onchange=()=>{if(($('#handling').selectedIndex===0)!==assist)toggleAssist()};
$('#light').onchange=()=>timeOfDay($('#light').selectedIndex===1);
$('.prev').onclick=()=>selectModel(selection-1);$('.next').onclick=()=>selectModel(selection+1);
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&hasTouch){touchMode=true;if(flight&&!blocked)$('#touch').hidden=false}});
bind('run81',()=>{
 if(!sound)audioToggle();
 if(!sound)return;
 run81=!run81;flame8=false;inspection8()
});
bind('exit91',()=>{if(inspect8){inspection8(true);resetView8()}});bind('inspect8',()=>{inspection8(true);resetView8()});bind('prev8',()=>selectModel(selection-1));bind('next8',()=>selectModel(selection+1));
bind('gear91',()=>{previewGear91=!previewGear91;inspection8()});bind('flyby9',()=>{flyby9=!flyby9;bearing72('');inspection8()});
bind('jet8',reheatPreview8);bind('feature8',specialPreview8);for(const angle of ['rear','side','front','top'])bind(angle+'8',()=>bearing72(angle));bind('reset8',resetView8);
bind('boost7',burn7);bind('function7',action7);bind('weather7',cycle7);bind('wallet',store6);bind('skip6',()=>{if(wreck)finish(wreck.reason)});wallet();bind('safety',switchFight);bind('pilot',autopilotPanel);bind('choose',hangar);bind('help',help);bind('quick',help);bind('fly',startFlight);bind('cam',cameraMode);bind('map',openChart);bind('pause',overlayMenu);bind('sound',audioToggle);bind('gear',gearSwitch);bind('auto',hold);bind('flap',flapSwitch);bind('return',home);bind('retry',startFlight);bind('close',closePop);
bind('mode',()=>{if(!online)return message('Solo file · open the hosted game in a separate tab for multiplayer.');publicMode=!publicMode;save('public',publicMode?'1':'0');badge();message(publicMode?'Fly now to join the public sky · 20 seats':'Private solo flight',2.5)});
$('#modal').onclick=e=>{if(e.target===$('#modal'))closePop()};
window.addEventListener('keydown',e=>{
 let k=e.code;
 if(wreck&&!finished){if(k==='Enter'||k==='Escape')finish(wreck.reason);return}
 if(flight&&!blocked&&!e.repeat&&k==='KeyY'){touchMode=!touchMode;$('#touch').hidden=!touchMode;return}
 if(flight&&touchMode&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){touchMode=false;$('#touch').hidden=true;rollStick=pitchStick=0}
 if(e.target?.tagName==='SELECT'&&!flight)return;
 if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Space'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(popup){if(k==='Escape'||k==='KeyP'||k==='KeyM'&&popup==='chart'||k==='KeyJ'&&popup==='autopilot')closePop();return}
 if(finished){if(k==='Enter')startFlight();if(k==='Escape')home();return}
 if(!flight){
 if(k==='KeyV'){audioToggle();return}
 if(k==='KeyQ'){reheatPreview8();return}
 if(k==='KeyR'){specialPreview8();return}
 if(k==='KeyI'||k==='Escape'&&inspect8){inspection8(true);resetView8();return}
 if(k==='ArrowRight'||k==='ArrowLeft')selectModel(selection+(k==='ArrowRight'?1:-1));
 if(k==='Enter'&&e.target.tagName!=='BUTTON')startFlight();return}
 keys.add(k);
 const cmd={KeyQ:burn7,KeyR:action7,KeyO:cycle7,KeyX:switchFight,KeyT:()=>setTrim(e.shiftKey),KeyN:navigate,KeyJ:autopilotPanel,BracketLeft:()=>adjustAltitude(e.shiftKey?-1000:-100),BracketRight:()=>adjustAltitude(e.shiftKey?1000:100),KeyL:toggleAssist,KeyC:cameraMode,KeyG:gearSwitch,KeyF:flapSwitch,KeyH:hold,KeyV:audioToggle,KeyM:openChart,KeyP:overlayMenu,Escape:overlayMenu};
 cmd[k]?.()
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();rollStick=pitchStick=0;drag=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&flight&&!blocked&&!wreck)overlayMenu()});
window.addEventListener('pagehide',disconnect);
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,orbit,tilt]};
canvas.onpointermove=e=>{if(!drag)return;if(fixedView72&&!flight){fixedView72="";for(let name of ["front","rear","side","top"])$("#"+name+"8").classList.remove("toggled")}orbit=drag[2]-(e.clientX-drag[0])*.007;tilt=clamp(drag[3]+(e.clientY-drag[1])*.005,-.6,1.34)};
canvas.onpointerup=canvas.onpointercancel=()=>{drag=null};
canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.0009),flight?.67:.525,flight?4:1.4)};
for(let [id,k] of [['fire','KeyE'],['inc','ArrowUp'],['dec','ArrowDown'],['brake','Space'],['rev','KeyB']]){
 let el=$('#'+id);el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(k)};el.onlostpointercapture=()=>keys.delete(k)
}
let stick=$('#stick');
function moveStick(e){if(!stick.hasPointerCapture(e.pointerId))return;let r=stick.getBoundingClientRect(),k=r.width*.35;
 rollStick=clamp((e.clientX-r.left-r.width/2)/k,-1,1);pitchStick=clamp(-(e.clientY-r.top-r.height/2)/k,-1,1);
 $('#knob').style.transform='translate('+rollStick*k+'px,'+(-pitchStick*k)+'px)'
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);moveStick(e)};stick.onpointermove=moveStick;stick.onlostpointercapture=()=>{rollStick=pitchStick=0;$('#knob').style.transform=''};
let last=0,frameSeconds=0,frames=0,draw8=-1;
function optimise(dt){
 if(dt<=0||blocked||document.hidden)return;
 frameSeconds+=dt;frames++;
 if(frameSeconds<(flight?2.5:1.52))return;
 let fps=frames/frameSeconds;
 let next=!flight?fps<15?Math.max(.763,resolution-.105):fps<20?resolution:Math.min(resolution+.085,1.34/scale,Math.sqrt(1960000/(W*H))/scale):fps<29?Math.max(.76,resolution-.12):fps>54?Math.min(1,resolution+.08):Math.min(1,resolution);
 if(Math.abs(next-resolution)>.01){resolution=next;renderer.setPixelRatio(scale*resolution)}
 frameSeconds=frames=0
}
function loop(ms){
 let dt=last?clamp((ms-last)/1000,0,.125):0;last=ms;clock+=dt;uni.clock.value=clock;
 optimise(dt);if(alertTime>0&&(alertTime-=dt)<=0)$('#alert').hidden=true;
 if(!blocked){
  debris8(dt);if(wreck){crashFrame(dt);requestAnimationFrame(loop);return}
  if(flight){
   const n=Math.max(1,Math.ceil(dt*90)),input=control();
   for(let j=0;j<n;j++){let r=physics(st,P,input,dt/n);if(r){if(r==='Landed')finish(r);else impact(r);break}trick(st,input,dt/n)}
   if(wreck){requestAnimationFrame(loop);return}if(!blocked){transmit(dt);smoke(dt)}
   if(st.turned){message('Edge of the isles · returning inland');st.turned=false}
  }
  for(let fan of rotors)fan.rotation.z+=dt*.72;
  if(!blocked&&(flight||drag||clock-draw8>(popup?.067:.041))){
   const elapsed8=flight?dt:Math.min(.15,clock-draw8);draw8=clock;
   cardPass();showPlane(elapsed8);renderer.render(scene,cam);if(flight)drawHUD()
  }
 }
 soundUpdate();requestAnimationFrame(loop)
}
$('#start').selectedIndex=1;
selectModel(selection);timeOfDay(false);badge();requestAnimationFrame(loop)

}
