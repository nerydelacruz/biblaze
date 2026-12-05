import { rng, type Engine, type Input, type Tick } from './motor';
import { bubble, hud, shade, sprite, tag, type Ghost, type View } from './pixel';

/* ------------------------------------------------------------------ */
/*  El campo (Mateo 13): laberinto arcade visto desde arriba. Recoge   */
/*  todas las semillas; las aves te persiguen. El pan (puntos grandes) */
/*  las espanta un rato. Cada 40 s, una puerta de preguntas.           */
/* ------------------------------------------------------------------ */

const COLS = 17, ROWS = 13, T = 30, TOP = 26;
const SPEED = 4.6, BIRD_SPEED = 2.8, SCARED_SPEED = 2, GATE_EVERY = 40, SCARE = 6;
type Dir = [number,number];
const DIRS:Dir[] = [[1,0],[-1,0],[0,1],[0,-1]];

// Sembrador (12×12). B = túnica (color del jugador), H = sombrero
const SOWER = [
  '....HHHH....',
  '..HHHHHHHH..',
  '.HHHHHHHHHH.',
  '...SSSSSS...',
  '...SSSSES...',
  '...SSSSSS...',
  '..BBBBBBBB..',
  '.BBBBBBBBBB.',
  '.SBBBBBBBBS.',
  '..BBBBBBBB..',
  '..DD....DD..',
  '..KK....KK..',
];
const SOWER_STEP = [...SOWER.slice(0,10), '...DD..DD...', '...KK..KK...'];
// Ave (12×9), dos cuadros de aleteo
const BIRD_UP = [
  'W..........W',
  'WW........WW',
  '.WWWBBBBWWW.',
  '...BBBBBBA..',
  '...BBBEBBAA.',
  '...BBBBBB...',
  '....BBBB....',
  '.....F.F....',
  '............',
];
const BIRD_DOWN = [
  '............',
  '............',
  '....BBBB....',
  '...BBBBBBA..',
  '.WWBBBEBBAA.',
  'WWWBBBBBBWW.',
  'W...BBBBB.WW',
  '.....F.F....',
  '............',
];
const BIRD_COLORS = ['#ff5a4e','#ffa53a','#3fd0c9'];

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
  const isWall = (x:number,y:number) => x>=0 && y>=0 && x<COLS && y<ROWS && wall[y][x];

  const start = { x:1, y:1 };
  const seeds = new Set<string>();
  for (let y=0;y<ROWS;y++) for (let x=0;x<COLS;x++) if(!wall[y][x] && (x+y)%2===0 && !(x===1&&y===1)) seeds.add(`${x},${y}`);
  const total = seeds.size;
  // Pan: la semilla más cercana a cada esquina interior
  const bread = new Set<string>();
  for (const [cx,cy] of [[3,3],[COLS-4,3],[3,ROWS-4],[COLS-4,ROWS-4]]) {
    let best = '', d = Infinity;
    for (const k of seeds) { const [x,y]=k.split(',').map(Number); const dd=Math.abs(x-cx)+Math.abs(y-cy); if(dd<d){ d=dd; best=k } }
    if (best) bread.add(best);
  }

  const nests = [{x:COLS-2,y:ROWS-2},{x:COLS-2,y:1},{x:1,y:ROWS-2}];
  const me = { x:start.x, y:start.y, dir:[0,0] as Dir, want:[0,0] as Dir, face:1 };
  const birds = nests.map((n,i)=>({ x:n.x, y:n.y, dir:[0,0] as Dir, home:n, wait:i*1.2, scared:0, color:BIRD_COLORS[i] }));
  let safe = 0, clock = 0, nextGate = GATE_EVERY;

  // step() se detiene exactamente en cada centro, así que basta una tolerancia mínima
  const atCenter = (o:{x:number;y:number}) => Math.abs(o.x-Math.round(o.x))<1e-6 && Math.abs(o.y-Math.round(o.y))<1e-6;
  function step(o:{x:number;y:number;dir:Dir}, speed:number, dt:number){
    const d = speed*dt;
    if (!o.dir[0] && !o.dir[1]) return;
    const tx = o.dir[0] ? (o.dir[0]>0 ? Math.floor(o.x+1e-6)+1 : Math.ceil(o.x-1e-6)-1) : o.x;
    const ty = o.dir[1] ? (o.dir[1]>0 ? Math.floor(o.y+1e-6)+1 : Math.ceil(o.y-1e-6)-1) : o.y;
    const dist = Math.abs(tx-o.x)+Math.abs(ty-o.y);
    if (d<dist) { o.x+=o.dir[0]*d; o.y+=o.dir[1]*d } else { o.x=tx; o.y=ty } // se detiene en cada centro para decidir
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

  /* ---------------------------- Dibujo ---------------------------- */
  // El laberinto no cambia: se pinta una vez (tubos con borde brillante, como un arcade)
  let mazeCache:HTMLCanvasElement|null = null;
  function maze():HTMLCanvasElement {
    if (mazeCache) return mazeCache;
    const c = document.createElement('canvas'); const s = 2; c.width=COLS*T*s; c.height=ROWS*T*s;
    const g = c.getContext('2d')!; g.scale(s,s);
    const pass = (inset:number, color:string) => {
      g.fillStyle = color;
      for (let y=0;y<ROWS;y++) for (let x=0;x<COLS;x++) if (wall[y][x]) {
        const X=x*T, Y=y*T;
        g.fillRect(X+inset,Y+inset,T-2*inset,T-2*inset);
        if (isWall(x+1,y)) g.fillRect(X+T-inset,Y+inset,2*inset,T-2*inset);
        if (isWall(x,y+1)) g.fillRect(X+inset,Y+T-inset,T-2*inset,2*inset);
        if (isWall(x+1,y)&&isWall(x,y+1)&&isWall(x+1,y+1)) g.fillRect(X+T-inset,Y+T-inset,2*inset,2*inset);
      }
    };
    g.fillStyle='#04030c'; g.fillRect(0,0,COLS*T,ROWS*T);
    pass(6,'#5b6bff'); pass(8.5,'#0d0b2e'); pass(11,'#1a1650');
    return (mazeCache = c);
  }
  function drawSower(ctx:CanvasRenderingContext2D, x:number, y:number, face:number, color:string, moving:boolean, t:number){
    const pal = { H:'#e8a838', S:'#f2d0a4', E:'#1a1420', B:color, D:shade(color,.55), K:'#4a2e1a' };
    const walk = moving && Math.floor(t*8)%2===0;
    sprite(ctx, walk?SOWER_STEP:SOWER, pal, x*T+T/2-12, TOP+y*T+T/2-13, 2, face<0);
  }
  function drawGhost(ctx:CanvasRenderingContext2D, g:Ghost, t:number){
    const [x,y,face,moving] = g.s;
    ctx.save(); ctx.globalAlpha = g.stale ? .25 : .7;
    drawSower(ctx, x, y, face||1, g.color, !!moving, t);
    ctx.restore();
    if (g.quiz) bubble(ctx, x*T+T/2, TOP+y*T-12);
    else tag(ctx, g.name, g.color, x*T+T/2, TOP+y*T-6, g.stale?.4:.95);
  }

  return {
    W:COLS*T, H:ROWS*T+TOP, controls:'dpad', snap:3,
    progress:()=> (total-seeds.size)/total,
    pose:()=>[me.x, me.y, me.face, me.dir[0]||me.dir[1] ? 1 : 0],
    update(dt:number, inp:Input):Tick {
      clock += dt; safe = Math.max(0,safe-dt);
      if (inp.left) me.want=[-1,0]; else if (inp.right) me.want=[1,0]; else if (inp.up) me.want=[0,-1]; else if (inp.down) me.want=[0,1];
      if (atCenter(me)) {
        me.x=Math.round(me.x); me.y=Math.round(me.y);
        if ((me.want[0]||me.want[1]) && open(me.x+me.want[0],me.y+me.want[1])) me.dir=me.want;
        else if (!open(me.x+me.dir[0],me.y+me.dir[1])) me.dir=[0,0];
        const k = `${me.x},${me.y}`;
        if (seeds.delete(k) && bread.delete(k)) for (const b of birds) if (b.wait<=0) { b.scared=SCARE; b.dir=[-b.dir[0],-b.dir[1]] as Dir }
      } else if (me.want[0]===-me.dir[0] && me.want[1]===-me.dir[1]) me.dir=me.want; // media vuelta en el pasillo
      if (me.dir[0]) me.face=me.dir[0];
      step(me, SPEED, dt);
      if (!seeds.size) return { finished:true };

      for (const b of birds) {
        if (b.wait>0){ b.wait-=dt; continue }
        b.scared = Math.max(0,b.scared-dt);
        if (atCenter(b)) {
          b.x=Math.round(b.x); b.y=Math.round(b.y);
          // Persiguen casi siempre; a veces dan un rodeo para no ser imposibles. Asustadas, vagan.
          const options = DIRS.filter(([dx,dy])=>open(b.x+dx,b.y+dy) && !(dx===-b.dir[0]&&dy===-b.dir[1]));
          const wander = options.length ? options[Math.floor(r()*options.length)] : [-b.dir[0],-b.dir[1]] as Dir;
          b.dir = !b.scared && r()<.6 ? toward(b,me) : wander;
        }
        step(b, b.scared ? SCARED_SPEED : BIRD_SPEED, dt);
        if (Math.hypot(b.x-me.x,b.y-me.y)<.6) {
          // Ave asustada: sale volando a su nido
          if (b.scared) { b.x=b.home.x; b.y=b.home.y; b.dir=[0,0]; b.wait=3; b.scared=0; continue }
          if (!safe) return { caught:true };
        }
      }
      if (clock>=nextGate) { nextGate+=GATE_EVERY; return { gate:true } }
      return {};
    },
    afterCaught(){ safe=2; birds.forEach((b,i)=>{ b.x=b.home.x; b.y=b.home.y; b.dir=[0,0]; b.wait=1+i*.8; b.scared=0 }) },
    afterGate(){ safe=1 },
    draw(ctx:CanvasRenderingContext2D, t:number, view:View){
      ctx.fillStyle='#000'; ctx.fillRect(0,0,COLS*T,ROWS*T+TOP);
      ctx.drawImage(maze(),0,TOP,COLS*T,ROWS*T);
      // Semillas y pan
      if (!view.spectate) {
        for (const k of seeds){
          const [x,y]=k.split(',').map(Number), cx=x*T+T/2, cy=TOP+y*T+T/2;
          if (bread.has(k)) { if (Math.floor(t*4)%2===0) { ctx.fillStyle='#f0c070'; ctx.fillRect(cx-6,cy-5,12,10); ctx.fillStyle='#c88a3a'; ctx.fillRect(cx-6,cy+2,12,3); ctx.fillStyle='#fff3d0'; ctx.fillRect(cx-3,cy-4,6,2) } }
          else { ctx.fillStyle='#f6dca0'; ctx.fillRect(cx-2,cy-2,4,4) }
        }
      }
      // Los demás jugadores, detrás de ti
      for (const g of view.others) drawGhost(ctx, g, t);
      if (!view.spectate) {
        // Aves
        for (const b of birds) {
          const bx=b.x*T+T/2-12, by=TOP+b.y*T+T/2-9, up = Math.floor(t*8+b.home.x)%2===0;
          const flash = b.scared>0 && b.scared<1.5 && Math.floor(t*8)%2===0;
          const body = b.scared ? (flash?'#ffffff':'#7b86ff') : b.color;
          sprite(ctx, up?BIRD_UP:BIRD_DOWN, { B:body, W:shade(body,.7), A:'#ffc23a', E:b.scared?'#fff':'#fff', F:'#ffc23a' }, bx, by, 2, b.dir[0]<0);
        }
        // Tú
        if (!safe || Math.floor(t*10)%2===0) drawSower(ctx, me.x, me.y, me.face, view.color, !!(me.dir[0]||me.dir[1]), t);
      }
      // Marcador arcade
      ctx.fillStyle='#000'; ctx.fillRect(0,0,COLS*T,TOP);
      hud(ctx, view.spectate ? 'EL CAMPO · EN VIVO' : `SEMILLAS ${total-seeds.size}/${total}`, 10, 8, '#f6dca0');
      if (!view.spectate) {
        const left = Math.max(0,nextGate-clock);
        hud(ctx, left<5 ? `PUERTA EN ${Math.ceil(left)}` : `PUERTA ${Math.ceil(left)}s`, COLS*T-10, 8, left<5 ? (Math.floor(t*4)%2?'#ff5a4e':'#fff') : '#8f97ff', 'right');
        if (birds.some(b=>b.scared>0)) hud(ctx, '¡LAS AVES HUYEN!', COLS*T/2, 8, '#7b86ff', 'center');
      }
    },
  };
}
