import { rng, type Engine, type Input, type Tick } from './motor';
import { bubble, hud, shade, sprite, tag, type Ghost, type View } from './pixel';

/* ------------------------------------------------------------------ */
/*  Subir al monte: torre arcade de vigas inclinadas. Sube por las     */
/*  escaleras mientras ruedan piedras cuesta abajo. Golpe → 1          */
/*  pregunta. Pisos 3 y 6 → puerta de 3 preguntas.                     */
/* ------------------------------------------------------------------ */

const W = 360, H = 540, N = 8, GAP = 62, BASE = 505, HOLE = 46, SLOPE = 12;
const RUN = 120, CLIMB = 62, GRAV = 1400, JUMP = 390, ROCK = 9;
const floorY = (i:number) => BASE - i*GAP;
/** Altura de la viga i en x: las impares bajan hacia la izquierda, las pares hacia la derecha. */
const fy = (i:number, x:number) => i===0 ? BASE : floorY(i) + (i%2 ? SLOPE*(1-x/W) : SLOPE*(x/W));
const span = (i:number):[number,number] => i===0 ? [0,W] : i%2===0 ? [0,W-HOLE] : [HOLE,W];
type Rock = { x:number; y:number; floor:number; dir:number; vy:number; falling:boolean; spin:number };

// Peregrino (8×13). B = túnica (color del jugador)
const WALK1 = ['..WWWW..','.WWWWWW.','.SSSSSS.','.SSSSES.','..SSSS..','BBBBBBBB','SBBBBBBS','SBBBBBBS','.BBBBBB.','.DD..DD.','.DD..DD.','.DD..DD.','KKK..KKK'];
const WALK2 = [...WALK1.slice(0,9),'..DDDD..','..DDD...','..DDD...','..KKK...'];
const CLIMB1 = ['S.WWWW..','SWWWWWW.','SWWWWWWS','BWWWWWWS','BBWWWWBB','BBBBBBBB','.BBBBBB.','.BBBBBB.','.BBBBBB.','.DD..DD.','.DD..DD.','.DD.....','KK......'];
const CLIMB2 = ['..WWWW.S','.WWWWWWS','SWWWWWWS','SWWWWWWB','BBWWWWBB','BBBBBBBB','.BBBBBB.','.BBBBBB.','.BBBBBB.','.DD..DD.','.DD..DD.','.....DD.','......KK'];

export function makeTorre(seed:number):Engine {
  const r = rng(seed);
  // Escaleras: una entre cada par de pisos, cada una del lado contrario a la anterior
  const ladders:{ x:number; from:number }[] = [];
  let side = 0;
  for (let i=0;i<N-1;i++) {
    const [a,b] = span(i+1); const lo=Math.max(a,0)+30, hi=Math.min(b,W)-30, mid=(lo+hi)/2;
    const x = side===0 ? lo+r()*(mid-lo)*.6 : hi-r()*(hi-mid)*.6;
    ladders.push({ x, from:i }); side = 1-side;
  }
  const me = { x:30, y:fy(0,30), vy:0, floor:0, climbing:null as null|{ x:number; from:number }, ground:true, face:1, moving:false };
  const rocks:Rock[] = [];
  const gatesAt = new Set([3,6]); const passed = new Set<number>();
  let safe = 0, clock = 0, spawn = 1.5, best = 0, pendingGate = -1;
  const W2 = 16, H2 = 26;

  function nearLadder(from:number){ return ladders.find(l=>l.from===from && Math.abs(me.x-l.x)<11) }

  /* ---------------------------- Dibujo ---------------------------- */
  function pilgrim(ctx:CanvasRenderingContext2D, x:number, y:number, face:number, climbing:boolean, moving:boolean, color:string, t:number){
    const step = Math.floor(t*(climbing?6:10))%2===0;
    const rows = climbing ? (moving&&step ? CLIMB2 : CLIMB1) : (moving&&step ? WALK2 : WALK1);
    sprite(ctx, rows, { W:'#f4eedc', S:'#f2c89a', E:'#1a1420', B:color, D:shade(color,.5), K:'#8a5a30' }, x-W2/2, y-H2, 2, !climbing && face<0);
  }
  function girder(ctx:CanvasRenderingContext2D, i:number){
    const [a,b] = span(i), ya = fy(i,a), yb = fy(i,b), th = 8;
    ctx.fillStyle='#d8304a';
    ctx.beginPath(); ctx.moveTo(a,ya); ctx.lineTo(b,yb); ctx.lineTo(b,yb+th); ctx.lineTo(a,ya+th); ctx.fill();
    ctx.strokeStyle='#ff7a8a'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(a,ya+.5); ctx.lineTo(b,yb+.5); ctx.moveTo(a,ya+th-.5); ctx.lineTo(b,yb+th-.5);
    // Celosía
    for (let x=a; x<b; x+=8) { const y1=fy(i,x), y2=fy(i,Math.min(b,x+4)), y3=fy(i,Math.min(b,x+8)); ctx.moveTo(x,y1+1); ctx.lineTo(x+4,y2+th-1); ctx.lineTo(Math.min(b,x+8),y3+1) }
    ctx.stroke();
  }
  function rockAt(ctx:CanvasRenderingContext2D, x:number, y:number, spin:number){
    ctx.save(); ctx.translate(Math.round(x),Math.round(y-ROCK)); ctx.rotate(spin);
    ctx.fillStyle='#9a8a78'; ctx.beginPath(); ctx.arc(0,0,ROCK,0,7); ctx.fill();
    ctx.fillStyle='#c8b8a0'; ctx.fillRect(-5,-6,4,3);
    ctx.strokeStyle='#5a4a3a'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(-6,0); ctx.lineTo(6,0); ctx.moveTo(0,-6); ctx.lineTo(0,6); ctx.stroke();
    ctx.restore();
  }
  function ghost(ctx:CanvasRenderingContext2D, g:Ghost, t:number){
    const [gx,gy,face,climbing,moving] = g.s;
    ctx.save(); ctx.globalAlpha = g.stale ? .25 : .65;
    pilgrim(ctx, gx, gy, face||1, !!climbing, !!moving, g.color, t);
    ctx.restore();
    if (g.quiz) bubble(ctx, gx, gy-H2-12); else tag(ctx, g.name, g.color, gx, gy-H2-8, g.stale?.4:.95);
  }

  return {
    W, H, controls:'climb', snap:80,
    progress:()=> Math.max(best, (BASE-me.y)/(BASE-floorY(N-1))),
    pose:()=>[me.x, me.y, me.face, me.climbing?1:0, me.moving?1:0],
    update(dt:number, inp:Input):Tick {
      clock+=dt; safe=Math.max(0,safe-dt);
      // Escaleras
      if (!me.climbing && me.ground) {
        const up = inp.up && nearLadder(me.floor), down = inp.down && nearLadder(me.floor-1);
        if (up) { me.climbing=up; me.x=up.x } else if (down) { me.climbing=down; me.x=down.x }
      }
      if (me.climbing) {
        const l = me.climbing, dy = (inp.down?1:0)-(inp.up?1:0);
        me.moving = !!dy;
        me.y += dy*CLIMB*dt;
        const top = fy(l.from+1,l.x), bottom = fy(l.from,l.x);
        if (me.y<=top) {
          me.y=top; me.floor=l.from+1; me.climbing=null; me.ground=true;
          if (gatesAt.has(me.floor) && !passed.has(me.floor)) { pendingGate=me.floor; return { gate:true } }
          if (me.floor===N-1) return { finished:true };
        } else if (me.y>=bottom) { me.y=bottom; me.floor=l.from; me.climbing=null; me.ground=true }
      } else {
        const vx = ((inp.right?1:0)-(inp.left?1:0))*RUN; if (vx) me.face=Math.sign(vx);
        me.moving = !!vx;
        me.x = Math.max(W2/2, Math.min(W-W2/2, me.x+vx*dt));
        if (inp.jump && me.ground) { me.vy=-JUMP; me.ground=false }
        const [a,b] = span(me.floor);
        if (me.ground && (me.x<a || me.x>b)) { me.ground=false; me.vy=0 } // se cae por el hueco
        if (me.ground) me.y = fy(me.floor, me.x); // camina sobre la viga inclinada
        else {
          const prev = me.y; me.vy+=GRAV*dt; me.y+=me.vy*dt;
          for (let i=me.floor;i>=0;i--) { const [s,e]=span(i); const y=fy(i,me.x); if (me.vy>0 && prev<=y+1 && me.y>=y && me.x>=s && me.x<=e) { me.y=y; me.vy=0; me.ground=true; me.floor=i; break } }
          if (!me.ground && me.floor>0 && me.y>fy(me.floor-1,me.x)) { me.floor--; }
          if (!me.ground && me.y>=BASE) { me.y=BASE; me.vy=0; me.ground=true; me.floor=0 }
        }
      }
      best = Math.max(best, (BASE-floorY(me.floor))/(BASE-floorY(N-1)));
      // Piedras
      spawn -= dt;
      if (spawn<=0) { spawn = Math.max(.95, 1.9-clock/50); const top=N-1, x=top%2===0?20:W-20; rocks.push({ x, y:fy(top,x), floor:top, dir:top%2===0?1:-1, vy:0, falling:false, spin:0 }) }
      for (let k=rocks.length-1;k>=0;k--) {
        const o = rocks[k];
        if (o.falling) { o.vy+=GRAV*dt; o.y+=o.vy*dt; const y=fy(o.floor-1,o.x); if (o.y>=y) { o.floor--; o.y=y; o.vy=0; o.falling=false; o.dir*=-1 } }
        else { o.x += o.dir*(RUN*.95)*dt; o.spin += o.dir*dt*10; o.y = fy(o.floor,o.x); const [a,b]=span(o.floor); if (o.floor>0 && (o.x>b+ROCK || o.x<a-ROCK)) { o.falling=true } }
        if (o.x<-30 || o.x>W+30) { rocks.splice(k,1); continue }
        const dx=o.x-me.x, dy=(o.y-ROCK)-(me.y-H2/2);
        if (!safe && Math.abs(dx)<ROCK+W2/2-2 && Math.abs(dy)<ROCK+H2/2-3) return { caught:true };
      }
      return {};
    },
    afterCaught(){ safe=1.8; for (let k=rocks.length-1;k>=0;k--) if (Math.abs(rocks[k].y-me.y)<GAP*1.2 && Math.abs(rocks[k].x-me.x)<140) rocks.splice(k,1) },
    afterGate(){ passed.add(pendingGate); pendingGate=-1; safe=1 },
    draw(ctx:CanvasRenderingContext2D, t:number, view:View){
      ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H);
      // Estrellas
      ctx.fillStyle='#3a3a5a'; for (let i=0;i<40;i++) ctx.fillRect((i*97)%W, (i*53)%(H-60), 2, 2);
      // Escaleras (detrás de las vigas)
      ctx.fillStyle='#3ee0f0';
      for (const l of ladders) {
        const y1=fy(l.from,l.x)+8, y2=fy(l.from+1,l.x);
        ctx.fillRect(Math.round(l.x-8),y2,2,y1-y2); ctx.fillRect(Math.round(l.x+6),y2,2,y1-y2);
        for (let y=y2+6;y<y1;y+=8) ctx.fillRect(Math.round(l.x-8),Math.round(y),16,2);
      }
      for (let i=0;i<N;i++) girder(ctx,i);
      // Puertas cerradas
      for (const i of gatesAt) if (!passed.has(i) || view.spectate) {
        const x = i%2 ? HOLE+8 : 8, y = fy(i, x+30)-16;
        ctx.fillStyle='#f8b800'; ctx.fillRect(x,y-2,72,13); ctx.fillStyle='#000'; ctx.font='700 9px ui-monospace, Menlo, monospace'; ctx.textAlign='left'; ctx.textBaseline='top'; ctx.fillText(`? PUERTA ${i}`, x+4, y+1);
      }
      // Cima: bandera y el montón de piedras
      const top=N-1, gx=HOLE+16;
      ctx.fillStyle='#fff'; ctx.fillRect(gx,fy(top,gx)-46,3,46);
      ctx.fillStyle='#8a69e0'; ctx.beginPath(); ctx.moveTo(gx+3,fy(top,gx)-46); ctx.lineTo(gx+26,fy(top,gx)-38+Math.sin(t*6)*2); ctx.lineTo(gx+3,fy(top,gx)-30); ctx.fill();
      hud(ctx,'CIMA',gx+8,fy(top,gx)-60,'#f8b800');
      for (const [dx,dy] of [[0,0],[-18,0],[-9,-15],[-27,0]]) rockAt(ctx, W-14+dx, fy(top,W-14+dx)+dy, 0);
      // Piedras
      for (const o of rocks) rockAt(ctx, o.x, o.y, o.spin);
      // Los demás y tú
      for (const g of view.others) ghost(ctx,g,t);
      if (!view.spectate && (!safe || Math.floor(t*10)%2===0)) pilgrim(ctx, me.x, me.y, me.face, !!me.climbing, me.moving, view.color, t);
      // Marcador
      hud(ctx, view.spectate ? 'SUBIR AL MONTE · EN VIVO' : `PISO ${me.floor}/${N-1}`, 10, 8, '#3ee0f0');
      if (!view.spectate) hud(ctx, `RÉCORD ${Math.round(best*100)}%`, W-10, 8, '#ff7a8a', 'right');
    },
  };
}
