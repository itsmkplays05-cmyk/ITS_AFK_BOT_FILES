// Its Bot Panel - Made by Mayank Keer
const http=require('http'),fs=require('fs'),path=require('path'),net=require('net'),crypto=require('crypto');
let DEPFIX='';
const MINMF='4.39.0';
function pkgVer(m){for(const f of[()=>require.resolve(m+'/package.json'),()=>path.join(__dirname,'node_modules',m,'package.json')]){try{return JSON.parse(fs.readFileSync(f(),'utf8')).version}catch{}}return''}
const verCmp=(a,b)=>{const x=String(a).split('.').map(n=>parseInt(n)||0),y=String(b).split('.').map(n=>parseInt(n)||0);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0};
(function ensureDeps(){
 // an old mineflayer cannot join the newest Minecraft versions (1.21.9+ / 26.x): upgrade it automatically, before it is loaded
 const mv=pkgVer('mineflayer');if(mv&&verCmp(mv,MINMF)<0){try{console.log('mineflayer '+mv+' is too old for new Minecraft versions - upgrading to ^'+MINMF+' ...');
  require('child_process').execSync('npm install mineflayer@^'+MINMF+' minecraft-data@latest --omit=dev --no-audit --no-fund --no-progress',{cwd:__dirname,stdio:'inherit',timeout:300000});
  DEPFIX='mineflayer '+mv+' was too old for new Minecraft versions and was upgraded automatically.'}catch(e){DEPFIX='ERR:Could not upgrade mineflayer '+mv+' ('+String(e.message).slice(0,120)+')'}}
 for(const m of['mineflayer','mineflayer-pathfinder']){try{require.resolve(m)}catch{
 try{console.log('Missing dependency "'+m+'" - installing automatically...');require('child_process').execSync('npm install --omit=dev --no-audit --no-fund --no-progress',{cwd:__dirname,stdio:'inherit',timeout:300000});DEPFIX='Dependency "'+m+'" was missing and was installed automatically.'}catch(e){DEPFIX='ERR:Could not install "'+m+'" automatically ('+String(e.message).slice(0,120)+')'}break}}})();
const mineflayer=require('mineflayer'),os=require('os'),dnsP=require('dns').promises;
process.on('uncaughtException',e=>console.log('uncaught:',e.message));
process.on('unhandledRejection',e=>console.log('unhandled:',e&&e.message));
const PORT=process.env.PORT||3000,CDIR=process.env.CONFIG_DIR||__dirname,T0=Date.now(),DDIR=process.env.DATA_DIR||CDIR;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pathfinderLib=null;try{pathfinderLib=require('mineflayer-pathfinder')}catch{console.log('mineflayer-pathfinder not installed - random roaming disabled (run npm install)')}
// ---------- JSON with comments (// and /* */ and trailing commas are allowed in config files) ----------
function parseJSONC(t){let o='',i=0,q=false;
 while(i<t.length){const c=t[i],n=t[i+1];
  if(q){o+=c;if(c==='\\'){o+=n||'';i+=2;continue}if(c==='"')q=false;i++;continue}
  if(c==='"'){q=true;o+=c;i++;continue}
  if(c==='/'&&n==='/'){while(i<t.length&&t[i]!=='\n')i++;continue}
  if(c==='/'&&n==='*'){i+=2;while(i<t.length&&!(t[i]==='*'&&t[i+1]==='/'))i++;i+=2;continue}
  o+=c;i++}
 return JSON.parse(o.replace(/,(\s*[}\]])/g,'$1'))}
// ---------- panel.json (panel-wide settings) ----------
const PDEF={title:'Its Bot Panel',password:'',passwordSalt:'',ramLimitMB:0,previewRadius:16,previewRefreshMs:1500,maxLogLines:500};
const isO=x=>x&&typeof x==='object'&&!Array.isArray(x);
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=isO(b[k])&&isO(a[k])?merge(a[k],b[k]):b[k];return o};
let PCFG=PDEF;function loadPanel(){try{PCFG=merge(PDEF,parseJSONC(fs.readFileSync(path.join(CDIR,'panel.json'),'utf8')))}catch{PCFG=PDEF}}
loadPanel();const PASS=process.env.PANEL_PASSWORD||String(PCFG.password||'');
// ---------- per-bot config files: bot1.json, bot2.json, ... ----------
const DEFAULTS={name:'',enabled:true,autostart:true,host:'',port:25565,username:'',version:'',
 auth:'offline',viewDistance:'tiny',connectTimeoutSeconds:45,keepAliveTimeoutSeconds:90,hideErrors:false,autoRespawn:true,startDelaySeconds:0,
 versionAuto:{enabled:true,pingTimeoutMs:6000,tryAllVersions:true,minVersion:'1.8',maxVersion:'',preferred:[]},
 microsoft:{flow:'',authTitle:'',switchFromOffline:false},
 chat:{showInConsole:true,saveToFile:false,keywords:[],respond:{enabled:false,replies:['Hi {player}!','I am an AFK bot.'],cooldownSeconds:20,delayMs:1500}},
 goto:{enabled:false,x:0,y:64,z:0,tolerance:1,timeoutSeconds:60,setRoamCenter:true},
 autoEat:{enabled:true,startAt:14,preferred:[],avoid:['rotten_flesh','spider_eye','pufferfish','poisonous_potato']},
 combat:{enabled:false,attackMobs:true,attackPlayers:false,ignorePlayers:[],range:4,cooldownMs:600,equipWeapon:true},
 avoidMobs:{enabled:false,distance:6},
 sleep:{enabled:false,searchRadius:24},

 joinCommands:[],joinCommandDelayMs:1500,
 authMe:{enabled:true,password:'',email:'',autoRegister:true,autoLogin:true,maxLoginTries:3},
 afk:{enabled:true,minSeconds:10,maxSeconds:30,forward:true,jump:true,forwardMs:150,returnBack:true,lookAround:false,lookIntervalSeconds:5,swing:false,sneak:false},
 roam:{enabled:true,mode:'random',circleRadius:4,circleStepDeg:45,circleDelayMs:1500,radius:100,stepMin:8,stepMax:24,pauseMinSeconds:3,pauseMaxSeconds:12,sprint:false,canDig:false,canPlace:false,parkour:false,avoidWater:true,maxDropDown:3,thinkTimeoutMs:5000,centerX:null,centerZ:null,giveUpSeconds:25},
 autoMessage:{enabled:false,text:'',messages:[],random:false,everySeconds:300},
 reconnect:{enabled:true,delaySeconds:10},
 discord:{webhook:'',username:'Its Bot Panel',avatarUrl:'',mentionUserId:'',playerRadius:32,mobRadius:10,moveThreshold:15,events:{}}};
let cfgs=[];const rt={},clients=new Set();
function loadAll(){loadPanel();let files=[];
 try{files=fs.readdirSync(CDIR).filter(f=>/^bot[\w-]*\.json$/i.test(f)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).slice(0,10)}catch{}
 cfgs=files.map(f=>{const id=f.replace(/\.json$/i,'');let c,err='';
  try{c=merge(DEFAULTS,parseJSONC(fs.readFileSync(path.join(CDIR,f),'utf8')))}catch(e){c=merge(DEFAULTS,{});err='Invalid JSON in '+f+' ('+e.message+')'}
  if(!err){if(!String(c.host||'').trim())err='Set "host" in '+f;else if(!String(c.username||'').trim())err='Set "username" in '+f}
  // Environment variables override files: BOT1_HOST, BOT1_PORT, BOT1_USERNAME, BOT1_VERSION, BOT1_AUTH, BOT1_PASSWORD, BOT1_WEBHOOK
  // (or global MC_HOST, MC_PORT, MC_VERSION, MC_AUTH, DISCORD_WEBHOOK for every bot)
  {const pre=id.toUpperCase().replace(/[^A-Z0-9]/g,'_')+'_',E=k=>{const v=process.env[pre+k]||process.env['MC_'+k];return v&&String(v).trim()?String(v).trim():''};
   if(E('HOST'))c.host=E('HOST');if(E('PORT'))c.port=E('PORT');if(process.env[pre+'USERNAME'])c.username=process.env[pre+'USERNAME'];if(E('VERSION'))c.version=E('VERSION');if(E('AUTH'))c.auth=E('AUTH');
   if(process.env[pre+'PASSWORD'])c.authMe.password=process.env[pre+'PASSWORD'];const wh=process.env[pre+'WEBHOOK']||process.env.DISCORD_WEBHOOK;if(wh)c.discord.webhook=wh;
   if(err.startsWith('Set ')&&String(c.host||'').trim()&&String(c.username||'').trim())err=''}
  c.id=id;c.file=f;c.err=err;c.name=c.name||id;c.port=+c.port||25565;
  // allow "host": "play.server.net:25566" and strip protocol/spaces
  let h=String(c.host||'').trim().replace(/^[a-z]+:\/\//i,'').replace(/\/+$/,'');const m=/^([^:\s]+):(\d{1,5})$/.exec(h);if(m){h=m[1];if(!c.port||c.port===25565)c.port=+m[2]}c.host=h;return c})}
loadAll();setInterval(loadAll,5000);
const R=id=>rt[id]||(rt[id]={bot:null,status:'stopped',logs:[],timers:[],want:false,cd:{},fails:0,reconnects:0});
const cfg=id=>cfgs.find(c=>c.id===id);
function log(id,m){const r=R(id);r.logs.push(new Date().toLocaleTimeString()+'  '+m);if(r.logs.length>Math.max(50,+PCFG.maxLogLines||500))r.logs.shift()}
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
 if(Q.length>200)Q.shift();const dc=c.discord,ping=dc.mentionUserId&&['attack','health','food'].includes(key)?'<@'+String(dc.mentionUserId).replace(/\D/g,'')+'>':'';
 const body={username:String(dc.username||'Its Bot Panel'),embeds:[{title:c.name+' ('+c.username+')',description:text,color,timestamp:new Date().toISOString()}]};if(ping)body.content=ping;if(dc.avatarUrl)body.avatar_url=String(dc.avatarUrl);
 Q.push({url,tries:0,body});pump()}
let netUp=true;
const probe=()=>new Promise(res=>{const s=net.connect({host:'1.1.1.1',port:53,timeout:4000});s.on('connect',()=>{s.destroy();res(true)});s.on('error',()=>res(false));s.on('timeout',()=>{s.destroy();res(false)})});
setInterval(async()=>{const o=await probe();if(o===netUp)return;netUp=o;
 cfgs.forEach(c=>{if(R(c.id).want)notify(c.id,'net',o?'🌐 Internet is back':'📵 Internet connection lost',o?0x43b581:0xf04747)})},10000);
// ---------- diagnosis engine: explains problems in plain English, fixes what it can ----------
const DLOG=path.join(DDIR,'logs');
function diag(id,key,sev,title,detail,fix,auto){const r=R(id),now=Date.now();r.dg=r.dg||{};if(r.dg[key]&&now-r.dg[key]<60000)return;r.dg[key]=now;
 const e={t:now,time:new Date(now).toLocaleTimeString(),sev,title,detail,fix:fix||'',auto:!!auto};(r.diag=r.diag||[]).push(e);if(r.diag.length>100)r.diag.shift();
 if(id!=='_panel')log(id,'[diagnosis] '+title+(auto?' (auto-fixed)':''));else console.log('[panel] '+title+' - '+detail);
 try{fs.mkdirSync(DLOG,{recursive:true});const f=path.join(DLOG,id+'-problems.log');try{if(fs.statSync(f).size>1e6)fs.writeFileSync(f,'')}catch{}
  fs.appendFileSync(f,`${new Date(now).toISOString()} [${sev.toUpperCase()}${auto?' AUTO-FIXED':''}] ${title}\n   cause: ${detail}\n   fix:   ${fix||'-'}\n`)}catch{}
 if((sev==='error'||sev==='warn')&&id!=='_panel')notify(id,'problem',(auto?'🛠️ **Auto-fixed**: ':'⚠️ **Problem**: ')+title+'\n'+detail+(fix?'\n**Fix:** '+fix:''),auto?0x43b581:0xfaa61a,300,key)}
const RULES=[
 // [regex, severity, title, cause, how to fix, auto-fix id]
 [/ENOTFOUND|EAI_AGAIN|getaddrinfo/i,'error','Server address not found','The host name could not be resolved (DNS lookup failed).','Check "host" for typos (no http://, no spaces). The bot keeps retrying automatically.'],
 [/ECONNREFUSED/i,'error','Server refused the connection','The server is offline, still starting, or the port is wrong.','Check "port" (normally 25565) and that the server is running. The bot keeps retrying automatically.'],
 [/ETIMEDOUT|ESOCKETTIMEDOUT|connect timeout|did not answer/i,'error','Connection timed out','The server did not answer. It may be offline, blocking this host\'s IP, or the IP/port is wrong.','Verify host and port. If the server runs on a home PC, port-forward it. The bot keeps retrying automatically.'],
 [/ECONNRESET|EPIPE|socket hang up|read ECONN/i,'warn','Connection was reset','The server closed the connection abruptly (restart, anti-bot filter or a network blip).','No action needed, the bot rejoins automatically.'],
 [/^socketclosed$|^socket closed$|connection lost|disconnect\.endofstream|end of stream/i,'warn','Connection lost','The server closed the connection without giving a reason (restart, crash, proxy timeout, or the server dropped a client it could not understand).','No action needed, the bot rejoins automatically. If it happens right after joining every time, read the other entries here: the version is the usual cause and the panel tries other versions by itself.'],
 [/unsupported (protocol|version)|unknown (minecraft )?version|version .* (is )?not supported|no data for version|outdated (client|server)|incompatible (client|version)|invalid protocol|protocol version|multiplayer\.disconnect\.(outdated|incompatible)/i,'error','Minecraft version problem','The "version" value is wrong or the server is newer/older than this client version.','Auto-fix: the panel tries the next compatible version automatically (all versions from 1.8 up to the newest supported one). If every version fails, redeploy so the newest mineflayer is installed.','version'],
 [/PartialReadError|Chunk size|Read error for|Unexpected buffer end/i,'warn','Protocol read error','The server sent data this library version cannot fully parse (usually a very new server version or a plugin).','Auto-fix: while the bot has not joined yet, the next compatible version is tried. Otherwise no action needed, the bot rejoins automatically.','version'],
 [/not_whitelisted|whitelist/i,'error','Bot is not whitelisted','The server only lets whitelisted players in.','Ask an admin to run:  /whitelist add <bot username>'],
 [/banned|ban_|you are ban/i,'error','Bot is banned','The bot\'s name or IP is banned on this server.','Change "username" in the config or ask an admin to unban it.'],
 [/duplicate_login|already (connected|online|logged|playing)|logged in from another|same name|already on the server/i,'warn','This name is already online','A player (or a previous bot session) with this username is still connected.','Wait a minute (auto-rejoin backs off) or change "username".','slow'],
 [/throttl|wait before reconnect|too fast|connecting too|rate limit/i,'warn','Reconnecting too fast (throttled)','The server blocks quick reconnects.','Auto-fix: reconnect delay was increased. You can also raise reconnect.delaySeconds.','slow'],
 [/invalid.?session|failed to verify|authentication servers|online.?mode|premium|not authenticated|unverified username|bad login/i,'error','Server is premium (online-mode)','The server verifies accounts with Microsoft, so an offline (cracked) bot is rejected.','Set  "auth": "microsoft"  for this bot (a login link + code will appear in the console), or switch the server to offline mode.'],
 [/server.?full|is full|full of players|queue/i,'warn','Server is full','There is no free player slot right now.','No action needed, the bot keeps retrying automatically.'],
 [/idl|afk|inactiv|away from keyboard/i,'warn','Kicked for being idle/AFK','The server kicks players who do not move.','Keep "roam" and "afk" enabled and lower afk.minSeconds / afk.maxSeconds.'],
 [/fly|flying|moved too quickly|speed/i,'warn','Kicked by anti-cheat (movement)','The anti-cheat did not like the bot\'s movement.','Set roam.sprint to false, roam.parkour to false and roam.canPlace to false.'],
 [/spam|too many messages|chat.?(disabled|spam)/i,'warn','Kicked for chat spam','The bot sent messages or commands too quickly.','Increase autoMessage.everySeconds and joinCommandDelayMs.'],
 [/invalid (user)?name|illegal (user)?name|username.*(invalid|too long|characters)|name.*not allowed/i,'error','Invalid username','Minecraft names must be 3 to 16 characters: letters, numbers and underscore only.','Edit "username" in the bot config.'],
 [/bot|vpn|proxy|suspicious|anti.?bot|captcha|verify (that )?you|human/i,'warn','Anti-bot protection triggered','The server has a bot/VPN filter or a captcha.','Join once manually from the same network, or ask the admin to whitelist the bot. Some captchas need to be answered in chat.'],
 [/timed out|timeout|keep.?alive/i,'warn','Timed out','The connection stopped responding (lag, host CPU limit or server freeze).','No action needed, the bot rejoins automatically. Use viewDistance "tiny" to reduce load.'],
 [/maintenance|restarting|shutting down|server closed|stopping|going down/i,'info','Server is restarting','The server announced a restart or maintenance.','No action needed, the bot rejoins automatically.']];
function classify(id,text,where){const t=String(text||'');if(!t)return null;const c=cfg(id),r=R(id);
 for(const[re,sev,title,detail,fix,auto]of RULES){if(!re.test(t))continue;let ok=!!auto,d2=detail,f2=fix;
  if(auto==='version'){if(r.since){ok=false}else if(nextVersion(id)){ok=true}else{ok=false;f2='Every compatible version was tried. The server is probably newer than the installed mineflayer (it supports up to '+(supportedVers()[0]||'?')+'). Redeploy to install the newest mineflayer, or ask the server owner to enable ViaVersion.'}}
  else if(auto==='slow'){r.fails=(r.fails||0)+2;ok=true}
  if(title==='Server is premium (online-mode)'&&c&&String(c.auth).toLowerCase()==='offline'&&c.microsoft&&c.microsoft.switchFromOffline&&!r.msSwitched){r.msSwitched=true;r.authOverride='microsoft';ok=true;f2='Auto-fix: switching this bot to Microsoft login (a sign-in link + code appears in the Console).'}
  diag(id,title,sev,title,d2+(where?' ('+where+')':''),f2,ok);return title}
 return null}
// preflight: checks DNS + TCP before/while connecting so the log says exactly what is wrong
async function preflight(id,host,port){const bad=(k,t,d,f)=>diag(id,k,'error',t,d,f,false);
 try{let h=host,p=port;if(!net.isIP(h)){if(port===25565){try{const a=await dnsP.resolveSrv('_minecraft._tcp.'+h);if(a&&a[0]){h=a[0].name;p=a[0].port}}catch{}}await dnsP.lookup(h)}
  await new Promise(res=>{const s=net.connect({host:h,port:p,timeout:8000});s.on('connect',()=>{s.destroy();res()});
   s.on('timeout',()=>{s.destroy();bad('pf-timeout','Server unreachable (timeout)','No answer from '+h+':'+p+' within 8 seconds from this host.','Check host/port, make sure the server is online and not blocking this host\'s IP.');res()});
   s.on('error',e=>{if(e.code==='ECONNREFUSED')bad('pf-refused','Server refused the connection','Nothing is listening on '+h+':'+p+'.','Check "port" and that the server is running.');else bad('pf-'+e.code,'Cannot reach server ('+e.code+')',e.message,'Check host/port and the server firewall.');res()})})
 }catch(e){bad('pf-dns','Server address not found','DNS lookup for "'+host+'" failed.','Check "host" for typos. Use a domain or IP, without http:// or spaces.')}}
function safeName(u){let n=String(u||'').trim().replace(/[^A-Za-z0-9_]/g,'_').slice(0,16);while(n.length<3)n+='_';return n}
// stable password for auto /register + /login (same on every redeploy, no storage needed). Set authMe.password to choose your own.
function authPass(c){const A=c.authMe||{};if(A.password)return String(A.password);
 return 'Bp'+crypto.createHash('sha256').update(String(PCFG.passwordSalt||'its-bot-panel')+'|'+String(c.username).toLowerCase()+'|'+String(c.host).toLowerCase()).digest('hex').slice(0,12)+'!1'}
// memory limit: panel.json value, else container limit (cgroup), else machine RAM
function ramLimit(){if(+PCFG.ramLimitMB>0)return +PCFG.ramLimitMB;if(ramLimit.v)return ramLimit.v;let v=os.totalmem()/1048576;
 for(const f of['/sys/fs/cgroup/memory.max','/sys/fs/cgroup/memory/memory.limit_in_bytes']){try{const n=+fs.readFileSync(f,'utf8').trim();if(n>0&&n<64*1073741824)v=Math.min(v,n/1048576)}catch{}}return ramLimit.v=Math.round(v)}
setInterval(()=>{const m=process.memoryUsage().rss/1048576,L=ramLimit();if(m>L*.88){if(global.gc)global.gc();diag('_panel','mem','warn','Memory is almost full',Math.round(m)+' MB used of '+L+' MB.','Auto-fix: garbage collection was forced. If it keeps happening use viewDistance "tiny", fewer bots, or a bigger plan.',!!global.gc)}},30000);
if(DEPFIX)diag('_panel','dep',DEPFIX.startsWith('ERR:')?'error':'info','Dependencies',DEPFIX.replace(/^ERR:/,''),DEPFIX.startsWith('ERR:')?'Check the build log; run "npm install" in the project folder.':'',!DEPFIX.startsWith('ERR:'));
// ---------- RAM / storage stats ----------
const MB=1048576;let DISK={usedMB:0,freeGB:null,totalGB:null,t:0};
function dirSize(d,depth=0){let n=0;try{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())n+=depth<6?dirSize(p,depth+1):0;else try{n+=fs.statSync(p).size}catch{}}}catch{}return n}
function refreshDisk(){if(Date.now()-DISK.t<60000)return DISK;DISK.t=Date.now();
 try{DISK.usedMB=Math.round(dirSize(__dirname)/MB);if(DDIR!==__dirname)DISK.usedMB+=Math.round(dirSize(DDIR)/MB)}catch{}
 try{const f=fs.statfsSync(__dirname);DISK.freeGB=+(f.bavail*f.bsize/1073741824).toFixed(1);DISK.totalGB=+(f.blocks*f.bsize/1073741824).toFixed(1)}catch{}
 return DISK}
// the panel runs all bots in ONE node process, so each running bot gets an equal share of the process memory
function ramFor(id){const run=cfgs.filter(c=>R(c.id).bot).length,rss=process.memoryUsage().rss/MB;return R(id).bot?+(rss/Math.max(1,run)).toFixed(0):0}
// ---------- live preview: top-down shaded map of the blocks around the bot ----------
const BC=[[/water|kelp|seagrass|bubble/,[52,92,205]],[/lava|magma/,[235,110,20]],[/grass_block|^grass$|short_grass|tall_grass|fern|moss/,[93,150,58]],[/leaves|vine|azalea/,[40,105,38]],
[/sand|sandstone/,[218,205,152]],[/gravel/,[135,130,128]],[/snow|ice|powder/,[240,246,250]],[/dirt|podzol|mud|farmland|rooted|coarse|path/,[122,87,56]],
[/log|wood|stem|planks|fence|door|stairs|slab|bamboo/,[142,108,64]],[/deepslate|blackstone|basalt/,[58,58,64]],[/netherrack|nether|crimson|warped_nylium/,[120,45,48]],[/end_stone/,[220,222,160]],
[/terracotta|clay/,[168,100,72]],[/iron|ore|diamond|gold|copper|emerald|redstone|lapis|coal/,[150,140,128]],[/cobble|stone|andesite|diorite|granite|tuff|calcite|bedrock|obsidian/,[120,120,124]],
[/flower|poppy|dandelion|tulip|rose|orchid|allium|bluet|lilac|peony/,[190,80,120]],[/glass/,[170,210,225]],[/wool|carpet|concrete/,[180,180,185]],[/bed|chest|barrel|table|furnace|crafting/,[160,120,70]]];
const colCache={};function blockRGB(n){if(colCache[n])return colCache[n];for(const[re,c]of BC)if(re.test(n))return colCache[n]=c;let h=0;for(let i=0;i<n.length;i++)h=(h*31+n.charCodeAt(i))|0;return colCache[n]=[90+(h&63),90+((h>>6)&63),90+((h>>12)&63)]}
const AIR=new Set(['air','cave_air','void_air','light','barrier','structure_void']);
function preview(id){const r=R(id),bot=r.bot;if(!bot||!bot.entity)return{offline:true};
 if(r.pv&&Date.now()-r.pv.t<900)return r.pv.d;
 const rad=Math.min(32,Math.max(6,+PCFG.previewRadius||20)),N=rad*2+1,me=bot.entity.position,base=me.floored(),by=base.y;
 const H=new Int16Array(N*N),RGB=new Uint8Array(N*N*3),W=new Uint8Array(N*N);let known=0;
 for(let dz=-rad;dz<=rad;dz++)for(let dx=-rad;dx<=rad;dx++){const i=(dz+rad)*N+dx+rad;let col=null,y=by+14,water=0,top=by-40;
  for(;y>=top;y--){let b;try{b=bot.blockAt(base.offset(dx,y-by,dz))}catch{b=null}if(!b){if(y>by)continue;break}
   if(AIR.has(b.name))continue;if(b.name==='water'){water++;if(!col)col=blockRGB('water');continue}if(!col)col=blockRGB(b.name);break}
  if(!col){RGB[i*3]=18;RGB[i*3+1]=20;RGB[i*3+2]=26;H[i]=by;continue}known++;H[i]=y;W[i]=Math.min(water,12);
  let[R_,G,B]=col;if(water){const k=Math.max(.45,1-water*.06);R_*=k;G*=k;B*=k}RGB[i*3]=R_;RGB[i*3+1]=G;RGB[i*3+2]=B}
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){const i=z*N+x;if(!W[i]&&x&&z&&known){const d=H[i]-H[i-N-1],k=d>0?1.18:d<0?.8:1;for(let j=0;j<3;j++)RGB[i*3+j]=Math.min(255,RGB[i*3+j]*k)}}
 const ents=[];for(const e of Object.values(bot.entities)){if(e===bot.entity||!e.position)continue;const dx=e.position.x-me.x,dz=e.position.z-me.z;if(Math.abs(dx)>rad||Math.abs(dz)>rad)continue;
  ents.push({t:e.type==='player'?'p':HOSTILE.has(e.name)?'h':'o',n:e.username||e.displayName||e.name||'?',x:+(dx+(me.x-base.x)+rad).toFixed(2),z:+(dz+(me.z-base.z)+rad).toFixed(2)});if(ents.length>80)break}
 const d={n:N,rad,img:Buffer.from(RGB).toString('base64'),ents,me:{x:+(me.x-base.x+rad).toFixed(2),z:+(me.z-base.z+rad).toFixed(2),yaw:bot.entity.yaw},pos:fp(me),known:known>0,y:by};
 r.pv={t:Date.now(),d};return d}
// ---------- state for the panel (never includes host/webhook) ----------
function view(c){const r=R(c.id),b=r.bot,e=b&&b.entity,v={id:c.id,name:c.name,username:c.username,roamOn:!!(c.roam&&c.roam.enabled),file:c.file,err:c.err,enabled:c.enabled,status:c.err&&!r.bot?'config':r.status,logs:r.logs.slice(-150),
 dn:(r.diag||[]).length,dsev:(r.diag||[]).filter(x=>Date.now()-x.t<600000&&x.sev==='error').length,pos:e?fp(e.position):null,roaming:!!r.roaming,roamPaused:!!r.roamPause,ramMB:ramFor(c.id),health:b&&b.health!=null?Math.round(b.health):null,food:b&&b.food!=null?b.food:null,players:0,plist:[],inv:[],nearby:[],slot:b?b.quickBarSlot:0,
 ver:(b&&b.version)||(r.verSel&&r.verSel!=='auto'?r.verSel:'')||'',srv:r.pg?r.pg.name+(r.pg.online!=null?' · '+r.pg.online+'/'+r.pg.max+' online':''):'',auth:String(r.authOverride||c.auth||'offline'),realName:(b&&b.username)||'',
 up:r.since&&r.status==='online'?Math.floor((Date.now()-r.since)/1000):0,reconnects:r.reconnects,ping:b&&b.player?b.player.ping:null};
 if(b&&b.players){const n=Object.keys(b.players);v.players=n.length;v.plist=n.slice(0,60)}
 if(e){try{v.inv=b.inventory.items().map(i=>({n:i.name,c:i.count,s:i.slot}));
  v.nearby=Object.values(b.entities).filter(x=>x!==e&&(x.type==='player'||HOSTILE.has(x.name))).map(x=>({n:x.username||x.name,t:x.type,d:+x.position.distanceTo(e.position).toFixed(1),p:fp(x.position)})).sort((a,b)=>a.d-b.d).slice(0,15)}catch{}}
 return v}
setInterval(()=>{if(!clients.size)return;const dk=refreshDisk(),d='data: '+JSON.stringify({bots:cfgs.map(view),up:Math.floor((Date.now()-T0)/1000),sys:{title:PCFG.title,dn:(R('_panel').diag||[]).length,ramLimitMB:ramLimit(),rssMB:Math.round(process.memoryUsage().rss/MB),diskUsedMB:dk.usedMB,diskFreeGB:dk.freeGB,diskTotalGB:dk.totalGB,previewMs:+PCFG.previewRefreshMs||1500}})+'\n\n';clients.forEach(x=>x.write(d))},1000);
// ---------- bot logic ----------
const clr=r=>{r.timers.forEach(t=>{clearInterval(t);clearTimeout(t)});r.timers=[]};
const pulse=(bot,k,ms)=>{bot.setControlState(k,true);setTimeout(()=>{try{bot.setControlState(k,false)}catch{}},ms)};
// Anti-AFK movement (CrustyAFK style): every random min..max seconds do a tiny forward step OR a small hop
function afk(id){const c=cfg(id),r=R(id),bot=r.bot;if(!c||!bot)return;
 const a=c.afk;
 if(a.enabled){const mn=Math.max(1,+a.minSeconds||10),mx=Math.max(mn,+a.maxSeconds||30),nx=()=>(mn+Math.random()*(mx-mn))*1000;let dir=1;
  const step=()=>{if(r.bot!==bot)return;const live=cfg(id)||c,o=[];if(r.roaming){r.timers.push(setTimeout(step,nx()));return}
   if(live.afk.lookAround){try{bot.look(Math.random()*Math.PI*2,(Math.random()-.5)*.8,false)}catch{}}if(live.afk.forward!==false)o.push('f');if(live.afk.jump!==false)o.push('j');if(live.afk.swing)o.push('s');if(live.afk.sneak)o.push('n');
   if(o.length){const x=o[Math.floor(Math.random()*o.length)],ms=Math.max(50,+live.afk.forwardMs||150);
    if(x==='f'){pulse(bot,dir>0?'forward':'back',ms);if(live.afk.returnBack!==false)dir=-dir}else if(x==='s'){try{bot.swingArm()}catch{}}else if(x==='n')pulse(bot,'sneak',700);else pulse(bot,'jump',200)}
   r.timers.push(setTimeout(step,nx()))};
  r.timers.push(setTimeout(step,nx()))}
 const m=c.autoMessage;const pool=()=>{const mm=(cfg(id)||c).autoMessage;const l=(Array.isArray(mm.messages)?mm.messages:[]).map(String).filter(Boolean);if(mm.text)l.unshift(String(mm.text));return l};let mi=0;
 if(m.enabled&&pool().length&&+m.everySeconds>0)r.timers.push(setInterval(()=>{const l=pool(),mm=(cfg(id)||c).autoMessage;if(r.bot&&l.length)r.bot.chat((mm.random?l[Math.floor(Math.random()*l.length)]:l[mi++%l.length]).slice(0,256))},Math.max(5,+m.everySeconds)*1000))}
function ensurePF(id){const c=cfg(id),r=R(id),bot=r.bot;if(!pathfinderLib||!bot||!c)return false;if(r.pf)return true;const{pathfinder,Movements}=pathfinderLib,o=c.roam||{};
 try{bot.loadPlugin(pathfinder);const mv=new Movements(bot);mv.canDig=!!o.canDig;mv.allow1by1towers=!!o.canPlace;mv.allowSprinting=!!o.sprint;mv.allowParkour=!!o.parkour;mv.liquidCost=o.avoidWater!==false?100:1;mv.maxDropDown=+o.maxDropDown||3;bot.pathfinder.thinkTimeout=+o.thinkTimeoutMs||5000;if(!o.canPlace)mv.scafoldingBlocks=[];bot.pathfinder.setMovements(mv);r.pf=true;return true}
 catch(e){log(id,'Pathfinder setup error: '+e.message);return false}}
// ---------- extra features from the config: go-to point, auto eat, combat, avoid mobs, sleep, look around ----------
const SWORDS=['netherite_sword','diamond_sword','iron_sword','stone_sword','golden_sword','wooden_sword'];
function extras(id){const c=cfg(id),r=R(id),bot=r.bot;if(!c||!bot)return;const L=()=>cfg(id)||c,alive=()=>r.bot===bot&&bot.entity;
 const every=(fn,ms)=>r.timers.push(setInterval(()=>{if(alive())try{fn()}catch{}},ms));
 // go to a fixed point first (settings: goto)
 const G=c.goto;if(G&&G.enabled&&ensurePF(id)){r.gotoBusy=true;if(G.setRoamCenter!==false)r.home={x:+G.x,z:+G.z};log(id,'Walking to '+G.x+', '+G.y+', '+G.z);
  const fin=()=>{if(!r.gotoBusy)return;r.gotoBusy=false;clearTimeout(gt);try{bot.removeListener('goal_reached',fin);bot.removeListener('path_stop',fin)}catch{}};
  const gt=setTimeout(()=>{try{bot.pathfinder.setGoal(null)}catch{}fin()},Math.max(10,+G.timeoutSeconds||60)*1000);r.timers.push(gt);bot.once('goal_reached',fin);bot.once('path_stop',fin);
  try{bot.pathfinder.setGoal(new pathfinderLib.goals.GoalNear(+G.x,+G.y,+G.z,Math.max(1,+G.tolerance||1)))}catch{fin()}}
 // auto eat
 every(()=>{const A=L().autoEat;if(!A||!A.enabled||r.eating||bot.food==null||bot.food>(+A.startAt||14))return;
  const foods=(bot.registry&&bot.registry.foodsByName)||{},pref=(A.preferred||[]).map(String),bad=new Set((A.avoid||[]).map(String));
  const it=bot.inventory.items().filter(i=>foods[i.name]&&!bad.has(i.name));if(!it.length)return;
  it.sort((a,b)=>(pref.includes(b.name)-pref.includes(a.name))||(foods[b.name].foodPoints-foods[a.name].foodPoints));
  r.eating=true;bot.equip(it[0],'hand').then(()=>{bot.activateItem();return sleep(1900)}).then(()=>{try{bot.deactivateItem()}catch{}}).catch(()=>{}).finally(()=>{r.eating=false})},3000);
 // combat
 every(()=>{const K=L().combat;if(!K||!K.enabled||r.eating)return;const ig=(K.ignorePlayers||[]).map(x=>String(x).toLowerCase());
  const t=near(bot,e=>(K.attackMobs!==false&&HOSTILE.has(e.name))||(K.attackPlayers&&e.type==='player'&&!ig.includes(String(e.username).toLowerCase())),Math.max(2,+K.range||4));if(!t)return;
  if(Date.now()-(r.lastHit||0)<(+K.cooldownMs||600))return;r.lastHit=Date.now();
  if(K.equipWeapon!==false){const w=SWORDS.map(n=>bot.inventory.items().find(i=>i.name===n)).find(Boolean);if(w&&(!bot.heldItem||bot.heldItem.name!==w.name))bot.equip(w,'hand').catch(()=>{})}
  bot.lookAt(t.e.position.offset(0,(t.e.height||1.6)*.8,0),true);bot.attack(t.e)},250);
 // run away from hostile mobs (only when combat is off)
 every(()=>{const M=L().avoidMobs,K=L().combat;if(!M||!M.enabled||(K&&K.enabled)||!ensurePF(id)||r.fleeing)return;const d=Math.max(3,+M.distance||6),t=near(bot,e=>HOSTILE.has(e.name),d);if(!t)return;
  r.fleeing=true;try{bot.pathfinder.setGoal(new pathfinderLib.goals.GoalInvert(new pathfinderLib.goals.GoalFollow(t.e,d+6)),true)}catch{}
  setTimeout(()=>{r.fleeing=false;try{bot.pathfinder.setGoal(null)}catch{}},2500)},1000);
 // sleep in a nearby bed at night
 every(()=>{const S=L().sleep;if(!S||!S.enabled||r.sleeping||bot.isSleeping)return;const tm=bot.time&&bot.time.timeOfDay;if(tm==null||tm<12542||tm>23458)return;
  const bed=bot.findBlock({matching:b=>bot.isABed(b),maxDistance:Math.max(4,+S.searchRadius||24)});if(!bed)return;r.sleeping=true;
  (async()=>{try{if(bot.entity.position.distanceTo(bed.position)>3&&ensurePF(id)){bot.pathfinder.setGoal(new pathfinderLib.goals.GoalNear(bed.position.x,bed.position.y,bed.position.z,2));await sleep(8000);bot.pathfinder.setGoal(null)}await bot.sleep(bed);log(id,'Sleeping in a bed')}catch(e){log(id,'Sleep: '+e.message)}finally{setTimeout(()=>{r.sleeping=false},30000)}})()},5000);
 // look around on its own timer
 every(()=>{const a=L().afk;if(!a||!a.enabled||!a.lookAround||r.roaming||r.fleeing)return;bot.look(Math.random()*Math.PI*2,(Math.random()-.5)*.8,false)},Math.max(1,+c.afk.lookIntervalSeconds||5)*1000)}
// ---------- random roaming inside a radius (default 100 blocks) ----------
function roam(id){const c=cfg(id),r=R(id),bot=r.bot;if(!c||!bot||!c.roam.enabled)return;
 if(!pathfinderLib){log(id,'Roam: mineflayer-pathfinder missing, run npm install');return}
 if(!ensurePF(id))return;const goals=pathfinderLib.goals;
 const hp=bot.entity.position;r.home={x:c.roam.centerX!=null?+c.roam.centerX:hp.x,z:c.roam.centerZ!=null?+c.roam.centerZ:hp.z};
 log(id,'Roam on: radius '+c.roam.radius+' around '+Math.round(r.home.x)+', '+Math.round(r.home.z));
 const rnd=(a,b)=>a+Math.random()*(b-a);
 const next=()=>{if(r.bot!==bot||!bot.entity)return;const L=cfg(id)||c,o=L.roam;if(!o.enabled){r.roaming=false;return}
  if(r.roamPause||r.gotoBusy||r.sleeping||r.fleeing||r.eating||Date.now()<(r.manualUntil||0)){r.timers.push(setTimeout(next,r.gotoBusy||r.eating?1500:3000));return}
  const R0=Math.max(5,+o.radius||100),lo=Math.max(2,+o.stepMin||8),hi=Math.max(lo,+o.stepMax||24),me=bot.entity.position;
  const circ=o.mode==='circle';let tx,tz;if(circ){r.ang=(r.ang||0)+((+o.circleStepDeg||45)*Math.PI/180);const cr=Math.max(2,+o.circleRadius||4);tx=r.home.x+Math.cos(r.ang)*cr;tz=r.home.z+Math.sin(r.ang)*cr}else for(let i=0;i<12;i++){const a=Math.random()*Math.PI*2,d=rnd(lo,hi);tx=me.x+Math.cos(a)*d;tz=me.z+Math.sin(a)*d;
   if(Math.hypot(tx-r.home.x,tz-r.home.z)<=R0)break;if(i===11){tx=r.home.x+rnd(-R0/3,R0/3);tz=r.home.z+rnd(-R0/3,R0/3)}}
  r.roaming=true;let done=false;
  const fin=()=>{if(done)return;done=true;clearTimeout(gu);try{bot.removeListener('goal_reached',fin);bot.removeListener('path_stop',fin)}catch{}r.roaming=false;
   const w=circ?Math.max(200,+o.circleDelayMs||1500):rnd(Math.max(0,+o.pauseMinSeconds||3),Math.max(+o.pauseMinSeconds||3,+o.pauseMaxSeconds||12))*1000;r.timers.push(setTimeout(next,w))};
  const gu=setTimeout(()=>{try{bot.pathfinder.setGoal(null)}catch{}fin()},Math.max(8,+o.giveUpSeconds||25)*1000);
  bot.once('goal_reached',fin);bot.once('path_stop',fin);r.timers.push(gu);
  try{bot.pathfinder.setGoal(circ?new goals.GoalNearXZ(tx,tz,1):new goals.GoalNearXZ(tx,tz,2))}catch(e){fin()}};
 r.timers.push(setTimeout(next,4000))}
// ---------- Minecraft version detection (1.8 ... newest supported by the installed mineflayer) ----------
let MCD=null;try{MCD=require('minecraft-data')}catch{}
function supportedVers(){const out=[];if(!MCD)return out;
 try{const known=MCD.versionsByMinecraftVersion.pc;for(const x of MCD.versions.pc){const v=x.minecraftVersion;if(x.releaseType==='release'&&/^\d+\.\d+(\.\d+)?$/.test(v)&&known[v]&&!out.includes(v))out.push(v)}}catch{}
 try{for(const v of(MCD.supportedVersions.pc||[]))if(!out.includes(v)&&/^\d+\.\d+(\.\d+)?$/.test(v))out.push(v)}catch{}
 return out.sort((a,b)=>verCmp(b,a))}
const vint=n=>{try{const x=MCD.versionsByMinecraftVersion.pc[n];return x&&x.version}catch{}return 0};
const vi=n=>{const b=[];do{let t=n&127;n>>>=7;if(n)t|=128;b.push(t)}while(n);return Buffer.from(b)};
const vs=t=>{const b=Buffer.from(t,'utf8');return Buffer.concat([vi(b.length),b])};
async function resolveTarget(host,port){let h=host,p=port;if(!net.isIP(h)&&port===25565){try{const a=await dnsP.resolveSrv('_minecraft._tcp.'+host);if(a&&a[0]){h=a[0].name;p=a[0].port}}catch{}}return{h,p}}
// Server List Ping: asks the server which version it runs (same thing the Minecraft server list does)
function slp(host,t,proto,timeout){return new Promise(res=>{let done=false,buf=Buffer.alloc(0);const s=net.connect({host:t.h,port:t.p});
 const fin=v=>{if(done)return;done=true;try{s.destroy()}catch{}res(v)};s.setTimeout(timeout,()=>fin(null));s.on('error',()=>fin(null));
 s.on('connect',()=>{const hs=Buffer.concat([vi(0),vi(proto),vs(host),Buffer.from([(t.p>>8)&255,t.p&255]),vi(1)]);s.write(Buffer.concat([vi(hs.length),hs]));s.write(Buffer.from([1,0]))});
 s.on('data',d=>{buf=Buffer.concat([buf,d]);let o=0;const rv=()=>{let n=0,sh=0,b;do{if(o>=buf.length)return-1;b=buf[o++];n|=(b&127)<<sh;sh+=7}while(b&128);return n};
  const len=rv();if(len<0||buf.length<o+len)return;if(rv()!==0)return fin(null);const sl=rv();if(sl<0||buf.length<o+sl)return;
  try{const j=JSON.parse(buf.slice(o,o+sl).toString('utf8'));fin(j)}catch{fin(null)}})})}
async function pingServer(host,t,timeout){const l=supportedVers(),proto=(l[0]&&vint(l[0]))||767;let j=await slp(host,t,proto,timeout);if(!j)j=await slp(host,t,proto,timeout);
 if(!j||!j.version)return null;const mo=typeof j.description==='string'?j.description:(j.description&&(j.description.text||(j.description.extra||[]).map(x=>x.text).join('')))||'';
 return{name:String(j.version.name||''),protocol:+j.version.protocol||0,online:j.players?j.players.online:null,max:j.players?j.players.max:null,motd:String(mo).replace(/§./g,'').slice(0,80)}}
function versionCandidates(c,pg,r){const V=c.versionAuto||{},all=supportedVers().filter(v=>verCmp(v,V.minVersion||'1.8')>=0&&(!V.maxVersion||verCmp(v,V.maxVersion)<=0)),out=[],add=v=>{if(v&&all.includes(v)&&!out.includes(v))out.push(v)};
 if(pg){if(pg.protocol>0&&pg.protocol<0x40000000){try{MCD.versions.pc.filter(x=>x.version===pg.protocol&&x.releaseType==='release').map(x=>x.minecraftVersion).sort((a,b)=>verCmp(b,a)).forEach(add)}catch{}}
  const nums=String(pg.name||'').match(/\d+\.\d+(?:\.\d+)?/g)||[];
  for(const x of nums.slice().reverse()){if(all.includes(x)){add(x);continue}const mm=x.split('.').slice(0,2).join('.');add(all.find(a=>a.startsWith(x+'.'))||all.find(a=>verCmp(a,x)<=0&&a.split('.').slice(0,2).join('.')===mm))}}
 add(r&&r.lastGood);(Array.isArray(V.preferred)?V.preferred:[]).forEach(v=>add(String(v)));
 if(V.tryAllVersions!==false){const ref=out.length?all.indexOf(out[0]):0;all.filter(v=>!out.includes(v)).sort((x,y)=>Math.abs(all.indexOf(x)-ref)-Math.abs(all.indexOf(y)-ref)).forEach(add)}else add(all[0]);return out}
async function resolveVersion(id,c,r){const fixed=String(c.version||'').trim();
 if(r.forceVer)return r.forceVer;
 if(fixed&&!/^auto$/i.test(fixed)&&!r.autoVer)return fixed;
 const V=c.versionAuto||{};if(V.enabled===false||!MCD)return'';
 const t=await resolveTarget(c.host,c.port),pg=await pingServer(c.host,t,Math.max(1500,+V.pingTimeoutMs||6000));r.pg=pg;
 const l=versionCandidates(c,pg,r);r.vlist=l;const top=supportedVers()[0];
 if(pg){const nm=(String(pg.name).match(/\d+\.\d+(?:\.\d+)?/g)||[]).pop();
  if(nm&&top&&verCmp(nm,top)>0)diag(id,'newer','warn','Server is newer than the installed library','The server runs '+nm+' but the installed mineflayer supports up to '+top+'.','Redeploy so the newest mineflayer is installed (the panel upgrades it automatically on start). Until the library supports it, the bot tries '+top+', which works only if the server has ViaVersion.',false)}
 const v=(!pg&&!r.lastGood&&!r.verIdx)?'':(l[Math.min(r.verIdx||0,Math.max(0,l.length-1))]||'');
 log(id,pg?'Server reports \"'+pg.name+'\" (protocol '+pg.protocol+(pg.online!=null?', '+pg.online+'/'+pg.max+' players':'')+') -> using version '+(v||'auto'):'Server did not answer the status ping, '+(v?'trying version '+v:'using automatic version detection'));
 return v}
// next version to try after a version failure (called by the diagnosis engine)
function nextVersion(id){const r=R(id);r.autoVer=true;if(r.forceVer){r.forceVer='';return true}const l=r.vlist||[],i=(r.verIdx||0)+1;if(i<l.length){r.verIdx=i;return true}r.verIdx=0;return false}
// "Outdated client! Please use 1.21.4" style kick messages: use the version the server names
function verHint(id,t){const r=R(id);if(!MCD||!/outdated|incompatible|unsupported|please use|requires|only (supports|allows)|use (minecraft|version)|protocol/i.test(t))return;
 const m=String(t).match(/\d+\.\d+(?:\.\d+)?/g);if(!m)return;const all=supportedVers();
 for(const x of m.reverse()){const v=all.includes(x)?x:all.find(a=>a.startsWith(x+'.'));if(v){r.forceVer=v;r.autoVer=true;diag(id,'verhint','info','Server asked for Minecraft '+x,'The kick message names version '+x+'.','Auto-fix: the next join uses version '+v+'.',true);return}}}
function start(id,manual){loadAll();const c=cfg(id),r=R(id);if(!c)return;if(manual)r.fails=0;
 if(!c.enabled){log(id,'Disabled in '+c.file+' ("enabled": false)');r.status='stopped';return}
 if(c.err){log(id,c.err);r.status='config';r.want=false;diag(id,'cfg','error','Config needs attention',c.err,'Edit '+c.file+' (or set the BOT'+(id.replace(/\D/g,'')||'1')+'_HOST / BOT'+(id.replace(/\D/g,'')||'1')+'_USERNAME variables), then press Reload configs.',false);return}
 r.want=true;if(r.bot||r.starting)return;r.status='connecting';r.lastKick='';r.ready=false;r.starting=true;
 resolveVersion(id,c,r).then(v=>{r.starting=false;if(r.want&&!r.bot)launch(id,v)}).catch(e=>{r.starting=false;log(id,'Version check failed: '+e.message);if(r.want&&!r.bot)launch(id,'')})}
function launch(id,ver){const c=cfg(id),r=R(id);if(!c)return;r.t0=Date.now();r.pf=false;r.sleeping=false;r.eating=false;r.fleeing=false;r.gotoBusy=false;r.verSel=ver||'auto';
 const au=String(r.authOverride||c.auth||'offline').toLowerCase();
 // FIX: mineflayer defaults to online (Microsoft/Mojang) login when "auth" is missing, which makes cracked/offline bots fail to join.
 let un=c.username.trim();if(au==='offline'){const sn=safeName(un);if(sn!==un){diag(id,'uname','warn','Username was invalid','"'+un+'" is not allowed in Minecraft (3-16 letters, numbers, underscore).','Auto-fix: using "'+sn+'" instead. Change "username" in the config to remove this notice.',true);un=sn}}
 const o={host:c.host,port:c.port,username:un,auth:au,viewDistance:['tiny','short','normal','far'].includes(c.viewDistance)?c.viewDistance:'tiny',checkTimeoutInterval:Math.max(30,+c.keepAliveTimeoutSeconds||90)*1000,hideErrors:c.hideErrors!==false,respawn:c.autoRespawn!==false};
 if(ver)o.version=ver;
 if(au==='microsoft'){o.profilesFolder=path.join(DDIR,'auth-cache',id);try{fs.mkdirSync(o.profilesFolder,{recursive:true})}catch{}
  if(c.microsoft&&c.microsoft.authTitle)o.authTitle=String(c.microsoft.authTitle);if(c.microsoft&&c.microsoft.flow)o.flow=String(c.microsoft.flow);
  o.onMsaCode=d=>{diag(id,'msa','info','Microsoft sign-in needed','Open '+d.verification_uri+' and enter code '+d.user_code,'Sign in with the Minecraft account, the bot joins automatically afterwards.',false);log(id,'MICROSOFT LOGIN: open '+d.verification_uri+' and enter code '+d.user_code);notify(id,'join','🔑 Microsoft login needed: '+d.verification_uri+'  code **'+d.user_code+'**',0xfaa61a)}}
 let bot;try{bot=mineflayer.createBot(o)}catch(e){log(id,'Error: '+e.message);if(!classify(id,e.message,'while creating the bot'))diag(id,'create','error','Bot could not be created',e.message,'Check the config values (host, port, version, auth).',false);
  if(c.reconnect.enabled){r.status='reconnecting';r.fails=(r.fails||0)+1;const d=Math.max(10,+c.reconnect.delaySeconds||10)+Math.min(r.fails*5,110);log(id,'Retrying in '+d+'s');setTimeout(()=>{if(r.want&&!r.bot)start(id)},d*1000)}else{r.status='stopped';r.want=false}return}
 preflight(id,c.host,c.port).catch(()=>{});
 bot.on('end',reason=>{classify(id,String(reason||''),'disconnect reason');setTimeout(()=>{if((r.fails||0)>=3)diag(id,'loop','warn','Bot keeps getting disconnected','It disconnected '+r.fails+' times within seconds of joining.','Read the other entries here for the reason. The reconnect delay grows automatically to avoid being throttled.',true)},80)});
 r.bot=bot;log(id,'Connecting to '+c.host+':'+c.port+' ('+au+' auth'+(ver?', v'+ver:', auto version')+')');
 const ct=setTimeout(()=>{if(r.bot===bot&&r.status!=='online'){log(id,'Connect timeout - server did not answer in '+(+c.connectTimeoutSeconds||45)+'s');classify(id,'connect timeout','login took too long');try{bot.end()}catch{}}},Math.max(10,+c.connectTimeoutSeconds||45)*1000);r.timers.push(ct);
 bot.once('login',()=>{r.status='online';log(id,'Logged in')});
 bot.once('spawn',()=>{r.since=Date.now();r.lastGood=bot.version||ver||r.lastGood;r.forceVer='';r.verIdx=0;log(id,'Joined with Minecraft version '+(bot.version||ver||'?'));
  notify(id,r.wasDown?'rejoin':'join',r.wasDown?'🔁 Rejoined the server':'✅ Joined the server',0x43b581);r.wasDown=false;
  (Array.isArray(c.joinCommands)?c.joinCommands:String(c.joinCommands).split('\n')).map(s=>String(s).trim()).filter(Boolean).forEach((m,i)=>setTimeout(()=>r.bot===bot&&bot.chat(m),(+c.joinCommandDelayMs||1500)*(i+1)));
  afk(id);roam(id);extras(id);setTimeout(()=>r.ready=true,6000);
  r.timers.push(setInterval(()=>{if(!bot.entity)return;const me=bot.entity.position;
   for(const e of Object.values(bot.entities)){if(e===bot.entity)continue;const d=e.position.distanceTo(me);
    if(e.type==='player'&&d<(+c.discord.playerRadius||32))notify(id,'player',`👤 **${e.username}** nearby, ${d.toFixed(0)}m away at ${fp(e.position)}`,0x5865f2,120,e.username);
    else if(HOSTILE.has(e.name)&&d<(+c.discord.mobRadius||10))notify(id,'mob',`🧟 **${e.name}** ${d.toFixed(0)}m away`,0xfaa61a,60,e.name)}
   if(!r.last||me.distanceTo(r.last)>(+c.discord.moveThreshold||15)){if(r.last)notify(id,'move','📍 Bot moved to '+fp(me),0x5865f2,30);r.last=me.clone()}},2000))});
 bot.on('health',()=>{if(bot.health>0&&bot.health<=6)notify(id,'health',`❤️ Low health: ${Math.round(bot.health)}/20`,0xf04747,60);
  if(bot.food!=null&&bot.food<=6)notify(id,'food',`🍗 Low food: ${bot.food}/20`,0xfaa61a,300)});
 bot.on('death',()=>{log(id,'Died');notify(id,'health','💀 Bot died',0xf04747,10,'d')});
 bot.on('entityHurt',e=>{if(e!==bot.entity)return;const a=near(bot,x=>x.type==='player'||HOSTILE.has(x.name),6);
  notify(id,'attack',`⚔️ Bot took damage${a?' — likely from **'+(a.e.username||a.e.name)+'**':''} (HP ${Math.round(bot.health)})`,0xf04747,10)});
 bot.on('playerJoined',p=>{if(r.ready&&p.username!==bot.username)notify(id,'player','➕ **'+p.username+'** joined the server',0x43b581,0,'j'+p.username)});
 bot.on('playerLeft',p=>{if(r.ready)notify(id,'player','➖ **'+p.username+'** left the server',0x747f8d,0,'l'+p.username)});
 bot.on('chat',(u,m)=>{const RS=((cfg(id)||c).chat||{}).respond;if(RS&&RS.enabled&&u!==bot.username&&m.toLowerCase().includes(bot.username.toLowerCase())&&Date.now()-(r.lastReply||0)>(+RS.cooldownSeconds||20)*1000){const rl=(Array.isArray(RS.replies)?RS.replies:[]).filter(Boolean);if(rl.length){r.lastReply=Date.now();setTimeout(()=>r.bot===bot&&bot.chat(String(rl[Math.floor(Math.random()*rl.length)]).replace(/\{player\}/g,u).slice(0,256)),+RS.delayMs||1500)}}
  const kw=((cfg(id)||c).chat||{}).keywords||[];if(u!==bot.username&&(m.toLowerCase().includes(bot.username.toLowerCase())||kw.some(k=>k&&m.toLowerCase().includes(String(k).toLowerCase()))))notify(id,'chat',`💬 **${u}**: ${m}`)});
 r.au={reg:0,log:0,t:0,single:false};
 bot.on('messagestr',m=>{const L=cfg(id)||c;if((L.chat||{}).showInConsole!==false)log(id,m);if((L.chat||{}).saveToFile){try{fs.mkdirSync(DLOG,{recursive:true});fs.appendFileSync(path.join(DLOG,id+'-chat.log'),new Date().toISOString()+'  '+m+'\n')}catch{}}const A=L.authMe,t=String(m).toLowerCase();if(!A||!A.enabled)return;const pw=authPass(L),a=r.au,now=Date.now();
  if(/wrong password|incorrect password|invalid password|password is incorrect|bad password/.test(t)){diag(id,'authpw','error','Login password was rejected','The server says the password is wrong for this account (it may have been registered earlier with another password).','Set "authMe.password" (or the BOT_PASSWORD variable) to the real password, or ask an admin to /unregister the bot.',false);return}
  if(/email|e-mail/.test(t)&&/\/(register|reg)/.test(t)&&!A.email&&/<[^>]*mail|mail>|\[.*mail/.test(t)){diag(id,'authmail','warn','Server asks for an email on register','The register command needs an email address.','Set "authMe.email" in the bot config.',false)}
  if(now-a.t<2500)return;
  if(a.reg&&/usage|incorrect usage|wrong (usage|syntax)/.test(t)&&/\/(register|reg)/.test(t)){a.single=!a.single;a.t=now;setTimeout(()=>r.bot===bot&&bot.chat(a.single?'/register '+pw:'/register '+pw+' '+pw),900);diag(id,'authfmt','info','Register command format adjusted','The server rejected the register format.','Auto-fix: retrying with '+(a.single?'a single password':'password + confirmation')+'.',true);return}
  if(A.autoRegister&&/\/(register|reg)\b|please register|must register|register to (play|continue)|you are not registered/.test(t)&&!/already|disabled/.test(t)&&a.reg<4){a.reg++;a.t=now;
   const cmd='/register '+pw+(a.single?'':' '+pw)+(A.email&&/mail/.test(t)?' '+A.email:'');setTimeout(()=>r.bot===bot&&bot.chat(cmd),900);log(id,'[auth] sending /register');return}
  if(A.autoLogin&&/\/(login|l)\b|please log\s?in|must log\s?in|please authenticate|you are not logged in|already registered/.test(t)&&a.log<(+A.maxLoginTries||3)){a.log++;a.t=now;setTimeout(()=>r.bot===bot&&bot.chat('/login '+pw),900);log(id,'[auth] sending /login')}
  if(/successfully (logged|registered)|logged in successfully|login successful|welcome back|registered successfully|successful (login|registration)/.test(t)){a.log=0;a.reg=0}});
 bot.on('kicked',x=>{r.lastKick=typeof x==='string'?x:JSON.stringify(x);log(id,'Kicked: '+r.lastKick);verHint(id,r.lastKick);if(!classify(id,r.lastKick,'kick message'))diag(id,'kick','warn','Bot was kicked by the server','The server gave this reason: '+r.lastKick.replace(/[{}"\\]/g,' ').replace(/\s+/g,' ').slice(0,220),'Read the reason above. The bot rejoins automatically.',false)});
 bot.on('error',e=>{log(id,'Error: '+e.message);if(!classify(id,(e.code||'')+' '+e.message,'error'))diag(id,'err:'+String(e.message).slice(0,40),'warn','Unexpected error',e.message,'Usually harmless; the bot rejoins automatically. If it repeats, send this log to the developer.',false)});
 bot.on('end',()=>{clr(r);r.bot=null;r.since=0;const cc=cfg(id)||c,lived=Date.now()-(r.t0||0);
  if(r.want)notify(id,'leave','🔴 Disconnected'+(r.lastKick?': '+r.lastKick.slice(0,300):''),0xf04747);
  if(r.want&&cc.reconnect.enabled){r.fails=lived<20000?r.fails+1:0;const d=Math.max(3,+cc.reconnect.delaySeconds||10)+Math.min(r.fails*5,110);
   r.status='reconnecting';r.wasDown=true;r.reconnects++;log(id,'Reconnecting in '+d+'s');
   notify(id,'rejoin',`⏳ Auto-rejoin in ${d}s`,0xfaa61a);setTimeout(()=>{if(r.want&&!r.bot)start(id)},d*1000)}
  else{r.status='stopped';r.want=false;log(id,'Stopped')}
  bot.removeAllListeners();r.last=null;r.roaming=false;if(global.gc)setTimeout(()=>global.gc(),2000)})}
function stop(id){const r=R(id);r.want=false;clr(r);if(r.bot)r.bot.quit();else r.status='stopped'}
const KEYS=['forward','back','left','right','jump','sprint','sneak'];
function ctl(bot,b){try{if(bot.pathfinder)bot.pathfinder.setGoal(null)}catch{}
const t=()=>near(bot,e=>e.type==='player'||HOSTILE.has(e.name),5);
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
 if(u==='/health')return json({ok:1,up:Math.floor((Date.now()-T0)/1000)});
 if(!authed(q))return json({error:'auth'},401);
 if(u==='/api/events'){s.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});s.write('retry: 2000\n: connected\n\n');clients.add(s);q.on('close',()=>clients.delete(s));return}
 if(u==='/api/bots'&&q.method==='GET')return json(cfgs.map(view));
 let dm=u.match(/^\/api\/bots\/([\w-]+)\/diag$/);if(dm&&q.method==='GET')return json({list:(R(dm[1]).diag||[]).slice(-60).reverse()});
 let pm=u.match(/^\/api\/bots\/([\w-]+)\/preview$/);if(pm&&q.method==='GET'){if(!cfg(pm[1]))return json({error:'no bot'},404);return json(preview(pm[1]))}
 if(u==='/api/reload'&&q.method==='POST'){loadAll();return json({ok:1,bots:cfgs.length})}
 let m=u.match(/^\/api\/all\/(start|stop|restart)$/);
 if(m&&q.method==='POST'){loadAll();const a=m[1];cfgs.forEach((c,i)=>{if(a==='stop')stop(c.id);else if(a==='start')setTimeout(()=>start(c.id,true),i*1500);else{stop(c.id);setTimeout(()=>start(c.id,true),3000+i*1500)}});return json({ok:1})}
 m=u.match(/^\/api\/bots\/([\w-]+)\/(\w+)$/);if(!m||q.method!=='POST')return json({error:'not found'},404);
 const [,id,act]=m,b=await body(q),c=cfg(id);if(!c)return json({error:'no bot'},404);
 if(act==='start'){start(id,true);return json({ok:1})}
 if(act==='stop'){stop(id);return json({ok:1})}
 if(act==='restart'){stop(id);setTimeout(()=>start(id,true),3000);return json({ok:1})}
 const bot=R(id).bot;if(!bot||!bot.entity)return json({error:'bot offline'},400);
 if(act==='roam'){const r=R(id);r.roamPause=!b.value;if(r.roamPause)try{bot.pathfinder&&bot.pathfinder.setGoal(null)}catch{}return json({ok:1,roaming:!r.roamPause})}
 if(act==='chat'){bot.chat(String(b.text||'').slice(0,256));return json({ok:1})}
 if(act==='control'){R(id).manualUntil=Date.now()+15000;ctl(bot,b);return json({ok:1})}
 json({error:'bad'},400)}catch(e){json({error:e.message},500)}
}).listen(PORT,'0.0.0.0',()=>{console.log('Its Bot Panel -> http://localhost:'+PORT+'  ('+cfgs.length+' bot configs loaded)');
 cfgs.filter(c=>c.enabled&&c.autostart&&!c.err).forEach((c,i)=>setTimeout(()=>start(c.id),i*3000+(+c.startDelaySeconds||0)*1000))});
