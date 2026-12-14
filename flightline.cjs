// FLIGHTLINE • Alder Isles | standalone game builder + 20-seat WebSocket host
// On Node 22 or newer run: node flightline.cjs build
// Then run: node flightline.cjs
// The build installs the listed npm dependencies and generates Flightline.html.
'use strict';
const manifest={
  "name": "flightline-isles",
  "version": "3.0.0",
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
  const code=require('esbuild').buildSync({stdin:{contents:"import * as T from 'three';("+simulator.toString()+")(T);",resolveDir:__dirname},bundle:true,write:false,minify:true,format:'iife',target:'es2020',charset:'utf8'}).outputFiles[0].text;
  const attributions=['three','@fontsource/barlow-condensed','@fontsource-variable/manrope'].map(name=>text(name+'/LICENSE').toString()).join('\n');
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
 if(path==='/health'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({pilots:room.size,capacity:20}));return}
 if(!['/','/index.html','/Flightline.html'].includes(path)){res.writeHead(404);res.end();return}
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
     if(tick%interval===0&&now-src.last<4000)frames.push(src.packet);
   }
   if(frames.length)dest.send(Buffer.concat(frames),{binary:true});
 }
}
ws.on('connection',s=>{
 if(room.size>=20){s.close(4001,'Airspace full');return}
 let id=1;while([...room].some(p=>p.id===id))id++;
 s.id=id;s.last=Date.now();s.bucket=Date.now();s.count=0;room.add(s);
 s.send(JSON.stringify({id}));
 if(!loop)loop=setInterval(sendWorld,100);
 s.on('error',()=>s.terminate());
 s.on('close',()=>{
   room.delete(s);if(!room.size){clearInterval(loop);loop=null}
   for(let p of room)if(p.readyState===1)p.send(JSON.stringify({left:s.id}));
 });
 s.on('message',(b,binary)=>{
   let now=Date.now();
   if(now-s.bucket>=1000){s.bucket=now;s.count=0}
   if(++s.count>26||!binary||b.length!==20||b[1]>=20||b[18]>1||b[19]>1)return s.close(1008,'Bad telemetry');
   const x=b.readInt32LE(2)/10,z=b.readInt32LE(6)/10,y=b.readUInt16LE(10)/4;
   if(Math.max(Math.abs(x),Math.abs(z))>60000||y>16000)return s.close(1008,'Off map');
   b[0]=s.id;s.packet=b;s.x=x;s.z=z;s.last=now;
 });
});
http.listen(Number(process.env.PORT)||10000,'0.0.0.0',()=>console.log('Flightline ready'));

function page(){return String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>Flightline • Alder Isles • 3.0</title>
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
</style></head>
<body>
<canvas id="view"></canvas><canvas id="hud" hidden></canvas>
<div id="home" class="screen">
<div class="top"><div class="brand"><svg viewBox="0 0 57 30"><path d="M0 2h53L40 9H7zm10 10h28l-12 7H17z"/><path fill="#ff5929" d="M20 22h13l-7 6z"/></svg>FLIGHTLINE</div>
<div class="row controls"><button class="mode" id="mode">Solo</button><button class="tool" id="sound">Sound off</button><button class="tool" id="help">Controls</button></div></div>
<section id="selection"><div class="eyebrow" id="class"></div><h1 id="name"></h1><div id="stats"></div>
<div class="row controls"><button class="prev" aria-label="Previous aircraft">‹</button><span id="count"></span><button class="next" aria-label="Next aircraft">›</button><button id="choose">All aircraft</button></div>
</section>
<div id="drag"><svg viewBox="0 0 30 18"><path fill="none" stroke="white" stroke-width="1.5" d="M5 5C-7 17 37 17 25 5M6 1v6H0"/></svg> Drag to orbit</div>
<div id="dispatch" class="controls">
<label><span class="micro">Departure</span><select id="base" aria-label="Departure"></select></label>
<label><span class="micro">Start</span><select id="start" aria-label="Start"><option>In flight</option><option selected>On runway</option><option>Final approach</option></select></label>
<label><span class="micro">Handling</span><select id="handling" aria-label="Handling"><option>Beginner</option><option>Advanced</option></select></label>
<label><span class="micro">Light</span><select id="light" aria-label="Light"><option>Daylight</option><option>Golden hour</option></select></label>
<button id="fly" class="launch">Fly now <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M0 12H30M20 2L30 12 20 22"/></svg></button>
</div></div>
<div id="hudbar" hidden><button id="cam" class="tool">View</button><button class="tool" id="map">Map</button><button class="tool" id="pilot">AP</button><button class="tool" id="quick">?</button><button class="tool" id="pause">Ⅱ</button></div>
<div id="touch" hidden><div id="stick"><div id="knob"></div></div><div><div class="row"><button id="gear" class="tool">Gear</button><button id="flap" class="tool">Flaps</button><button id="auto" class="tool">Hold</button></div><br><div class="row"><button id="dec" class="tool">−</button><button id="inc" class="tool">+</button><button id="brake" class="tool">Brake</button></div></div></div>
<div id="alert" hidden></div>
<div id="modal" class="screen overlay" hidden><div class="panel"><div class="row"><h2 id="title"></h2><button id="close" class="tool">Close ×</button></div><div id="content"></div></div></div>
<div id="result" class="screen overlay" hidden><div class="panel"><div class="eyebrow" id="tag">Flight report</div><br><h2 id="outcome"></h2><p id="report"></p><div class="row"><button class="tool" id="return">Hangar</button><button class="launch" id="retry">Fly again</button></div></div></div>
<div class="screen" id="problem" hidden>Flightline needs WebGL 2. Enable graphics acceleration in your browser, then reload.</div>
<script>GAME_CODE</script></body></html>
`}
function simulator(T){

const PI=Math.PI,TAU=2*PI,R=PI/180,V=(...p)=>new T.Vector3(...p),C=c=>new T.Color(c),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(x,y,t)=>x+(y-x)*t,smooth=(a,b,t)=>{let f=clamp((t-a)/(b-a),0,1);return f*f*(3-2*f)},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),pad=(n,l=2)=>String(n).padStart(l,'0');
let seed=917;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const fleet=[
['Meridian 240','Regional jet',28,26,420,111,2,'jet',0xff4e18,0x152c48],
['Kestrel 4','Tourer',8,11,138,47,1,'high',0x017a9c,0x0b3047],
['Rook ST','Aerobatic',7,7.6,205,63,1,'sport',0xdf1626,0x181e32],
['Atlas 900','Widebody',68,65,509,145,4,'heavy',0x153c88,0xd1ac54],
['Skylark','Biplane',7.7,9,122,45,1,'bi',0xf5ac00,0x9e261d],
['Gulf 65','Executive jet',18,17,466,97,2,'rear',0x223858,0x08b4bf],
['Sanderling','Island twin',15,20,177,60,2,'high',0xe43628,0x103861],
['Arrow LX','Sport tourer',8.2,10,190,54,1,'low',0x5066da,0x1a2754],
['Fjord 72','Regional turboprop',26,27,295,95,2,'high',0x00a88d,0x113047],
['Pacific 8','Long haul',58,62,496,134,2,'jet',0x0495bc,0x002355],
['Osprey 1','Bush plane',9,14,106,38,1,'high',0xf65c0b,0x31353a],
['Comet 3','Light jet',12,13,368,78,2,'rear',0x963e9f,0x232445],
['Petrel EX','Piston twin',10.5,13,218,66,2,'low',0x0ba7ae,0x1d3653],
['Mariner 80','Cargo turboprop',33,41,330,91,4,'high',0xb34424,0x363c42],
['Solstice','Motor glider',8,22,111,37,1,'glide',0xf13c1f,0x233448],
['Tempest X','Supersonic transport',60,26,1150,165,4,'delta',0x263761,0xee3e2d],
['Kingfisher','Vintage twin',20,29,198,72,2,'classic',0xaa3128,0x184557],
['Coastal 30','Commuter',18,21,268,79,2,'low',0xf8b31a,0x124450],
['Stratus XL','Double deck',73,80,505,151,4,'heavy',0x63429a,0x172043],
['Firefly R','Air racer',6.7,6.5,268,78,1,'sport',0xff591b,0x111111]
].map(([name,kind,L,B,kt,vs,n,type,paint,trim],id)=>({name,kind,L,B,kt,vs,n,type,paint,trim,id,jet:['jet','rear','heavy','delta'].includes(type)}));
// Batch painted airframe parts and scenery into a handful of draw calls.
const boxGeo=new T.BoxGeometry(),ballGeo=new T.SphereGeometry(1,16,10),tubeGeo=new T.CylinderGeometry(1,1,1,18),pineGeo=new T.ConeGeometry(1,1,5);
const satin=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x566173,shininess:59}),matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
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
 g.setIndex(this.i);return new T.Mesh(g,mat)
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
  let count=a[1]===b[1]&&a[2]===b[2]?1:steps;
  for(let j=0;j<count;j++){
   let t=j/count,f=t*t*(3-2*t);
   result.push(a.map((v,k)=>k?mix(v,b[k],f)+length*t*(1-t)*((1-t)*slope(i,k)-t*slope(i+1,k)):v+length*t))
  }
 }
 result.push(points.at(-1));return result
}
const canopyGeo=new T.SphereGeometry(1,36,22),casingGeo=new T.CylinderGeometry(1,1,1,40);
const planes=new Map();
function model(id){
 if(planes.has(id))return planes.get(id).clone();
 const p=fleet[id],{L,B,n,paint:A,trim:D,type:t,jet}=p,l=L/2,b=B/2,delta=t==='delta',rear=t==='rear',heavy=t==='heavy',high=t==='high',sport=t==='sport',bi=t==='bi',single=n===1,small=L<13,rad=L*(delta?.034:heavy?.063:small?.088:.059),r=rad;
 const W=0xf9f9f4,N=0x132c43,G=0x365e75,S=0xc7d3dd,M=0x87959e,K=0x131924,skin=sport||bi?A:W;
 const group=new T.Group(),body=new Batch(),wheels=new Batch(),lights=new Batch(),fans=[];
 const nose=single?-.88:-1;
 const controlPoints=delta?[[-1,.015,-.28],[-.66,.7,-.08],[-.52,1,0],[.46,1,0],[.996,.08,.15]]:
 single?[[-.88,.68,-.08],[-.77,.83,-.06],[-.44,.96,-.02],[-.31,1.05,.08],[.04,1.02,.08],[.36,.74,.02],[.90,.21,.13],[1,.055,.22]]:
 [[-1,.025,-.24],[-.98,.36,-.24],[-.94,.62,-.18],[-.88,.84,-.12],[-.81,.965,0],[-.70,1,0],[.48,1,0],[.62,.96,.06],[.77,.69,.20],[.96,.19,.4],[1,.02,.45]];
 const sections=fairing(controlPoints,4),sides=64;
 const at=(s,i)=>{let a=i*TAU/sides;return [r*s[1]*Math.cos(a),r*(s[1]*Math.sin(a)+s[2]),l*s[0]]};
 for(let j=1;j<sections.length;j++)for(let i=0;i<sides;i++){
 let y=Math.sin((i+.5)*TAU/sides),c=y<-.5?D:y<-.28?A:y<-.15?W:y<0?D:skin;
 body.quad(c,at(sections[j-1],i),at(sections[j-1],i+1),at(sections[j],i+1),at(sections[j],i));
 for(let [k,idx] of [i,i+1,i+1,i].entries()){
  let a=idx*TAU/sides,m=k<2?j-1:j,u=sections[Math.max(0,m-1)],v=sections[Math.min(sections.length-1,m+1)];
  const n=V(Math.cos(a),Math.sin(a),-r*((v[1]-u[1])+(v[2]-u[2])*Math.sin(a))/(l*(v[0]-u[0]))).normalize();
  body.n.splice(body.n.length-12+k*3,3,n.x,n.y,n.z)
 }
 }
 if(single){
 body.add(canopyGeo,N,0,r*.63,-.14*l,r*.91,r*.85,l*.335);
 body.add(canopyGeo,G,0,r*.71,-.18*l,r*.875,r*.8,l*.24);
 for(let z of [-.33,-.12,.05])body.orb(D,0,.84*r,z*l,r*.925,(z===-.12?.69:.58)*r,.024*l);
 body.tube(A,0,-.07*r,-.845*l,.72*r,.09*l,.72*r,PI/2);
 }else{
 // Wrap a segmented windscreen around the actual nose profile.
 function glassPoint(s,z,angle){
   let j=sections.findIndex(row=>row[0]>=z),a=sections[j-1],b=sections[j],u=(z-a[0])/(b[0]-a[0]),radius=mix(a[1],b[1],u)+.015;
   return [s*r*radius*Math.cos(angle),r*(mix(a[2],b[2],u)+radius*Math.sin(angle)),z*l]
 }
 for(let s of [-1,1]){
   for(let panel of [[-.935,-.898,1.55,.86],[-.895,-.86,.83,.53],[-.857,-.805,.51,.38]]){
    let [start,end,a,b]=panel;
    if(delta){start=.84*start+.107;end=.84*end+.107}
    for(let j=0;j<7;j++){
     const edge=(k,upper)=>{let t=k/7,z=mix(start,end,t);return glassPoint(s,z+(upper?.018:0),mix(a,b,t)+(upper?.156:-.165))};
     body.quad(j===0?0x213347:N,edge(j,false),edge(j+1,false),edge(j+1,true),edge(j,true))
    }
   }
   const u=delta?-.52:-.78;
   body.quad(0x1f394d,glassPoint(s,u-.01,.241),glassPoint(s,u+.024,.25),glassPoint(s,u+.025,.485),glassPoint(s,u+.001,.53))
 }
 }
  const point=(sg,u,ch,ht,base)=>[sg*u,ht,base+ch];
 function foil(s,y,start,span,root,tip,sweep,rise,col,winglet=false){
 let edges=[[0,.011],[.006,.036],[.025,.059],[.065,.083],[.12,.103],[.21,.119],[.29,.121],[.45,.109],[.68,.068],[1,0],[.68,-.012],[.38,-.025],[.15,-.023],[.055,-.017],[.013,-.006],[0,.011]];
 const hingeIndex=8;
 for(let [a,b0] of [[0,.16],[.16,.41],[.41,.64],[.64,.84],[.84,.94],[.94,1]]){
 function pt(u,k){let [x,h]=edges[k],ch=mix(root,tip,u);return point(s,u*span,ch*x,y+rise*(.58*u+.42*u*u)+h*ch,start+sweep*u)}
 let movable=span===b&&a>=.16&&b0<=.84;
 function section(mesh,u,v,j,color,pivot){
  let vs=[[u,j],[v,j],[v,j+1],[u,j+1]];
  const at=(x,k)=>V(...pt(x,k));
  mesh.quad(color,...vs.map(([x,k])=>at(x,k).sub(pivot).toArray()));
  for(let [i,[x,k]] of vs.entries()){
   const along=at(v,k).sub(at(u,k));
   let i0=k===0?edges.length-2:k-1,i1=k===edges.length-1?1:k+1;
   if(k===9){i0=j===8?8:9;i1=j===8?9:10}
   let n=along.cross(at(x,i1).sub(at(x,i0))).normalize();
   mesh.n.splice(mesh.n.length-12+i*3,3,n.x,n.y,n.z)
  }
 }
 for(let j=0;j<edges.length-1;j++)if(!movable||j!==8&&j!==9)section(body,a,b0,j,a>=.94?A:a>=.84?D:j===0?M:j===8?S:col,V());
 if(movable){
  const pivot=V(...pt(a,hingeIndex)),hinge=V(...pt(b0,hingeIndex)).sub(pivot).normalize(),part=new Batch();
  for(let j of [8,9])section(part,a+.0004,b0-.0004,j,j===8?0xc4d1da:0x939ea7,pivot);
  part.quad(0x566573,...[[a,8],[b0,8],[b0,10],[a,10]].map(([x,j])=>V(...pt(x,j)).sub(pivot).toArray()));
  let obj=part.mesh(satin);obj.position.copy(pivot);obj.name=a>=.64?'aileron':'flap';obj.userData={s,axis:hinge.toArray()};group.add(obj)
 }
  if(b0===1){for(let i=1;i<edges.length-2;i++)body.quad(A,pt(1,0),pt(1,i),pt(1,i+1),pt(1,0))}
 }
 if(winglet){
 const w=(t,edge)=>[s*span*(1+.037*(1-Math.exp(-3*t))+.011*t),y+rise+span*.122*t*t,start+sweep+tip*(edge?1+.03*t:.69*t)];
 for(let i=0;i<10;i++)body.quad(A,w(i/10,0),w((i+1)/10,0),w((i+1)/10,1),w(i/10,1))
 }
 }
 const wingY=high?.74*r:bi?-.54*r:single?-.25*r:-.56*r;
 const back=delta?.94*l:jet?.53*l:.115*l,baseZ=delta?-.53*l:jet?-.30*l:-.26*l,ch=delta?1.31*l:jet?.53*l:.46*l;
 const gearH=(single?1.7:jet?1.93:2.08)*r;
 for(let s of [-1,1]){
  if(!single){
   let count=small?3:Math.floor(L*.65);
   for(let k=0;k<count;k++){
     const z=mix(delta?-.48:-.64,.48,k/Math.max(1,count-1))*l;
     if(!small&&(k===1||k===count-2)){body.box(0x91a3b0,s*r*.987,.026*r,z,.051*r,.81*r,.357*r);
       body.box(W,s*r*1.011,.026*r,z,.018*r,.765*r,.312*r);
       body.box(N,s*r*1.025,.213*r,z,.023*r,.13*r,.117*r);
       body.box(M,s*r*1.025,-.022*r,z,.012*r,.037*r,.126*r);continue}
     let rw=Math.min(.145*r,.175*L/count),rh=r*(small?.24:.122);
     function windowPane(offset,w,h){
       let point=(t,scale)=>{let y=offset+h*Math.sin(t),x=Math.sqrt(1.008-y*y);return [s*r*(x+scale),r*y,z+w*Math.cos(t)]};
       for(let j=0;j<16;j++){let t=j*PI/8;
        body.quad(j<8?0x203d54:0x0c1b32,point(t,0),point(t+PI/8,0),[s*r*Math.sqrt(1.008-offset*offset),r*offset,z],[s*r*Math.sqrt(1.008-offset*offset),r*offset,z+r*.0001])
       }
     }
     windowPane(.217,rw,rh/r);
     if(id===18)windowPane(.545,rw,.078)
   }
  }
  foil(s,wingY,baseZ,b,ch,delta?.15*l:jet?.134*l:.225*l,back,delta?0:b*(jet?.087:.049),skin,jet&&!delta);
  if(bi){foil(s,r*1.77,-.42*l,b*1.04,.48*l,.26*l,.13*l,0,A);for(let z of [-.21,.04])body.tube(D,s*b*.72,.68*r,z*l,.025*r,r*2.46,.025*r,-.15)}
  if(single&&high)body.tube(M,s*b*.29,.04*r,-.03*l,.027*r,b*.59,.027*r,0,0,-s*1.14);
  if(!delta)foil(s,rear?l*.38:r*.49,.61*l,Math.min(b*.41,l*.55),l*.31,l*.11,l*.21,r*.36,W);
  lights.orb(s===1?0x54ffbe:0xff2614,s*b,wingY+(delta?0:b*(jet?.087:.049)),baseZ+back+.05*l,r*.067,r*.063,r*.097);
  if(!single)for(let k=0;k<n/2;k++){
    const u=rear?r*1.23:b*(delta?.32+.22*k:.32+.285*k),rr=r*(rear?.445:delta?.58:jet?.535:.42),
    yy=rear?r*.33:wingY+(jet?-.70*r:-.39*r),zz=rear?.565*l:baseZ+u/b*back+(delta?.66*l:jet?.012*l:.014*l);
    body.box(M,s*u,yy+.42*rr,zz+.66*rr,.39*rr,2.08*rr,2.3*rr);
    let profile=[[-1.386,.86],[-1.407,.91],[-1.39,.96],[-1.343,.993],[-1.245,1.008],[-.7,1.023],[.54,.991],[.93,.952],[1.23,.855],[1.34,.775]];
    let skin=(i,j)=>{let [z,r]=profile[i],a=TAU*j/40;return [s*u+rr*r*Math.cos(a),yy+rr*r*Math.sin(a),zz+rr*z]};
    for(let i=1;i<profile.length;i++)for(let j=0;j<40;j++){
     body.quad(i<=4?M:jet?A:W,skin(i-1,j),skin(i-1,j+1),skin(i,j+1),skin(i,j));
     for(let t=0;t<4;t++){
      let k=i-(t<2?1:0),v=V(...skin(Math.min(k+1,profile.length-1),j)).sub(V(...skin(Math.max(k-1,0),j))),a=TAU*(j+(t===1||t===2?1:0))/40;
      let n=V(v.z*Math.cos(a),v.z*Math.sin(a),-v.x*Math.cos(TAU*j/40)-v.y*Math.sin(TAU*j/40)).normalize();
      body.n.splice(body.n.length-12+3*t,3,n.x,n.y,n.z)
     }
    }
    body.add(casingGeo,K,s*u,yy,zz-1.39*rr,rr*.87,rr*.05,rr*.87,PI/2);
    body.add(casingGeo,D,s*u,yy,zz+1.56*rr,rr*.76,rr*.62,rr*.76,PI/2);
    body.add(casingGeo,K,s*u,yy,zz+1.91*rr,rr*.59,rr*.14,rr*.59,PI/2);
    body.orb(M,s*u,yy,zz-1.44*rr,.24*rr,.25*rr,.35*rr);
    if(!jet)fans.push([s*u,yy,zz-1.65*rr,Math.min(b*(n===4?.126:.196),r*1.44)]);
    else for(let j=0;j<12;j++){let a=j*PI/6;body.box(0x455261,s*u+.52*rr*Math.cos(a),yy+.52*rr*Math.sin(a),zz-1.43*rr,.53*rr,.065*rr,.045*rr,0,0,a+.23)}
  }
 }
 // Swept fin, inset rudder and horizontal stabiliser.
 let top=(rear?.405:delta?.32:jet?.40:.36)*l;
 for(let s of [-1,1]){
 let P=(a,h)=>[s*r*(.14-.095*h),mix(.19*r,top,h),a*l];
 body.quad(D,P(.38,0),P(.812,1),P(.987,1),P(.951,0));
 body.quad(A,P(.52,0).map((v,i)=>i?v:v*1.03),P(.749,.63).map((v,i)=>i?v:v*1.03),P(.975,.86).map((v,i)=>i?v:v*1.03),P(.96,.24).map((v,i)=>i?v:v*1.03));
 body.box(W,s*r*.086,top*.71,.862*l,r*.023,r*.109,r*.985,-.56)
 }
 body.quad(D,[-r*.14,.19*r,l*.38],[r*.14,.19*r,l*.38],[r*.045,top,l*.812],[-r*.045,top,l*.812]);
 body.quad(D,[-r*.14,.19*r,l*.951],[r*.14,.19*r,l*.951],[r*.045,top,l*.987],[-r*.045,top,l*.987]);
 if(single)fans.push([0,-r*.07,-l*.91,Math.min(b*.22,r*1.51)]);
 if(!single&&L>=14){
  const cv=document.createElement('canvas');cv.width=768;cv.height=106;let c=cv.getContext('2d');
  c.fillStyle='#'+D.toString(16).padStart(6,'0');c.font='italic 900 90px Arial';c.textAlign='center';c.fillText('F L I G H T L I N E',382,83,733);
  let tex=new T.CanvasTexture(cv);tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace;
  let mat=new T.MeshLambertMaterial({map:tex,transparent:true,depthWrite:false,alphaTest:.15});
  for(let s of [-1,1]){
   let mesh=new T.Mesh(new T.PlaneGeometry(r*1.96,r*.29),mat);mesh.position.set(s*r*.858,.566*r,-.274*l);
   mesh.rotation.order='ZYX';mesh.rotation.z=s*.592;mesh.rotation.y=s*PI/2;group.add(mesh)
  }
 }
 lights.orb(0xff3917,0,r*1.04,.1*l,.055*r,.035*r,.066*r);
 body.box(S,0,r*1.02,.44*l,.064*r,.18*r,.18*r);
 body.box(D,0,r*.99,-.23*l,.046*r,.128*r,.095*r);
 for(let [x,y,z,rr] of fans){
 body.orb(D,x,y,z,rr*.18,rr*.18,rr*.32);
 let h=new Batch();for(let i=0;i<3;i++){let a=i*TAU/3;h.orb(K,rr*.52*Math.cos(a),rr*.52*Math.sin(a),0,rr*.485,rr*.053,rr*.018,0,0,a);h.box(0xffc641,rr*.866*Math.cos(a),rr*.866*Math.sin(a),0,rr*.07,rr*.081,rr*.042,0,0,a)}
 let fan=h.mesh();fan.position.set(x,y,z);fan.name='prop';group.add(fan)
 }
 for(let s of [-1,0,1]){
 const x=s*(single?1.13*r:b*.166),z=s?.09*l:-.61*l,w=r*(s?.233:.182);
 wheels.tube(M,x*.926,-gearH*.6,z,r*.053,gearH*.74,r*.053,0,0,s*.21);
 for(let j=0;j<(heavy&&s?3:1);j++){
 wheels.tube(K,x,-gearH+w,z+j*w*2.06,w,r*.249,w,0,0,PI/2);
 if(s&&jet)wheels.tube(K,x+s*r*.3,-gearH+w,z+j*w*2.06,w,r*.24,w,0,0,PI/2);
 wheels.tube(S,x,-gearH+w,z+j*w*2.06,.5*w,r*.26,.5*w,0,0,PI/2)
 }}
 const gear=wheels.mesh(satin);gear.name='gear';group.add(body.mesh(satin),lights.mesh(glow),gear);group.userData.gearH=gearH;
 for(let m of group.children){m.castShadow=true;m.receiveShadow=true}planes.set(id,group);return group.clone()
}

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const canvas=$('#view'),scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.14,78000);
let renderer;
try{renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})}catch(e){$('#problem').hidden=false;throw e}
const sun=new T.DirectionalLight(0xfff1d5,2.45),hemi=new T.HemisphereLight(0xdbedff,0x939088,1.81);
scene.add(sun,hemi);
const uni={dir:{value:V(-.8,.45,-.6).normalize()},skyTop:{value:C(0x1a73bf)},haze:{value:C(0xdcebf9)},sunlight:{value:C(0xffeed1)},clock:{value:0},tint:{value:1}};
const sky=new T.Mesh(new T.SphereGeometry(64000,32,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:uni,
vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 ray;uniform vec3 dir,skyTop,haze,sunlight;uniform sampler2D veil;uniform float clock;
void main(){vec3 n=normalize(ray);float h=max(n.y,0.);float l=max(0.,dot(n,dir));vec3 base=mix(haze,skyTop,1.-exp(-h*4.4));vec2 uv=n.xz/max(.055,h+.028)*vec2(.026,.052)+clock*.00022;
 float a=texture2D(veil,uv).r*.66+texture2D(veil,uv*3.2).r*.34;
 base=mix(base,haze*1.06,smoothstep(.85,.976,a)*.61*smoothstep(.01,.24,h));
 base+=sunlight*(.14*pow(l,5.)+.49*pow(l,60.)+.6*pow(l,850.)+2.*smoothstep(.99979,.99983,l));gl_FragColor=vec4(base,1.);
#include <colorspace_fragment>
}`}));
sky.renderOrder=-100;scene.add(sky);
const sea=new T.Mesh(new T.PlaneGeometry(124000,124000),new T.ShaderMaterial({uniforms:uni,vertexShader:`varying vec3 pt;void main(){pt=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);}`,
fragmentShader:`varying vec3 pt;uniform vec3 dir,skyTop,haze,sunlight;uniform float clock,tint;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1199,.1069));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 v=cameraPosition-pt;float dist=length(v);v/=dist;
vec2 uv=pt.xz;float a=noise(uv*vec2(.045,.19)+vec2(clock*.17,clock*.5))-.5;
float b=noise(uv*vec2(.016,.067)-clock*.22)-.5;float c=noise(uv*.003);
vec3 n=normalize(vec3(.108*a,.99,.16*b+.07*a));float l=max(0.,dot(reflect(-v,n),dir));
float rim=pow(1.-max(0.,dot(n,v)),3.);
vec3 color=mix(vec3(.003,.103,.21),vec3(.02,.34,.41),clamp(c*.51+b*.21+a*.24,0.,1.))*tint;
color=mix(color,haze,.30*rim);color+=sunlight*(.48*pow(l,65.)+2.1*pow(l,850.));
color=mix(color,haze,1.-exp(-dist*dist*.0000000038));gl_FragColor=vec4(color,1.);
#include <colorspace_fragment>
}`}));
sea.rotation.x=-PI/2;scene.add(sea);
scene.fog=new T.FogExp2(0xdcebf9,.000062);
const airports=[
 {code:'ALD',name:'Alder Bay',x:-2850,z:0,h:19,run:3080,heading:0},
 {code:'TOR',name:'Torvik',x:11200,z:-12900,h:44,run:2660,heading:60},
 {code:'PNT',name:'Pointe Verde',x:-14500,z:-9200,h:15,run:2280,heading:140},
 {code:'SKY',name:'Skye Ridge',x:6800,z:13600,h:348,run:2600,heading:90},
 {code:'BRI',name:'Brindle Cay',x:-19600,z:-18800,h:8,run:2360,heading:30},
 {code:'EAS',name:'Eastwatch',x:19900,z:-5100,h:61,run:2540,heading:160},
 {code:'LUM',name:'Lumen Reef',x:-19400,z:18300,h:12,run:2450,heading:110},
 {code:'HAV',name:'Haven Sound',x:-5100,z:18800,h:26,run:2680,heading:180},
 {code:'SOL',name:'Solvik',x:19000,z:17100,h:110,run:2520,heading:300}
];
const islands=[[0,-1200,6550,8060,2300],[10800,-15100,5230,6540,1500],[-14700,-11100,5520,5300,1280],[6100,12000,5900,5140,2120],[-18800,-18900,3600,3000,370],[18900,-5100,3550,3860,1320],[-19600,17600,3690,2860,290],[-6000,19000,4240,3670,830],[18900,18000,3960,3910,1650],[-14300,8600,3170,5700,1360],[18200,4700,3520,5200,1880],[-4500,-19500,4830,2900,1330],[-4850,9660,1610,1420,320],[-9800,2100,1190,2000,460],[15100,12200,1950,1260,540]];
const copses=[];const sc=new Batch(),beams=new Batch(),trees=new Batch(),stones=new Batch();
function coords(a,x,z){let t=a.heading*R,c=Math.cos(t),s=Math.sin(t);return [(x-a.x)*c+(z-a.z)*s,(z-a.z)*c-(x-a.x)*s]}
function world(a,x,z){let t=a.heading*R;return [a.x+Math.cos(t)*x-Math.sin(t)*z,a.z+Math.sin(t)*x+Math.cos(t)*z]}
function hash(x,y){let i=Math.imul(x,1597334677)^Math.imul(y,3812015801);i=Math.imul(i^i>>>15,2246822519);return ((i^i>>>13)>>>0)/4294967296}
function noise(x,y){let a=Math.floor(x),b=Math.floor(y),u=smooth(0,1,x-a),v=smooth(0,1,y-b);return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v)}
function relief(x,z,ix){
 let [ox,oz,rx,rz,peak]=islands[ix],a=airports[ix],dx=(x-ox)/rx,dz=(z-oz)/rz;
 let n=noise(x*.00062,z*.00062),n2=noise(x*.00135,z*.00135),n3=noise(x*.0033,z*.0033);
 let edge=1-Math.hypot(dx,dz)+.28*(n-.55)+.12*(n2-.5)+.05*(n3-.5);
 let ridge=1-Math.abs(noise(x*.00039+71,z*.00039)*2-1);
 let h=edge<0?Math.max(-180,edge*680):edge*125+peak*smooth(.07,.79,edge)*(.18+ridge*.48+n*.38+(n2-.48)*.47+.28*(n3-.45)+.124*(noise(x*.006,z*.006)-.4));
 if(a){let [u,v]=coords(a,x,z);let k=Math.max((Math.abs(u)-732)/1960,(Math.abs(v)-a.run*.5-430)/1140);h=mix(a.h,h,smooth(0,1,k))}
 // Clear a gently widening approach corridor on either runway heading.
 for(const field of airports){
   const [cross,along]=coords(field,x,z),beyond=Math.max(0,Math.abs(along)-field.run/2);
   if(beyond<8600&&Math.abs(cross)<3050){
    const corridor=1-smooth(280+.078*beyond,1180+.18*beyond,Math.abs(cross));
    const cap=field.h+Math.max(0,beyond-285)*.021;
    h=mix(h,Math.min(h,cap),corridor*(1-smooth(5400,8600,beyond)))
   }
 }
 return h
}
let patches=[];
function land(x,z){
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
uni.veil={value:terrainTex};
const landMat=new T.MeshLambertMaterial({map:terrainTex,vertexColors:true,side:T.DoubleSide});
landMat.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
 vec2 p=vMapUv;
 float rock=texture2D(map,p*vec2(3.4,1.3)).r;
 float detail=texture2D(map,p*16.).r;
 float folds=texture2D(map,p*.28).r;
 diffuseColor.rgb*=clamp((rock*.85+detail*.75+folds-.99)*.84,.34,1.18);
 `)
};
const reefMat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
for(let [ix,[cx,cz,rx,rz]] of islands.entries()){
 const s=ix<4?93:ix<9?115:158,w=Math.ceil(rx*2.55/s),h=Math.ceil(rz*2.55/s),x=cx-w*s/2,z=cz-h*s/2;
 const geo=new T.PlaneGeometry(s*w,s*h,w,h);geo.rotateX(-PI/2);let pos=geo.attributes.position;
 let grid=new Float32Array(pos.count),col=[],foam=[],deep=new T.Color(0x2396a3);
 patches.push({x,z,w,h,s,grid});
 for(let k=0;k<pos.count;k++){
 let u=cx+pos.getX(k),v=cz+pos.getZ(k),l=relief(u,v,ix);pos.setY(k,l);grid[k]=l;
 let variance=noise(.00184*u,.00184*v),e=l+variance*105;
 let c=C(0xeed598).lerp(C(0x909358),smooth(4,18,l)).lerp(C(0x375c40),smooth(40,550,e)).lerp(C(0x394c3b),smooth(500,1050,e)).lerp(C(0x777475),smooth(800,1260,e)).lerp(C(0xf8fcff),smooth(1360,1690,e+variance*140));
 if(ix>=4&&ix<9&&l>1&&l<540)c.lerp(C([0xcabe73,0x425c45,0x64ac7b,0x779e55,0x575c51][ix-4]),.52);
 c.multiplyScalar(.72+.25*variance+rand()*.22);col.push(c.r,c.g,c.b);
 let shore=deep.clone().lerp(C(0x53e2ca),smooth(-93,0,l)).lerp(C(0xe0f8db),smooth(-15,2,l));foam.push(shore.r,shore.g,shore.b,l>0||l< -110?0:.77*smooth(-110,-22,l))
 }
 geo.computeVertexNormals();
 for(let i=0;i<pos.count;i++){
   const n=geo.attributes.normal.getY(i),e=grid[i],u=pos.getX(i),v=pos.getZ(i);
   const steep=1-smooth(.46,.925,n),variation=noise(u*.011,v*.011);
   let k=C(0x7b776d).lerp(C(0x434951),variation*.75);
   const grit=steep*smooth(50,390,e);
   for(let j=0;j<3;j++)col[i*3+j]=mix(col[i*3+j],[k.r,k.g,k.b][j],grit)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
 for(let k=0;k<pos.count;k++)geo.attributes.uv.setXY(k,pos.getX(k)/1280,(pos.getZ(k)+pos.getY(k)*.55)/1280);
 let m=new T.Mesh(geo,landMat);m.position.set(cx,0,cz);scene.add(m);
 let strip=geo.clone(),ids=[];for(let j=0;j<geo.index.count;j+=3){let [a,b,c]=[geo.index.array[j],geo.index.array[j+1],geo.index.array[j+2]];if(foam[a*4+3]||foam[b*4+3]||foam[c*4+3])ids.push(a,b,c)}strip.setIndex(ids);let ips=strip.attributes.position;for(let k=0;k<ips.count;k++)ips.setY(k,.32);
 strip.setAttribute('color',new T.Float32BufferAttribute(foam,4));let sh=new T.Mesh(strip,reefMat);sh.position.copy(m.position);scene.add(sh);
 const copse=new Batch();
 for(let j=0;j<(ix<4?2900:ix<9?1150:680);j++){
  let u=cx+(rand()-.5)*2*rx,v=cz+(rand()-.5)*2*rz,H=land(u,v);
  if(H<22||H>1240||noise(u*.001,v*.001)<.33)continue;
  if(airports[ix]){let [a,b]=coords(airports[ix],u,v);if(Math.abs(a)<500&&Math.abs(b)<airports[ix].run*.5+450)continue}
  let k=7+rand()*19;
  for(let m=0;m<4;m++){
   let xx=u+(hash(j,m)-.5)*105,zz=v+(hash(m,j)-.5)*105,size=k*(.5+.56*hash(j+3,m));
   let y=land(xx,zz),r=size*.34,tone=C(0x193b30).lerp(C(0x65804c),hash(j+8,m)*.7);
   for(let [dx,dz] of [[r,0],[0,r]]){
    copse.quad(tone,[xx-dx,y-2,zz-dz],[xx+dx,y-2,zz+dz],[xx+dx*.08,y+size,zz+dz*.08],[xx-dx*.08,y+size,zz-dz*.08])
   }
  }
 }
 let obj=copse.mesh();scene.add(obj);copses.push({x:cx,z:cz,obj})
}
// Set runway layers slightly apart to remain visible on long approaches.
// Asphalt aggregate, pavement joints and touchdown rubber. Reuse one mipmapped texture.
function tarmac(){
 let cv=document.createElement('canvas');cv.width=512;cv.height=1536;
 let c=cv.getContext('2d'),buf=c.createImageData(512,1536);
 for(let y=0;y<1536;y++)for(let x=0;x<512;x++){
  const a=(x+y*512)*4,r=hash(x,y)-.5;
  let v=81+27*r+14*(noise(x*.048,y*.035)-.5)+6*(noise(.011*x,.004*y)-.5)+3*hash(x,0);
  buf.data[a]=v-6;buf.data[a+1]=v-3;buf.data[a+2]=v;buf.data[a+3]=255
 }
 c.putImageData(buf,0,0);
 for(let i=0;i<8;i++){
   c.fillStyle='rgba(0,0,0,.22)';c.fillRect(i*64,0,1,1536);
   for(let j=0;j<18;j++){let y=hash(i,j)*1536;c.fillStyle='rgba(5,11,13,.18)';c.fillRect(i*64,y,64,.8)}
 }
 for(let i=1;i<215;i++){
   let sign=i%2?1:-1,x=256+(14+37*hash(47,i))*sign;
   c.fillStyle='rgba(10,13,18,'+(.045+.088*hash(i,6))+')';c.fillRect(x,hash(i,9)*1560-100,1+hash(i,2)*4,72+hash(i,8)*420)
 }
 let t=new T.CanvasTexture(cv);t.wrapT=T.RepeatWrapping;t.repeat.y=14;t.anisotropy=8;t.colorSpace=T.SRGBColorSpace;
 return new T.MeshLambertMaterial({map:t})
}
const surface=tarmac(),fieldProps=[],papis=[];
function litSign(a,x,z,text,yaw){
 const cv=document.createElement('canvas');cv.width=256;cv.height=64;let g=cv.getContext('2d');
 g.fillStyle='#191e21';g.fillRect(0,0,256,64);g.fillStyle='#f8bb32';g.fillRect(4,4,248,56);
 g.fillStyle='#1b1b16';g.font='bold 46px Arial';g.textAlign='center';g.fillText(text,128,49);
 let m=new T.Mesh(new T.BoxGeometry(5.4,1.35,.22),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv)}));
 let [u,v]=world(a,x,z);m.position.set(u,a.h+1.2,v);m.rotation.y=yaw;scene.add(m)
}
const runwayTags=[];
function airport(a,idx){
 const len=a.run,H=a.h,yaw=-a.heading*R;
 let local=new Batch(),lamps=new Batch();
 function bx(c,x,y,z,w,h,d,lit=false){let [u,v]=world(a,x,z);(lit?lamps:local).box(c,u,H+y,v,w,h,d,0,yaw)}
 let pavement=new T.Mesh(new T.PlaneGeometry(70,len),surface);
 pavement.rotation.order='YXZ';pavement.rotation.set(-PI/2,yaw,0);pavement.position.set(a.x,H+.48,a.z);pavement.receiveShadow=true;scene.add(pavement);
 function line(x,z,w,d,c=0xf2eee0){bx(c,x,.536,z,w,.024,d,true)}
 bx(0x524f4c,0,.22,0,76,.4,len);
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
 for(let z=-len/2+164;z<len/2-117;z+=55)line(0,z,.96,29);
 for(let s of [-1,1]){
  line(29*s,0,.84,len-10);
  for(let z=-len/2+5;z<len/2;z+=38){
    bx(0x33302a,31.9*s,.63,z,.53,.52,.53);
    bx(0xffffd4,31.9*s,1,z,.56,.36,.56,true);
    bx(0x718dff,145+13.5*s,.59,z,.53,.47,.53,true);
    bx(0xfdf6d6,0,.593,z,.22,.08,.23,true)
  }
  for(let i=-6;i<=6;i++)if(i){
   line(i*4.3,s*(len/2-26),2.55,32);
   bx(0x6afeb1,i*4.45,1,s*(len/2-5),.9,.36,.75,true)
  }
  for(let t of [-1,1]){
   line(t*15,s*(len/2-305),5.8,44);
   for(let j of [1,2,3])for(let k=0;k<=3-j;k++)line(t*(11.4+k*3.1),s*(len/2-[0,161,460,615][j]),1.48,23);
  }
  for(let k=1;k<=9;k++)bx(0xffdc99,0,1,s*(len/2+k*28),k===6?26:4,.58,.86,true);
  let cv=document.createElement('canvas');cv.width=cv.height=512;let ctx=cv.getContext('2d');ctx.fillStyle='#fffdf0';ctx.textAlign='center';ctx.font='bold 392px Arial';ctx.fillText(pad(((a.heading/10+(s<0?18:0))%36)||36),256,400);
  let tex=new T.CanvasTexture(cv);tex.anisotropy=8;
  let mesh=new T.Mesh(new T.PlaneGeometry(24,39),new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.24}));let [x,z]=world(a,0,s*(len/2-85));
  mesh.position.set(x,H+.6,z);mesh.rotation.order='YXZ';mesh.rotation.x=-PI/2;mesh.rotation.y=yaw+(s<0?PI:0);scene.add(mesh);
  for(let j=0;j<4;j++){
   let u=-s*(39+5*j),v=s*(len/2-283),[xx,zz]=world(a,u,v);
   bx(0x232832,u,1,v,3.6,1.1,1.9);
   let m=new T.Mesh(new T.BoxGeometry(3.4,1.6,.32),new T.MeshBasicMaterial({color:0xff2921}));
   m.position.set(xx,H+1.55,zz+s*1.08);m.rotation.y=yaw;papis.push({m,a,s,j});scene.add(m)
  }
 }
 if(idx>=4){
  // Regional terminals, hangars, windsocks and five island landmarks.
  let accent=[0xe26b34,0x34749a,0x17a88f,0x6e8954,0x963b42][idx-4];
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
  for(let n=0;n<54;n++){
    let u=390+n%6*54,v=(Math.floor(n/6)-4)*65,h=4+hash(n,idx)*6;
    bx(0xe6decc,u,h*.5,v,25,h,21);bx(n%2?accent:0x657481,u,h,v,28,1.3,24)
  }
  if(idx===4)for(let i=0;i<13;i++){
   let q=world(a,-445,820);local.tube(i===12?0x382936:i%3?0xf1ede1:0xcb4836,q[0],H+3+i*6,q[1],i>10?9:10-i*.37,6,i>10?9:10-i*.37);
   bx(0xffefac,-445,69,820,16,5,16,true)
  }
  if(idx===5)for(let i=0;i<4;i++){let q=world(a,-408,485-i*225);bx(0xd5d6db,-408,17,485-i*225,14,34,14);local.orb(0xf7f9fc,q[0],H+42,q[1],21,21,21)}
  if(idx===6)for(let i=0;i<24;i++){
    let q=world(a,-144,55*i-660);local.tube(0x694429,q[0],H+8,q[1],.63,16,.63);
    for(let j=0;j<5;j++)local.orb(0x296d47,q[0],H+16,q[1],8,.82,2,.13,j*1.26,.17)
  }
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
    let u=209,v=z;
    bx(0xe9edf3,u,3.9,v,4,4,34);bx(0xced8de,u,3,v,34,.56,4);bx(0x39638b,u,6.1,v+14,.52,7,5);bx(0x264560,u,4.3,v-16,3.3,2.1,3.8);
    bx(0x273139,u,1.3,v+3,7,2,1.5);bx(0x232833,u,1,v-11,.86,1.7,.91)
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
  for(let z=-len/2;z<len/2;z+=97){
   let h=3+hash(Math.floor(z),idx)*5;
   for(let j=0;j<6;j++)bx(j%2?0xeceee8:0xe2371a,side*84,1+j*h/6,z,.78,h/6,.78)
  }
 }
 for(let road=0;road<10;road++)bx(0x57605d,486,.18,-1240+280*road,272,.19,13);
 for(let road=0;road<5;road++)bx(0x4d5759,351+67*road,.21,0,11,.19,2650);
 for(let k=0;k<350;k++){
   let u=386+Math.floor(rand()*17)*67,v=(Math.floor(rand()*41)-20)*69+35,xy=world(a,u,v),e=land(...xy);
   if(e<10||e>H+100)continue;
   let h=8+rand()**4*(idx===0?87:38),wid=23+rand()*21;
   let col=[0xd4cebf,0xcbc5b6,0xc5d6db,0xede5cd,0x889ba4][k%5];
   local.box(col,xy[0],e+h*.34-5,xy[1],wid,h*1.32+10,34,0,yaw);
   local.box(k%4?0x657279:0xa76246,xy[0],e+h,xy[1],wid+1,1.45,35,0,yaw);
   if(h>11)for(let i=5;i<h-1;i+=4.6)local.box(0x476171,xy[0],e+i,xy[1],wid+.5,2.4,34.34,0,yaw)
 }
 let group=new T.Group();group.add(local.mesh(),lamps.mesh(glow));scene.add(group);fieldProps.push({a,group})
}
airports.forEach(airport);
const rotors=[];
for(let i=0;i<12;i++){
 const x=-6000-i*152,z=5000+Math.sin(i*.7)*300,h=land(x,z);
 sc.tube(0xdedfd9,x,h+54,z,3,111,3);let b=new Batch();b.orb(0xeeeee5,0,0,0,6,6,6);
 for(let j=0;j<3;j++){let a=TAU*j/3;b.orb(0xfcfcf9,Math.cos(a)*24,Math.sin(a)*24,0,25,2.2,1,0,0,a)}
 let fan=b.mesh();fan.position.set(x,h+110,z);rotors.push(fan);scene.add(fan)
}
scene.add(sc.mesh(),beams.mesh(glow));
// Fractal cloud banks lit from above. The contour and elevation are different on each layer.
const vapour=[];
for(let variant=0;variant<6;variant++){
 let w=384,h=152,pixels=new Uint8Array(w*h*4),hills=[];
 for(let j=0;j<16;j++)hills.push([.18+rand()*.64,.48+rand()*.22,.06+rand()*.17,.08+rand()*.27]);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let u=x/w,v=y/h,g=-4,seed=variant*714;
  let f=noise(u*17+seed,v*7)*.19+noise(u*41,v*16+seed)*.117+noise(u*97+seed,v*41)*.059+noise(u*203,v*77)*.036;
  for(let k=0;k<hills.length;k++){
   let [a,b,c,d]=hills[k];g=Math.max(g,1-((u-a)/c)**2-((v-b)/d)**2)
  }
  let d=clamp((g+f*3.5-.59)*.96,0,1)*smooth(.02,.15,u)*smooth(.995,.86,u)*smooth(.9,.68,v)*smooth(.02,.16,v);
  let l=clamp(239+(f-.19)*257+(v-.5)*116+(1-d)*14,126,255),i=((h-y-1)*w+x)*4;
  pixels[i]=l-4;pixels[i+1]=Math.min(255,l+3);pixels[i+2]=Math.min(255,l+16);pixels[i+3]=d*239
 }
 let tex=new T.DataTexture(pixels,w,h);tex.needsUpdate=true;tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 vapour.push(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}))
}
for(let i=0;i<114;i++){
 let cloud=new T.Sprite(vapour[i%6]),w=2100+rand()*5100;cloud.scale.set(w,w*(.18+rand()*.14),1);
 cloud.position.set((rand()-.5)*50000,2600+rand()*2500,(rand()-.5)*50000);scene.add(cloud)
}
function timeOfDay(evening){
 uni.dir.value.set(-.73,evening?.167:.66,-.59).normalize();sun.position.copy(uni.dir.value);
 uni.skyTop.value.set(evening?0x3b4b8b:0x1263ae);uni.haze.value.set(evening?0xfbb789:0xcadfe8);scene.fog.color.copy(uni.haze.value);
 uni.sunlight.value.set(evening?0xffbd83:0xfff2dd);sun.color.copy(uni.sunlight.value);sun.intensity=evening?3:2.9;
 hemi.intensity=evening?1.12:1.35;uni.tint.value=evening?.57:1;
 for(let m of vapour)m.color.set(evening?0xffcab6:0xffffff)
}
function scenery(x,y,z){
 for(let {a,group} of fieldProps)group.visible=Math.abs(x-a.x)<11500&&Math.abs(z-a.z)<11500;
 for(let {m,a,s,j} of papis){
  const distance=(z-m.position.z)*Math.cos(a.heading*R)-(x-m.position.x)*Math.sin(a.heading*R);
  m.visible=distance*s>0&&Math.abs(distance)<6000;
  if(m.visible){m.material.color.set((y-a.h)/Math.abs(distance)>(2.52+.31*j)*R?0xffffe5:0xff1809);m.scale.y=Math.max(1,Math.abs(distance)/1100)}
 }
 for(let t of copses)t.obj.visible=Math.abs(x-t.x)<6500&&Math.abs(z-t.z)<6500;
}

const K=1.94384,FT=3.28084,keys=new Set(),has=k=>keys.has(k),axis=(a,b)=>Number(has(a))-Number(has(b)),hasTouch=navigator.maxTouchPoints>0;
let touchMode=hasTouch&&Boolean(window.matchMedia?.('(pointer: coarse)').matches);
let plane,P,gear,props,st,flight=false,blocked=false,finished=false,view=0,rollStick=0,pitchStick=0,orbit=0,tilt=.25,drag=null,zoom=1,scale=1,W=1,H=1,clock=0,popup='',alertTime=0;
const save=(k,v)=>{try{localStorage.setItem('fl-'+k,v)}catch{}},read=(k,v)=>{try{return localStorage.getItem('fl-'+k)??v}catch{return v}};
let selection=clamp(+read('plane',0)||0,0,19),logged=Number(read('landings',0)),best=Number(read('best',0));
const hud=$('#hud'),ctx=hud.getContext('2d');
let resolution=1;
if(renderer.shadowMap){
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00026;sun.shadow.normalBias=.019;scene.add(sun.target)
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
 const aerobatic=p.type==='sport'||p.type==='bi',business=p.type==='rear',transport=(p.L>=18||p.type==="classic")&&p.type!=="glide"&&!business;
 const weight=clamp((p.L-7)/48,0,1);
 Object.assign(p,{aerobatic,weight,
  limit:aerobatic?Infinity:(transport?67:business?85:90)*R,
  rollSpeed:(aerobatic?(p.type==='bi'?130:198):p.type==='glide'?42:transport?mix(49,25,weight):business?61:76)*R,
  pitchSpeed:(aerobatic?52:transport?mix(23,12,weight):29)*R,
  maxPitch:(aerobatic?82:transport?31:48)*R,
  thrust:p.type==='delta'?5.45:p.jet?mix(5.1,3.66,weight):aerobatic?5.1:3.25,
  vr:Math.ceil(p.vs*1.06),reference:Math.ceil(p.vs*1.23)})
}
let assist=read('controls3','1')!=='0',shortThrow=read('fine','0')==='1';
function spawn(p,a,start=1){
 const final=start===2,ground=start===1;
 const [x,z]=world(a,0,ground?a.run/2-154:final?a.run/2+3100:a.run/2+3900);
 const v=ground?0:final?p.reference/K:Math.min(velocity(p)*.76,Math.max(89,p.vs/K*1.83));
 const path=final?-.0508:0;
 const s={x,z,y:a.h+(ground?0:final?169:720),head:a.heading*R,bank:0,pitch:path,climb:Math.sin(path)*v,speed:v,path,
 throttle:0,engine:0,gear:start!==0,flap:final?2:ground?1:0,ground,ap:false,
 hold:0,nav:false,orbiting:false,powerAuto:false,pitchTrim:null,targetBank:0,stall:false,airTime:0,distance:0,arrived:false,landing:null,dest:airports.indexOf(a),brake:false,
 pitchRate:0,rollRate:0,yawRate:0,trim:final?path:0,load:1,alpha:0,gearTravel:start===0?1:0,flapTravel:final?2:ground?1:0,spool:0,
 spring:0,lastV:0,elapsed:0,agl:0};
 if(!ground){s.throttle=s.engine=clamp((dragForce(s,p)+9.81*Math.sin(path))/p.thrust,.05,1);s.alpha=trimAngle(s,p);s.pitch+=s.alpha}
 return s
}
function velocity(p){return p.kt/K*1.095}
function trimAngle(s,p){
 let q=(p.vs/K)/Math.max(9,s.speed);
 return R*clamp(.75+5.7*q*q-s.flapTravel*.59,-.45,7.5)
}
function dragForce(s,p){
 const ratio=s.speed/velocity(p);
 return p.thrust*ratio**2+(s.ground?.22:.17+.43*(1-s.gearTravel)+.26*s.flapTravel+.20*clamp(s.load*s.load-1,0,6))+(s.brake?s.ground?5.7:3.6:0)
}
function physics(s,p,u,dt){
 const before=s.y,fine=(shortThrow||has('ShiftLeft')||has('ShiftRight'))?.43:1;
 s.elapsed+=dt;
 s.throttle=clamp(s.throttle+u.power*.40*dt,0,1);
 s.engine=lag(s.engine,s.throttle,p.jet?1.72:3.4,dt);
 s.gearTravel=clamp(s.gearTravel+(s.gear?-1:1)*dt*.58,0,1);
 s.flapTravel=lag(s.flapTravel,s.flap,2.2,dt);
 s.brake=u.brake;
 s.spring=lag(s.spring,0,4,dt);
 const vmin=(p.vs/K)*(1-.078*s.flapTravel),authority=clamp(s.speed/vmin,.24,1.2),vmax=velocity(p);
 flightDirector(s,p,u,dt);
 const a=p.thrust*s.engine-dragForce(s,p)-9.81*Math.sin(s.ground?0:s.path);
 s.speed=clamp(s.speed+dt*a,0,1.25*vmax);
 s.lastV=lag(s.lastV,a,3,dt);
 if(s.ground){
   const tiller=clamp(u.rudder+.82*u.bank,-1,1);
   s.yawRate=lag(s.yawRate,tiller*clamp(s.speed*.06,0,1)*(.51/(1+.068*s.speed))*fine,5.6,dt);
   s.head+=s.yawRate*dt;
   s.pitch=lag(s.pitch,smooth(.83,1.06,s.speed*K/p.vr)*.175*Math.max(0,u.pitch),3.5,dt);
   s.bank=0;s.path=0;s.alpha=s.pitch;s.load=1;s.stall=false;
   if(s.speed*K>=p.vr&&s.pitch>.054){
     s.ground=false;s.airTime=0;s.landing=null;s.arrived=false;s.y+=.085;
     s.path=.035;s.pitch=s.path+trimAngle(s,p);s.trim=assist?.12:0;s.departure=s.y;s.rollRate=s.pitchRate=0
   }
 }else{
   s.airTime+=dt;
   let response=1-.23*p.weight,rate=1-.43*smooth(.64,1.18,s.speed/vmax);
   cockpitRoll(s,p,u,dt,rate,response,authority,fine);
   if(!assist)advancedFlight(s,p,u,dt,vmin,rate,response,authority,fine);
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
   if(!u.pitch&&(assist||s.ap)&&(!p.aerobatic||upright>.75||s.ap)){
      target=clamp((neutral+alpha0-s.pitch)*1.04,-p.pitchSpeed*.67,p.pitchSpeed*.67)
   }
   if(s.stall&&s.ap)disengage(s);
   if(s.stall)target=Math.min(target,-.22*(1-smooth(.72,1,s.speed/vmin))-.022);
   s.pitchRate=lag(s.pitchRate,target,(u.pitch?5.7:8)*response,dt);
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
 s.head=wrap(s.head);
 const horizontal=s.speed*Math.cos(s.path);
 s.x+=Math.sin(s.head)*horizontal*dt;s.z-=Math.cos(s.head)*horizontal*dt;s.distance+=s.speed*dt;
 if(Math.abs(s.x)>25950||Math.abs(s.z)>25950){s.x=clamp(s.x,-25948,25948);s.z=clamp(s.z,-25948,25948);s.head=Math.atan2(-s.x,s.z);s.bank=0;disengage(s);s.turned=true}
 if(!s.ground){s.y=Math.min(14100,s.y+s.speed*Math.sin(s.path)*dt);s.climb=dt?(s.y-before)/dt:s.climb}else s.climb=0;
 const floor=land(s.x,s.z);s.agl=Math.max(0,s.y-floor);
 if(s.y<=floor+.025||s.ground){
   let apt,off;
   for(let a of airports){let [x,z]=coords(a,s.x,s.z);if(Math.abs(x)<=33&&Math.abs(z)<=a.run/2){apt=a;off=x;break}}
   if(!apt)return floor<.1?'Water landing':s.ground?'Runway excursion':'Terrain contact';
   if(!s.ground){
    if(!s.gear||s.gearTravel>.1)return 'Gear was up';
    if(s.climb< -6.5)return 'Hard impact';
    if(Math.abs(s.bank)>.24)return 'Wing strike';
    if(Math.abs(Math.sin(s.head-apt.heading*R))>.29)return 'Off heading';
    if(s.speed>p.vs/K*1.83)return 'Too fast';
    if(s.airTime>2)s.landing={apt,sink:Math.max(0,-s.climb),points:clamp(Math.round(100-Math.abs(s.climb)*7-Math.abs(off)*.79-Math.abs(s.bank)*85),1,100)};
    disengage(s);s.ground=true;s.throttle=0;s.bank=0;s.spring=clamp(-s.climb*.035,0,.2);s.pitchRate=s.rollRate=s.yawRate=0;s.trim=0
   }
   s.y=apt.h;s.climb=0;
   if(s.landing&&s.speed<1.7&&!s.arrived){s.arrived=true;return 'Landed'}
 }
 return ''
}
let padCam=false;
function control(){
 let pad;try{pad=navigator.getGamepads?.()?.find?.(a=>a?.connected)}catch{}
 const axisPad=i=>{let n=pad?.axes[i]||0;return Math.abs(n)<.12?0:n};
 if(pad?.buttons[0]?.pressed&&!padCam)cameraMode();padCam=!!pad?.buttons[0]?.pressed;
 return {power:axis('KeyW','KeyS')+(pad?.buttons[7]?.value||0)-(pad?.buttons[6]?.value||0),bank:clamp(axis('ArrowRight','ArrowLeft')+axis('KeyD','KeyA')+rollStick+axisPad(0),-1,1),pitch:clamp(axis('ArrowUp','ArrowDown')+pitchStick-axisPad(1),-1,1),rudder:axis('KeyE','KeyQ')+axisPad(2),brake:has('Space')||!!pad?.buttons[1]?.pressed}
}
function message(s,seconds=3){$('#alert').textContent=s;$('#alert').hidden=false;alertTime=seconds}
function cameraMode(){view=(view+1)%3;orbit=0;tilt=.25;zoom=1;message(['Chase','Cockpit','Wing view'][view],1.25)}
function gearSwitch(){if(st.ground)return message('Gear locked on runway');st.gear=!st.gear;message(st.gear?'Gear down':'Gear up',1.3)}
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
 if(u.power||u.brake)s.powerAuto=false;
 if(s.powerAuto){
  const demand=(dragForce(s,p)+9.81*Math.sin(s.path)+(s.cruise/K-v)*.38)/p.thrust;
  s.throttle=lag(s.throttle,clamp(demand,0,1),2.2,dt)
 }
}
function holdPath(s,p){
 const margin=s.speed*K/p.vs;
 const maxUp=clamp((margin-1.08)*.31,-.09,.13);
 return clamp((s.hold-s.y)*.34/Math.max(18,s.speed),-.135,maxUp)
}
function cockpitRoll(s,p,u,dt,rate,response,authority,fine){
 let command=u.bank*p.rollSpeed*rate*fine*clamp(authority,.35,1);
 if(s.nav)command=clamp((s.targetBank-s.bank)*1.75,-p.rollSpeed*.74,p.rollSpeed*.74);
 else if(!u.bank&&assist&&!p.aerobatic)command=clamp(-s.bank*1.18,-p.rollSpeed*.62,p.rollSpeed*.62);
 s.rollRate=lag(s.rollRate,command,(u.bank?5.8:assist?9:7.9)*response,dt);
 s.bank+=s.rollRate*dt;
 if(p.aerobatic)s.bank=wrap(s.bank);
 else if(Math.abs(s.bank)>p.limit){s.bank=Math.sign(s.bank)*p.limit;s.rollRate=0}
}
// Advanced longitudinal model. Pitch, flight path and angle of attack are separate.
// The wing's lift slope is calibrated to each aeroplane's speed and flap setting.
function advancedFlight(s,p,u,dt,vmin,rate,response,authority,fine){
 const v=Math.max(7,s.speed),q=(v/vmin)**2,g=9.81;
 const cos=Math.cos(s.bank),sn=Math.sin(s.bank);
 const incidence=R*(.75-.59*s.flapTravel);
 const slope=R*5.7*(1-.078*s.flapTravel)**-2;
 const alpha1=incidence+slope/Math.max(.42,q);
 const alpha=s.pitch-s.path;
 const bodyAlpha=alpha*cos;
 const norm=(bodyAlpha-incidence)/slope;
 const stallAlpha=R*(p.aerobatic?17:15);
 const clipped=clamp(norm,-.83,1.12),post=1-.72*smooth(stallAlpha,stallAlpha+.21,Math.abs(bodyAlpha));
 let lift=clamp(q*clipped*post,p.aerobatic?-4:-1.5,p.aerobatic?7.8:2.7+1.35*(1-p.weight));
 // Bank tilts lift out of the vertical. Back pressure adds load in the turn.
 if(Math.abs(cos)<.55)lift=mix(clamp(s.load,-1,1),lift,Math.abs(cos)/.55);
 let stall=s.speed<vmin*(s.stall?1.02:.935)||Math.abs(bodyAlpha)>stallAlpha*(s.stall?.84:1);
 if(stall&&!s.stall){disengage(s);s.pitchRate=Math.min(0,s.pitchRate)}
 s.stall=stall;
 let stick=u.pitch*fine;
 const r=p.pitchSpeed*rate*clamp(authority,.31,1);
 const allow=clamp((p.aerobatic?6.4:2.25)*g/v,.05,r);
 let demand=clamp(stick*r,-allow,allow)*cos;
 if(s.ap){
  const correction=holdPath(s,p)+incidence+slope/Math.max(.32,q*cos*cos)-s.pitch;
  demand=clamp(correction*1.58,-.24,.24)
 }else if(!stick&&s.pitchTrim!==null){
  demand=clamp((s.pitchTrim-s.pitch)*1.55,-.32,.32)
 }
 if(stall)demand=Math.min(demand,-clamp(.09+Math.max(0,alpha)*1.6,.09,.59));
 const damping=s.ap?6.8:stick?5.1:12;
 s.pitchRate=lag(s.pitchRate,demand,damping*response,dt);
 s.pitch+=dt*s.pitchRate;
 if(p.aerobatic&&Math.abs(s.pitch)>PI/2){
  s.pitch=Math.sign(s.pitch)*PI-s.pitch;s.path=Math.sign(s.pitch)*PI-s.path;
  s.bank=wrap(s.bank+PI);s.head+=PI;s.pitchRate*=-1;s.pitchTrim=null
 }else s.pitch=clamp(s.pitch,p.aerobatic?-PI/2:-1.29,p.aerobatic?PI/2:1.29);
 const slip=clamp(u.rudder,-1,1)*fine;
 const turn=lift*sn*g/v+slip*(.22-.102*p.weight)*authority;
 s.yawRate=lag(s.yawRate,turn,5,dt);
 s.head+=s.yawRate*dt;
 s.load=lag(s.load,lift,5,dt);
 const vertical=lift*cos-Math.cos(s.path)+.19*slip*sn;
 s.path=clamp(s.path+dt*vertical*g/v,-1.56,1.56);
 s.alpha=s.pitch-s.path;
 s.speed=Math.max(0,s.speed-dt*(Math.min(7,Math.max(0,s.load*s.load-1)*.21/Math.max(.6,q))+.48*slip*slip+(stall?1.25:0)));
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
 if(st.ground||st.stall||st.speed*K<P.vs*1.085||Math.abs(st.bank)>1.2){
  message('Climb clear, reduce bank and gain airspeed');return false
 }
 return true
}
function hold(){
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
 for(let [out,ft] of [[0,0],[0,9000],[3500,9000],[6900,9000],[10400,9000],[14300,9000],[17300,9000]]){
  let hold=locked?current:Math.max(current,ft/FT);
  if(ft&&out===0&&hold===current)continue;
  const trial={...s,outbound:out,hold};
  let time=0,reached=-1;
  for(;time<2100;time+=.08){
    let result=physics(trial,p,zero,.08);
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
function navigate(){
 if(st.nav){disengage(st);message('Autopilot disconnected');return}
 if(!readyForAP())return;
 const locked=st.ap,altitude=locked?st.hold:st.y;
 disengage(st);st.nav=st.ap=st.powerAuto=true;st.hold=altitude;
 st.cruise=clamp(Math.round(st.speed*K),Math.ceil(P.vs*1.42),Math.min(P.kt,255));
 planLeg(st,P,locked);
 message((st.caution?'Check terrain · ':st.outbound?'Departure climb · ':'NAV   ')+airports[st.dest].code+'   ·   '+Math.round(st.hold*FT)+' ft   ·   '+st.cruise+' kt')
}
function adjustAltitude(step){
 if(!st.ap){hold();if(!st.ap)return}
 st.hold=clamp(Math.round(st.hold*FT/100)*100+step,100,45000)/FT;
 if(st.nav)st.caution=st.hold<airports[st.dest].h+80;
 message('Selected altitude   '+Math.round(st.hold*FT)+' ft',1.25)
}
function selectModel(i){
 selection=(i+20)%20;save('plane',selection);P=fleet[selection];if(plane)scene.remove(plane);
 plane=model(selection);gear=plane.getObjectByName('gear');props=plane.children.filter(c=>c.name==='prop');scene.add(plane);
 const bits=P.name.split(' ');
 $('#name').innerHTML=bits[0]+(bits[1]?' <br><span class="nose">'+bits[1]+'</span>':'');
 $('#class').textContent=P.kind;$('#count').innerHTML=pad(selection+1)+' <i>/ 20</i>';
 $('#stats').innerHTML=[['Cruise',P.kt,'KT'],['Wingspan',P.B,'M'],['Stall',P.vs,'KT']].map(([l,v,u])=>'<div><div class="micro">'+l+'</div><strong>'+v+' <small>'+u+'</small></strong></div>').join('');
 orbit=0;tilt=.25;zoom=1
}
let followHead=0,followPitch=0,followFov=56,followState;
function showPlane(dt){
 const tall=W/H<.8,size=Math.max(P.B,P.L),s=flight?st:null;
 for(const fan of props)fan.rotation.z+=dt*(s?9+s.engine*39:5);
 gear.visible=!s||s.gearTravel<.99;gear.scale.y=s?(1-s.gearTravel)*(1-s.spring):1;
 for(let m of plane.children)if(m.userData.axis){
  let d=m.name==='flap'?(s?s.flapTravel:1)*.265*m.userData.s:s?clamp(-s.rollRate*.32,-.41,.41):0;
  m.quaternion.setFromAxisAngle(V(...m.userData.axis),d)
 }
 plane.visible=!flight||view!==1;
 cam.up.set(0,1,0);cam.aspect=W/H;
 if(!s){
  const a=airports[$('#base').selectedIndex]||airports[0],[x,z]=world(a,0,a.run*.5-154);
  plane.position.set(x,a.h+plane.userData.gearH+.53,z);
  plane.rotation.set(0,-a.heading*R,0,'YXZ');
  cam.fov=34;cam.near=Math.min(8,size*.29);
  let theta=-2.29+orbit+Math.sin(clock*.19)*.104-a.heading*R,el=clamp(tilt-.10,.014,1.38);
  let d=size*(tall?1.99/(W/H):Math.max(1.52,3.47/(W/H)))*zoom;
  const v=V(Math.sin(theta)*Math.cos(el),Math.sin(el),Math.cos(theta)*Math.cos(el)).multiplyScalar(d);
  cam.position.copy(plane.position).add(v);cam.lookAt(plane.position.clone().add(V(0,size*.036,0)));cam.setViewOffset(W,H,tall?0:-W*.181,tall?-H*.073:H*.008,W,H);
 }else{
  const compression=plane.userData.gearH*s.spring,rotation=s.ground?Math.sin(s.pitch)*P.L*.085:0;
  plane.position.set(s.x,s.y+plane.userData.gearH+.53-compression+rotation,s.z);
  plane.rotation.set(s.pitch,-s.head,-s.bank,'YXZ');
  if(followState!==s){followState=s;followHead=s.head;followPitch=s.pitch;followFov=56}
  followHead+=wrap(s.head-followHead)*(1-Math.exp(-dt*7));
  followPitch=lag(followPitch,s.pitch*.34+s.path*.48,4.7,dt);
  followFov=lag(followFov,56+7*smooth(0,1,s.speed/velocity(P)),3,dt);
  cam.clearViewOffset();cam.fov=view===0?followFov:view===1?72:68;cam.near=view===0?Math.min(5,size*.28):view===1?1:.24;
  if(view===0){
   let d=Math.max(11,size*1.46)*zoom*Math.max(1,1.28*H/W),el=clamp(tilt-.045-followPitch,-.85,1.42),a=orbit-followHead;
   cam.position.set(s.x+Math.sin(a)*Math.cos(el)*d,plane.position.y+Math.sin(el)*d,s.z+Math.cos(a)*Math.cos(el)*d);
   cam.position.y=Math.max(land(cam.position.x,cam.position.z)+1.65,cam.position.y);
   cam.lookAt(plane.position.clone().add(V(0,d*.112,0)));cam.rotateZ(-Math.sin(s.bank)*.105)
  }else{
   const local=v=>v.applyQuaternion(plane.quaternion).add(plane.position);
   cam.position.copy(local(view===1?V(0,.048*P.L,-.32*P.L):V(-.105*P.B,.09*P.L,-.17*P.L)));
   cam.up.set(0,1,0).applyQuaternion(plane.quaternion);
   cam.lookAt(local(view===1?V(0,-.011*P.L,-1.25*P.L):V(-P.B*.55,-.026*P.L,.13*P.L)));cam.rotateY(orbit);cam.rotateX(tilt-.25)
  }
 }
 let extent=size*1.6,b=sun.shadow.camera;
 if(b.right!==extent){Object.assign(b,{left:-extent,right:extent,top:extent,bottom:-extent,near:.2,far:550});b.updateProjectionMatrix()}
 sun.target.position.copy(plane.position);sun.position.copy(plane.position).addScaledVector(uni.dir.value,235);
 scenery(plane.position.x,plane.position.y,plane.position.z);
 cam.updateProjectionMatrix();sky.position.copy(cam.position);
}

let online=/^https?:$/.test(location.protocol)&&window.top===window.self,publicMode=online&&read('public','1')==='1',connection=null,self=0,retryAt=0,lastSent=0,roomFull=false;
const others=new Map(),idTag=id=>'FL'+pad(id,3);
function badge(){
 $('#mode').textContent=publicMode?(flight?(self?'Live · '+(1+others.size)+'/20':roomFull?'Full · solo':'Connecting'):'Public sky'):'Solo';$('#mode').classList.toggle('up',publicMode)
}
function drop(id){let a=others.get(id);if(a)scene.remove(a.model);others.delete(id)}
function disconnect(){
 let c=connection;connection=null;c?.close();self=0;for(const id of others.keys())drop(id);badge()
}
function connect(){
 if(!flight||blocked||connection||!publicMode||clock<retryAt)return;
 let c;try{c=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/airspace')}catch{retryAt=clock+8;return}
 connection=c;c.binaryType='arraybuffer';badge();
 c.onmessage=e=>{
   if(c!==connection)return;
   if(typeof e.data==='string'){
    let a=JSON.parse(e.data);if(a.id){self=a.id;roomFull=false;if(alertTime<=0)message('Connected to Alder Isles · '+idTag(self),2)}else if(a.left)drop(a.left);
   }else{
   let d=new DataView(e.data);
   for(let i=0;i+20<=d.byteLength;i+=20){
    let id=d.getUint8(i),kind=d.getUint8(i+1);if(id===self||!fleet[kind])continue;
    let other=others.get(id);
    if(!other||other.kind!==kind){
     drop(id);other={kind,model:model(kind),pos:V(),q:new T.Quaternion(),vel:V(),last:-100};for(let m of other.model.children)m.castShadow=false;scene.add(other.model);others.set(id,other)
    }
    let pos=V(d.getInt32(i+2,true)/10,d.getUint16(i+10,true)/4+other.model.userData.gearH+.53,d.getInt32(i+6,true)/10);
    other.q.setFromEuler(new T.Euler(d.getInt16(i+14,true)/10000,-d.getInt16(i+12,true)/10000,-d.getInt16(i+16,true)/10000,'YXZ'));
    if(clock-other.last>2||pos.distanceTo(other.pos)>850){other.model.position.copy(pos);other.model.quaternion.copy(other.q);other.vel.set(0,0,0)}
    else other.vel.subVectors(pos,other.pos).multiplyScalar(1/Math.max(.075,clock-other.last)).clampLength(0,650);
    other.last=clock;other.pos.copy(pos);other.model.getObjectByName('gear').visible=!!d.getUint8(i+18)
   }}
   badge()
 };
 c.onclose=e=>{if(c!==connection)return;roomFull=e.code===4001;disconnect();retryAt=clock+(roomFull?25:4)};
 c.onerror=()=>c.close()
}
function transmit(dt){
 connect();
 if(connection?.readyState===1&&self&&clock-lastSent>=.098&&connection.bufferedAmount<4000){
  lastSent=clock;let b=new ArrayBuffer(20),d=new DataView(b);d.setUint8(1,selection);
  d.setInt32(2,Math.round(st.x*10),true);d.setInt32(6,Math.round(st.z*10),true);d.setUint16(10,Math.round(st.y*4),true);
  for(let [i,v] of [st.head,st.pitch,st.bank].entries())d.setInt16(12+i*2,Math.round(v*10000),true);
  d.setUint8(18,st.gear?1:0);d.setUint8(19,st.ground?1:0);connection.send(b)
 }
 for(let [id,o] of others){
  if(clock-o.last>4){drop(id);continue}
  o.model.position.lerp(o.pos.clone().addScaledVector(o.vel,Math.min(.9,clock-o.last)),1-Math.exp(-dt*10));
  o.model.quaternion.slerp(o.q,1-Math.exp(-dt*12));o.model.visible=o.model.position.distanceTo(plane.position)>P.L*.72;
  for(let part of o.model.children)if(part.name==='prop')part.rotation.z+=dt*25;
 }
}
let sound=false,audio,gain,osc,wind;
function audioToggle(){
 if(!audio){
  audio=new AudioContext();gain=audio.createGain();gain.gain.value=0;gain.connect(audio.destination);
  let f=audio.createBiquadFilter();f.type='lowpass';f.frequency.value=500;f.connect(gain);
  osc=[1,1.014,2.02,3.05].map((m,i)=>{let o=audio.createOscillator();o.type=i<2?'triangle':'sine';o.connect(f);o.start();return o});
  let b=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  let src=audio.createBufferSource();src.buffer=b;src.loop=true;wind=audio.createGain();wind.gain.value=0;wind.connect(gain);let air=audio.createBiquadFilter();air.type='lowpass';air.frequency.value=1450;src.connect(air);air.connect(wind);src.start()
 }
 audio.resume();sound=!sound;$('#sound').textContent=sound?'Sound on':'Sound off';if(flight)message($('#sound').textContent,1)
}
function soundUpdate(){
 if(!audio)return;
 let t=audio.currentTime;gain.gain.setTargetAtTime(sound&&flight&&!blocked?(view===1?.016:.033):0,t,.14);
 if(!sound||!flight)return;
 osc.forEach((o,i)=>o.frequency.setTargetAtTime((P.jet?56:31)*(1+st.engine*1.58)*(P.jet?[1,1.012,2.02,5.08]:[1,1.008,2,3.005])[i],t,.16));
 wind.gain.setTargetAtTime(.26+st.speed/66+st.engine*.49+(st.ground?Math.min(1,st.speed/35):0),t,.18)
}
const mint='#78f5d1',orange='#ff7444',white='#f6fcff',glass='rgba(4,20,36,.75)';
function panel(x,y,w,h,fill=glass,rad=7){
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
  const x=264+i*70,y=-122,t=i?s.throttle:s.engine;
  for(let c of [false,true]){ctx.beginPath();ctx.arc(x,y,23,PI*.76,PI*(.76+1.48*(c?t:1)));ctx.strokeStyle=c?mint:'#355060';ctx.lineWidth=4;ctx.stroke()}
  text(Math.round(t*100),x,y,18,white,'center','Barlow');text(i?'POWER':'OUTPUT',x,y+23,9,ice)
 }
 for(let [i,title,value] of [[0,'GEAR',s.gearTravel>.01&&s.gearTravel<.99?'MOVING':s.gear?'DOWN':'UP'],[1,'FLAPS',['UP','T/O','FULL'][s.flap]],[2,'LOAD',s.load.toFixed(1)+' G']]){
  text(title,233,-75+i*24,10,ice,'left');text(value,366,-75+i*24,11,mint,'right')
 }
 ctx.restore()
}
function drawHUD(){
 const s=st;ctx.clearRect(0,0,W,H);const thin=W<790,short=H<510,wx=W/2,hy=H/2;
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
   for(let [x,str] of [[W*.025+39,'PWR  '+Math.round(s.throttle*100)+'%'],[W*.975-39,Math.round(s.climb*196.85)+' FPM']]){
    panel(x-36,hy+94,72,23);text(str,x,hy+105,10,mint)
   }
   panel(W*.025+3,hy+121,72,4,glass,2);panel(W*.025+3,hy+121,72*s.throttle,4,orange,2)
  }else{
   let y=H*.376;
   for(let [x,n,u,v] of [[45,s.speed*K,'KT',Math.round(s.throttle*100)+'% PWR'],[W-45,s.y*FT,'FT',Math.round(s.climb*197)+' FPM']]){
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
 const status=publicMode?(self?idTag(self)+'  /  '+(others.size+1)+' ONLINE':roomFull?'FULL · SOLO':'RECONNECTING'):'SOLO';
 panel(W*.025,by,thin?104:176,short?31:40);text(status,W*.025+(thin?52:88),by+(short?15:20),thin?9:12,mint);
 const y=H-(short?26:43),bits=[s.gearTravel>.015&&s.gearTravel<.985?'GEAR …':s.gear?'GEAR ↓':'GEAR ↑','FLAP '+s.flap,s.nav?'NAV':s.ap?'ALT HOLD':s.brake?'BRAKE':s.ground?'GROUND':s.trim>0&&assist?'CLIMB':assist?'ASSIST':'MANUAL'];
 if(view!==1&&(!touchMode||W>720)){panel(wx-115,y-13,230,29);text(bits.join('    /    '),wx,y+1,11)}
 if(large&&!touchMode&&view!==1){
 panel(W*.025,H-82,185,60);text(a.code+'    '+a.name,W*.025+14,H-64,13,white,'left');
 text((dist/1852).toFixed(1)+' NM   /   '+pad(Math.round((s.head/R+course/R+360)%360)%360,3)+'°   /   RWY '+pad(a.heading/10||36),W*.025+14,H-41,11,mint,'left');
 panel(W*.975-140,H-82,140,60);text('RADIO ALT',W*.975-70,H-64,10,ice);text(Math.round(s.agl*FT)+' ft',W*.975-70,H-42,20,white,'center','Barlow')
 }
 const rotate=s.speed*K>=P.vr;
 let warning=s.stall?'STALL  ·  LOWER NOSE + ADD POWER':!s.ground&&!s.gear&&s.agl<70&&s.climb<-1?'LOW ALTITUDE  ·  GEAR UP':s.agl<130&&s.climb<-9?'PULL UP':Math.max(Math.abs(s.x),Math.abs(s.z))>24000?'MAP EDGE  ·  TURN BACK':'';
 let tip=s.landing&&s.ground?(touchMode?'Hold brake to stop':'Hold SPACE to stop'):s.ground?rotate?(touchMode?'Rotate   /   Push the stick up':'Rotate   /   Hold ↑ to lift off'):(s.throttle<.98?(touchMode?'Hold +':'Hold W')+' for power':'Full power')+'    ·    '+(touchMode?'Stick up':'↑')+' at '+P.vr+' kt':s.airTime<12&&s.climb>0&&s.agl>12&&s.gear&&s.flap===1?(touchMode?'Raise gear and retract flaps':'G   Gear up      F twice   Flaps up'):'';
 if(s.nav){
   tip=s.caution?'Check terrain   /   N to take control':s.orbiting?'Orbiting '+a.code+'   /   N to take control':'';
   if(!warning&&land(s.x+Math.sin(s.head)*s.speed*6,s.z-Math.cos(s.head)*s.speed*6)>s.y+s.climb*6-50)warning='TERRAIN   /   TAKE CONTROL'
 }
 if(!tip&&s.trim>0&&assist&&!touchMode&&s.airTime>5&&s.airTime<14)tip='Climb assist    /    Tap ↓ to level off';
 if(!s.nav&&!warning&&!tip&&s.gear&&!s.ground&&dist<8000){
  let [loc,dz]=coords(a,s.x,s.z),range=Math.abs(dz)-a.run/2+230,err=s.y-a.h-range*.052;
  if(range>0&&Math.abs(loc)<range*.25&&Math.cos(s.head-a.heading*R)*Math.sign(dz)>.85){
   tip=a.code+'   /   '+(Math.abs(loc)<10?'Centred':loc*dz>0?'Fly left':'Fly right')+'   /   '+(Math.abs(err)<7?'On slope':Math.abs(Math.round(err*FT))+' ft '+(err>0?'high':'low'))+'   /   '+P.reference+' kt'
  }
 }
 if(warning||tip&&alertTime<=0){
  let y=Math.max((s.ap||!assist)?(short?108:143):0,H*(short?.239:.188)),c=warning?'#ac301c':rotate&&s.ground&&!s.landing?'#00674e':'#071927e8',w=Math.min(W-12,306);
  panel(wx-w/2,y-17,w,34,c);text(warning||tip,wx,y,Math.min(13,W/28),white);
  if(s.ground&&!s.landing)panel(wx-w/2,y+14,w*clamp(s.speed*K/P.vr,0,1),3,mint,1)
 }
 function marker(pos,title,color){
  const v=pos.clone().project(cam);
  if(v.z>1||v.z<0||Math.abs(v.x)>.86||Math.abs(v.y)>.69)return;
  let x=(1+v.x)*wx,y=(1-v.y)*hy;
  if(Math.abs(x-wx)<50&&Math.abs(y-hy)<44)y=hy-55;
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,5,0,TAU);ctx.stroke();panel(x-42,y-27,84,18,glass,4);text(title,x,y-18,9,color)
 }
 if(!s.ground&&dist>1700&&view!==2&&Math.abs(course)>.1)marker(V(a.x,a.h+86,a.z),a.code+' · '+(dist/1852).toFixed(1)+' NM','#ffdd99');
 for(const [id,o] of others)if(o.model.visible)marker(o.model.position,idTag(id)+' · '+Math.round(o.model.position.y*FT)+' ft',mint);
}

function pop(title,content,mode){
 if(finished)return;
 $('#modal').hidden=false;$('#content').innerHTML=content;$('#title').textContent=title;$('.panel').scrollTop=0;popup=mode;keys.clear();rollStick=pitchStick=0;
 if(flight){blocked=true;disconnect()}
}
function closePop(){
 popup='';$('#modal').hidden=true;blocked=false;keys.clear();rollStick=pitchStick=0;retryAt=0
}
function toggleAssist(){
 assist=!assist;save('controls3',assist?'1':'0');$('#handling').selectedIndex=assist?0:1;
 if(st){disengage(st);st.pitchRate=0;st.rollRate=0}
 if(!flight)return;
 if(popup==='pause')overlayMenu();else message(assist?'Beginner · flight assist on':'Advanced · T captures pitch trim')
}
function overlayMenu(){
 pop('Flight paused','<p>'+P.name+' · '+(st.distance/1852).toFixed(1)+' nautical miles flown. '+(publicMode?'Pausing leaves the public sky. Resume to reconnect.':'')+'</p><div class="row"><button class="launch" id="resume">Resume</button><button class="tool" id="restart">Restart</button><button class="tool" id="leave">Hangar</button><button class="tool" id="assist">Handling · '+(assist?'Beginner':'Advanced')+'</button><button class="tool" id="fine">Sensitivity · '+(shortThrow?'Low':'Normal')+'</button><button class="tool" id="toggleSound">Sound '+(sound?'on':'off')+'</button></div>','pause');
 $('#resume').onclick=closePop;$('#restart').onclick=startFlight;$('#leave').onclick=home;
 $('#assist').onclick=toggleAssist;$('#fine').onclick=()=>{shortThrow=!shortThrow;save('fine',shortThrow?'1':'0');overlayMenu()};
 $('#toggleSound').onclick=()=>{audioToggle();overlayMenu()}
}
function help(){
 let a=[['Throttle up / down','W / S'],['Pitch up / down','↑ / ↓'],['Bank left / right','A / D or ← →'],['Rudder / taxi','Q / E'],['Brake / airbrake','Space'],['Gear / flaps','G / F'],['Fine control','Hold Shift'],['Beginner / Advanced','L'],['Set / clear pitch trim','T / Shift + T'],['Altitude hold','H'],['Select altitude ±100 ft','[ / ]'],['Navigation autopilot','N'],['Autopilot panel','J'],['Change view','C'],['Look / zoom','Drag / scroll'],['Navigation map','M'],['Sound','V'],['Toggle touch controls','Y'],['Pause / resume','Esc / P']];
 pop('Pilot notes','<p><strong>Handling · '+(assist?'Beginner':'Advanced')+'</strong>   /   Change in the hangar or press L in flight.</p><p><strong>Advanced</strong> keeps your pitch when you release the elevator. Hold Shift for fine corrections. T memorises your current pitch. Release the arrow keys and the aircraft returns to that angle. Shift + T clears trim. Airspeed, load and flaps affect the flight path. A stall can drop the nose.</p><p><strong>H</strong> holds altitude while you steer. <strong>M</strong> selects a destination and <strong>N</strong> engages navigation with altitude and speed control. It may climb before turning and will orbit on arrival. Check terrain and land manually. <strong>J</strong> opens the autopilot panel.</p><p>For '+P.name+', use full throttle and pitch up gently at '+P.vr+' kt. Raise the gear and retract flaps once climbing. In Beginner, release ↑ after rotation for a gentle initial climb. Tap ↓ to cancel the climb. Outside take-off and approach, letting go eases the nose towards level flight. '+(P.aerobatic?'This plane can roll through 360°. Centre the wings yourself.':'Maximum bank is '+Math.round(P.limit/R)+'°.')+' Hold Shift for smaller corrections.</p><div id="guide">'+a.map(([k,v])=>'<div>'+k+'<kbd>'+v+'</kbd></div>').join('')+'</div><p>On approach, lower gear, use two stages of flaps and aim for '+P.reference+' kt. Tap pitch down to descend. Touch down wings level, below 1,280 ft/min, then brake to a stop. Land on any marked runway. Other aircraft and scenery objects are non-solid.</p><p>Touch controls use the left stick for bank and pitch. Drag up to climb. Tap + or − to adjust power. On a gamepad use the left stick, triggers, A for view and B for brakes.</p><p>'+(online?'Public sky joins one room with up to 20 pilots. Opening a menu while flying pauses your flight and frees your slot.':'Offline mode. Open the hosted game in its own tab for the shared sky.')+'</p>','help')
}
function hangar(){
 let cards=fleet.map(p=>{
 let b=clamp((p.B/p.L)*30,19,57),c='#'+p.paint.toString(16).padStart(6,'0'),s=p.jet?20:6;
 return '<button data-id="'+p.id+'" class="'+(selection===p.id?'on':'')+'"><b>'+pad(p.id+1)+'</b><svg viewBox="-65 -43 130 86" fill="#dbe8f1"><g transform="rotate(30)"><path d="M-3 -14 L-'+b+' '+(s-14)+' v6 L-4 7 L-4 25 L-14 32 v4 h28 v-4 L4 25 V7 L'+b+' '+(s-8)+' v-6 L3 -14Z"/><rect x="-5" y="-38" width="10" height="73" rx="5"/><path fill="'+c+'" d="M-5 -21v-5q5-5 10 0v5q-5-3-10 0M-5 23H5L2 39H-2Z"/>'+Array.from({length:p.n},(_,i)=>'<rect fill="'+c+'" x="'+((i-(p.n-1)/2)*13-2.5)+'" y="'+(p.n===1?-39:-12)+'" width="5" height="10" rx="2"/>').join('')+'</g></svg>'+p.name+'<small>'+p.kind+' · '+p.kt+' kt</small></button>'
 }).join('');
 pop('Aircraft hangar','<div id="fleet">'+cards+'</div>','hangar');$$('[data-id]').forEach(b=>b.onclick=()=>{selectModel(+b.dataset.id);closePop()})
}
function autopilotPanel(){
 const s=st;
 const tile=(id,label,sub,on)=>'<button class="tool '+(on?'active':'')+'" id="'+id+'">'+label+'<small>'+sub+'</small></button>';
 const current=airports[s.dest],alt=s.ap?s.hold:s.y;
 pop('Autopilot','<p>'+P.name+'   /   '+(assist?'Beginner':'Advanced')+'   /   '+Math.round(s.y*FT)+' ft MSL</p><div id="systems">'+
 tile('altBtn','H · Altitude hold',s.ap?'Disconnect and fly manually':'Hold altitude while steering',s.ap)+
 tile('navBtn','N · '+(s.nav?'Disconnect':'Fly to')+' '+current.code,current.name+' · '+(s.orbiting?'Orbit':s.nav?'En route':'Navigation'),s.nav)+
 tile('trimBtn',s.pitchTrim===null?'T · Set pitch trim':'Clear trim '+signedAngle(s.pitchTrim),assist?'Switch to Advanced first':'Pitch now '+signedAngle(s.pitch),s.pitchTrim!==null)+
 tile('routeBtn','M · Destination','Choose one of nine airfields',false)+'</div><div class="altbug"><button class="tool" id="subK">−1k</button><button class="tool" id="subH">−100</button><strong>'+Math.round(alt*FT)+' ft</strong><button class="tool" id="addH">+100</button><button class="tool" id="addK">+1k</button></div><p>'+ (s.ground?'Available after take-off. Select a destination before you depart.':s.caution&&s.nav?'Terrain ahead. Check altitude and take over if needed.':'Adjusting altitude engages hold. Press N for automatic routing and cruise power. W or S returns power to you. Steering overrides navigation. Pitch cancels altitude hold.')+'</p><div class="row"><button id="continue" class="launch">Resume</button><button id="switchMode" class="tool">Switch to '+(assist?'Advanced':'Beginner')+'</button></div>','autopilot');
 const run=fn=>()=>{closePop();fn()};
 $('#altBtn').onclick=run(hold);$('#navBtn').onclick=run(navigate);$('#trimBtn').onclick=run(()=>setTrim(s.pitchTrim!==null));
 $('#routeBtn').onclick=chart;$('#switchMode').onclick=()=>{toggleAssist();autopilotPanel()};$('#continue').onclick=closePop;
 for(let [id,n] of [['subK',-1000],['subH',-100],['addH',100],['addK',1000]])$('#'+id).onclick=()=>{if(!readyForAP()){closePop();return}adjustAltitude(n);autopilotPanel()}
}
function chart(){
 pop('Navigation','<p>Select an airfield, then press <b>N</b> in flight for autopilot. Orange marks your route. White marks your aircraft.</p><canvas id="chart" width="810" height="570"></canvas><div id="destinations">'+airports.map((a,i)=>'<button class="tool '+(st.dest===i?'active':'')+'" data-dest="'+i+'"><b>'+a.code+'</b><span>'+a.name+'<small>'+(Math.hypot(a.x-st.x,a.z-st.z)/1852).toFixed(1)+' NM   ·   RWY '+pad(a.heading/10||36)+'</small></span></button>').join('')+'</div>','chart');
 const c=$('#chart').getContext('2d'),X=x=>405+x*.0106,Y=z=>285+z*.0106;c.fillStyle='#062037';c.fillRect(0,0,810,570);
 for(let j=-130;j<130;j++)for(let k=-130;k<130;k++){let h=land(j*200,k*200);if(h>0){c.fillStyle=h>1300?'#bcc9bb':h>700?'#638673':h>150?'#3a765f':'#227266';c.fillRect(X(j*200),Y(k*200),2.4,2.4)}}
 for(let i=-5;i<=5;i++){c.fillStyle='#ffffff1e';c.fillRect(X(i*5000),0,1,570);c.fillRect(0,Y(i*5000),810,1)}
 c.lineWidth=2;c.font='bold 18px Arial';c.fillStyle='#fff';c.fillText('↑ N',25,34);
 let target=airports[st.dest];c.setLineDash([5,6]);c.strokeStyle='#ffa367';c.beginPath();c.moveTo(X(st.x),Y(st.z));if(st.nav&&st.outbound)c.lineTo(X(st.x+Math.sin(st.exitCourse)*st.outbound),Y(st.z-Math.cos(st.exitCourse)*st.outbound));c.lineTo(X(target.x),Y(target.z));c.stroke();c.setLineDash([]);
 for(let a of airports){c.save();c.translate(X(a.x),Y(a.z));c.fillStyle=a===target?'#ff9d56':'#d8f2ff';c.fillText(a.code,11,-11);c.rotate(a.heading*R);c.fillRect(-2,-15,4,30);c.restore()}
 function mark(x,z,h,color){c.save();c.translate(X(x),Y(z));c.rotate(h);c.fillStyle=color;c.beginPath();c.moveTo(0,-12);c.lineTo(8,9);c.lineTo(0,5);c.lineTo(-8,9);c.fill();c.restore()}
 for(let obj of mapPilots)mark(...obj,mint);mark(st.x,st.z,st.head,white);
 $$('[data-dest]').forEach(b=>b.onclick=()=>{st.dest=+b.dataset.dest;if(st.nav)planLeg(st,P);closePop();message(airports[st.dest].name+(st.nav?' · NAV updated':' · N for autopilot'))})
}
let mapPilots=[];
function openChart(){mapPilots=[...others.values()].map(o=>[o.pos.x,o.pos.z,-o.model.rotation.y]);chart()}
function startFlight(){
 closePop();disconnect();finished=false;$('#result').hidden=true;
 let a=airports[$('#base').selectedIndex],i=$('#start').selectedIndex;
 st=spawn(P,a,i);st.agl=st.y-land(st.x,st.z);view=0;orbit=0;tilt=.25;zoom=1;
 flight=true;if(hasTouch&&window.matchMedia?.('(any-pointer: fine)').matches&&!window.matchMedia?.('(pointer: coarse)').matches)touchMode=false;$('#home').hidden=true;hud.hidden=false;$('#hudbar').hidden=false;$('#touch').hidden=!touchMode;badge();
 if(i!==1)message(i===2?'On glide path · aim for '+P.reference+' kt':touchMode?'Left stick to fly · + and − for power':'Arrows to fly · W / S power · C view · M map',4)
}
function home(){
 flight=finished=false;closePop();disconnect();$('#home').hidden=false;hud.hidden=$('#hudbar').hidden=$('#result').hidden=$('#alert').hidden=$('#touch').hidden=true;
 orbit=0;tilt=.25;zoom=1;badge()
}
function finish(reason){
 finished=blocked=true;disconnect();$('#alert').hidden=true;$('#result').hidden=false;
 const good=reason==='Landed',l=st.landing;
 if(good){logged++;best=Math.max(best,l.points);save('best',best);save('landings',logged)}
 $('#tag').textContent=good?l.apt.name+' · Landing report':'Flight ended';
 $('#outcome').textContent=good?l.points+' / 100':reason;
 $('#report').textContent=good?'Touchdown at '+Math.round(l.sink*196.85)+' ft/min. '+logged+' landings · best '+best+'/100.':'You flew '+(st.distance/1852).toFixed(1)+' NM. '+(reason==='Terrain contact'?'Watch your radio altitude and climb early over the mountains.':reason==='Runway excursion'?'Stay on the centreline. Use the brake after touchdown.':'Aim for the centreline at approximately '+P.reference+' knots with gear down and wings level.')
}
function bind(id,fn){$('#'+id).onclick=fn}
$('#base').innerHTML=airports.map(a=>'<option>'+a.name+' · '+a.code+'</option>').join('');
$('#handling').selectedIndex=assist?0:1;
$('#handling').onchange=()=>{if(($('#handling').selectedIndex===0)!==assist)toggleAssist()};
$('#light').onchange=()=>timeOfDay($('#light').selectedIndex===1);
$('.prev').onclick=()=>selectModel(selection-1);$('.next').onclick=()=>selectModel(selection+1);
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&hasTouch){touchMode=true;if(flight&&!blocked)$('#touch').hidden=false}});
bind('pilot',autopilotPanel);bind('choose',hangar);bind('help',help);bind('quick',help);bind('fly',startFlight);bind('cam',cameraMode);bind('map',openChart);bind('pause',overlayMenu);bind('sound',audioToggle);bind('gear',gearSwitch);bind('auto',hold);bind('flap',flapSwitch);bind('return',home);bind('retry',startFlight);bind('close',closePop);
bind('mode',()=>{if(!online)return message('Solo file · open the hosted game in a separate tab for multiplayer.');publicMode=!publicMode;save('public',publicMode?'1':'0');badge();message(publicMode?'Fly now to join the public sky · 20 seats':'Private solo flight',2.5)});
$('#modal').onclick=e=>{if(e.target===$('#modal'))closePop()};
window.addEventListener('keydown',e=>{
 let k=e.code;
 if(flight&&!blocked&&!e.repeat&&k==='KeyY'){touchMode=!touchMode;$('#touch').hidden=!touchMode;return}
 if(flight&&touchMode&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){touchMode=false;$('#touch').hidden=true;rollStick=pitchStick=0}
 if(e.target.tagName==='SELECT'&&!flight)return;
 if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Space'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(popup){if(k==='Escape'||k==='KeyP'||k==='KeyM'&&popup==='chart'||k==='KeyJ'&&popup==='autopilot')closePop();return}
 if(finished){if(k==='Enter')startFlight();if(k==='Escape')home();return}
 if(!flight){
 if(k==='ArrowRight'||k==='ArrowLeft')selectModel(selection+(k==='ArrowRight'?1:-1));
 if(k==='Enter'&&e.target.tagName!=='BUTTON')startFlight();return}
 keys.add(k);
 const cmd={KeyT:()=>setTrim(e.shiftKey),KeyN:navigate,KeyJ:autopilotPanel,BracketLeft:()=>adjustAltitude(e.shiftKey?-1000:-100),BracketRight:()=>adjustAltitude(e.shiftKey?1000:100),KeyL:toggleAssist,KeyC:cameraMode,KeyG:gearSwitch,KeyF:flapSwitch,KeyH:hold,KeyV:audioToggle,KeyM:openChart,KeyP:overlayMenu,Escape:overlayMenu};
 cmd[k]?.()
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();rollStick=pitchStick=0;drag=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&flight&&!blocked)overlayMenu()});
window.addEventListener('pagehide',disconnect);
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,orbit,tilt]};
canvas.onpointermove=e=>{if(!drag)return;orbit=drag[2]-(e.clientX-drag[0])*.007;tilt=clamp(drag[3]+(e.clientY-drag[1])*.005,-.6,1.34)};
canvas.onpointerup=canvas.onpointercancel=()=>{drag=null};
canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.0009),flight?.67:.79,flight?4:1.4)};
for(let [id,k] of [['inc','KeyW'],['dec','KeyS'],['brake','Space']]){
 let el=$('#'+id);el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(k)};el.onlostpointercapture=()=>keys.delete(k)
}
let stick=$('#stick');
function moveStick(e){if(!stick.hasPointerCapture(e.pointerId))return;let r=stick.getBoundingClientRect(),k=r.width*.35;
 rollStick=clamp((e.clientX-r.left-r.width/2)/k,-1,1);pitchStick=clamp(-(e.clientY-r.top-r.height/2)/k,-1,1);
 $('#knob').style.transform='translate('+rollStick*k+'px,'+(-pitchStick*k)+'px)'
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);moveStick(e)};stick.onpointermove=moveStick;stick.onlostpointercapture=()=>{rollStick=pitchStick=0;$('#knob').style.transform=''};
let last=0,frameSeconds=0,frames=0;
function optimise(dt){
 if(dt<=0||blocked||document.hidden)return;
 frameSeconds+=dt;frames++;
 if(frameSeconds<4)return;
 let fps=frames/frameSeconds;
 let next=fps<29?Math.max(.63,resolution-.14):fps>54?Math.min(1,resolution+.08):resolution;
 if(Math.abs(next-resolution)>.01){resolution=next;renderer.setPixelRatio(scale*resolution)}
 frameSeconds=frames=0
}
function loop(ms){
 let dt=last?clamp((ms-last)/1000,0,.1):0;last=ms;clock+=dt;uni.clock.value=clock;
 optimise(dt);if(alertTime>0&&(alertTime-=dt)<=0)$('#alert').hidden=true;
 if(!blocked){
  if(flight){
   const n=Math.max(1,Math.ceil(dt*90)),input=control();
   for(let j=0;j<n;j++){let r=physics(st,P,input,dt/n);if(r){finish(r);break}}
   if(!blocked)transmit(dt);
   if(st.turned){message('Edge of the isles · returning inland');st.turned=false}
  }
  for(let fan of rotors)fan.rotation.z+=dt*.72;
  showPlane(dt);renderer.render(scene,cam);if(flight)drawHUD()
 }
 soundUpdate();requestAnimationFrame(loop)
}
$('#start').selectedIndex=1;
selectModel(selection);timeOfDay(false);badge();requestAnimationFrame(loop)

}
