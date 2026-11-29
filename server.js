const http=require('http'),fs=require('fs'),path=require('path'),net=require('net'),crypto=require('crypto');
const mineflayer=require('mineflayer');
process.on('uncaughtException',e=>console.log('uncaught:',e.message));
process.on('unhandledRejection',e=>console.log('unhandled:',e&&e.message));
const PORT=process.env.PORT||3000,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DIR=process.env.DATA_DIR||path.join(__dirname,'data');fs.mkdirSync(DIR,{recursive:true});
const rd=(f,d)=>{try{return JSON.parse(fs.readFileSync(path.join(DIR,f),'utf8'))}catch{return d}};
const wr=(f,o)=>fs.writeFileSync(path.join(DIR,f),JSON.stringify(o,null,2));
let cfgs=rd('bots.json',[]),settings={webhook:'',panelName:'Its Bot Panel',accent:'green',theme:'auto',maxBots:3,compact:false,logLines:150,defReconnect:true,defAfk:true,...rd('settings.json',{})};
const save=()=>wr('bots.json',cfgs);
// ---- auth ----
let auth=rd('auth.json',{});const sess=new Map(),fails={};
const hp=(p,s)=>crypto.scryptSync(String(p),s,32).toString('hex');
const setpw=p=>{const salt=crypto.randomBytes(8).toString('hex');auth={salt,hash:hp(p,salt)};wr('auth.json',auth)};
if(process.argv[2]==='setpw'){setpw(process.argv[3]||'');console.log('password set');process.exit(0)}
if(process.env.PANEL_PASSWORD&&process.argv[2]!=='setpw')setpw(process.env.PANEL_PASSWORD);
else if(!auth.hash){const p=crypto.randomBytes(5).toString('hex');setpw(p);console.log('No password set. Temporary password: '+p+'  (change with: itspanel password NEW)')}
const okpw=p=>{try{return crypto.timingSafeEqual(Buffer.from(hp(p,auth.salt)),Buffer.from(auth.hash))}catch{return false}};
const authed=q=>{const m=/ibp=(\w+)/.exec(q.headers.cookie||'');return !!m&&(sess.get(m[1])||0)>Date.now()};
const rt={},clients=new Set();
const R=id=>rt[id]||(rt[id]={bot:null,status:'stopped',logs:[],timers:[],want:false,cd:{}});
const cfg=id=>cfgs.find(c=>c.id===id);
function log(id,m){const r=R(id);r.logs.push(new Date().toLocaleTimeString()+'  '+m);if(r.logs.length>500)r.logs.shift()}
const HOSTILE=new Set('zombie,skeleton,creeper,spider,cave_spider,enderman,witch,pillager,vindicator,evoker,ravager,husk,drowned,stray,phantom,blaze,ghast,wither_skeleton,slime,silverfish,guardian,hoglin,piglin_brute,warden,zombie_villager,magma_cube,vex,wither'.split(','));
const fp=p=>[p.x,p.y,p.z].map(n=>Math.round(n)).join(', ');
function near(bot,f,max){let b=null,bd=max;for(const e of Object.values(bot.entities)){if(e===bot.entity||!f(e))continue;const d=e.position.distanceTo(bot.entity.position);if(d<bd){bd=d;b=e}}return b&&{e:b,d:bd}}
// ---- Discord ----
const Q=[];let busy=false;
async function pump(){if(busy)return;busy=true;
 while(Q.length){const it=Q[0];
  try{const r=await fetch(it.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(it.body)});
   if(r.status===429){const j=await r.json().catch(()=>({}));await sleep((j.retry_after||2)*1000);continue}Q.shift()}
  catch{if(++it.tries>40)Q.shift();else await sleep(15000)}
  await sleep(1200)}
 busy=false}
function notify(id,key,text,color=0x5865f2,cool=0,sub=''){const c=cfg(id),r=R(id);if(!c)return;
 const url=c.webhook||settings.webhook;if(!url)return;if(c.notify&&c.notify[key]===false)return;
 const k=key+sub,now=Date.now();if(cool&&r.cd[k]&&now-r.cd[k]<cool*1000)return;r.cd[k]=now;
 log(id,'[discord] '+text);
 if(Q.length>200)Q.shift();Q.push({url,tries:0,body:{username:settings.panelName||'Its Bot Panel',embeds:[{title:c.name+' ('+c.username+')',description:text,color,timestamp:new Date().toISOString()}]}});pump()}
let netUp=true;
const probe=()=>new Promise(res=>{const s=net.connect({host:'1.1.1.1',port:53,timeout:4000});s.on('connect',()=>{s.destroy();res(true)});s.on('error',()=>res(false));s.on('timeout',()=>{s.destroy();res(false)})});
setInterval(async()=>{const o=await probe();if(o===netUp)return;netUp=o;
 cfgs.forEach(c=>{if(R(c.id).want)notify(c.id,'net',o?'🌐 Internet is back':'📵 Internet connection lost',o?0x43b581:0xf04747)})},10000);
// ---- state for GUI ----
function view(c){const r=R(c.id),b=r.bot,e=b&&b.entity,v={...c,status:r.status,logs:r.logs.slice(-(settings.logLines||150)),pos:e?fp(e.position):null,
 health:b&&b.health!=null?Math.round(b.health):null,food:b&&b.food!=null?b.food:null,players:b&&b.players?Object.keys(b.players).length:0,inv:[],nearby:[],slot:b?b.quickBarSlot:0};
 if(e){try{v.inv=b.inventory.items().map(i=>({n:i.name,c:i.count,s:i.slot}));
  v.nearby=Object.values(b.entities).filter(x=>x!==e&&(x.type==='player'||HOSTILE.has(x.name))).map(x=>({n:x.username||x.name,t:x.type,d:+x.position.distanceTo(e.position).toFixed(1),p:fp(x.position)})).sort((a,b)=>a.d-b.d).slice(0,15)}catch{}}
 return v}
setInterval(()=>{if(!clients.size)return;const d='data: '+JSON.stringify(cfgs.map(view))+'\n\n';clients.forEach(x=>x.write(d))},1000);
// ---- bot logic ----
const clr=r=>{r.timers.forEach(t=>clearInterval(t));r.timers=[]};
const pulse=(bot,k,ms)=>{bot.setControlState(k,true);setTimeout(()=>bot.setControlState(k,false),ms)};
function afk(id){const c=cfg(id),r=R(id),bot=r.bot;clr(r);if(!c||!bot)return;
 if(c.afk)r.timers.push(setInterval(()=>{if(!r.bot)return;const a=Math.floor(Math.random()*4);
  if(a===0)pulse(bot,'jump',300);else if(a===1)bot.look(Math.random()*6.28,(Math.random()-.5),false);
  else if(a===2)pulse(bot,'forward',600);else pulse(bot,'sneak',400)},Math.max(2,c.afkSec||15)*1000));
 if(c.autoMsg&&c.autoMsgSec)r.timers.push(setInterval(()=>r.bot&&r.bot.chat(c.autoMsg),c.autoMsgSec*1000))}
function start(id){const c=cfg(id),r=R(id);if(!c)return;r.want=true;if(r.bot)return;r.status='connecting';r.lastKick='';r.ready=false;
 const o={host:c.host,port:+c.port||25565,username:c.username,viewDistance:'tiny',checkTimeoutInterval:60000};if(c.version)o.version=c.version;
 let bot;try{bot=mineflayer.createBot(o)}catch(e){log(id,'Error: '+e.message);r.status='stopped';r.want=false;return}
 r.bot=bot;log(id,'Connecting to '+c.host+':'+o.port);
 bot.once('login',()=>{r.status='online';log(id,'Logged in')});
 bot.once('spawn',()=>{
  notify(id,r.wasDown?'rejoin':'join',r.wasDown?'🔁 Rejoined the server':'✅ Joined '+c.host,0x43b581);r.wasDown=false;
  (cfg(id).joinCommands||'').split('\n').map(s=>s.trim()).filter(Boolean).forEach((m,i)=>setTimeout(()=>r.bot&&r.bot.chat(m),1500*(i+1)));
  afk(id);setTimeout(()=>r.ready=true,6000);
  r.timers.push(setInterval(()=>{if(!bot.entity)return;const me=bot.entity.position;
   for(const e of Object.values(bot.entities)){if(e===bot.entity)continue;const d=e.position.distanceTo(me);
    if(e.type==='player'&&d<32)notify(id,'player',`👤 **${e.username}** nearby, ${d.toFixed(0)}m away at ${fp(e.position)}`,0x5865f2,120,e.username);
    else if(HOSTILE.has(e.name)&&d<10)notify(id,'mob',`🧟 **${e.name}** ${d.toFixed(0)}m away`,0xfaa61a,60,e.name)}
   if(!r.last||me.distanceTo(r.last)>15){if(r.last)notify(id,'move','📍 Bot moved to '+fp(me),0x5865f2,30);r.last=me.clone()}},2000))});
 bot.on('health',()=>{if(bot.health>0&&bot.health<=6)notify(id,'health',`❤️ Low health: ${Math.round(bot.health)}/20`,0xf04747,60);
  if(bot.food!=null&&bot.food<=6)notify(id,'food',`🍗 Low food: ${bot.food}/20`,0xfaa61a,300)});
 bot.on('death',()=>{log(id,'Died');notify(id,'health','💀 Bot died',0xf04747,10,'d')});
 bot.on('entityHurt',e=>{if(e!==bot.entity)return;const a=near(bot,x=>x.type==='player'||HOSTILE.has(x.name),6);
  notify(id,'attack',`⚔️ Bot took damage${a?' — likely from **'+(a.e.username||a.e.name)+'**':''} (HP ${Math.round(bot.health)})`,0xf04747,10)});
 bot.on('playerJoined',p=>{if(r.ready&&p.username!==bot.username)notify(id,'player','➕ **'+p.username+'** joined the server',0x43b581,0,'j'+p.username)});
 bot.on('playerLeft',p=>{if(r.ready)notify(id,'player','➖ **'+p.username+'** left the server',0x747f8d,0,'l'+p.username)});
 bot.on('chat',(u,m)=>{if(u!==bot.username&&m.toLowerCase().includes(bot.username.toLowerCase()))notify(id,'chat',`💬 **${u}**: ${m}`)});
 bot.on('messagestr',m=>log(id,m));
 bot.on('kicked',x=>{r.lastKick=typeof x==='string'?x:JSON.stringify(x);log(id,'Kicked: '+r.lastKick)});
 bot.on('error',e=>log(id,'Error: '+e.message));
 bot.on('end',()=>{clr(r);r.bot=null;const cc=cfg(id);
  if(r.want)notify(id,'leave','🔴 Disconnected'+(r.lastKick?': '+r.lastKick.slice(0,300):''),0xf04747);
  if(r.want&&cc&&cc.autoReconnect){const d=Math.max(3,cc.reconnectSec||10);r.status='reconnecting';r.wasDown=true;
   notify(id,'rejoin',`⏳ Auto-rejoin in ${d}s`,0xfaa61a);setTimeout(()=>{if(r.want&&!r.bot)start(id)},d*1000)}
  else{r.status='stopped';r.want=false;log(id,'Stopped')}
  bot.removeAllListeners();r.last=null;if(global.gc)setTimeout(()=>global.gc(),2000)})}
function stop(id){const r=R(id);r.want=false;clr(r);if(r.bot)r.bot.quit();else r.status='stopped'}
const KEYS=['forward','back','left','right','jump','sprint','sneak'];
function ctl(bot,b){const t=()=>near(bot,e=>e.type==='player'||HOSTILE.has(e.name),5);
 if(b.clear)bot.clearControlStates();
 else if(KEYS.includes(b.key))bot.setControlState(b.key,!!b.value);
 else if(b.key==='turn')bot.look(bot.entity.yaw+(+b.value||0),bot.entity.pitch,false);
 else if(b.do==='attack'){const x=t();if(x)bot.attack(x.e)}
 else if(b.do==='use')bot.activateItem();
 else if(b.do==='slot')bot.setQuickBarSlot(Math.max(0,Math.min(8,+b.value)));
 else if(b.do==='drop'){const i=bot.inventory.items().find(i=>i.slot===+b.value);if(i)bot.tossStack(i)}
 else if(b.do==='lookat'){const x=near(bot,e=>e.type==='player',30);if(x)bot.lookAt(x.e.position.offset(0,1.6,0))}
 else if(b.do==='respawn')bot.respawn()}
const body=q=>new Promise(res=>{let s='';q.on('data',d=>s+=d);q.on('end',()=>{try{res(JSON.parse(s||'{}'))}catch{res({})}})});
http.createServer(async(q,s)=>{
 const u=q.url.split('?')[0],json=(o,c=200)=>{s.writeHead(c,{'Content-Type':'application/json'});s.end(JSON.stringify(o))};
 try{
 if(u==='/'||u==='/index.html'){s.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return s.end(fs.readFileSync(path.join(__dirname,'index.html')))}
 if(u==='/api/public')return json({panelName:settings.panelName,accent:settings.accent,theme:settings.theme});
 if(u==='/api/login'&&q.method==='POST'){const b=await body(q),ip=q.socket.remoteAddress,f=fails[ip]||{n:0,t:0};
  if(f.n>=5&&Date.now()-f.t<60000)return json({error:'Too many attempts, wait 1 minute'},429);
  if(okpw(b.password||'')){const t=crypto.randomBytes(24).toString('hex');sess.set(t,Date.now()+30*864e5);delete fails[ip];
   s.writeHead(200,{'Content-Type':'application/json','Set-Cookie':'ibp='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000'});return s.end('{"ok":1}')}
  fails[ip]={n:f.n+1,t:Date.now()};return json({error:'Wrong password'},401)}
 if(!authed(q))return json({error:'auth'},401);
 if(u==='/api/logout'){sess.clear();s.writeHead(200,{'Content-Type':'application/json','Set-Cookie':'ibp=; Path=/; Max-Age=0'});return s.end('{"ok":1}')}
 if(u==='/api/password'&&q.method==='POST'){const b=await body(q);if(!okpw(b.old||''))return json({error:'Current password is wrong'},400);
  if(String(b.new||'').length<6)return json({error:'Minimum 6 characters'},400);setpw(b.new);return json({ok:1})}
 if(u==='/api/events'){s.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});clients.add(s);q.on('close',()=>clients.delete(s));return}
 if(u==='/api/settings'){if(q.method==='PUT'){const b=await body(q),S=settings;
  if('webhook' in b)S.webhook=String(b.webhook||'').trim();
  if('panelName' in b)S.panelName=String(b.panelName||'').trim().slice(0,40)||'Its Bot Panel';
  if(['green','steve','diamond','redstone','gold','amethyst'].includes(b.accent))S.accent=b.accent;
  if(['auto','light','dark'].includes(b.theme))S.theme=b.theme;
  if('maxBots' in b)S.maxBots=Math.max(1,Math.min(20,+b.maxBots||3));
  if('compact' in b)S.compact=!!b.compact;
  if('logLines' in b)S.logLines=Math.max(50,Math.min(500,+b.logLines||150));
  if('defReconnect' in b)S.defReconnect=!!b.defReconnect;
  if('defAfk' in b)S.defAfk=!!b.defAfk;
  wr('settings.json',S)}return json(settings)}
 if(u==='/api/test'){const b=await body(q),url=b.webhook||settings.webhook;if(!url)return json({error:'No webhook set'},400);
  Q.push({url,tries:35,body:{username:settings.panelName||'Its Bot Panel',embeds:[{title:settings.panelName||'Its Bot Panel',description:'✅ Discord notifications work!',color:0x43b581}]}});pump();return json({ok:1})}
 const m=u.match(/^\/api\/bots(?:\/([^/]+))?(?:\/(\w+))?$/);if(!m)return json({error:'not found'},404);
 const [,id,act]=m,b=q.method==='GET'?{}:await body(q);
 if(!id&&q.method==='GET')return json(cfgs.map(view));
 if(!id&&q.method==='POST'){if(cfgs.length>=settings.maxBots)return json({error:'Limit reached: max '+settings.maxBots+' bots (raise it in Settings)'},400);
  const c={id:Date.now().toString(36),...b};cfgs.push(c);save();if(c.autostart)start(c.id);return json(c)}
 const c=cfg(id);if(!c)return json({error:'no bot'},404);
 if(!act&&q.method==='PUT'){Object.assign(c,b,{id});save();return json(c)}
 if(!act&&q.method==='DELETE'){stop(id);cfgs=cfgs.filter(x=>x.id!==id);delete rt[id];save();return json({ok:1})}
 if(act==='start'){start(id);return json({ok:1})}
 if(act==='stop'){stop(id);return json({ok:1})}
 if(act==='restart'){stop(id);setTimeout(()=>start(id),3000);return json({ok:1})}
 const bot=R(id).bot;if(!bot||!bot.entity)return json({error:'bot offline'},400);
 if(act==='chat'){bot.chat(String(b.text||''));return json({ok:1})}
 if(act==='control'){ctl(bot,b);return json({ok:1})}
 json({error:'bad'},400)}catch(e){json({error:e.message},500)}
 }).listen(PORT,'0.0.0.0',()=>{console.log('Its Bot Panel -> http://localhost:'+PORT);cfgs.filter(c=>c.autostart).forEach((c,i)=>setTimeout(()=>start(c.id),i*3000))});
