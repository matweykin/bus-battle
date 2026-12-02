import http from 'node:http';
import https from 'node:https';
import {readFileSync,existsSync,mkdirSync,writeFileSync,renameSync} from 'node:fs';
import {resolve,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WebSocketServer,WebSocket} from 'ws';
import QRCode from 'qrcode';
import {Game,defaults} from './game.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),data=resolve(process.env.DATA_DIR||resolve(root,'data'));mkdirSync(data,{recursive:true});
let saved={};try{saved=JSON.parse(readFileSync(resolve(data,'state.json'),'utf8'));}catch{}
export const game=new Game(saved.project,saved.history||[]);
const adminPort=Number(process.env.ADMIN_PORT||3210),guestPort=Number(process.env.GUEST_PORT||3211);
const guestHost=process.env.GUEST_HOST||'127.0.0.1';
const tls=process.env.TLS_CERT&&process.env.TLS_KEY?{cert:readFileSync(process.env.TLS_CERT),key:readFileSync(process.env.TLS_KEY)}:null;
const joinURL=process.env.JOIN_URL||`${tls?'https':'http'}://localhost:${guestPort}`;
const publicOrigin=new URL(joinURL).origin;
let revision=0;
function save(){const path=resolve(data,'state.json');writeFileSync(path+'.tmp',JSON.stringify({project:game.project,history:game.history}));renameSync(path+'.tmp',path);}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.ttf':'font/ttf','.svg':'image/svg+xml'};
function send(res,status,value,type='application/json'){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Permissions-Policy':'accelerometer=(self), gyroscope=(self)','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; media-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; object-src 'none'; frame-ancestors 'none'"});res.end(type==='application/json'?JSON.stringify(value):value);}
function validAdmin(req){return req.headers.host===`127.0.0.1:${adminPort}`&&(!req.headers.origin||req.headers.origin===`http://127.0.0.1:${adminPort}`)&&(!req.headers['sec-fetch-site']||['same-origin','none'].includes(req.headers['sec-fetch-site']));}
async function body(req){let s='';for await(const chunk of req){s+=chunk;if(Buffer.byteLength(s)>12_000_000)throw Error('Файл слишком большой');}return JSON.parse(s||'{}');}
function projectPatch(p){
 const d={...game.project};if(p.title!==undefined)d.title=String(p.title).slice(0,100);
 if(p.duration!==undefined){const n=Number(p.duration);if(!Number.isFinite(n)||n<90||n>900)throw Error('Длительность 90–900 секунд');d.duration=n;}
 if(p.mode!==undefined){if(!['phones','sensors'].includes(p.mode))throw Error('Неверный режим');d.mode=p.mode;}
 for(const field of ['names','colors','tasks'])if(p[field]!==undefined){if(!Array.isArray(p[field]))throw Error('Неверные настройки');d[field]=p[field].slice(0,field==='tasks'?20:2).map(x=>String(x).slice(0,field==='tasks'?180:40));}
 if(d.names.length!==2||d.colors.length!==2||d.colors.some(x=>!/^#[0-9a-f]{6}$/i.test(x)))throw Error('Проверьте имена и цвета');
 const media=x=>typeof x==='string'&&(x===''||/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x)||x==='/assets/logo-white.png')&&x.length<3_000_000;
 for(const field of ['partners','busImages','locations'])if(p[field]!==undefined){if(!Array.isArray(p[field])||p[field].length>(field==='partners'?6:3)||p[field].some(x=>!media(x)))throw Error('Загрузите PNG/JPG/WebP до 2 МБ');d[field]=p[field];}
 if(p.logo!==undefined){if(!media(p.logo))throw Error('Неверный логотип');d.logo=p.logo;}
 if(p.autoTasks!==undefined)d.autoTasks=!!p.autoTasks;
 if(p.musicPreset!==undefined){if(![0,1,2].includes(p.musicPreset))throw Error('Выберите встроенную тему');d.musicPreset=p.musicPreset;}
 if(p.music!==undefined){if(p.music!==''&&(!/^data:audio\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/i.test(p.music)||p.music.length>8_000_000))throw Error('Аудиофайл до 6 МБ');d.music=p.music;}
 return d;
}
async function handler(req,res,admin){
 try{
 if(admin&&!validAdmin(req))return send(res,403,{error:'Только локальная панель'});
 const url=new URL(req.url,'http://localhost'),path=url.pathname;
 if(path==='/api/health')return send(res,200,{ok:true,version:'0.1.0',https:!!tls,players:game.players.size});
 if(path.startsWith('/api/')){
  if(!admin)return send(res,404,{error:'Нет такого адреса'});
  if(req.method==='GET'&&path==='/api/state'){const s=game.snapshot(true);if(url.searchParams.has('light')){delete s.project;delete s.history;}return send(res,200,{...s,joinURL,revision});}
  if(req.method==='GET'&&path==='/api/qr')return send(res,200,await QRCode.toString(joinURL,{type:'svg',margin:2}),'image/svg+xml');
  if(req.method==='GET'&&path==='/api/updates'){
   if(!process.env.UPDATE_URL)return send(res,200,{message:'Источник обновлений пока не настроен',current:'0.1.0'});
   const u=new URL(process.env.UPDATE_URL);if(u.protocol!=='https:')throw Error('Источник обновлений должен быть HTTPS');
   const r=await fetch(u,{signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error('Источник недоступен');const v=await r.json();return send(res,200,{current:'0.1.0',version:String(v.version||'').slice(0,30),url:/^https:\/\//.test(v.url)?v.url:undefined});
  }
  if(req.method!=='POST')return send(res,405,{error:'Метод недоступен'});
  const b=await body(req);
  if(path==='/api/start')game.start();
  else if(path==='/api/reset')game.reset();
  else if(path==='/api/player'){
   const p=[...game.players.values()].find(p=>p.id===b.id);game.editPlayer(b.id,b.team,b.remove);if(b.remove&&p){const s=clients.get(p.token);if(s)s.close(4003,'Удалён организатором');clients.delete(p.token);}
  }
  else if(path==='/api/project'){if(game.phase!=='lobby')throw Error('Редактирование до старта');game.project=projectPatch(b);revision++;save();}
  else if(path==='/api/task')game.task=String(b.text||'').slice(0,180);
  else if(path==='/api/sensor')game.sensorInput(b.team,b.value);
  else if(path==='/api/virtual'){
   if(game.phase!=='lobby')throw Error('Только до старта');const count=Math.min(50,Math.max(0,Math.floor(Number(b.count)||0)));
   for(const [k,p] of game.players)if(p.virtual)game.players.delete(k);
   for(let t=0;t<2;t++)for(let n=0;n<count&&[...game.players.values()].filter(p=>p.team===t).length<50;n++){const p=game.join(`Тест ${n+1}`,t);p.virtual=true;}
  }
  else return send(res,404,{error:'Нет такого адреса'});
  return send(res,200,{ok:true});
 }
 const pages=admin?{'/':'admin.html','/screen':'screen.html'}:{'/':'phone.html','/diagnostics':'diagnostics.html'};
 let file=pages[path];if(!file){if(!/^\/(assets\/[a-zA-Z0-9_.-]+|style\.css|motion\.js|phone\.js|admin\.js|screen\.js|audio\.js)$/.test(path))return send(res,404,'Не найдено','text/plain');file=path.slice(1);if(!admin&&['admin.js','screen.js'].includes(file))return send(res,404,'Не найдено','text/plain');}
 const target=resolve(root,'public',file);if(!existsSync(target))return send(res,404,'Не найдено','text/plain');send(res,200,readFileSync(target),mime[extname(target)]||'application/octet-stream');
 }catch(e){send(res,400,{error:e.message});}
}
const local=http.createServer((q,s)=>handler(q,s,true));
const guest=tls?https.createServer(tls,(q,s)=>handler(q,s,false)):http.createServer((q,s)=>handler(q,s,false));
const wss=new WebSocketServer({noServer:true,maxPayload:2048}),clients=new Map();
guest.on('upgrade',(req,socket,head)=>{if(req.url!=='/ws'||!req.headers.origin||![publicOrigin,`${tls?'https':'http'}://localhost:${guestPort}`,`${tls?'https':'http'}://127.0.0.1:${guestPort}`].includes(req.headers.origin)){socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));});
wss.on('connection',ws=>{
 let token=null,lastInput=0,windowStart=Date.now(),messages=0;ws.alive=true;ws.on('pong',()=>ws.alive=true);
 ws.on('message',raw=>{
  try{
   if(Date.now()-windowStart>1000){windowStart=Date.now();messages=0;}if(++messages>25)return ws.close(1008,'Слишком часто');
   const m=JSON.parse(raw);if(m.type==='join'){
    if(token)throw Error('Уже подключены');const p=game.join(m.name,m.team,m.token);const prior=clients.get(p.token);if(prior&&prior!==ws)prior.close(4001,'Новое соединение');token=p.token;ws.playerToken=token;clients.set(token,ws);ws.send(JSON.stringify({type:'joined',token:p.token,id:p.id,name:p.name,team:p.team}));
   }else if(m.type==='input'&&token&&Date.now()-lastInput>=65){lastInput=Date.now();game.input(token,m.value);}
   else if(m.type==='ping')ws.send(JSON.stringify({type:'pong',time:m.time}));
  }catch(e){ws.send(JSON.stringify({type:'error',message:e.message}));}
 });
 ws.on('close',()=>{if(token&&clients.get(token)===ws){clients.delete(token);const p=game.players.get(token);if(p){p.connected=false;p.value=0;}}});
});
let previous=performance.now(),lastPhase=game.phase;
const ticker=setInterval(()=>{const now=performance.now();game.tick((now-previous)/1000);previous=now;if(game.phase==='finished'&&lastPhase!=='finished'){revision++;save();};lastPhase=game.phase;},50);
const broadcast=setInterval(()=>{const snapshot=game.snapshot();snapshot.project={title:game.project.title,names:game.project.names,mode:game.project.mode};delete snapshot.players;delete snapshot.top;for(const ws of wss.clients)if(ws.readyState===WebSocket.OPEN){if(ws.bufferedAmount>1_000_000)ws.terminate();else {const p=game.players.get(ws.playerToken);ws.send(JSON.stringify({type:'state',...snapshot,me:p?{id:p.id,team:p.team}:null}));}}},100);
const heartbeat=setInterval(()=>{for(const ws of wss.clients){if(!ws.alive)ws.terminate();else{ws.alive=false;ws.ping();}}},10000);
local.listen(adminPort,'127.0.0.1',()=>console.log(`Организатор: http://127.0.0.1:${adminPort}\nЭкран: http://127.0.0.1:${adminPort}/screen`));
guest.listen(guestPort,guestHost,()=>console.log(`Гости: ${joinURL}\nHTTPS: ${tls?'включён; доверие телефонов проверить':'не настроен; датчики телефона не считать проверенными'}`));
for(const s of [local,guest])s.on('error',e=>{console.error(e.message);process.exit(1);});
function close(){save();for(const t of [ticker,broadcast,heartbeat])clearInterval(t);for(const ws of wss.clients)ws.terminate();local.close();guest.close();}
process.on('SIGTERM',()=>{close();process.exit(0);});process.on('SIGINT',()=>{close();process.exit(0);});
