// Сервер игры: раздаёт страницу из папки public и ведёт партии (сервер — главный, он бросает кости).
const http=require('http'),path=require('path'),express=require('express'),{WebSocketServer}=require('ws'),Engine=require('./public/engine.js');
const app=express();app.use(express.static(path.join(__dirname,'public')));
const server=http.createServer(app),wss=new WebSocketServer({server}),rooms=new Map();
const send=(ws,m)=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify(m))};
const snap=R=>({total:R.total,round:R.round,turn:R.turn,phase:R.phase,didAside:R.didAside,names:R.names,goal:R.goal,dice:R.dice.map(d=>({v:d.v,a:d.a,s:d.s}))});
const cast=(R,ev,x={})=>R.players.forEach(p=>send(p,{t:'ev',ev,st:snap(R),...x}));
function newCode(){let c;do{c=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('')}while(rooms.has(c));return c}
function applySel(R){const sel=R.dice.filter(d=>d.s),s=Engine.score(sel.map(d=>d.v));if(s<=0)return false;R.round[R.turn]+=s;sel.forEach(d=>{d.s=false;d.a=true});R.didAside=true;return true}
function endTurn(R){if(R.over)return;R.turn^=1;R.round=[0,0];R.didAside=false;R.dice.forEach(d=>{d.a=false;d.s=false});R.phase='ready';cast(R,'turn')}
function roll(R){
 let live=R.dice.filter(d=>!d.a);if(!live.length){R.dice.forEach(d=>d.a=false);live=R.dice}
 live.forEach(d=>{d.s=false;d.v=1+Math.floor(Math.random()*6)});R.didAside=false;
 const rolled=R.dice.map((d,i)=>live.includes(d)?i:-1).filter(i=>i>=0);
 if(!Engine.canScore(live.map(d=>d.v))){R.round[R.turn]=0;R.phase='wait';cast(R,'bust',{rolled});setTimeout(()=>endTurn(R),2300)}
 else{R.phase='pick';cast(R,'roll',{rolled})}}
function bank(R){
 const t=R.turn,r=R.round[t];R.total[t]+=r;R.round[t]=0;
 if(R.total[t]>=R.goal)return over(R,t);
 R.phase='wait';cast(R,'bank',{amount:r});setTimeout(()=>endTurn(R),1300)}
function over(R,w){R.over=true;R.phase='over';cast(R,'over',{winner:w})}
wss.on('connection',ws=>{
 ws.on('message',raw=>{
  let m;try{m=JSON.parse(raw)}catch{return}
  const name=String(m.name||'Игрок').slice(0,16)||'Игрок';
  if(m.t==='create'){
   const code=newCode(),goal=[4000,7000,10000].includes(+m.goal)?+m.goal:4000;
   const R={code,players:[ws,null],names:[name,'Игрок'],goal,total:[0,0],round:[0,0],turn:0,phase:'ready',didAside:false,over:false,dice:Array.from({length:6},()=>({v:1,a:false,s:false}))};
   rooms.set(code,R);ws.room=R;ws.seat=0;return send(ws,{t:'room',code})}
  if(m.t==='join'){
   const R=rooms.get(String(m.code||'').toUpperCase());
   if(!R||R.players[1])return send(ws,{t:'err',text:'Комната не найдена или уже занята.'});
   R.players[1]=ws;R.names[1]=name;ws.room=R;ws.seat=1;return cast(R,'start')}
  const R=ws.room,me=ws.seat;
  if(!R||!R.players[1]||R.over)return;
  if(m.t==='surrender')return over(R,1-me);
  if(me!==R.turn)return;
  if(m.t==='roll'&&R.phase==='ready')roll(R);
  else if(R.phase!=='pick')return;
  else if(m.t==='sel'){const ids=Array.isArray(m.ids)?m.ids:[];R.dice.forEach((d,i)=>{d.s=!d.a&&ids.includes(i)});cast(R,'sel')}
  else if(m.t==='aside'){if(applySel(R))cast(R,'aside')}
  else if(m.t==='cont'){if(!applySel(R)&&!R.didAside)return;roll(R)}
  else if(m.t==='bank'){if(!applySel(R)&&!R.didAside)return;bank(R)}
 });
 ws.on('close',()=>{const R=ws.room;if(!R)return;R.over=true;R.players.forEach(p=>{if(p&&p!==ws)send(p,{t:'left'})});if(rooms.get(R.code)===R)rooms.delete(R.code)});
});
setInterval(()=>wss.clients.forEach(c=>c.ping()),25000); // чтобы хостинг не обрывал связь
server.listen(process.env.PORT||3000,()=>console.log('Игра запущена: http://localhost:'+(process.env.PORT||3000)));
