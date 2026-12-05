import { rng, type Engine, type Input, type Tick } from './motor';

/* ------------------------------------------------------------------ */
/*  Camino a Jericó (Lucas 10): carrera de plataformas de lado.        */
/*  Ladrones y barrancos → 1 pregunta. Puertas del camino → 3.         */
/* ------------------------------------------------------------------ */

const W = 480, H = 270, GROUND = 230;
const GRAV = 1900, JUMP = 640, RUN = 210;
type Rect = { x:number; y:number; w:number; h:number };
type Robber = { x:number; y:number; min:number; max:number; v:number; gone:boolean };
type Gate = { x:number; open:boolean };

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
    if (x+len>gateAt && x<gateAt+len) { const gx=Math.min(Math.max(gateAt,x+60),x+len-60); gates.push({ x:gx, open:false }); gateAt += 1300 }
    x += len;
  }
  const goal = x - 120;
  const me = { x:60, y:GROUND-34, vx:0, vy:0, ground:false, face:1, w:20, h:34 };
  let safe = 0, cam = 0, lastCheck = 40, pendingGate:Gate|null = null;

  const hit = (a:Rect,b:Rect) => a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;

  function respawn(){ me.x=lastCheck; me.y=GROUND-120; me.vx=0; me.vy=0 }

  return {
    W, H, controls:'platform',
    /** Solo para pruebas automáticas. */
    peek:()=>({ me, solids, goal }),
    progress:()=> Math.max(0,Math.min(1,me.x/goal)),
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
      for (const g of gates) if (!g.open && me.x+me.w>g.x && me.x<g.x+16) { me.x=g.x-me.w; if(!pendingGate){ pendingGate=g; return { gate:true } } }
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
    draw(ctx:CanvasRenderingContext2D, t:number){
      const sky = ctx.createLinearGradient(0,0,0,H); sky.addColorStop(0,'#f6d9a8'); sky.addColorStop(1,'#fbeed4');
      ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#f3b35c'; ctx.beginPath(); ctx.arc(W-70,52,22,0,7); ctx.fill();
      // Colinas al fondo (paralaje)
      for (const [k,c,h] of [[.2,'#e2bd86',90],[.45,'#d4a46b',60]] as [number,string,number][]) {
        ctx.fillStyle=c; ctx.beginPath(); ctx.moveTo(0,H);
        for (let i=0;i<=W;i+=20) ctx.lineTo(i, GROUND-h+Math.sin((i+cam*k)/70)*18+Math.sin((i+cam*k)/23)*6);
        ctx.lineTo(W,H); ctx.fill();
      }
      ctx.save(); ctx.translate(-cam,0);
      // Letreros de inicio y meta
      ctx.fillStyle='#7b5a3a'; ctx.font='700 11px DM Sans, sans-serif'; ctx.textAlign='center';
      ctx.fillText('JERUSALÉN', 70, GROUND-60);
      ctx.fillStyle='#8a69e0'; ctx.fillRect(goal,GROUND-90,6,90); ctx.beginPath(); ctx.moveTo(goal+6,GROUND-90); ctx.lineTo(goal+46,GROUND-78); ctx.lineTo(goal+6,GROUND-66); ctx.fill();
      ctx.fillStyle='#7b5a3a'; ctx.fillText('JERICÓ', goal+20, GROUND-100);
      // Suelo y plataformas
      for (const s of solids) {
        if (s.x+s.w<cam-10 || s.x>cam+W+10) continue;
        ctx.fillStyle = s.h<=14 ? '#a8794a' : '#b98a55'; ctx.fillRect(s.x,s.y,s.w,s.h);
        ctx.fillStyle = s.h<=14 ? '#c39463' : '#cfa36b'; ctx.fillRect(s.x,s.y,s.w,5);
      }
      // Puertas
      for (const g of gates) { if (g.open) continue; ctx.fillStyle='#5b4a8c'; ctx.fillRect(g.x,GROUND-120,16,120); ctx.fillStyle='#d5ad40'; ctx.beginPath(); ctx.arc(g.x+8,GROUND-64,5,0,7); ctx.fill(); ctx.fillStyle='#fff'; ctx.font='700 14px DM Sans'; ctx.fillText('?',g.x+8,GROUND-90) }
      // Ladrones
      for (const b of robbers) {
        if (b.gone) continue;
        const leg = Math.sin(t*12+b.min)*4;
        ctx.fillStyle='#3d3542'; ctx.fillRect(b.x-8,b.y-24,16,16); ctx.fillRect(b.x-7,b.y-8,5,8+leg*.3); ctx.fillRect(b.x+2,b.y-8,5,8-leg*.3);
        ctx.fillStyle='#c79a73'; ctx.beginPath(); ctx.arc(b.x,b.y-29,7,0,7); ctx.fill();
        ctx.fillStyle='#2b2430'; ctx.fillRect(b.x-7,b.y-31,14,4);
        ctx.fillStyle='#fff'; ctx.fillRect(b.x+(b.v>0?1:-4),b.y-30,3,2);
      }
      // Viajero
      if (!safe || Math.floor(t*10)%2===0) {
        const run = me.ground && me.vx ? Math.sin(t*16)*4 : 0;
        ctx.fillStyle='#8a69e0'; ctx.fillRect(me.x+2,me.y+10,16,16);
        ctx.fillStyle='#4b3a7a'; ctx.fillRect(me.x+3,me.y+26,5,8+run*.4); ctx.fillRect(me.x+12,me.y+26,5,8-run*.4);
        ctx.fillStyle='#f2d6b3'; ctx.beginPath(); ctx.arc(me.x+10,me.y+6,7,0,7); ctx.fill();
        ctx.fillStyle='#e9e3c9'; ctx.fillRect(me.x+2,me.y-2,16,5);
        ctx.fillStyle='#2b2430'; ctx.fillRect(me.x+10+me.face*3,me.y+5,2.4,2.4);
      }
      ctx.restore();
    },
  };
}
