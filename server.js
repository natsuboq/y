// Zero-dependency server: node server.js  (ADMIN_USER / ADMIN_PASS / PORT via env)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const USER=process.env.ADMIN_USER||'Admin',PASS=process.env.ADMIN_PASS||'natsuboq1988',PORT=process.env.PORT||3000;
const QF=path.join(__dirname,'data/questions.json'),PUB=path.join(__dirname,'public');
const stats={spins:0,games:0},tokens=new Map(),fails=new Map();
const MIME={'.html':'text/html','.json':'application/json','.js':'text/javascript','.css':'text/css'};
const eq=(a,b)=>{const x=crypto.createHash('sha256').update(a).digest(),y=crypto.createHash('sha256').update(b).digest();return crypto.timingSafeEqual(x,y)};
const authed=r=>{const t=(r.headers.authorization||'').slice(7),e=tokens.get(t);return e&&e>Date.now()};
const send=(s,c,o)=>{s.writeHead(c,{'Content-Type':'application/json'});s.end(JSON.stringify(o))};
const body=r=>new Promise(ok=>{let d='';r.on('data',c=>{d+=c;if(d.length>1e5)r.destroy()});r.on('end',()=>{try{ok(JSON.parse(d))}catch{ok({})}})});
http.createServer(async(req,res)=>{
 const u=req.url.split('?')[0],ip=req.socket.remoteAddress;
 if(u==='/api/questions'&&req.method==='GET')return send(res,200,JSON.parse(fs.readFileSync(QF)));
 if(u==='/api/event'&&req.method==='POST'){const b=await body(req);if(b.t==='spin')stats.spins++;if(b.t==='game')stats.games++;return send(res,200,{ok:1})}
 if(u==='/api/login'&&req.method==='POST'){
  const f=fails.get(ip)||{n:0,t:0};if(f.n>=5&&Date.now()-f.t<6e5)return send(res,429,{error:'locked'});
  const b=await body(req);
  if(typeof b.user==='string'&&typeof b.pass==='string'&&eq(b.user,USER)&&eq(b.pass,PASS)){fails.delete(ip);const t=crypto.randomBytes(24).toString('hex');tokens.set(t,Date.now()+36e5);return send(res,200,{token:t})}
  fails.set(ip,{n:f.n+1,t:Date.now()});return send(res,401,{error:'bad'})}
 if(u.startsWith('/api/admin/')){
  if(!authed(req))return send(res,401,{error:'auth'});
  if(u.endsWith('/stats'))return send(res,200,stats);
  if(u.endsWith('/questions')&&req.method==='PUT'){const b=await body(req);const q={};for(const l of['en','ru','az'])q[l]=(Array.isArray(b[l])?b[l]:[]).map(String).filter(Boolean).slice(0,500);fs.writeFileSync(QF,JSON.stringify(q,null,1));return send(res,200,{ok:1})}}
 let p=path.normalize(path.join(PUB,u==='/'?'index.html':u));
 if(!p.startsWith(PUB)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);return res.end('Not found')}
 res.writeHead(200,{'Content-Type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(res);
}).listen(PORT,()=>console.log('http://localhost:'+PORT));
