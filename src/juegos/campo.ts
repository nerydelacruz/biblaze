import { rng, type Engine, type Input, type Tick } from './motor';

/* ------------------------------------------------------------------ */
/*  El campo (Mateo 13): laberinto visto desde arriba. Recoge todas    */
/*  las semillas; las aves te persiguen. Cada 40 s, una puerta.        */
/* ------------------------------------------------------------------ */

const COLS = 17, ROWS = 13, T = 30;
const SPEED = 4.6, BIRD_SPEED = 2.8, GATE_EVERY = 40;
type Dir = [number,number];
const DIRS:Dir[] = [[1,0],[-1,0],[0,1],[0,-1]];

export function makeCampo(seed:number):Engine {
  const r = rng(seed);
  // Laberinto: backtracker en celdas impares + algunos atajos para que haya ciclos
  const wall = Array.from({length:ROWS},()=>Array(COLS).fill(true));
  const carve = (x:number,y:number) => {
    wall[y][x] = false;
    for (const [dx,dy] of [...DIRS].sort(()=>r()-.5)) {
      const nx=x+dx*2, ny=y+dy*2;
      if (nx>0 && ny>0 && nx<COLS-1 && ny<ROWS-1 && wall[ny][nx]) { wall[y+dy][x+dx]=false; carve(nx,ny) }
    }
  };
  carve(1,1);
  for (let i=0;i<28;i++){ const x=1+Math.floor(r()*(COLS-2)), y=1+Math.floor(r()*(ROWS-2)); if((x+y)%2===1 && wall[y][x]) wall[y][x]=false }
  const open = (x:number,y:number) => x>=0 && y>=0 && x<COLS && y<ROWS && !wall[y][x];

  const start = { x:1, y:1 };
  const seeds = new Set<string>();
  for (let y=0;y<ROWS;y++) for (let x=0;x<COLS;x++) if(!wall[y][x] && (x+y)%2===0 && !(x===1&&y===1)) seeds.add(`${x},${y}`);
  const total = seeds.size;

  const nests = [{x:COLS-2,y:ROWS-2},{x:COLS-2,y:1},{x:1,y:ROWS-2}];
  const me = { x:start.x, y:start.y, dir:[0,0] as Dir, want:[0,0] as Dir, face:1 };
  const birds = nests.map((n,i)=>({ x:n.x, y:n.y, dir:[0,0] as Dir, home:n, wait:i*1.2 }));
  let safe = 0, clock = 0, nextGate = GATE_EVERY;

  // step() se detiene exactamente en cada centro, así que basta una tolerancia mínima
  const atCenter = (o:{x:number;y:number}) => Math.abs(o.x-Math.round(o.x))<1e-6 && Math.abs(o.y-Math.round(o.y))<1e-6;
  function step(o:{x:number;y:number;dir:Dir}, speed:number, dt:number){
    let d = speed*dt;
    while (d>0) {
      const tx = o.dir[0] ? (o.dir[0]>0 ? Math.floor(o.x+1e-6)+1 : Math.ceil(o.x-1e-6)-1) : o.x;
      const ty = o.dir[1] ? (o.dir[1]>0 ? Math.floor(o.y+1e-6)+1 : Math.ceil(o.y-1e-6)-1) : o.y;
      const dist = Math.abs(tx-o.x)+Math.abs(ty-o.y);
      if (!o.dir[0] && !o.dir[1]) return;
      if (d<dist) { o.x+=o.dir[0]*d; o.y+=o.dir[1]*d; return }
      o.x=tx; o.y=ty; d-=dist; return; // se detiene en cada centro para decidir
    }
  }
  /** Siguiente paso por el camino más corto (BFS) hacia el objetivo. */
  function toward(from:{x:number;y:number}, to:{x:number;y:number}):Dir {
    const sx=Math.round(from.x), sy=Math.round(from.y), gx=Math.round(to.x), gy=Math.round(to.y);
    const prev = new Map<string,string>(); const q=[[sx,sy]]; prev.set(`${sx},${sy}`,'');
    while (q.length) { const [x,y]=q.shift()!; if(x===gx&&y===gy) break; for(const [dx,dy] of DIRS){ const k=`${x+dx},${y+dy}`; if(open(x+dx,y+dy)&&!prev.has(k)){ prev.set(k,`${x},${y}`); q.push([x+dx,y+dy]) } } }
    let cur=`${gx},${gy}`; if(!prev.has(cur)) return [0,0];
    while (prev.get(cur) && prev.get(cur)!==`${sx},${sy}`) cur=prev.get(cur)!;
    const [cx,cy]=cur.split(',').map(Number); return [Math.sign(cx-sx), Math.sign(cy-sy)] as Dir;
  }

  return {
    W:COLS*T, H:ROWS*T, controls:'dpad',
    progress:()=> (total-seeds.size)/total,
    update(dt:number, inp:Input):Tick {
      clock += dt; safe = Math.max(0,safe-dt);
      if (inp.left) me.want=[-1,0]; else if (inp.right) me.want=[1,0]; else if (inp.up) me.want=[0,-1]; else if (inp.down) me.want=[0,1];
      if (atCenter(me)) {
        me.x=Math.round(me.x); me.y=Math.round(me.y);
        if ((me.want[0]||me.want[1]) && open(me.x+me.want[0],me.y+me.want[1])) me.dir=me.want;
        else if (!open(me.x+me.dir[0],me.y+me.dir[1])) me.dir=[0,0];
        seeds.delete(`${me.x},${me.y}`);
      } else if (me.want[0]===-me.dir[0] && me.want[1]===-me.dir[1]) me.dir=me.want; // media vuelta en el pasillo
      if (me.dir[0]) me.face=me.dir[0];
      step(me, SPEED, dt);
      if (!seeds.size) return { finished:true };

      for (const b of birds) {
        if (b.wait>0){ b.wait-=dt; continue }
        if (atCenter(b)) {
          b.x=Math.round(b.x); b.y=Math.round(b.y);
          // Persiguen casi siempre; a veces dan un rodeo para no ser imposibles
          const options = DIRS.filter(([dx,dy])=>open(b.x+dx,b.y+dy) && !(dx===-b.dir[0]&&dy===-b.dir[1]));
          b.dir = r()<.6 ? toward(b,me) : (options.length ? options[Math.floor(r()*options.length)] : [-b.dir[0],-b.dir[1]] as Dir);
        }
        step(b, BIRD_SPEED, dt);
        if (!safe && Math.hypot(b.x-me.x,b.y-me.y)<.6) return { caught:true };
      }
      if (clock>=nextGate) { nextGate+=GATE_EVERY; return { gate:true } }
      return {};
    },
    afterCaught(){ safe=2; birds.forEach((b,i)=>{ b.x=b.home.x; b.y=b.home.y; b.dir=[0,0]; b.wait=1+i*.8 }) },
    afterGate(){ safe=1 },
    draw(ctx:CanvasRenderingContext2D, t:number){
      ctx.fillStyle='#e9e3c9'; ctx.fillRect(0,0,COLS*T,ROWS*T);
      for (let y=0;y<ROWS;y++) for (let x=0;x<COLS;x++) if (wall[y][x]) {
        ctx.fillStyle='#5f9a52'; ctx.beginPath(); ctx.roundRect(x*T+1,y*T+1,T-2,T-2,7); ctx.fill();
        ctx.fillStyle='#78b265'; ctx.beginPath(); ctx.arc(x*T+T*.35,y*T+T*.38,T*.17,0,7); ctx.arc(x*T+T*.66,y*T+T*.6,T*.14,0,7); ctx.fill();
      }
      ctx.fillStyle='#c89b2c';
      for (const k of seeds){ const [x,y]=k.split(',').map(Number); ctx.beginPath(); ctx.ellipse(x*T+T/2,y*T+T/2,3.6,5,.5,0,7); ctx.fill() }
      // Jugador: sembrador con sombrero
      const px=me.x*T+T/2, py=me.y*T+T/2;
      if (!safe || Math.floor(t*10)%2===0) {
        ctx.fillStyle='#8a69e0'; ctx.beginPath(); ctx.arc(px,py+2,T*.34,0,7); ctx.fill();
        ctx.fillStyle='#f2d6b3'; ctx.beginPath(); ctx.arc(px,py-3,T*.2,0,7); ctx.fill();
        ctx.fillStyle='#b07a2a'; ctx.beginPath(); ctx.ellipse(px,py-9,T*.32,T*.09,0,0,7); ctx.fill(); ctx.fillRect(px-T*.14,py-15,T*.28,7);
        ctx.fillStyle='#2b2430'; ctx.fillRect(px+me.face*3-1,py-4,2.4,2.4);
      }
      // Aves
      for (const b of birds) {
        const bx=b.x*T+T/2, by=b.y*T+T/2, flap=Math.sin(t*14+b.home.x)*5;
        ctx.fillStyle='#3a3340'; ctx.beginPath(); ctx.ellipse(bx,by,T*.24,T*.17,0,0,7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(bx-3,by); ctx.lineTo(bx-T*.45,by-6+flap); ctx.lineTo(bx-6,by+4); ctx.moveTo(bx+3,by); ctx.lineTo(bx+T*.45,by-6+flap); ctx.lineTo(bx+6,by+4); ctx.fill();
        ctx.fillStyle='#e0a43a'; ctx.beginPath(); ctx.moveTo(bx+T*.2,by-2); ctx.lineTo(bx+T*.36,by); ctx.lineTo(bx+T*.2,by+3); ctx.fill();
        ctx.fillStyle='#fff'; ctx.fillRect(bx+3,by-5,3,3);
      }
      const left = Math.max(0,nextGate-clock);
      if (left<5) { ctx.fillStyle='rgba(40,38,42,.75)'; ctx.beginPath(); ctx.roundRect(COLS*T/2-80,6,160,24,12); ctx.fill(); ctx.fillStyle='#fff'; ctx.font='600 12px DM Sans, sans-serif'; ctx.textAlign='center'; ctx.fillText(`Puerta en ${Math.ceil(left)} s`,COLS*T/2,22) }
    },
  };
}
