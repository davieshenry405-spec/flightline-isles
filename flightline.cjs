// FLIGHTLINE • Alder Isles | standalone game builder + 20-seat WebSocket host
// On Node 22 or newer run: node flightline.cjs build
// Then run: node flightline.cjs
// The build installs the listed npm dependencies and generates Flightline.html.
'use strict';
const manifest={
  "name": "flightline-isles",
  "version": "1.0.0",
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

function page(){return String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>Flightline • Alder Isles</title>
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
<label><span class="micro">Start</span><select id="start" aria-label="Start"><option>In flight</option><option>On runway</option><option>Final approach</option></select></label>
<label><span class="micro">Light</span><select id="light" aria-label="Light"><option>Daylight</option><option>Golden hour</option></select></label>
<button id="fly" class="launch">Fly now <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M0 12H30M20 2L30 12 20 22"/></svg></button>
</div></div>
<div id="hudbar" hidden><button id="cam" class="tool">View</button><button class="tool" id="map">Map</button><button class="tool" id="quick">?</button><button class="tool" id="pause">Ⅱ</button></div>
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
const satin=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x313a47,shininess:38}),matte=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),glow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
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
const planes=new Map();
function model(id){
 if(planes.has(id))return planes.get(id).clone();
 const p=fleet[id],{L,B,n,paint:A,trim:D,type:t,jet}=p,l=L/2,b=B/2,delta=t==='delta',rear=t==='rear',heavy=t==='heavy',high=t==='high',sport=t==='sport',bi=t==='bi',single=n===1,small=L<13,rad=L*(delta?.034:heavy?.063:small?.088:.059),r=rad;
 const W=0xf9f9f4,N=0x132c43,G=0x365e75,S=0xc7d3dd,M=0x87959e,K=0x131924,skin=sport||bi?A:W;
 const group=new T.Group(),body=new Batch(),wheels=new Batch(),lights=new Batch(),fans=[];
 const nose=single?-.88:-1;
 const sections=delta?[[-1,.015,-.28],[-.66,.7,-.08],[-.52,1,0],[.46,1,0],[.996,.08,.15]]:
 single?[[-.88,.68,-.08],[-.77,.83,-.06],[-.44,.96,-.02],[-.31,1.05,.08],[.04,1.02,.08],[.36,.74,.02],[.90,.21,.13],[1,.055,.22]]:
 [[-1,.025,-.24],[-.98,.36,-.24],[-.94,.62,-.18],[-.88,.84,-.12],[-.81,.965,0],[-.70,1,0],[.48,1,0],[.62,.96,.06],[.77,.69,.20],[.96,.19,.4],[1,.02,.45]];
 const at=(s,i)=>{let a=i*TAU/40;return [r*s[1]*Math.cos(a),r*(s[1]*Math.sin(a)+s[2]),l*s[0]]};
 for(let j=1;j<sections.length;j++)for(let i=0;i<40;i++){
 let y=Math.sin((i+.5)*TAU/40),c=y<-.5?D:y<-.28?A:y<-.15?W:y<0?D:skin;
 body.quad(c,at(sections[j-1],i),at(sections[j-1],i+1),at(sections[j],i+1),at(sections[j],i))
 }
 if(single){
 body.orb(N,0,r*.63,-.14*l,r*.91,r*.85,l*.335);
 body.orb(G,0,r*.71,-.18*l,r*.875,r*.8,l*.24);
 for(let z of [-.33,-.12,.05])body.orb(D,0,.84*r,z*l,r*.925,(z===-.12?.69:.58)*r,.024*l);
 body.tube(A,0,-.07*r,-.845*l,.72*r,.09*l,.72*r,PI/2);
 }else{
 const z=delta?-.63:-.845;
 body.orb(N,0,.35*r,z*l,.825*r,.385*r,.097*l);
 body.orb(G,0,.38*r,(z-.009)*l,.8*r,.32*r,.095*l);
 body.box(S,0,.36*r,(z-.103)*l,.06*r,.47*r,.11*r,-.45)
 }
 const point=(sg,u,ch,ht,base)=>[sg*u,ht,base+ch];
 function foil(s,y,start,span,root,tip,sweep,rise,col,winglet=false){
 let edges=[[0,0],[.075,.086],[.26,.126],[.68,.07],[1,0],[.4,-.028],[.08,-.025],[0,0]];
 for(let [a,b0] of [[0,.41],[.41,.84],[.84,.94],[.94,1]]){
 function pt(u,k){let [x,h]=edges[k],ch=mix(root,tip,u);return point(s,u*span,ch*x,y+rise*(.58*u+.42*u*u)+h*ch,start+sweep*u)}
 for(let j=0;j<7;j++)body.quad(a>=.94?A:a>=.84?D:j===0?M:j===3?S:col,pt(a,j),pt(b0,j),pt(b0,j+1),pt(a,j+1));
 if(b0===1){for(let i=1;i<6;i++)body.quad(A,pt(1,0),pt(1,i),pt(1,i+1),pt(1,0))}
 }
 if(winglet){
 const z=start+sweep;body.quad(A,[s*span,y+rise,z],[s*span*1.04,y+rise+span*.115,z+tip*.72],[s*span*1.04,y+rise+span*.115,z+tip*1.01],[s*span,y+rise,z+tip])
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
     if(!small&&(k===1||k===count-2)){body.box(S,s*r*.983,0,z,.055*r,1.03*r,.42*r);continue}
     body.orb(N,s*r*.977,r*.207,z,r*.05,r*(small?.29:.132),Math.min(.21*r,.22*L/count));
     if(id===18)body.orb(N,s*r*.874,r*.51,z,.055*r,.085*r,.081*r)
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
    body.tube(jet?A:W,s*u,yy,zz,rr,rr*2.6,rr,PI/2);
    body.tube(M,s*u,yy,zz-1.3*rr,rr*1.01,rr*.14,rr*1.01,PI/2);
    body.tube(K,s*u,yy,zz-1.39*rr,rr*.87,rr*.05,rr*.87,PI/2);
    body.tube(D,s*u,yy,zz+1.56*rr,rr*.76,rr*.62,rr*.76,PI/2);
    body.tube(K,s*u,yy,zz+1.91*rr,rr*.59,rr*.14,rr*.59,PI/2);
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
 if(single)fans.push([0,-r*.07,-l*.91,b*.20]);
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
 wheels.tube(S,x,-gearH+w,z+j*w*2.06,.5*w,r*.26,.5*w,0,0,PI/2)
 }}
 const gear=wheels.mesh(satin);gear.name='gear';group.add(body.mesh(satin),lights.mesh(glow),gear);group.userData.gearH=gearH;planes.set(id,group);return group.clone()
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
fragmentShader:`varying vec3 ray;uniform vec3 dir,skyTop,haze,sunlight;
void main(){vec3 n=normalize(ray);float h=max(n.y,0.);float l=max(0.,dot(n,dir));vec3 base=mix(haze,skyTop,1.-exp(-h*4.4));base+=sunlight*(.14*pow(l,5.)+.49*pow(l,60.)+.6*pow(l,850.)+2.*smoothstep(.99979,.99983,l));gl_FragColor=vec4(base,1.);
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
 {code:'SKY',name:'Skye Ridge',x:6800,z:13600,h:348,run:2600,heading:90}
];
const islands=[[0,-1200,6550,8060,2300],[10800,-15100,5230,6540,1500],[-14700,-11100,5520,5300,1280],[6100,12000,5900,5140,2120],[-14300,8600,3170,5700,1360],[18200,4700,3520,5200,1880],[-4500,-19500,4830,2900,1330],[-4850,9660,1610,1420,320],[-9800,2100,1190,2000,460],[15100,12200,1950,1260,540]];
const sc=new Batch(),beams=new Batch(),trees=new Batch(),stones=new Batch();
function coords(a,x,z){let t=a.heading*R,c=Math.cos(t),s=Math.sin(t);return [(x-a.x)*c+(z-a.z)*s,(z-a.z)*c-(x-a.x)*s]}
function world(a,x,z){let t=a.heading*R;return [a.x+Math.cos(t)*x-Math.sin(t)*z,a.z+Math.sin(t)*x+Math.cos(t)*z]}
function hash(x,y){let i=Math.imul(x,1597334677)^Math.imul(y,3812015801);i=Math.imul(i^i>>>15,2246822519);return ((i^i>>>13)>>>0)/4294967296}
function noise(x,y){let a=Math.floor(x),b=Math.floor(y),u=smooth(0,1,x-a),v=smooth(0,1,y-b);return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v)}
function relief(x,z,ix){
 let [ox,oz,rx,rz,peak]=islands[ix],a=airports[ix],dx=(x-ox)/rx,dz=(z-oz)/rz;
 let n=noise(x*.00062,z*.00062),n2=noise(x*.00135,z*.00135),n3=noise(x*.0033,z*.0033);
 let edge=1-Math.hypot(dx,dz)+.28*(n-.55)+.12*(n2-.5)+.05*(n3-.5);
 let ridge=1-Math.abs(noise(x*.00039+71,z*.00039)*2-1);
 let h=edge<0?Math.max(-180,edge*680):edge*125+peak*smooth(.07,.79,edge)*(.22+ridge*.44+n*.34+(n2-.5)*.42+.20*(n3-.45)+.07*(noise(x*.006,z*.006)-.4));
 if(a){let [u,v]=coords(a,x,z);let k=Math.max((Math.abs(u)-490)/1220,(Math.abs(v)-a.run*.5-430)/1140);h=mix(a.h,h,smooth(0,1,k))}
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
const landMat=new T.MeshLambertMaterial({map:terrainTex,vertexColors:true,side:T.DoubleSide});
const reefMat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide});
for(let [ix,[cx,cz,rx,rz]] of islands.entries()){
 const s=ix<4?102:145,w=Math.ceil(rx*2.55/s),h=Math.ceil(rz*2.55/s),x=cx-w*s/2,z=cz-h*s/2;
 const geo=new T.PlaneGeometry(s*w,s*h,w,h);geo.rotateX(-PI/2);let pos=geo.attributes.position;
 let grid=new Float32Array(pos.count),col=[],foam=[],deep=new T.Color(0x2396a3);
 patches.push({x,z,w,h,s,grid});
 for(let k=0;k<pos.count;k++){
 let u=cx+pos.getX(k),v=cz+pos.getZ(k),l=relief(u,v,ix);pos.setY(k,l);grid[k]=l;
 let variance=noise(.00184*u,.00184*v),e=l+variance*105;
 let c=C(0xeed598).lerp(C(0x8ba84e),smooth(4,18,l)).lerp(C(0x286e47),smooth(40,550,e)).lerp(C(0x344f46),smooth(500,1050,e)).lerp(C(0x777475),smooth(800,1260,e)).lerp(C(0xf8fcff),smooth(1360,1690,e+variance*140));
 c.multiplyScalar(.72+.25*variance+rand()*.22);col.push(c.r,c.g,c.b);
 let shore=deep.clone().lerp(C(0x53e2ca),smooth(-93,0,l)).lerp(C(0xe0f8db),smooth(-15,2,l));foam.push(shore.r,shore.g,shore.b,l>0||l< -110?0:.77*smooth(-110,-22,l))
 }
 geo.computeVertexNormals();geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
 for(let k=0;k<pos.count;k++)geo.attributes.uv.setXY(k,pos.getX(k)/1280,(pos.getZ(k)+pos.getY(k)*.55)/1280);
 let m=new T.Mesh(geo,landMat);m.position.set(cx,0,cz);scene.add(m);
 let strip=geo.clone();let ips=strip.attributes.position;for(let k=0;k<ips.count;k++)ips.setY(k,.32);
 strip.setAttribute('color',new T.Float32BufferAttribute(foam,4));let sh=new T.Mesh(strip,reefMat);sh.position.copy(m.position);scene.add(sh);
 for(let j=0;j<(ix<4?2000:440);j++){
  let u=cx+(rand()-.5)*2*rx,v=cz+(rand()-.5)*2*rz,H=land(u,v);
  if(H<22||H>1240||noise(u*.001,v*.001)<.33)continue;
  if(airports[ix]){let [a,b]=coords(airports[ix],u,v);if(Math.abs(a)<500&&Math.abs(b)<airports[ix].run*.5+450)continue}
  let k=12+rand()*32;
  for(let m=0;m<4;m++){
   let xx=u+(hash(j,m)-.5)*105,zz=v+(hash(m,j)-.5)*105,size=k*(.5+.56*hash(j+3,m));
   trees.add(pineGeo,hash(m+50,j)<.45?0x194632:0x356642,xx,land(xx,zz)+size*.34,zz,size*.4,size*1.48,size*.4)
  }
 }
}
// Set runway layers slightly apart to remain visible on long approaches.
const runwayTags=[];
function airport(a,idx){
 let len=a.run,H=a.h,yaw=-a.heading*R;
 function bx(c,x,y,z,w,h,d,lit=false){let [u,v]=world(a,x,z);(lit?beams:sc).box(c,u,H+y,v,w,h,d,0,yaw)}
 function line(x,z,w,d,c=0xf7f5e7){bx(c,x,.674,z,w,.034,d,true)}
 bx(0x363f48,0,.18,0,70,.55,len);bx(0x5e6160,152,.13,0,31,.49,len-130);
 bx(0x999895,235,.13,0,162,.48,710);
 for(let i=-1;i<=1;i++)bx(0x5a6061,91,.14,i*(len*.5-96),133,.54,42);
 line(152,0,.64,len-130,0xffcc55);
 for(let z=-len/2+155;z<len/2-110;z+=54)line(0,z,1.3,27);
 for(let s of [-1,1]){
  line(29*s,0,1.15,len-15);
  for(let z=-len/2+5;z<len/2;z+=42)bx(0xffefbe,32*s,1,z,1.7,1.7,1.7,true);
  for(let i=-5;i<=5;i++)if(i)line(i*4.6,s*(len/2-24),2.7,29);
  for(let t of [-1,1]){
    line(t*16,s*(len/2-305),6.5,44);
    for(let k=0;k<3;k++)line(t*(11+k*3),s*(len/2-168),1.6,25);
  }
  for(let k=1;k<=9;k++)bx(0xffcc74,0,1,s*(len/2+k*28),k===6?26:4,1.7,1.9,true);
  let cv=document.createElement('canvas');cv.width=cv.height=128;let ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 99px Arial';ctx.fillText(pad(((a.heading/10+(s<0?18:0))%36)||36),64,100);
  let mesh=new T.Mesh(new T.PlaneGeometry(29,32),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true}));let [x,z]=world(a,0,s*(len/2-83));
  mesh.position.set(x,H+.70,z);mesh.rotation.order='YXZ';mesh.rotation.x=-PI/2;mesh.rotation.y=yaw+(s<0?PI:0);scene.add(mesh);
 }
 for(let i=-2;i<=2;i++){
  bx(0xdeddd3,285,10,i*99,65,20,80);bx(0x71828f,285,21,i*99,71,3,87);
  bx(0x364856,252,8,i*99,3,17,65);bx(0xf88433,249,18,i*99,4,2,80)
 }
 for(let [y,w,h,c] of [[22,12,44,0xdad8cf],[43,24,4,0x414951],[48,22,8,0x234250],[53,27,2,0xe6e8e8],[60,1,14,0xf15029]])bx(c,242,y,292,w,h,w);
 for(let side of [-1,1]){bx(0x6c7667,side*47,.06,0,16,.16,len);bx(0x718057,side*72,.06,0,26,.13,len)}
 for(let road=0;road<7;road++)bx(0x616974,460,.26,-860+280*road,174,.09,13);
 for(let road=0;road<4;road++)bx(0x65706b,395+67*road,.21,0,11,.19,1960);
 for(let k=0;k<240;k++){
   let u=427+Math.floor(rand()*15)*66,v=(Math.floor(rand()*35)-17)*63,xy=world(a,u,v),e=land(...xy);if(e<9||e>H+150)continue;
   let h=14+rand()**3*(idx===0?111:45);
   let col=[0xe4ded1,0xcbc6bb,0xb6c9cc,0xf7f0dc,0x889ea7][k%5];
   sc.box(col,xy[0],e+h*.37,xy[1],38,h*1.28,34,0,yaw);
   sc.box(k%3?0x69777f:0xbf6445,xy[0],e+h,xy[1],40,3,36,0,yaw);
   if(h>35)for(let i=0;i<3;i++)sc.box(0x46667a,xy[0],e+h*(.45+.19*i),xy[1],38.2,h*.1,34.3,0,yaw)
 }
}
airports.forEach(airport);
const rotors=[];
for(let i=0;i<12;i++){
 const x=-6000-i*152,z=5000+Math.sin(i*.7)*300,h=land(x,z);
 sc.tube(0xdedfd9,x,h+54,z,3,111,3);let b=new Batch();b.orb(0xeeeee5,0,0,0,6,6,6);
 for(let j=0;j<3;j++){let a=TAU*j/3;b.orb(0xfcfcf9,Math.cos(a)*24,Math.sin(a)*24,0,25,2.2,1,0,0,a)}
 let fan=b.mesh();fan.position.set(x,h+110,z);rotors.push(fan);scene.add(fan)
}
scene.add(sc.mesh(),trees.mesh(),beams.mesh(glow));
const cloudCanvas=document.createElement('canvas');cloudCanvas.width=512;cloudCanvas.height=192;
const cx=cloudCanvas.getContext('2d');
for(let i=0;i<110;i++){
 let u=(rand()-.5)*390,v=106+(rand()-.5)*39-25*Math.cos(u*.012),k=rand()*28+19;
 let col=clamp(Math.floor(267-v*.35+rand()*23),200,255),g=cx.createRadialGradient(256+u,v,0,256+u,v,k);
 for(let [t,alpha] of [[0,.63],[.64,.44],[1,0]])g.addColorStop(t,'rgba('+col+','+Math.min(col+4,255)+',255,'+alpha+')');
 cx.fillStyle=g;cx.fillRect(256+u-k,v-k,k*2,k*2)
}
let cloudTex=new T.CanvasTexture(cloudCanvas);cloudTex.colorSpace=T.SRGBColorSpace;
cloudTex.wrapS=T.RepeatWrapping;let flipped=cloudTex.clone();flipped.repeat.x=-1;flipped.needsUpdate=true;let cloudMat=new T.SpriteMaterial({map:cloudTex,transparent:true,opacity:.89,depthWrite:false});
let mirror=cloudMat.clone();mirror.map=flipped;for(let i=0;i<162;i++){
 let cloud=new T.Sprite(i%2?cloudMat:mirror),w=1200+rand()*3200;cloud.scale.set(w,w*(.19+rand()*.29),1);
 cloud.position.set((rand()-.5)*48000,1800+rand()*2300,(rand()-.5)*46000);scene.add(cloud)
}
function timeOfDay(evening){
 uni.dir.value.set(-.68,evening?.125:.61,-.72).normalize();sun.position.copy(uni.dir.value);
 uni.skyTop.value.set(evening?0x51518d:0x196cc6);uni.haze.value.set(evening?0xffbf92:0xd3e6ee);scene.fog.color.copy(uni.haze.value);
 uni.sunlight.value.set(evening?0xffaa6e:0xfffbef);sun.color.copy(uni.sunlight.value);sun.intensity=evening?2.2:2.45;
 hemi.intensity=evening?1.25:1.84;uni.tint.value=evening?.47:1;cloudMat.color.set(evening?0xffc3a8:0xffffff);mirror.color.copy(cloudMat.color)
}

const K=1.94384,FT=3.28084,keys=new Set(),has=k=>keys.has(k),axis=(a,b)=>Number(has(a))-Number(has(b)),hasTouch=navigator.maxTouchPoints>0;
let touchMode=hasTouch&&Boolean(window.matchMedia?.('(pointer: coarse)').matches);
let plane,P,gear,props,st,flight=false,blocked=false,finished=false,view=0,rollStick=0,pitchStick=0,orbit=0,tilt=.25,drag=null,zoom=1,scale=1,W=1,H=1,clock=0,popup='',alertTime=0;
const save=(k,v)=>{try{localStorage.setItem('fl-'+k,v)}catch{}},read=(k,v)=>{try{return localStorage.getItem('fl-'+k)??v}catch{return v}};
let selection=clamp(+read('plane',0)||0,0,19),logged=Number(read('landings',0)),best=Number(read('best',0));
const hud=$('#hud'),ctx=hud.getContext('2d');
const shadow=new T.Mesh(new T.CircleGeometry(1,36),new T.MeshBasicMaterial({color:0x071121,transparent:true,opacity:.31,depthWrite:false}));
shadow.rotation.x=-PI/2;shadow.visible=false;scene.add(shadow);
function resize(){
 W=innerWidth;H=innerHeight;scale=Math.min(1.6,devicePixelRatio||1,Math.sqrt(2400000/(W*H)));
 renderer.setPixelRatio(scale);renderer.setSize(W,H,false);hud.width=Math.round(W*scale);hud.height=Math.round(H*scale);ctx.setTransform(scale,0,0,scale,0,0);
 cam.aspect=W/H;cam.updateProjectionMatrix()
}
window.addEventListener('resize',resize);resize();
function spawn(p,a,start){
 let L=p.L,v=p.vs/K,approach=start===2,runway=start===1;
 let pos=world(a,0,runway?a.run/2-75:approach?a.run/2+3100:a.run/2+3900);
 const target=p.kt/K*1.12,speed=runway?0:approach?v*1.32:Math.min(target*.78,Math.max(86,v*1.73));
 return {x:pos[0],z:pos[1],y:a.h+(runway?0:approach?169:660),head:a.heading*R,bank:0,pitch:approach?-.048:0,climb:0,speed,
 throttle:runway?0:clamp((speed/target)**2+(approach?.165:0),0,1),gear:start!==0,flap:approach?2:runway?1:0,ground:runway,ap:false,
 hold:0,stall:false,airTime:0,distance:0,arrived:false,landing:null,dest:airports.indexOf(a),brake:false}
}
function velocity(p){return p.kt/K*1.12}
function physics(s,p,u,dt){
 let lifting=(p.vs/K)*(1-s.flap*.083),cruise=velocity(p),authority=clamp(s.speed/lifting,.26,1.25),turn=clamp(19/p.L,.55,1.6),power=clamp(cruise/30,2.8,8.1);
 s.throttle=clamp(s.throttle+u.power*.38*dt,0,1);s.brake=u.brake;
 if(Math.abs(u.pitch)+Math.abs(u.bank)+Math.abs(u.rudder)>.06)s.ap=false;
 let accel=power*(s.throttle-(s.speed/cruise)**2)-9.81*Math.sin(s.pitch)-.29*Math.abs(Math.sin(s.bank))-(s.ground?.21:0);
 if(!s.ground)accel-=Math.min(1,s.speed/lifting)*((s.gear?.28:0)+s.flap*.23);
 if(u.brake)accel-=s.ground?5.8:3.1;
 s.speed=clamp(s.speed+accel*dt,0,cruise*1.23);
 let prev=s.y;
 if(s.ground){
  s.head+=dt*(u.bank+u.rudder)*clamp(s.speed*.052,0,1)*(.44/(1+s.speed*.04));
  s.pitch=mix(s.pitch,s.speed>lifting*.85?clamp(u.pitch,0,1)*.17:0,1-Math.exp(-dt*3));
  s.bank=0;
  if(s.speed>lifting*1.05&&s.pitch>.06){s.ground=false;s.airTime=0;s.landing=null;s.arrived=false;s.y+=.18}
 }else{
  s.airTime+=dt;
  s.bank=mix(s.bank,u.bank*1.19,1-Math.exp(-dt*(u.bank?1.65:.98)*turn));
  let desired=s.ap?clamp((s.hold-s.y)*.008,-.14,.14):u.pitch*(p.type==='sport'?.96:.52);
  s.pitch=mix(s.pitch,desired,1-Math.exp(-dt*1.4*turn));
  s.head+=dt*(9.81*Math.tan(s.bank)/Math.max(14,s.speed)+u.rudder*.25*turn)*authority;
 }
 s.head=wrap(s.head);s.stall=!s.ground&&s.speed<lifting*.94;
 const gamma=s.pitch-.012*(1-Math.cos(s.bank))-clamp((1-s.speed/lifting)*.96,0,1.12);
 s.x+=Math.sin(s.head)*s.speed*Math.cos(gamma)*dt;s.z-=Math.cos(s.head)*s.speed*Math.cos(gamma)*dt;
 s.distance+=s.speed*dt;
 if(Math.abs(s.x)>25950||Math.abs(s.z)>25950){s.x=clamp(s.x,-25948,25948);s.z=clamp(s.z,-25948,25948);s.head=Math.atan2(-s.x,s.z);s.bank=0;s.turned=true}
 if(!s.ground){s.y=Math.min(14100,s.y+(s.speed*Math.sin(gamma)-clamp((lifting-s.speed)*.44,0,15))*dt);s.climb=(s.y-prev)/dt}else s.climb=0;
 const floor=land(s.x,s.z);s.agl=Math.max(0,s.y-floor);
 if(s.y<=floor+.025||s.ground){
   let apt,off,along;
   for(let a of airports){let [x,z]=coords(a,s.x,s.z);if(Math.abs(x)<=33&&Math.abs(z)<=a.run/2){apt=a;off=x;along=z;break}}
   if(!apt)return floor<.1?'Water landing':s.ground?'Runway excursion':'Terrain contact';
   if(!s.ground){
    if(!s.gear)return 'Gear was up';
    if(s.climb< -6.5)return 'Hard impact';
    if(Math.abs(s.bank)>.24)return 'Wing strike';
    if(Math.abs(Math.sin(s.head-apt.heading*R))>.29)return 'Off heading';
    if(s.speed>p.vs/K*1.83)return 'Too fast';
    if(s.airTime>2)s.landing={apt,sink:Math.max(0,-s.climb),points:clamp(Math.round(100-Math.abs(s.climb)*7-Math.abs(off)*.79-Math.abs(s.bank)*85),1,100)};
    s.ap=false;s.ground=true;s.throttle=0;s.bank=0;s.pitch=0;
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
function hold(){if(st.ground||st.stall)return message('Climb to a safe flying speed first');st.ap=!st.ap;st.hold=st.y;message(st.ap?'Altitude hold · steer to disengage':'Flying manually')}
function selectModel(i){
 selection=(i+20)%20;save('plane',selection);P=fleet[selection];if(plane)scene.remove(plane);
 plane=model(selection);gear=plane.getObjectByName('gear');props=plane.children.filter(c=>c.name==='prop');scene.add(plane);
 const bits=P.name.split(' ');
 $('#name').innerHTML=bits[0]+(bits[1]?' <br><span class="nose">'+bits[1]+'</span>':'');
 $('#class').textContent=P.kind;$('#count').innerHTML=pad(selection+1)+' <i>/ 20</i>';
 $('#stats').innerHTML=[['Cruise',P.kt,'KT'],['Wingspan',P.B,'M'],['Stall',P.vs,'KT']].map(([l,v,u])=>'<div><div class="micro">'+l+'</div><strong>'+v+' <small>'+u+'</small></strong></div>').join('');
 orbit=0;tilt=.25;zoom=1
}
function showPlane(dt){
 const tall=W/H<.8,size=Math.max(P.B,P.L);
 for(const fan of props)fan.rotation.z+=dt*(flight?14+st.throttle*35:13);
 if(!flight){
  gear.visible=false;plane.visible=true;shadow.visible=false;
  plane.position.set(-5690,825+Math.sin(clock*.62)*1.5,4850);
  plane.rotation.set(.045,2.22,.145+Math.sin(clock*.36)*.04,'YXZ');
  cam.fov=34;cam.near=Math.min(18,size*.42);cam.aspect=W/H;
  let theta=-2.27+orbit+Math.sin(clock*.22)*.105;
  let d=size*(tall?1.97/(W/H):Math.max(1.46,3.44/(W/H)))*zoom;
  const v=V(Math.sin(theta)*Math.cos(tilt-.125),Math.sin(tilt-.125),Math.cos(theta)*Math.cos(tilt-.125)).multiplyScalar(d).applyAxisAngle(V(0,1,0),2.22);
  cam.position.copy(plane.position).add(v);cam.up.set(0,1,0);cam.lookAt(plane.position);cam.setViewOffset(W,H,tall?0:-W*.181,tall?-H*.073:H*.008,W,H);
 }else{
  const s=st;
  gear.visible=s.gear;plane.visible=view!==1;
  plane.position.set(s.x,s.y+plane.userData.gearH+.74,s.z);plane.rotation.set(s.pitch,-s.head,-s.bank,'YXZ');
  const ground=land(s.x,s.z);shadow.visible=s.y-ground<90;
  shadow.position.set(s.x,ground+.76,s.z);shadow.scale.set(P.B*.42,P.L*.43,1);shadow.material.opacity=.31*(1-smooth(1,90,s.y-ground));
  cam.clearViewOffset();cam.aspect=W/H;cam.fov=view===1?74:61;cam.near=view===0?Math.min(8,size*.33):view===1?1.5:.52;cam.up.set(0,1,0);
  if(view===0){
   let d=Math.max(12,size*1.52)*zoom*Math.max(1,1.24*H/W),el=clamp(tilt-s.pitch*.76,-.73,1.32),a=orbit-s.head;
   cam.position.set(s.x+Math.sin(a)*Math.cos(el)*d,plane.position.y+Math.sin(el)*d,s.z+Math.cos(a)*Math.cos(el)*d);
   cam.position.y=Math.max(land(cam.position.x,cam.position.z)+1.25,cam.position.y);
   cam.lookAt(plane.position.clone().add(V(0,d*.071,0)));cam.rotateZ(-s.bank*.15)
  }else{
   const local=v=>v.applyQuaternion(plane.quaternion).add(plane.position);
   cam.position.copy(local(view===1?V(0,.064*P.L,-.32*P.L):V(-.12*P.B,.115*P.L,-.19*P.L)));
   cam.up.set(0,1,0).applyQuaternion(plane.quaternion);
   cam.lookAt(local(view===1?V(0,.052*P.L,-1.25*P.L):V(-P.B*.56,-.04*P.L,.1*P.L)));cam.rotateY(orbit);cam.rotateX(tilt-.25)
  }
 }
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
    let a=JSON.parse(e.data);if(a.id){self=a.id;roomFull=false;message('Connected to Alder Isles · '+idTag(self),2)}else if(a.left)drop(a.left);
   }else{
   let d=new DataView(e.data);
   for(let i=0;i+20<=d.byteLength;i+=20){
    let id=d.getUint8(i),kind=d.getUint8(i+1);if(id===self||!fleet[kind])continue;
    let other=others.get(id);
    if(!other||other.kind!==kind){
     drop(id);other={kind,model:model(kind),pos:V(),q:new T.Quaternion(),vel:V(),last:-100};scene.add(other.model);others.set(id,other)
    }
    let pos=V(d.getInt32(i+2,true)/10,d.getUint16(i+10,true)/4+other.model.userData.gearH+.74,d.getInt32(i+6,true)/10);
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
  osc=[1,1.014,2.02,3.05].map((m,i)=>{let o=audio.createOscillator();o.type=i===0?'triangle':'sawtooth';o.connect(f);o.start();return o});
  let b=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  let src=audio.createBufferSource();src.buffer=b;src.loop=true;wind=audio.createGain();wind.gain.value=0;wind.connect(gain);src.connect(wind);src.start()
 }
 audio.resume();sound=!sound;$('#sound').textContent=sound?'Sound on':'Sound off';if(flight)message($('#sound').textContent,1)
}
function soundUpdate(){
 if(!audio)return;
 let t=audio.currentTime;gain.gain.setTargetAtTime(sound&&flight&&!blocked?.044:0,t,.14);
 if(!sound||!flight)return;
 osc.forEach((o,i)=>o.frequency.setTargetAtTime((P.jet?56:31)*(1+st.throttle*1.65)*[1,1.008,2,3.005][i],t,.16));
 wind.gain.setTargetAtTime(.12+st.speed/140,t,.18)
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
function gauge(x,y,label,value,frac){
 ctx.beginPath();ctx.arc(x,y,40,0,TAU);ctx.fillStyle='#030911';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#516071';ctx.stroke();
 for(let i=0;i<=24;i++){let a=PI*(.73+1.54*i/24);line(x+Math.cos(a)*30,y+Math.sin(a)*30,x+Math.cos(a)*35,y+Math.sin(a)*35,i>21?orange:white,1.6)}
 let a=PI*(.73+1.54*clamp(frac,0,1));line(x,y,x+Math.cos(a)*31,y+Math.sin(a)*31,orange,2);
 text(value,x,y+10,16,white,'center','Barlow');text(label,x,y+24,8,mint)
}
function cockpit(){
 ctx.save();const s=Math.min(W/890,H/530);ctx.translate(W/2,H);ctx.scale(s,s);
 for(let side of [-1,1]){
  line(378*side,-92,side*292,-H/s,'#182636',19);
  line(367*side,-92,side*281,-H/s,'#43505a',3)
 }
 panel(-W/s*.55,-80,W/s*1.1,115,'#0c1825');
 panel(-374,-110,748,168,'#344452',35);panel(-368,-104,736,148,'#142131',31);
 for(let [x,label,v,f] of [[-283,'KNOTS',Math.round(st.speed*K),st.speed*K/P.kt],[-184,'RPM',Math.round(st.throttle*100)+'%',st.throttle],[184,'ALT FT',Math.round(st.y*FT),st.y/4000],[283,'VS',Math.round(st.climb*197),.5+st.climb/32]])gauge(x,-52,label,v,f);
 ctx.save();ctx.beginPath();ctx.rect(-116,-92,232,88);ctx.clip();ctx.translate(0,-48);ctx.rotate(st.bank);ctx.translate(0,st.pitch*88);
 ctx.fillStyle='#1373ad';ctx.fillRect(-220,-220,440,220);ctx.fillStyle='#905637';ctx.fillRect(-220,0,440,220);line(-220,0,220,0);
 for(let i=-4;i<=4;i++)if(i)line(-13,i*14,13,i*14);ctx.restore();line(-52,-48,-8,-48,'#ffe164',3);line(52,-48,8,-48,'#ffe164',3);ctx.restore()
}
function drawHUD(){
 const s=st;ctx.clearRect(0,0,W,H);const thin=W<790,short=H<510,wx=W/2,hy=H/2;
 if(view===1)cockpit();
 let a=airports[s.dest],x=a.x-s.x,z=a.z-s.z,dist=Math.hypot(x,z),course=wrap(Math.atan2(x,-z)-s.head);
 let g=(s.head/R+360)%360;
 let bar=thin?150:266,by=short?11:22;
 panel(wx-bar/2,by,bar,35);
 for(let i=Math.round(g)-40;i<=Math.round(g)+40;i++)if(!(i%5)){
  let X=wx+(i-g)*3.8;if(Math.abs(X-wx)>bar/2-12)continue;
  line(X,by+5,X,by+(i%10?9:13),'#ffffffaa');
  if(i%10===0)text(['N','E','S','W'][((i+360)%360)/90]||pad((i+360)%360,3),X,by+23,10)
 }
 let to=wx+clamp(course/R*3.8,9-bar/2,bar/2-9);
 panel(to-4,by+1,8,5,orange,2);
 panel(wx-21,by-3,42,39,'#f3f8fb');text(pad(Math.round(g)%360,3),wx,by+17,19,'#122133','center','Barlow');
 const scale=Math.min(1,W/840,H/560);
 ctx.save();ctx.translate(wx,hy);ctx.scale(scale,scale);
 if(view!==2){
 ctx.save();ctx.rotate(view===1?s.bank:s.bank*.84);ctx.shadowColor='#061622bc';ctx.shadowBlur=4;
 for(let i=-4;i<=4;i++){
  let h=(s.pitch/R-i*5)*3.5;if(Math.abs(h)>101)continue;
  let w=i===0?83:i%2?30:49;
  for(let side of [-1,1])line(side*16,h,side*w,h,i===0?white:'#ffffffa9',1.4);
  if(i%2===0)text(i*5,w+14,h,10)
 }
 ctx.restore();
 for(let j of [-1,1]){line(j*10,1,j*38,1,'#142338',5);line(j*10,1,j*38,1,'#fff9c3',2.4);line(j*10,1,j*10,6,'#fff9c3',2.3)}
 panel(-2,-2,4,4,white,2)
 }
 ctx.restore();
 let lw=thin?71:93,lh=short?66:92,ly=hy-lh/2;
 for(let side of [-1,1]){
 let left=side<0,xx=left?W*.025:W*.975-lw;
 panel(xx,ly,lw,lh);text(left?'IAS   KT':'ALT   FT',xx+lw/2,ly+14,10,'#b6d2e5');
 text(Math.round(left?s.speed*K:s.y*FT),xx+lw/2,ly+lh*.51,short?22:31,left&&s.stall?orange:white,'center','Barlow');
 let aux=left?'THR '+Math.round(s.throttle*100)+'%':(s.climb>0?'+':'')+Math.round(s.climb*196.85)+' fpm';
 text(aux,xx+lw/2,ly+lh-13,10,mint)
 }
 const status=publicMode?(self?idTag(self)+'  /  '+(others.size+1)+' ONLINE':roomFull?'FULL · SOLO':'RECONNECTING'):'SOLO';
 panel(W*.025,by,thin?104:176,short?31:40);text(status,W*.025+(thin?52:88),by+(short?15:20),thin?9:12,mint);
 const y=touchMode&&short?H-38:view===1?H-Math.min(W/890,H/530)*113-28:H-(short?34:46),bits=[s.gear?'GEAR ↓':'GEAR ↑','FLAP '+s.flap,s.ap?'HOLD':s.brake?'BRAKE':s.ground?'GROUND':'MANUAL'];
 if(!touchMode||!short){panel(wx-115,y-13,230,29);text(bits.join('    /    '),wx,y+1,11)}
 if(!short&&!touchMode&&view!==1){
 panel(W*.025,H-82,185,60);text(a.code+'    '+a.name,W*.025+14,H-64,13,white,'left');
 text((dist/1852).toFixed(1)+' NM   /   '+pad(Math.round((s.head/R+course/R+360)%360)%360,3)+'°   /   RWY '+pad(a.heading/10||36),W*.025+14,H-41,11,mint,'left');
 panel(W*.975-140,H-82,140,60);text('RADIO ALT',W*.975-70,H-64,10,'#acc5d7');text(Math.round((s.agl||0)*FT)+' ft',W*.975-70,H-42,20,white,'center','Barlow')
 }
 const warn=s.stall?'STALL  ·  LOWER NOSE + ADD POWER':s.landing&&s.ground?'HOLD BRAKE TO STOP':s.ground&&s.speed>K**-1*P.vs*1.05?'ROTATE  ·  PITCH UP':!s.ground&&!s.gear&&s.agl<70&&s.climb<-1?'GEAR UP':s.agl<130&&s.climb<-9?'PULL UP':Math.max(Math.abs(s.x),Math.abs(s.z))>24000?'MAP EDGE  ·  TURN BACK':'';
 if(warn){panel(wx-109,hy+H*.148,218,28,'#b73218');text(warn,wx,hy+H*.148+14,11)}
 function marker(pos,title,color){
  const v=pos.clone().project(cam);
  if(v.z>1||v.z<0||Math.abs(v.x)>.86||Math.abs(v.y)>.69)return;
  let x=(1+v.x)*wx,y=(1-v.y)*hy;
  if(Math.abs(x-wx)<50&&Math.abs(y-hy)<44)y=hy-55;
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,5,0,TAU);ctx.stroke();panel(x-42,y-27,84,18,glass,4);text(title,x,y-18,9,color)
 }
 if(dist>1300&&view!==2)marker(V(a.x,a.h+86,a.z),a.code+' · '+(dist/1852).toFixed(1)+' NM','#ffdd99');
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
function overlayMenu(){
 pop('Flight paused','<p>'+P.name+' · '+(st.distance/1852).toFixed(1)+' nautical miles flown. '+(publicMode?'Pausing leaves the public sky. Resume to reconnect.':'')+'</p><div class="row"><button class="launch" id="resume">Resume</button><button class="tool" id="restart">Restart</button><button class="tool" id="leave">Hangar</button><button class="tool" id="toggleSound">Sound '+(sound?'on':'off')+'</button></div>','pause');
 $('#resume').onclick=closePop;$('#restart').onclick=startFlight;$('#leave').onclick=home;
 $('#toggleSound').onclick=()=>{audioToggle();overlayMenu()}
}
function help(){
 let a=[['Throttle up / down','W / S'],['Pitch up / down','↑ / ↓'],['Bank left / right','A / D or ← →'],['Rudder / taxi','Q / E'],['Brake / airbrake','Space'],['Gear / flaps','G / F'],['Altitude hold','H'],['Change view','C'],['Look / zoom','Drag / scroll'],['Navigation map','M'],['Sound','V'],['Toggle touch controls','T'],['Pause / resume','Esc / P']];
 pop('Pilot notes','<p>For '+P.name+', use full throttle and pitch up gently at '+Math.ceil(P.vs*1.05)+' kt. Raise the gear and retract flaps once climbing. Release the controls to level out.</p><div id="guide">'+a.map(([k,v])=>'<div>'+k+'<kbd>'+v+'</kbd></div>').join('')+'</div><p>On approach, lower gear, use two stages of flaps and aim for '+Math.round(P.vs*1.25)+' kt. Tap pitch down to descend. Touch down wings level, below 1,280 ft/min, then brake to a stop. Land on any marked runway. Other aircraft and scenery objects are non-solid.</p><p>Touch controls use the left stick for bank and pitch. Drag up to climb. Tap + or − to adjust power. On a gamepad use the left stick, triggers, A for view and B for brakes.</p><p>'+(online?'Public sky joins one room with up to 20 pilots. Opening a menu while flying pauses your flight and frees your slot.':'Offline mode. Open the hosted game in its own tab for the shared sky.')+'</p>','help')
}
function hangar(){
 let cards=fleet.map(p=>{
 let b=clamp((p.B/p.L)*30,19,57),c='#'+p.paint.toString(16).padStart(6,'0'),s=p.jet?20:6;
 return '<button data-id="'+p.id+'" class="'+(selection===p.id?'on':'')+'"><b>'+pad(p.id+1)+'</b><svg viewBox="-65 -43 130 86" fill="#dbe8f1"><g transform="rotate(30)"><path d="M-3 -14 L-'+b+' '+(s-14)+' v6 L-4 7 L-4 25 L-14 32 v4 h28 v-4 L4 25 V7 L'+b+' '+(s-8)+' v-6 L3 -14Z"/><rect x="-5" y="-38" width="10" height="73" rx="5"/><path fill="'+c+'" d="M-5 -21v-5q5-5 10 0v5q-5-3-10 0M-5 23H5L2 39H-2Z"/>'+Array.from({length:p.n},(_,i)=>'<rect fill="'+c+'" x="'+((i-(p.n-1)/2)*13-2.5)+'" y="'+(p.n===1?-39:-12)+'" width="5" height="10" rx="2"/>').join('')+'</g></svg>'+p.name+'<small>'+p.kind+' · '+p.kt+' kt</small></button>'
 }).join('');
 pop('Aircraft hangar','<div id="fleet">'+cards+'</div>','hangar');$$('[data-id]').forEach(b=>b.onclick=()=>{selectModel(+b.dataset.id);closePop()})
}
function chart(){
 pop('Navigation','<p>Choose an airfield to move the orange heading marker. Your aircraft is white. Other pilots are mint.</p><canvas id="chart" width="810" height="570"></canvas><div id="destinations">'+airports.map((a,i)=>'<button class="tool" data-dest="'+i+'">'+a.code+' · '+a.name+'</button>').join('')+'</div>','chart');
 const c=$('#chart').getContext('2d'),X=x=>405+x*.0106,Y=z=>285+z*.0106;c.fillStyle='#062037';c.fillRect(0,0,810,570);
 for(let j=-130;j<130;j++)for(let k=-130;k<130;k++){let h=land(j*200,k*200);if(h>0){c.fillStyle=h>1300?'#bcc9bb':h>700?'#638673':h>150?'#3a765f':'#227266';c.fillRect(X(j*200),Y(k*200),2.4,2.4)}}
 for(let i=-5;i<=5;i++){c.fillStyle='#ffffff1e';c.fillRect(X(i*5000),0,1,570);c.fillRect(0,Y(i*5000),810,1)}
 c.lineWidth=2;c.font='bold 18px Arial';c.fillStyle='#fff';c.fillText('↑ N',25,34);
 let target=airports[st.dest];c.setLineDash([5,6]);c.strokeStyle='#ffa367';c.beginPath();c.moveTo(X(st.x),Y(st.z));c.lineTo(X(target.x),Y(target.z));c.stroke();c.setLineDash([]);
 for(let a of airports){c.save();c.translate(X(a.x),Y(a.z));c.fillStyle=a===target?'#ff9d56':'#d8f2ff';c.fillText(a.code,11,-11);c.rotate(a.heading*R);c.fillRect(-2,-15,4,30);c.restore()}
 function mark(x,z,h,color){c.save();c.translate(X(x),Y(z));c.rotate(h);c.fillStyle=color;c.beginPath();c.moveTo(0,-12);c.lineTo(8,9);c.lineTo(0,5);c.lineTo(-8,9);c.fill();c.restore()}
 for(let obj of mapPilots)mark(...obj,mint);mark(st.x,st.z,st.head,white);
 $$('[data-dest]').forEach(b=>b.onclick=()=>{st.dest=+b.dataset.dest;closePop();message('Direct to '+airports[st.dest].name)})
}
let mapPilots=[];
function openChart(){mapPilots=[...others.values()].map(o=>[o.pos.x,o.pos.z,-o.model.rotation.y]);chart()}
function startFlight(){
 closePop();disconnect();finished=false;$('#result').hidden=true;
 let a=airports[$('#base').selectedIndex],i=$('#start').selectedIndex;
 st=spawn(P,a,i);st.agl=st.y-land(st.x,st.z);view=0;orbit=0;tilt=.25;zoom=1;
 flight=true;if(hasTouch&&window.matchMedia?.('(any-pointer: fine)').matches&&!window.matchMedia?.('(pointer: coarse)').matches)touchMode=false;$('#home').hidden=true;hud.hidden=false;$('#hudbar').hidden=false;$('#touch').hidden=!touchMode;badge();
 message(i===1?(touchMode?'Hold + to accelerate, then pull the stick up':'Hold W for power · ↑ to lift off at '+Math.ceil(P.vs*1.05)+' kt'):i===2?'Gear down · tap ↓ for a gentle descent':touchMode?'Left stick to fly · + and − for power':'Arrows to fly · W / S power · C view · M map',4)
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
 $('#report').textContent=good?'Touchdown at '+Math.round(l.sink*196.85)+' ft/min. '+logged+' landings · best '+best+'/100.':'You flew '+(st.distance/1852).toFixed(1)+' NM. '+(reason==='Terrain contact'?'Watch your radio altitude and climb early over the mountains.':reason==='Runway excursion'?'Stay on the centreline. Use the brake after touchdown.':'Aim for the centreline at approximately '+Math.round(P.vs*1.25)+' knots with gear down and wings level.')
}
function bind(id,fn){$('#'+id).onclick=fn}
$('#base').innerHTML=airports.map(a=>'<option>'+a.name+' · '+a.code+'</option>').join('');
$('#light').onchange=()=>timeOfDay($('#light').selectedIndex===1);
$('.prev').onclick=()=>selectModel(selection-1);$('.next').onclick=()=>selectModel(selection+1);
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&hasTouch){touchMode=true;if(flight&&!blocked)$('#touch').hidden=false}});
bind('choose',hangar);bind('help',help);bind('quick',help);bind('fly',startFlight);bind('cam',cameraMode);bind('map',openChart);bind('pause',overlayMenu);bind('sound',audioToggle);bind('gear',gearSwitch);bind('auto',hold);bind('flap',flapSwitch);bind('return',home);bind('retry',startFlight);bind('close',closePop);
bind('mode',()=>{if(!online)return message('Solo file · open the hosted game in a separate tab for multiplayer.');publicMode=!publicMode;save('public',publicMode?'1':'0');badge();message(publicMode?'Fly now to join the public sky · 20 seats':'Private solo flight',2.5)});
$('#modal').onclick=e=>{if(e.target===$('#modal'))closePop()};
window.addEventListener('keydown',e=>{
 let k=e.code;
 if(flight&&!blocked&&k==='KeyT'){touchMode=!touchMode;$('#touch').hidden=!touchMode;return}
 if(flight&&touchMode&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){touchMode=false;$('#touch').hidden=true;rollStick=pitchStick=0}
 if(e.target.tagName==='SELECT'&&!flight)return;
 if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Space'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(popup){if(k==='Escape'||k==='KeyP'||k==='KeyM'&&popup==='chart')closePop();return}
 if(finished){if(k==='Enter')startFlight();if(k==='Escape')home();return}
 if(!flight){
 if(k==='ArrowRight'||k==='ArrowLeft')selectModel(selection+(k==='ArrowRight'?1:-1));
 if(k==='Enter'&&e.target.tagName!=='BUTTON')startFlight();return}
 keys.add(k);
 const cmd={KeyC:cameraMode,KeyG:gearSwitch,KeyF:flapSwitch,KeyH:hold,KeyV:audioToggle,KeyM:openChart,KeyP:overlayMenu,Escape:overlayMenu};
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
let last=0;
function loop(ms){
 let dt=last?clamp((ms-last)/1000,0,.1):0;last=ms;clock+=dt;uni.clock.value=clock;
 if(alertTime>0&&(alertTime-=dt)<=0)$('#alert').hidden=true;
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
selectModel(selection);timeOfDay(false);badge();requestAnimationFrame(loop)

}
