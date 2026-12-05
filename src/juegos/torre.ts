import { rng, type Engine, type Input, type Tick } from './motor';

/* ------------------------------------------------------------------ */
/*  Subir al monte: torre vertical. Sube por escaleras mientras ruedan */
/*  piedras cuesta abajo. Golpe → 1 pregunta. Pisos 3 y 6 → puerta.    */
/* ------------------------------------------------------------------ */

const W = 360, H = 540, N = 8, GAP = 62, BASE = 505, HOLE = 46;
const RUN = 120, CLIMB = 62, GRAV = 1400, JUMP = 390, ROCK = 9;
const floorY = (i:number) => BASE - i*GAP;
const span = (i:number):[number,number] => i===0 ? [0,W] : i%2===0 ? [0,W-HOLE] : [HOLE,W];
type Rock = { x:number; y:number; floor:number; dir:number; vy:number; falling:boolean; spin:number };

export function makeTorre(seed:number):Engine {
  const r = rng(seed);
  // Escaleras: al menos una entre cada par de pisos, lejos del hueco
  const ladders:{ x:number; from:number }[] = [];
  // Cada escalera queda del lado contrario a la anterior: hay que cruzar el piso entre piedras
  let side = 0;
  for (let i=0;i<N-1;i++) {
    const [a,b] = span(i+1); const lo=Math.max(a,0)+30, hi=Math.min(b,W)-30, mid=(lo+hi)/2;
    const x = side===0 ? lo+r()*(mid-lo)*.6 : hi-r()*(hi-mid)*.6;
    ladders.push({ x, from:i }); side = 1-side;
  }
  const me = { x:30, y:floorY(0), vy:0, floor:0, climbing:null as null|{ x:number; from:number }, ground:true, face:1 };
  const rocks:Rock[] = [];
  const gatesAt = new Set([3,6]); const passed = new Set<number>();
  let safe = 0, clock = 0, spawn = 1.5, best = 0, pendingGate = -1;
  const W2 = 16, H2 = 26;

  function nearLadder(from:number){ return ladders.find(l=>l.from===from && Math.abs(me.x-l.x)<11) }

  return {
    W, H, controls:'climb',
    progress:()=> Math.max(best, (BASE-me.y)/(BASE-floorY(N-1))),
    update(dt:number, inp:Input):Tick {
      clock+=dt; safe=Math.max(0,safe-dt);
      // Escaleras
      if (!me.climbing && me.ground) {
        const up = inp.up && nearLadder(me.floor), down = inp.down && nearLadder(me.floor-1);
        if (up) { me.climbing=up; me.x=up.x } else if (down) { me.climbing=down; me.x=down.x }
      }
      if (me.climbing) {
        const l = me.climbing;
        me.y += ((inp.down?1:0)-(inp.up?1:0))*CLIMB*dt;
        if (me.y<=floorY(l.from+1)) {
          me.y=floorY(l.from+1); me.floor=l.from+1; me.climbing=null; me.ground=true;
          if (gatesAt.has(me.floor) && !passed.has(me.floor)) { pendingGate=me.floor; return { gate:true } }
          if (me.floor===N-1) return { finished:true };
        } else if (me.y>=floorY(l.from)) { me.y=floorY(l.from); me.floor=l.from; me.climbing=null; me.ground=true }
      } else {
        const vx = ((inp.right?1:0)-(inp.left?1:0))*RUN; if (vx) me.face=Math.sign(vx);
        me.x = Math.max(W2/2, Math.min(W-W2/2, me.x+vx*dt));
        if (inp.jump && me.ground) { me.vy=-JUMP; me.ground=false }
        const [a,b] = span(me.floor);
        if (me.ground && (me.x<a || me.x>b)) me.ground=false; // se cae por el hueco
        if (!me.ground) {
          const prev = me.y; me.vy+=GRAV*dt; me.y+=me.vy*dt;
          for (let i=me.floor;i>=0;i--) { const [s,e]=span(i); const fy=floorY(i); if (me.vy>0 && prev<=fy && me.y>=fy && me.x>=s && me.x<=e) { me.y=fy; me.vy=0; me.ground=true; me.floor=i; break } }
          if (!me.ground && me.y>floorY(me.floor)+4) { const below=me.floor-1; if (below>=0 && me.y>floorY(below)) { me.y=floorY(below); me.floor=below; me.vy=0; me.ground=true } }
        }
      }
      best = Math.max(best, (BASE-floorY(me.floor))/(BASE-floorY(N-1)));
      // Piedras
      spawn -= dt;
      if (spawn<=0) { spawn = Math.max(.95, 1.9-clock/50); const top=N-1; rocks.push({ x:top%2===0?20:W-20, y:floorY(top), floor:top, dir:top%2===0?1:-1, vy:0, falling:false, spin:0 }) }
      for (let k=rocks.length-1;k>=0;k--) {
        const o = rocks[k];
        if (o.falling) { o.vy+=GRAV*dt; o.y+=o.vy*dt; const fy=floorY(o.floor-1); if (o.y>=fy) { o.floor--; o.y=fy; o.vy=0; o.falling=false; o.dir*=-1 } }
        else { o.x += o.dir*(RUN*.95)*dt; o.spin += o.dir*dt*10; const [a,b]=span(o.floor); if (o.floor>0 && (o.x>b+ROCK || o.x<a-ROCK)) { o.falling=true } }
        if (o.x<-30 || o.x>W+30) { rocks.splice(k,1); continue }
        const dx=o.x-me.x, dy=(o.y-ROCK)-(me.y-H2/2);
        if (!safe && Math.abs(dx)<ROCK+W2/2-2 && Math.abs(dy)<ROCK+H2/2-3) return { caught:true };
      }
      return {};
    },
    afterCaught(){ safe=1.8; for (let k=rocks.length-1;k>=0;k--) if (Math.abs(rocks[k].y-me.y)<GAP*1.2 && Math.abs(rocks[k].x-me.x)<140) rocks.splice(k,1) },
    afterGate(){ passed.add(pendingGate); pendingGate=-1; safe=1; if (me.floor===N-1) me.floor=N-1 },
    draw(ctx:CanvasRenderingContext2D, t:number){
      const sky=ctx.createLinearGradient(0,0,0,H); sky.addColorStop(0,'#cfe3f0'); sky.addColorStop(1,'#f1ecdf'); ctx.fillStyle=sky; ctx.fillRect(0,0,W,H);
      // Pisos
      for (let i=0;i<N;i++) {
        const [a,b]=span(i), y=floorY(i);
        ctx.fillStyle='#9c7b58'; ctx.fillRect(a,y,b-a,9); ctx.fillStyle='#b8956c'; ctx.fillRect(a,y,b-a,3);
        if (gatesAt.has(i) && !passed.has(i)) { ctx.fillStyle='#5b4a8c'; ctx.font='700 10px DM Sans, sans-serif'; ctx.textAlign='left'; ctx.fillText(`🔒 PISO ${i}`, i%2?HOLE+6:6, y-6) }
      }
      // Escaleras
      ctx.strokeStyle='#6d5a8a'; ctx.lineWidth=2.5;
      for (const l of ladders) { const y1=floorY(l.from), y2=floorY(l.from+1); ctx.beginPath(); ctx.moveTo(l.x-7,y1); ctx.lineTo(l.x-7,y2); ctx.moveTo(l.x+7,y1); ctx.lineTo(l.x+7,y2); for (let y=y2+8;y<y1;y+=10){ ctx.moveTo(l.x-7,y); ctx.lineTo(l.x+7,y) } ctx.stroke() }
      // Cima
      const top=floorY(N-1), gx=(N-1)%2?W-30:30;
      ctx.fillStyle='#8a69e0'; ctx.fillRect(gx,top-44,4,44); ctx.beginPath(); ctx.moveTo(gx+4,top-44); ctx.lineTo(gx+30,top-36); ctx.lineTo(gx+4,top-28); ctx.fill();
      // Piedras
      for (const o of rocks) { ctx.save(); ctx.translate(o.x,o.y-ROCK); ctx.rotate(o.spin); ctx.fillStyle='#7c7480'; ctx.beginPath(); ctx.arc(0,0,ROCK,0,7); ctx.fill(); ctx.strokeStyle='#5d5661'; ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(-5,-2); ctx.lineTo(4,3); ctx.stroke(); ctx.restore() }
      // Peregrino
      if (!safe || Math.floor(t*10)%2===0) {
        const x=me.x-W2/2, y=me.y-H2, step=me.ground&&!me.climbing ? Math.sin(t*16)*3 : 0;
        ctx.fillStyle='#8a69e0'; ctx.fillRect(x+1,y+9,14,11);
        ctx.fillStyle='#4b3a7a'; ctx.fillRect(x+2,y+20,5,6+step*.4); ctx.fillRect(x+9,y+20,5,6-step*.4);
        ctx.fillStyle='#f2d6b3'; ctx.beginPath(); ctx.arc(me.x,y+5,6,0,7); ctx.fill();
        ctx.fillStyle='#2b2430'; if (!me.climbing) ctx.fillRect(me.x+me.face*2.5,y+4,2.2,2.2);
      }
    },
  };
}
