import { rng, type Engine, type Input, type Tick } from './motor';
import { bubble, hud, shade, sprite, tag, type Ghost, type View } from './pixel';

/* ------------------------------------------------------------------ */
/*  Camino a Jericó (Lucas 10): carrera de plataformas de lado, estilo */
/*  arcade. Ladrones y barrancos → 1 pregunta. Bloques "?" → 3.        */
/* ------------------------------------------------------------------ */

const W = 480, H = 270, GROUND = 230, TILE = 16;
const GRAV = 1900, JUMP = 640, RUN = 210;
type Rect = { x:number; y:number; w:number; h:number };
type Robber = { x:number; y:number; min:number; max:number; v:number; gone:boolean };
type Gate = { x:number; y:number; open:boolean };

// Viajero (10×17). B = túnica (color del jugador)
const HEAD = [
  '...WWWW...',
  '..WWWWWW..',
  '..WSSSSW..',
  '..SSSSES..',
  '..SSSSSS..',
  '...SSSS...',
  '.BBBBBBBB.',
  'BBBBBBBBBB',
  'SBBBBBBBBS',
  'SBBBBBBBBS',
  '.BBBBBBBB.',
  '.BBBBBBBB.',
];
const STAND = [...HEAD, '.BBB..BBB.', '.DDD..DDD.', '.DD....DD.', '.DD....DD.', 'KKK....KKK'];
const RUN1  = [...HEAD, '.BBB..BBB.', '.DDD...DD.', 'DDD.....DD', 'DD......DD', 'KK.....KK.'];
const RUN2  = [...HEAD, '.BBB..BBB.', '..DD.DDD..', '..DDDDD...', '...DDD....', '...KKK....'];
const JUMPS = [...HEAD, '.BBB..BBB.', 'DDD....DD.', 'DD......DD', 'K.......KK', '..........'];
// Ladrón (10×16)
const ROBBER1 = [
  '..KKKKKK..',
  '.KKKKKKKK.',
  '.KSSSSSSK.',
  '.KRRRRRRK.',
  '.KSWSSSWK.',
  '..SSSSSS..',
  '.KKKKKKKK.',
  'KKKKKKKKKK',
  'SKKKGKKKKS',
  'SKKKKKKKKS',
  '.KKKKKKKK.',
  '.KKK..KKK.',
  '.KK....KK.',
  '.KK....KK.',
  'BBB....BBB',
  '..........',
];
const ROBBER2 = [...ROBBER1.slice(0,11), '.KKK..KKK.', '..KK..KK..', '..KK.KK...', '..BBBB....', '..........'];

export function makeJerico(seed:number):Engine {
  const r = rng(seed);
  const solids:Rect[] = [];
  const robbers:Robber[] = [];
  const gates:Gate[] = [];
  const checkpoints:number[] = [40];
  // Nivel: tramos de suelo con barrancos, plataformas y ladrones
  let x = 0;
  const LENGTH = 5200;
  solids.push({ x:-200, y:GROUND, w:620, h:60 }); x = 420;
  let gateAt = 1300;
  while (x < LENGTH) {
    const gap = 50 + r()*55; // el salto alcanza ~140 px
    const len = 260 + r()*360;
    x += gap;
    const step = r()<.35 ? -30 - r()*25 : 0;
    solids.push({ x, y:GROUND+step, w:len, h:60-step });
    checkpoints.push(x+20);
    if (r()<.55) { const px = x+40+r()*(len-140); solids.push({ x:px, y:GROUND+step-75-r()*30, w:90+r()*40, h:14 }) }
    if (len>320 && r()<.75) { const min=x+60, max=x+len-40; robbers.push({ x:min+r()*(max-min), y:GROUND+step, min, max, v:(r()<.5?-1:1)*(55+r()*45), gone:false }) }
    if (x+len>gateAt && x<gateAt+len) { const gx=Math.min(Math.max(gateAt,x+60),x+len-60); gates.push({ x:gx, y:GROUND+step, open:false }); gateAt += 1300 }
    x += len;
  }
  const goal = x - 120;
  const me = { x:60, y:GROUND-34, vx:0, vy:0, ground:false, face:1, w:20, h:34 };
  let safe = 0, cam = 0, lastCheck = 40, pendingGate:Gate|null = null;
  // Decoración de fondo, fija para todos
  const clouds = Array.from({length:40},(_,i)=>({ x:i*260+r()*160, y:20+r()*60, s:r()<.5?1:2 }));
  const hills = Array.from({length:30},(_,i)=>({ x:i*420+r()*200, h:40+r()*50 }));
  const bushes = solids.filter(s=>s.h>14).flatMap(s=> s.w>200 && r()<.7 ? [{ x:s.x+30+r()*(s.w-90), y:s.y }] : []);

  const hit = (a:Rect,b:Rect) => a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;

  function respawn(){ me.x=lastCheck; me.y=GROUND-120; me.vx=0; me.vy=0 }

  /* ---------------------------- Dibujo ---------------------------- */
  function traveler(ctx:CanvasRenderingContext2D, x:number, y:number, face:number, color:string, ground:boolean, moving:boolean, t:number){
    const frame = !ground ? JUMPS : moving ? (Math.floor(t*10)%2 ? RUN1 : RUN2) : STAND;
    sprite(ctx, frame, { W:'#f4eedc', S:'#f2c89a', E:'#1a1420', B:color, D:shade(color,.5), K:'#5a3418' }, x, y, 2, face<0);
  }
  function brick(ctx:CanvasRenderingContext2D, s:Rect){
    ctx.save(); ctx.beginPath(); ctx.rect(s.x,s.y,s.w,s.h); ctx.clip();
    if (s.h<=14) { // plataforma de ladrillos
      ctx.fillStyle='#c8582a'; ctx.fillRect(s.x,s.y,s.w,s.h);
      ctx.fillStyle='#6a240c';
      ctx.fillRect(s.x,s.y+s.h-2,s.w,2); ctx.fillRect(s.x,s.y+6,s.w,1);
      for (let bx=Math.floor(s.x/TILE)*TILE; bx<s.x+s.w; bx+=TILE) { ctx.fillRect(bx,s.y,1,6); ctx.fillRect(bx+8,s.y+7,1,6) }
      ctx.fillStyle='#f0a070'; ctx.fillRect(s.x,s.y,s.w,1);
    } else { // suelo de bloques
      ctx.fillStyle='#c2662c'; ctx.fillRect(s.x,s.y,s.w,s.h);
      for (let by=s.y; by<s.y+s.h; by+=TILE) for (let bx=Math.floor(s.x/TILE)*TILE; bx<s.x+s.w; bx+=TILE) {
        ctx.fillStyle='#f3a46a'; ctx.fillRect(bx+1,by+1,TILE-3,1); ctx.fillRect(bx+1,by+1,1,TILE-3);
        ctx.fillStyle='#6b2a0e'; ctx.fillRect(bx,by+TILE-1,TILE,1); ctx.fillRect(bx+TILE-1,by,1,TILE);
        ctx.fillRect(bx+5,by+6,2,2); ctx.fillRect(bx+10,by+10,2,2);
      }
      ctx.fillStyle='#4fb83a'; ctx.fillRect(s.x,s.y,s.w,4); ctx.fillStyle='#2e8a24'; ctx.fillRect(s.x,s.y+4,s.w,2);
    }
    ctx.restore();
  }
  function qblock(ctx:CanvasRenderingContext2D, x:number, y:number, t:number){
    const glow = Math.floor(t*4)%3;
    ctx.fillStyle=['#f8b800','#ffd040','#e09800'][glow]; ctx.fillRect(x,y,TILE,TILE);
    ctx.fillStyle='#8a4a00'; ctx.fillRect(x,y+TILE-1,TILE,1); ctx.fillRect(x+TILE-1,y,1,TILE);
    ctx.fillStyle='#fff0b0'; ctx.fillRect(x,y,TILE-1,1); ctx.fillRect(x,y,1,TILE-1);
    ctx.fillStyle='#8a4a00'; ctx.fillRect(x+2,y+2,1,1); ctx.fillRect(x+13,y+2,1,1); ctx.fillRect(x+2,y+13,1,1); ctx.fillRect(x+13,y+13,1,1);
    ctx.fillStyle='#fff'; ctx.font='700 12px ui-monospace, Menlo, monospace'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('?',x+8,y+8.5);
  }
  function ghost(ctx:CanvasRenderingContext2D, g:Ghost, t:number){
    const [gx,gy,face,ground,moving] = g.s;
    ctx.save(); ctx.globalAlpha = g.stale ? .25 : .65;
    traveler(ctx, gx, gy, face||1, g.color, !!ground, !!moving, t);
    ctx.restore();
    if (g.quiz) bubble(ctx, gx+10, gy-12); else tag(ctx, g.name, g.color, gx+10, gy-8, g.stale?.4:.95);
  }

  return {
    W, H, controls:'platform', snap:200,
    /** Solo para pruebas automáticas. */
    peek:()=>({ me, solids, goal }),
    progress:()=> Math.max(0,Math.min(1,me.x/goal)),
    pose:()=>[me.x, me.y, me.face, me.ground?1:0, me.vx?1:0],
    update(dt:number, inp:Input):Tick {
      safe = Math.max(0,safe-dt);
      me.vx = (inp.right?1:0)*RUN - (inp.left?1:0)*RUN;
      if (me.vx) me.face = Math.sign(me.vx);
      if ((inp.jump||inp.up) && me.ground) { me.vy=-JUMP; me.ground=false }
      if (!(inp.jump||inp.up) && me.vy<-260) me.vy=-260; // salto corto al soltar
      me.vy = Math.min(900, me.vy+GRAV*dt);
      // Horizontal
      me.x += me.vx*dt;
      for (const s of solids) if (s.h>14 && hit(me,s)) me.x = me.vx>0 ? s.x-me.w : s.x+s.w;
      for (const g of gates) if (!g.open && me.x+me.w>g.x && me.x<g.x+TILE) { me.x=g.x-me.w; if(!pendingGate){ pendingGate=g; return { gate:true } } }
      // Vertical
      const feet = me.y+me.h;
      me.y += me.vy*dt; me.ground=false;
      for (const s of solids) if (hit(me,s)) {
        // Las plataformas delgadas solo se pisan desde arriba: se atraviesan al saltar
        if (s.h<=14 && !(me.vy>=0 && feet<=s.y+1)) continue;
        if (me.vy>=0){ me.y=s.y-me.h; me.vy=0; me.ground=true } else { me.y=s.y+s.h; me.vy=0 }
      }
      for (const c of checkpoints) if (me.x>c && c>lastCheck) lastCheck=c;
      cam = Math.max(0, me.x-W*.35);
      if (me.y>H+40) { respawn(); return { caught:true } }
      for (const b of robbers) {
        if (b.gone) continue;
        b.x += b.v*dt; if (b.x<b.min||b.x>b.max){ b.v*=-1; b.x=Math.max(b.min,Math.min(b.max,b.x)) }
        // Si te ven cerca, corren hacia ti
        if (Math.abs(b.x-me.x)<150 && Math.abs(b.y-(me.y+me.h))<40) b.v = Math.sign(me.x-b.x||1)*Math.max(Math.abs(b.v),95);
        if (!safe && hit(me,{ x:b.x-10, y:b.y-32, w:20, h:32 })) { b.gone=true; return { caught:true } }
      }
      if (me.x>=goal) return { finished:true };
      return {};
    },
    afterCaught(){ safe=1.5 },
    afterGate(){ if(pendingGate) pendingGate.open=true; pendingGate=null; safe=.5 },
    draw(ctx:CanvasRenderingContext2D, t:number, view:View){
      // Quien proyecta sigue al que va adelante
      if (view.spectate) { const lead = Math.max(60, ...view.others.map(g=>g.s[0])); cam += (Math.max(0,lead-W*.6)-cam)*.08 }
      ctx.fillStyle='#6b8cff'; ctx.fillRect(0,0,W,H);
      // Nubes y colinas (paralaje)
      for (const c of clouds) {
        const cx = Math.round(c.x - cam*.3); if (cx<-80 || cx>W+20) continue;
        ctx.fillStyle='#fff';
        ctx.fillRect(cx+8,c.y,24*c.s,8); ctx.fillRect(cx,c.y+8,40*c.s,10); ctx.fillRect(cx+16*c.s,c.y-6,12*c.s,8);
        ctx.fillStyle='#c8d8ff'; ctx.fillRect(cx,c.y+16,40*c.s,2);
      }
      for (const hl of hills) {
        const hx = Math.round(hl.x - cam*.6); if (hx<-200 || hx>W+40) continue;
        ctx.fillStyle='#3c9a3c'; ctx.beginPath(); ctx.moveTo(hx,GROUND); ctx.lineTo(hx+hl.h*1.3,GROUND-hl.h); ctx.lineTo(hx+hl.h*2.6,GROUND); ctx.fill();
        ctx.fillStyle='#1e6a24'; ctx.fillRect(hx+hl.h*1.3-6,GROUND-hl.h+16,3,5); ctx.fillRect(hx+hl.h*1.3+4,GROUND-hl.h+16,3,5);
      }
      ctx.save(); ctx.translate(-Math.round(cam),0);
      // Arbustos
      for (const b of bushes) { if (b.x<cam-60||b.x>cam+W+20) continue; ctx.fillStyle='#4fb83a'; ctx.fillRect(b.x,b.y-10,34,10); ctx.fillRect(b.x+6,b.y-16,22,6); ctx.fillStyle='#2e8a24'; ctx.fillRect(b.x+10,b.y-8,2,2); ctx.fillRect(b.x+22,b.y-12,2,2) }
      // Letrero de inicio
      ctx.fillStyle='#7a4a1a'; ctx.fillRect(66,GROUND-40,4,40); ctx.fillStyle='#e8c890'; ctx.fillRect(30,GROUND-58,76,20); ctx.fillStyle='#7a4a1a'; ctx.font='700 10px ui-monospace, Menlo, monospace'; ctx.textAlign='center'; ctx.fillText('JERUSALÉN',68,GROUND-45);
      // Suelo y plataformas
      for (const s of solids) { if (s.x+s.w<cam-10 || s.x>cam+W+10) continue; brick(ctx,s) }
      // Meta: bandera y la puerta de la ciudad
      ctx.fillStyle='#8be08b'; ctx.fillRect(goal+2,GROUND-150,4,150); ctx.fillStyle='#2e8a24'; ctx.beginPath(); ctx.arc(goal+4,GROUND-154,5,0,7); ctx.fill();
      const wave = Math.sin(t*6)*2;
      ctx.fillStyle='#8a69e0'; ctx.beginPath(); ctx.moveTo(goal+6,GROUND-146); ctx.lineTo(goal+34,GROUND-138+wave); ctx.lineTo(goal+6,GROUND-128); ctx.fill();
      const cx = goal+70;
      ctx.fillStyle='#d8b070'; ctx.fillRect(cx,GROUND-80,80,80); ctx.fillRect(cx-6,GROUND-96,92,16);
      for (let i=0;i<5;i++) ctx.fillRect(cx-6+i*20,GROUND-106,12,10);
      ctx.fillStyle='#8a6030'; for (let by=GROUND-80; by<GROUND; by+=10) ctx.fillRect(cx,by,80,1);
      ctx.fillStyle='#2a1a10'; ctx.fillRect(cx+28,GROUND-40,24,40); ctx.beginPath(); ctx.arc(cx+40,GROUND-40,12,Math.PI,0); ctx.fill();
      ctx.fillStyle='#7a4a1a'; ctx.font='700 10px ui-monospace, Menlo, monospace'; ctx.fillText('JERICÓ',cx+40,GROUND-84);
      // Puertas: columna de bloques "?"
      for (const g of gates) { if (g.open || g.x<cam-20 || g.x>cam+W+20) continue; for (let by=g.y-TILE; by>g.y-TILE*9; by-=TILE) qblock(ctx,g.x,by,t) }
      // Ladrones
      if (!view.spectate) for (const b of robbers) {
        if (b.gone || b.x<cam-30 || b.x>cam+W+30) continue;
        sprite(ctx, Math.floor(t*8+b.min)%2 ? ROBBER1 : ROBBER2, { K:'#3a3046', S:'#d8a070', R:'#c0303a', W:'#fff', G:'#e0b030', B:'#2a1a10' }, b.x-10, b.y-32, 2, b.v<0);
      }
      // Los demás jugadores y tú
      for (const g of view.others) if (g.s[0]>cam-40 && g.s[0]<cam+W+40) ghost(ctx,g,t);
      if (!view.spectate && (!safe || Math.floor(t*10)%2===0)) traveler(ctx, me.x, me.y, me.face, view.color, me.ground, !!me.vx, t);
      ctx.restore();
      // Mapa del camino: dónde va cada quien
      const x0=110, x1=W-110, y=10;
      ctx.fillStyle='rgba(0,0,0,.35)'; ctx.fillRect(x0-6,y-4,x1-x0+12,14);
      ctx.fillStyle='#fff'; ctx.fillRect(x0,y+2,x1-x0,2);
      const dot = (p:number, c:string, big:boolean) => { const px = x0+(x1-x0)*Math.max(0,Math.min(1,p)); ctx.fillStyle='#000'; ctx.fillRect(px-(big?4:3),y-(big?2:1),big?8:6,big?8:6); ctx.fillStyle=c; ctx.fillRect(px-(big?3:2),y-(big?1:0),big?6:4,big?6:4) };
      for (const g of view.others) dot(g.s[0]/goal, g.color, false);
      if (!view.spectate) dot(me.x/goal, view.color, true);
      hud(ctx,'JERUSALÉN',x0-10,y-2,'#fff','right'); hud(ctx,'JERICÓ',x1+10,y-2,'#fff');
    },
  };
}
