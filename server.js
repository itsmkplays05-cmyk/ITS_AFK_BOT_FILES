// Its Bot Panel - Made by Mayank Keer
const http=require('http'),fs=require('fs'),path=require('path'),net=require('net'),crypto=require('crypto');
const mineflayer=require('mineflayer');
process.on('uncaughtException',e=>console.log('uncaught:',e.message));
process.on('unhandledRejection',e=>console.log('unhandled:',e&&e.message));
const PORT=process.env.PORT||3000,PASS=process.env.PANEL_PASSWORD||'',CDIR=process.env.CONFIG_DIR||__dirname,T0=Date.now();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// ---------- per-bot config files: bot1.json, bot2.json, ... ----------
const DEFAULTS={name:'',enabled:true,autostart:true,host:'',port:25565,username:'',version:'',joinCommands:[],
 afk:{enabled:true,minSeconds:10,maxSeconds:30,forward:true,jump:true,forwardMs:150,returnBack:true},
 autoMessage:{enabled:false,text:'',everySeconds:300},reconnect:{enabled:true,delaySeconds:10},discord:{webhook:'',events:{}}};
const isO=x=>x&&typeof x==='object'&&!Array.isArray(x);
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=isO(b[k])&&isO(a[k])?merge(a[k],b[k]):b[k];return o};
let cfgs=[];const rt={},clients=new Set();
function loadAll(){let files=[];
 try{files=fs.readdirSync(CDIR).filter(f=>/^bot[\w-]*\.json$/i.test(f)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).slice(0,10)}catch{}
 cfgs=files.map(f=>{const id=f.replace(/\.json$/i,'');let c,err='';
  try{c=merge(DEFAULTS,JSON.parse(fs.readFileSync(path.join(CDIR,f),'utf8')))}catch(e){c=merge(DEFAULTS,{});err='Invalid JSON in '+f}
  if(!err){if(!String(c.host||'').trim())err='Set "host" in '+f;else if(!String(c.username||'').trim())err='Set "username" in '+f}
  c.id=id;c.file=f;c.err=err;c.name=c.name||id;c.port=+c.port||25565;return c})}
loadAll();setInterval(loadAll,5000);
const R=id=>rt[id]||(rt[id]={bot:null,status:'stopped',logs:[],timers:[],want:false,cd:{},fails:0,reconnects:0});
const cfg=id=>cfgs.find(c=>c.id===id);
function log(id,m){const r=R(id);r.logs.push(new Date().toLocaleTimeString()+'  '+m);if(r.logs.length>500)r.logs.shift()}
const HOSTILE=new Set('zombie,skeleton,creeper,spider,cave_spider,enderman,witch,pillager,vindicator,evoker,ravager,husk,drowned,stray,phantom,blaze,ghast,wither_skeleton,slime,silverfish,guardian,hoglin,piglin_brute,warden,zombie_villager,magma_cube,vex,wither'.split(','));
const fp=p=>[p.x,p.y,p.z].map(n=>Math.round(n)).join(', ');
function near(bot,f,max){let b=null,bd=max;for(const e of Object.values(bot.entities)){if(e===bot.entity||!f(e))continue;const d=e.position.distanceTo(bot.entity.position);if(d<bd){bd=d;b=e}}return b&&{e:b,d:bd}}
// ---------- Discord (per-bot webhook) ----------
const Q=[];let busy=false;
async function pump(){if(busy)return;busy=true;
 while(Q.length){const it=Q[0];
  try{const r=await fetch(it.url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(it.body)});
   if(r.status===429){const j=await r.json().catch(()=>({}));await sleep((j.retry_after||2)*1000);continue}Q.shift()}
  catch{if(++it.tries>40)Q.shift();else await sleep(15000)}
  await sleep(1200)}
 busy=false}
function notify(id,key,text,color=0x5865f2,cool=0,sub=''){const c=cfg(id),r=R(id);if(!c)return;
 const url=String(c.discord.webhook||'').trim();if(!url)return;if(isO(c.discord.events)&&c.discord.events[key]===false)return;
 const k=key+sub,now=Date.now();if(cool&&r.cd[k]&&now-r.cd[k]<cool*1000)return;r.cd[k]=now;
 log(id,'[discord] '+text);
 if(Q.length>200)Q.shift();Q.push({url,tries:0,body:{username:'Its Bot Panel',embeds:[{title:c.name+' ('+c.username+')',description:text,color,timestamp:new Date().toISOString()}]}});pump()}
let netUp=true;
const probe=()=>new Promise(res=>{const s=net.connect({host:'1.1.1.1',port:53,timeout:4000});s.on('connect',()=>{s.destroy();res(true)});s.on('error',()=>res(false));s.on('timeout',()=>{s.destroy();res(false)})});
setInterval(async()=>{const o=await probe();if(o===netUp)return;netUp=o;
 cfgs.forEach(c=>{if(R(c.id).want)notify(c.id,'net',o?'🌐 Internet is back':'📵 Internet connection lost',o?0x43b581:0xf04747)})},10000);
// ---------- state for the panel (never includes host/webhook) ----------
function view(c){const r=R(c.id),b=r.bot,e=b&&b.entity,v={id:c.id,name:c.name,username:c.username,file:c.file,err:c.err,enabled:c.enabled,status:c.err&&!r.bot?'config':r.status,logs:r.logs.slice(-150),
 pos:e?fp(e.position):null,health:b&&b.health!=null?Math.round(b.health):null,food:b&&b.food!=null?b.food:null,players:0,plist:[],inv:[],nearby:[],slot:b?b.quickBarSlot:0,
 up:r.since&&r.status==='online'?Math.floor((Date.now()-r.since)/1000):0,reconnects:r.reconnects,ping:b&&b.player?b.player.ping:null};
 if(b&&b.players){const n=Object.keys(b.players);v.players=n.length;v.plist=n.slice(0,60)}
 if(e){try{v.inv=b.inventory.items().map(i=>({n:i.name,c:i.count,s:i.slot}));
  v.nearby=Object.values(b.entities).filter(x=>x!==e&&(x.type==='player'||HOSTILE.has(x.name))).map(x=>({n:x.username||x.name,t:x.type,d:+x.position.distanceTo(e.position).toFixed(1),p:fp(x.position)})).sort((a,b)=>a.d-b.d).slice(0,15)}catch{}}
 return v}
setInterval(()=>{if(!clients.size)return;const d='data: '+JSON.stringify({bots:cfgs.map(view),up:Math.floor((Date.now()-T0)/1000)})+'\n\n';clients.forEach(x=>x.write(d))},1000);
// ---------- bot logic ----------
const clr=r=>{r.timers.forEach(t=>{clearInterval(t);clearTimeout(t)});r.timers=[]};
const pulse=(bot,k,ms)=>{bot.setControlState(k,true);setTimeout(()=>{try{bot.setControlState(k,false)}catch{}},ms)};
// Anti-AFK movement (CrustyAFK style): every random min..max seconds do a tiny forward step OR a small hop
function afk(id){const c=cfg(id),r=R(id),bot=r.bot;if(!c||!bot)return;
 const a=c.afk;
 if(a.enabled){const mn=Math.max(1,+a.minSeconds||10),mx=Math.max(mn,+a.maxSeconds||30),nx=()=>(mn+Math.random()*(mx-mn))*1000;let dir=1;
  const step=()=>{if(r.bot!==bot)return;const live=cfg(id)||c,o=[];if(live.afk.forward!==false)o.push('f');if(live.afk.jump!==false)o.push('j');
   if(o.length){const x=o[Math.floor(Math.random()*o.length)],ms=Math.max(50,+live.afk.forwardMs||150);
    if(x==='f'){pulse(bot,dir>0?'forward':'back',ms);if(live.afk.returnBack!==false)dir=-dir}else pulse(bot,'jump',200)}
   r.timers.push(setTimeout(step,nx()))};
  r.timers.push(setTimeout(step,nx()))}
 const m=c.autoMessage;if(m.enabled&&m.text&&+m.everySeconds>0)r.timers.push(setInterval(()=>r.bot&&r.bot.chat(String((cfg(id)||c).autoMessage.text)),Math.max(5,+m.everySeconds)*1000))}
function start(id,manual){loadAll();const c=cfg(id),r=R(id);if(!c)return;if(manual)r.fails=0;
 if(!c.enabled){log(id,'Disabled in '+c.file+' ("enabled": false)');r.status='stopped';return}
 if(c.err){log(id,c.err);r.status='config';r.want=false;return}
 r.want=true;if(r.bot)return;r.status='connecting';r.lastKick='';r.ready=false;r.t0=Date.now();
 const o={host:c.host.trim(),port:c.port,username:c.username.trim(),viewDistance:'tiny',checkTimeoutInterval:60000};if(c.version)o.version=String(c.version);
 let bot;try{bot=mineflayer.createBot(o)}catch(e){log(id,'Error: '+e.message);r.status='stopped';r.want=false;return}
 r.bot=bot;log(id,'Connecting...');
 bot.once('login',()=>{r.status='online';log(id,'Logged in')});
 bot.once('spawn',()=>{r.since=Date.now();
  notify(id,r.wasDown?'rejoin':'join',r.wasDown?'🔁 Rejoined the server':'✅ Joined the server',0x43b581);r.wasDown=false;
  (Array.isArray(c.joinCommands)?c.joinCommands:String(c.joinCommands).split('\n')).map(s=>String(s).trim()).filter(Boolean).forEach((m,i)=>setTimeout(()=>r.bot===bot&&bot.chat(m),1500*(i+1)));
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
 bot.on('end',()=>{clr(r);r.bot=null;r.since=0;const cc=cfg(id)||c,lived=Date.now()-(r.t0||0);
  if(r.want)notify(id,'leave','🔴 Disconnected'+(r.lastKick?': '+r.lastKick.slice(0,300):''),0xf04747);
  if(r.want&&cc.reconnect.enabled){r.fails=lived<20000?r.fails+1:0;const d=Math.max(3,+cc.reconnect.delaySeconds||10)+Math.min(r.fails*5,110);
   r.status='reconnecting';r.wasDown=true;r.reconnects++;log(id,'Reconnecting in '+d+'s');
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
// ---------- optional password gate (only if PANEL_PASSWORD env is set) ----------
const sess=new Map(),fails={};
const authed=q=>{if(!PASS)return true;const m=/ibp=(\w+)/.exec(q.headers.cookie||'');return !!m&&(sess.get(m[1])||0)>Date.now()};
const okpw=p=>{const a=crypto.createHash('sha256').update(String(p)).digest(),b=crypto.createHash('sha256').update(PASS).digest();return crypto.timingSafeEqual(a,b)};
const body=q=>new Promise(res=>{let s='';q.on('data',d=>{s+=d;if(s.length>1e6)q.destroy()});q.on('end',()=>{try{res(JSON.parse(s||'{}'))}catch{res({})}})});
http.createServer(async(q,s)=>{
 const u=q.url.split('?')[0],json=(o,c=200,h={})=>{s.writeHead(c,{'Content-Type':'application/json',...h});s.end(JSON.stringify(o))};
 try{
 if(u==='/'||u==='/index.html'){s.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return s.end(fs.readFileSync(path.join(__dirname,'index.html')))}
 if(u==='/api/login'&&q.method==='POST'){const b=await body(q),ip=q.socket.remoteAddress,f=fails[ip]||{n:0,t:0};
  if(f.n>=5&&Date.now()-f.t<60000)return json({error:'Too many attempts, wait 1 minute'},429);
  if(PASS&&okpw(b.password||'')){const t=crypto.randomBytes(24).toString('hex');sess.set(t,Date.now()+30*864e5);delete fails[ip];return json({ok:1},200,{'Set-Cookie':'ibp='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000'})}
  fails[ip]={n:f.n+1,t:Date.now()};return json({error:'Wrong password'},401)}
 if(!authed(q))return json({error:'auth'},401);
 if(u==='/api/events'){s.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});clients.add(s);q.on('close',()=>clients.delete(s));return}
 if(u==='/api/bots'&&q.method==='GET')return json(cfgs.map(view));
 if(u==='/api/reload'&&q.method==='POST'){loadAll();return json({ok:1,bots:cfgs.length})}
 let m=u.match(/^\/api\/all\/(start|stop|restart)$/);
 if(m&&q.method==='POST'){loadAll();const a=m[1];cfgs.forEach((c,i)=>{if(a==='stop')stop(c.id);else if(a==='start')setTimeout(()=>start(c.id,true),i*1500);else{stop(c.id);setTimeout(()=>start(c.id,true),3000+i*1500)}});return json({ok:1})}
 m=u.match(/^\/api\/bots\/([\w-]+)\/(\w+)$/);if(!m||q.method!=='POST')return json({error:'not found'},404);
 const [,id,act]=m,b=await body(q),c=cfg(id);if(!c)return json({error:'no bot'},404);
 if(act==='start'){start(id,true);return json({ok:1})}
 if(act==='stop'){stop(id);return json({ok:1})}
 if(act==='restart'){stop(id);setTimeout(()=>start(id,true),3000);return json({ok:1})}
 const bot=R(id).bot;if(!bot||!bot.entity)return json({error:'bot offline'},400);
 if(act==='chat'){bot.chat(String(b.text||'').slice(0,256));return json({ok:1})}
 if(act==='control'){ctl(bot,b);return json({ok:1})}
 json({error:'bad'},400)}catch(e){json({error:e.message},500)}
}).listen(PORT,'0.0.0.0',()=>{console.log('Its Bot Panel -> http://localhost:'+PORT+'  ('+cfgs.length+' bot configs loaded)');
 cfgs.filter(c=>c.enabled&&c.autostart&&!c.err).forEach((c,i)=>setTimeout(()=>start(c.id),i*3000))});
