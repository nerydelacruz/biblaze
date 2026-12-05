/* ------------------------------------------------------------------ */
/*  Utilidades de dibujo estilo arcade (pixel art) y los "fantasmas":  */
/*  la posición en vivo de los demás jugadores de la sala.             */
/* ------------------------------------------------------------------ */

/** Otro jugador tal como se dibuja en tu pantalla. */
export type Ghost = { id:string; name:string; color:string; s:number[]; quiz:boolean; stale:boolean };
/** Lo que el motor necesita para dibujar un cuadro. */
export type View = { others:Ghost[]; spectate:boolean; color:string };

export const ARCADE = '700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const cache = new Map<string, HTMLCanvasElement>();
/**
 * Dibuja un sprite definido como texto: cada carácter es un píxel y la
 * paleta dice su color ('.' o un carácter sin color = transparente).
 */
export function sprite(ctx:CanvasRenderingContext2D, rows:string[], pal:Record<string,string>, x:number, y:number, px:number, flip=false){
  const key = rows.join('|') + Object.entries(pal).join();
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
    const g = c.getContext('2d')!;
    rows.forEach((row,j)=>{ for (let i=0;i<row.length;i++){ const col=pal[row[i]]; if(col){ g.fillStyle=col; g.fillRect(i,j,1,1) } } });
    cache.set(key,c);
  }
  ctx.save(); ctx.imageSmoothingEnabled = false;
  const X = Math.round(x), Y = Math.round(y);
  if (flip) { ctx.translate(X+c.width*px, Y); ctx.scale(-1,1); ctx.drawImage(c,0,0,c.width*px,c.height*px) }
  else ctx.drawImage(c,X,Y,c.width*px,c.height*px);
  ctx.restore();
}

/** Etiqueta con el nombre del jugador, centrada en x. */
export function tag(ctx:CanvasRenderingContext2D, text:string, color:string, x:number, y:number, alpha=1){
  ctx.save(); ctx.globalAlpha = alpha; ctx.font = ARCADE; ctx.textAlign='center'; ctx.textBaseline='middle';
  const label = text.length>10 ? text.slice(0,9)+'…' : text;
  const w = Math.ceil(ctx.measureText(label).width)+8;
  ctx.fillStyle = color; ctx.fillRect(Math.round(x-w/2), Math.round(y-6), w, 12);
  ctx.fillStyle = '#fff'; ctx.fillText(label, x, y+.5);
  ctx.restore();
}

/** Globo "?" sobre un jugador que está respondiendo preguntas. */
export function bubble(ctx:CanvasRenderingContext2D, x:number, y:number){
  ctx.save(); ctx.fillStyle='#fff'; ctx.fillRect(Math.round(x-7),Math.round(y-9),14,14); ctx.fillRect(Math.round(x-2),Math.round(y+5),4,3);
  ctx.fillStyle='#e8344a'; ctx.font='700 11px ui-monospace, Menlo, monospace'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('?',x,y-1.5);
  ctx.restore();
}

/** Texto de marcador arcade con sombra. */
export function hud(ctx:CanvasRenderingContext2D, text:string, x:number, y:number, color='#fff', align:CanvasTextAlign='left'){
  ctx.save(); ctx.font = ARCADE; ctx.textAlign = align; ctx.textBaseline='top';
  ctx.fillStyle='rgba(0,0,0,.55)'; ctx.fillText(text,x+1,y+1); ctx.fillStyle=color; ctx.fillText(text,x,y);
  ctx.restore();
}

/** Oscurece (f<1) o aclara (f>1) un color #rrggbb. */
export function shade(hex:string, f:number){
  const n = parseInt(hex.slice(1),16); const ch = (v:number)=>Math.max(0,Math.min(255,Math.round(f<1 ? v*f : v+(255-v)*(f-1))));
  return '#'+[n>>16&255,n>>8&255,n&255].map(v=>ch(v).toString(16).padStart(2,'0')).join('');
}

/**
 * Posiciones recibidas de la sala. Cada mensaje trae la "pose" que da el
 * motor (x, y y algún dato del dibujo); entre mensajes se suaviza x e y.
 */
export class Ghosts {
  private m = new Map<string,{ s:number[]; d:number[]; q:boolean; at:number }>();
  set(id:string, s:number[], q:boolean){
    if (!Array.isArray(s) || s.some(v=>typeof v!=='number' || !isFinite(v))) return;
    const g = this.m.get(id);
    if (g) { g.s=s; g.q=q; g.at=performance.now() } else this.m.set(id,{ s, d:[...s], q, at:performance.now() });
  }
  clear(){ this.m.clear() }
  frame(dt:number, meta:Map<string,{name:string;color:string}>, snap=Infinity):Ghost[]{
    const now = performance.now(), out:Ghost[] = [], k = Math.min(1,dt*12);
    for (const [id,g] of this.m) {
      const who = meta.get(id); if (!who) continue;
      const far = Math.hypot(g.s[0]-g.d[0], g.s[1]-g.d[1]) > snap;
      g.d = g.s.map((v,i)=> i<2 && !far ? g.d[i]+(v-g.d[i])*k : v);
      out.push({ id, name:who.name, color:who.color, s:g.d, quiz:g.q, stale:now-g.at>6000 });
    }
    return out;
  }
}
