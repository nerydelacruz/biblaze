import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Flag, Lock, RotateCw, Timer, X } from 'lucide-react';
import { build, games, mixPool, QuestionBody, type Question, type YourAnswer } from '../Arena';
import { record } from '../stats';
import { Ghosts, type View } from './pixel';
export { Ghosts } from './pixel';

/* ------------------------------------------------------------------ */
/*  Motor común de los juegos de aventura: ciclo, controles, preguntas */
/*  que bloquean el avance y marcador.                                 */
/* ------------------------------------------------------------------ */

export type Input = { left:boolean; right:boolean; up:boolean; down:boolean; jump:boolean };
export type Tick = { caught?:boolean; gate?:boolean; finished?:boolean };
export interface Engine {
  W:number; H:number;
  controls:'dpad'|'platform'|'climb';
  update(dt:number, input:Input):Tick;
  /** Dibuja el cuadro: tu personaje, el nivel y los demás jugadores (view.others). */
  draw(ctx:CanvasRenderingContext2D, t:number, view:View):void;
  progress():number;
  /** Tu posición para la sala (x, y y datos del dibujo); la reciben los demás. */
  pose():number[];
  /** Distancia a partir de la cual un fantasma salta en lugar de deslizarse. */
  snap?:number;
  afterCaught():void;
  afterGate():void;
  peek?():unknown;
}

/** Números aleatorios con semilla: todos los jugadores de la sala ven el mismo nivel. */
export function rng(seed:number){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296 } }

export type AdventureId = 'campo'|'jerico'|'torre';
export const adventures: { id:AdventureId; name:string; place:string; desc:string; rule:string }[] = [
  { id:'campo', name:'El campo', place:'Mateo 13', desc:'Recoge todas las semillas del laberinto mientras las aves te persiguen.', rule:'Si un ave te alcanza: 1 pregunta. Cada 40 s: puerta de 3 preguntas.' },
  { id:'jerico', name:'Camino a Jericó', place:'Lucas 10', desc:'Corre y salta de Jerusalén a Jericó esquivando a los ladrones y los barrancos.', rule:'Si te alcanzan o caes: 1 pregunta. Cada puerta del camino: 3 preguntas.' },
  { id:'torre', name:'Subir al monte', place:'Mateo · Lucas', desc:'Sube piso por piso por las escaleras mientras ruedan piedras cuesta abajo.', rule:'Si una piedra te golpea: 1 pregunta. Puertas en los pisos 3 y 6: 3 preguntas.' },
];

export type Rival = { id:string; name:string; color:string; progress:number; done:boolean; time?:number; you?:boolean };
export type Result = { seconds:number; ok:number; bad:number };

const KEYS:Record<string,keyof Input> = { ArrowLeft:'left', a:'left', A:'left', ArrowRight:'right', d:'right', D:'right', ArrowUp:'up', w:'up', W:'up', ArrowDown:'down', s:'down', S:'down', ' ':'jump' };
export const fmtTime = (s:number) => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;

type Overlay = { need:number; reason:'caught'|'gate' };

const POSE_MS = 250;
const metaOf = (rivals?:Rival[]) => new Map((rivals??[]).filter(r=>!r.you).map(r=>[r.id,{name:r.name,color:r.color}]));

export function GameShell({ make, title, modo, sala, apodo, rivals, ghosts, startDelay=3, onProgress, onPose, onFinish, onExit }:{
  make:()=>Engine; title:string; modo:string; sala?:string; apodo?:string; rivals?:Rival[]; ghosts?:Ghosts; startDelay?:number;
  onProgress?:(p:number, r:Result)=>void; onPose?:(s:number[], quiz:boolean)=>void; onFinish?:(r:Result)=>void; onExit:()=>void;
}){
  const engine = useMemo(make,[]); // eslint-disable-line react-hooks/exhaustive-deps
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<Input>({ left:false, right:false, up:false, down:false, jump:false });
  const [overlay,setOverlay] = useState<Overlay|null>(null);
  const overlayRef = useRef<Overlay|null>(null);
  const [count,setCount] = useState(startDelay);
  const [elapsed,setElapsed] = useState(0);
  const [progress,setProgress] = useState(0);
  const [done,setDone] = useState<Result|null>(null);
  const stats = useRef({ ok:0, bad:0, start:0, done:false });
  const cb = useRef({ onProgress, onFinish, onPose }); cb.current = { onProgress, onFinish, onPose };
  const meta = useRef(metaOf(rivals)); meta.current = metaOf(rivals);
  const myColor = rivals?.find(r=>r.you)?.color ?? '#8a69e0';

  useEffect(()=>{ overlayRef.current = overlay },[overlay]);

  // Cuenta regresiva
  useEffect(()=>{ if(count<=0){ stats.current.start=performance.now(); return } const t=setTimeout(()=>setCount(c=>c-1),1000); return ()=>clearTimeout(t) },[count]);

  // Teclado
  useEffect(()=>{
    const set = (e:KeyboardEvent, v:boolean) => { const k=KEYS[e.key]; if(!k) return; input.current[k]=v; if(k==='up' && engine.controls==='platform') input.current.jump=v; e.preventDefault() };
    const down = (e:KeyboardEvent)=>{ if(!overlayRef.current) set(e,true) }, up = (e:KeyboardEvent)=>set(e,false);
    addEventListener('keydown',down); addEventListener('keyup',up);
    return ()=>{ removeEventListener('keydown',down); removeEventListener('keyup',up) };
  },[engine]);

  // Ciclo del juego
  useEffect(()=>{
    const c = canvas.current!; const ctx = c.getContext('2d')!;
    const dpr = Math.min(2, devicePixelRatio||1);
    c.width = engine.W*dpr; c.height = engine.H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
    let last = performance.now(), raf = 0, lastReport = 0, lastPose = 0, sentPose = '';
    const loop = (now:number) => {
      const dt = Math.min(.05,(now-last)/1000); last = now;
      const running = stats.current.start>0 && !overlayRef.current && !stats.current.done;
      if(running){
        const t = engine.update(dt, input.current);
        if(t.finished){ finish() }
        else if(t.caught){ open({need:1,reason:'caught'}) }
        else if(t.gate){ open({need:3,reason:'gate'}) }
      }
      const others = ghosts ? ghosts.frame(dt, meta.current, engine.snap) : [];
      engine.draw(ctx, now/1000, { others, spectate:false, color:myColor });
      // Tu posición para los demás: 4 veces por segundo, y solo si cambió (o cada 2 s)
      if(cb.current.onPose && stats.current.start && now-lastPose>POSE_MS){
        const s = engine.pose().map(v=>Math.round(v*100)/100), q = !!overlayRef.current, key = s.join()+q;
        if(key!==sentPose || now-lastPose>2000){ cb.current.onPose(s,q); sentPose=key; lastPose=now }
      }
      if(now-lastReport>250){ lastReport=now; const p=engine.progress(); setProgress(p); if(stats.current.start) setElapsed((now-stats.current.start)/1000) }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return ()=>cancelAnimationFrame(raf);
  },[engine]); // eslint-disable-line react-hooks/exhaustive-deps

  // Avance para la sala (cada 2 s)
  useEffect(()=>{ const t=setInterval(()=>{ if(stats.current.start && !stats.current.done) cb.current.onProgress?.(engine.progress(), result()) },2000); return ()=>clearInterval(t) },[engine]); // eslint-disable-line react-hooks/exhaustive-deps

  function result():Result { return { seconds:(performance.now()-stats.current.start)/1000, ok:stats.current.ok, bad:stats.current.bad } }
  function open(o:Overlay){ input.current={ left:false, right:false, up:false, down:false, jump:false }; setOverlay(o) }
  function finish(){ stats.current.done=true; const r=result(); setDone(r); cb.current.onProgress?.(1,r); cb.current.onFinish?.(r) }
  function closeOverlay(){ const o=overlayRef.current; setOverlay(null); if(o?.reason==='gate') engine.afterGate(); else engine.afterCaught() }

  const hold = (k:keyof Input) => ({
    onPointerDown:(e:React.PointerEvent)=>{ e.preventDefault(); (e.target as Element).setPointerCapture?.(e.pointerId); input.current[k]=true },
    onPointerUp:()=>{ input.current[k]=false }, onPointerCancel:()=>{ input.current[k]=false }, onPointerLeave:()=>{ input.current[k]=false },
  });

  return <section className="gm-wrap">
    <div className="gm-bar">
      <button className="exit-button" onClick={onExit}><ArrowLeft size={17}/> Salir</button>
      <strong>{title}</strong>
      <span className="gm-chip"><Timer size={14}/> {fmtTime(elapsed)}</span>
      <span className="gm-chip"><Flag size={14}/> {Math.round(progress*100)}%</span>
      <span className="gm-chip ok"><Check size={14}/> {stats.current.ok}</span>
      <span className="gm-chip bad"><X size={14}/> {stats.current.bad}</span>
    </div>
    <div className="gm-layout">
      <div className="gm-stage">
        <canvas ref={canvas} className="gm-canvas" style={{aspectRatio:`${engine.W}/${engine.H}`}}/>
        {count>0 && <div className="gm-count">{count}</div>}
        {overlay && <QuizOverlay need={overlay.need} reason={overlay.reason} onAnswer={(q,a)=>{ a.correct?stats.current.ok++:stats.current.bad++; record({game:q.game,ref:q.ref,correct:a.correct,quality:a.quality,seconds:a.at},{modo,sala,apodo}) }} onDone={closeOverlay}/>}
        {done && <div className="gm-done"><Flag size={30}/><h2>¡Llegaste!</h2><p>{fmtTime(done.seconds)} · {done.ok} respuestas correctas · {done.bad} incorrectas</p>{!rivals && <button className="primary-button" onClick={onExit}>Volver</button>}</div>}
      </div>
      {rivals && <aside className="gm-rivals"><span className="section-kicker">CARRERA</span>
        {[...rivals].sort((a,b)=>(+b.done)-(+a.done) || (a.done&&b.done ? (a.time??0)-(b.time??0) : b.progress-a.progress)).map((r,i)=><div key={r.id} className={`gm-rival ${r.you?'is-you':''}`}>
          <span className="gm-pos">{i+1}</span><span className="ar-avatar" style={{background:r.color}}>{r.name[0]?.toUpperCase()}</span>
          <div><strong>{r.name}</strong><div className="gm-track"><span style={{width:`${Math.round(r.progress*100)}%`,background:r.color}}/></div></div>
          <b>{r.done ? fmtTime(r.time??0) : `${Math.round(r.progress*100)}%`}</b></div>)}
      </aside>}
    </div>
    <div className={`gm-pad ${engine.controls}`} aria-label="Controles">
      {engine.controls==='platform' ? <>
        <button {...hold('left')} aria-label="Izquierda"><ArrowLeft/></button><button {...hold('right')} aria-label="Derecha"><ArrowRight/></button>
        <span/><button className="jump" {...hold('jump')} aria-label="Saltar"><ArrowUp/> Saltar</button>
      </> : engine.controls==='climb' ? <>
        <button {...hold('left')} aria-label="Izquierda"><ArrowLeft/></button><button {...hold('right')} aria-label="Derecha"><ArrowRight/></button>
        <span className="gm-ud"><button {...hold('up')} aria-label="Subir"><ArrowUp/></button><button {...hold('down')} aria-label="Bajar"><ArrowDown/></button></span>
        <button className="jump" {...hold('jump')} aria-label="Saltar">Saltar</button>
      </> : <div className="gm-dpad">
        <button className="u" {...hold('up')} aria-label="Arriba"><ArrowUp/></button><button className="l" {...hold('left')} aria-label="Izquierda"><ArrowLeft/></button>
        <button className="r" {...hold('right')} aria-label="Derecha"><ArrowRight/></button><button className="d" {...hold('down')} aria-label="Abajo"><ArrowDown/></button>
      </div>}
    </div>
    <p className="gm-rotate"><RotateCw size={15}/> Gira el teléfono en horizontal para jugar más cómodo.</p>
    <p className="gm-help">Teclado: flechas o WASD{engine.controls!=='dpad'?' · espacio para saltar':''}.</p>
  </section>;
}

/** Preguntas que bloquean el avance: hay que acertar `need` para seguir. */
function QuizOverlay({need,reason,onAnswer,onDone}:{need:number;reason:'caught'|'gate';onAnswer:(q:Question,a:YourAnswer)=>void;onDone:()=>void}){
  const [q,setQ] = useState<Question>(()=>build(mixPool[Math.floor(Math.random()*mixPool.length)]));
  const [n,setN] = useState(0);
  const [hits,setHits] = useState(0);
  const [answer,setAnswer] = useState<YourAnswer|null>(null);
  const [start,setStart] = useState(performance.now());
  const [now,setNow] = useState(performance.now());
  useEffect(()=>{ const t=setInterval(()=>setNow(performance.now()),100); return ()=>clearInterval(t) },[]);
  const elapsed = (now-start)/1000;
  const left = Math.max(0,q.limit-elapsed);
  useEffect(()=>{ if(!answer && left<=0) submit({correct:false,quality:0},true) },[now]); // eslint-disable-line react-hooks/exhaustive-deps

  function submit(a:Omit<YourAnswer,'at'>, timeout=false){
    if(answer) return;
    const full = {...a, at:Math.min(q.limit,elapsed), timeout};
    setAnswer(full); onAnswer(q,full);
    if(full.correct) setHits(h=>h+1);
  }
  function next(){
    if(answer?.correct && hits>=need){ onDone(); return }
    setQ(build(mixPool[Math.floor(Math.random()*mixPool.length)])); setAnswer(null); setN(x=>x+1); setStart(performance.now());
  }
  // Mientras se responde, la página de atrás no se desplaza
  useEffect(()=>{ const prev=document.body.style.overflow; document.body.style.overflow='hidden'; return ()=>{ document.body.style.overflow=prev } },[]);
  const game = games.find(g=>g.id===q.game)!;
  return createPortal(<div className="gm-quiz" role="dialog" aria-modal="true" aria-label="Preguntas">
    <div className="gm-quiz-card">
      <div className="gm-quiz-head">
        <span className="eyebrow">{reason==='gate' ? <><Lock size={13}/> PUERTA CERRADA</> : <>¡TE ALCANZARON!</>}</span>
        <span className="gm-hits">{Array.from({length:need},(_,i)=><i key={i} className={i<hits?'on':''}/>)} {hits}/{need}</span>
      </div>
      <p className="gm-quiz-rule">{reason==='gate' ? `Responde bien ${need} preguntas para abrirla.` : 'Responde bien para seguir.'} Si fallas, te toca otra.</p>
      <div className="ar-timer"><span style={{width:`${(answer?0:left/q.limit)*100}%`}} className={left<q.limit*.25&&!answer?'low':''}/></div>
      <div className="ar-qmeta"><span><game.icon size={14}/> {game.name.toUpperCase()}</span><span className="ar-seconds">{answer?'—':Math.ceil(left)} s</span></div>
      <div key={n} className="gm-qbody"><QuestionBody q={q} elapsed={elapsed} locked={!!answer} reveal={!!answer} answer={answer} onSubmit={a=>submit(a)}/></div>
      {answer && <div className={`ar-feedback ${answer.correct?'ok':'bad'}`}>
        <div className="ar-feedback-icon">{answer.correct?<Check size={22}/>:<X size={22}/>}</div>
        <div><strong>{answer.timeout?'Se acabó el tiempo':answer.correct?'¡Correcto!':'Incorrecto'}</strong><p>{q.explain}</p></div>
        <button className="primary-button" autoFocus onClick={next}>{answer.correct&&hits>=need ? (reason==='gate'?'Abrir puerta':'Seguir') : 'Otra pregunta'} <ArrowRight size={17}/></button>
      </div>}
    </div>
  </div>, document.body);
}

/** Vista en vivo para quien proyecta la sala sin jugar: el nivel y a todos los jugadores. */
export function LiveView({ make, ghosts, rivals }:{ make:()=>Engine; ghosts:Ghosts; rivals:Rival[] }){
  const engine = useMemo(make,[]); // eslint-disable-line react-hooks/exhaustive-deps
  const canvas = useRef<HTMLCanvasElement>(null);
  const meta = useRef(metaOf(rivals)); meta.current = metaOf(rivals);
  useEffect(()=>{
    const c = canvas.current!; const ctx = c.getContext('2d')!;
    const dpr = Math.min(2, devicePixelRatio||1);
    c.width = engine.W*dpr; c.height = engine.H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
    let last = performance.now(), raf = 0;
    const loop = (now:number) => {
      const dt = Math.min(.05,(now-last)/1000); last = now;
      engine.draw(ctx, now/1000, { others:ghosts.frame(dt, meta.current, engine.snap), spectate:true, color:'#8a69e0' });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return ()=>cancelAnimationFrame(raf);
  },[engine, ghosts]);
  return <div className="gm-stage gm-live"><canvas ref={canvas} className="gm-canvas" style={{aspectRatio:`${engine.W}/${engine.H}`}}/></div>;
}
