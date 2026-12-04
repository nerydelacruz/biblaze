import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownUp, ArrowLeft, ArrowRight, Brain, Check, ChevronsRight, CircleSlash, Hash, Link2, ListChecks, Map as MapIcon, Mic, MicOff, MonitorPlay, PenLine, Play, Presentation, RotateCcw, Skull, Timer, Volume2, VolumeX, X } from 'lucide-react';
import { chapters } from './scripture';

/* ------------------------------------------------------------------ */
/*  Memoria: practicar el recuerdo libre, con tiempo y bajo presión    */
/* ------------------------------------------------------------------ */

type Verse = { n:number; text:string; meaning:string; book:string; chapter:number };
type GameId = 'trata'|'cita'|'mapa'|'encadena'|'termina'|'recita'|'lista'|'sigue'|'sobra'|'ordena';
type ModeId = 'pantalla'|'escenario'|'subita';
type Seed = { game:GameId; book?:string; n?:number; list?:string };

const allVerses: Verse[] = chapters.flatMap(c => c.verses as Verse[]);
const refOf = (v:Verse) => `${v.book} ${v.chapter}:${v.n}`;
const mix = <T,>(items:T[]):T[] => { const a=[...items]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]} return a };
const pick = <T,>(items:T[]) => items[Math.floor(Math.random()*items.length)];
const norm = (s:string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const findVerse = (book:string, n:number) => allVerses.find(v=>v.book===book && v.n===n);

/* ----------------------------- Contenido ---------------------------- */

const blocks: Record<string,{ from:number; to:number; title:string }[]> = {
  Mateo: [
    { from:1, to:9, title:'La parábola del sembrador' },
    { from:10, to:17, title:'¿Por qué les hablas por parábolas?' },
    { from:18, to:23, title:'Explicación del sembrador' },
    { from:24, to:30, title:'La parábola de la cizaña' },
    { from:31, to:32, title:'El grano de mostaza' },
    { from:33, to:33, title:'La levadura' },
    { from:34, to:35, title:'Se cumple la profecía: habla en parábolas' },
    { from:36, to:43, title:'Explicación de la cizaña' },
  ],
  Lucas: [
    { from:25, to:29, title:'La pregunta del intérprete de la ley' },
    { from:30, to:35, title:'La parábola del buen samaritano' },
    { from:36, to:37, title:'¿Quién fue el prójimo? Ve, y haz tú lo mismo' },
  ],
};

type ListItem = { t:string; k:string[] };
type ListDef = { id:string; ref:string; prompt:string; items:ListItem[]; intruders:string[] };
const L = (t:string, ...k:string[]):ListItem => ({ t, k });
const lists: ListDef[] = [
  { id:'terrenos', ref:'Mateo 13:4–8', prompt:'¿Dónde cayó la semilla?', items:[L('Junto al camino','camino'),L('En pedregales','pedregal'),L('Entre espinos','espino'),L('En buena tierra','buena tierra','buena')], intruders:['En el mar','Entre la cizaña','En el granero'] },
  { id:'fruto', ref:'Mateo 13:8', prompt:'¿A cuánto por uno dio fruto la buena tierra?', items:[L('A ciento','ciento','cien'),L('A sesenta','sesenta'),L('A treinta','treinta')], intruders:['A noventa','A diez'] },
  { id:'pueblo', ref:'Mateo 13:15', prompt:'¿Qué le pasó a este pueblo?', items:[L('El corazón se ha engrosado','engros'),L('Con los oídos oyen pesadamente','pesadamente'),L('Han cerrado sus ojos','cerra')], intruders:['Su boca ha enmudecido','Sus manos se han endurecido'] },
  { id:'paraque', ref:'Mateo 13:15', prompt:'Para que no…', items:[L('Vean con los ojos','vean'),L('Oigan con los oídos','oigan'),L('Con el corazón entiendan','entiendan'),L('Se conviertan','conviertan'),L('Y yo los sane','sane')], intruders:['Se arrepientan','Crean en mí'] },
  { id:'tropiezo', ref:'Mateo 13:21', prompt:'¿Qué hace tropezar al sembrado en pedregales?', items:[L('La aflicción','aflic'),L('La persecución','persecu')], intruders:['La tentación','El temor'] },
  { id:'ahogan', ref:'Mateo 13:22', prompt:'¿Qué ahoga la palabra en el sembrado entre espinos?', items:[L('El afán de este siglo','afan'),L('El engaño de las riquezas','engano','riqueza')], intruders:['Los deseos de otras cosas','Los placeres de la vida'] },
  { id:'siega', ref:'Mateo 13:30', prompt:'¿Qué ordenará el padre de familia a los segadores?', items:[L('Recoged primero la cizaña','primero'),L('Atadla en manojos','manojo'),L('Para quemarla','quema'),L('Recoged el trigo en mi granero','granero')], intruders:['Arrancadla de raíz','Echadla al mar'] },
  { id:'mostaza', ref:'Mateo 13:32', prompt:'¿Qué se dice del grano de mostaza?', items:[L('La más pequeña de todas las semillas','pequena'),L('La mayor de las hortalizas','hortaliza'),L('Se hace árbol','arbol'),L('Vienen las aves del cielo','aves'),L('Hacen nidos en sus ramas','nido')], intruders:['Da fruto a su tiempo','Echa raíces profundas'] },
  { id:'significados', ref:'Mateo 13:37–39', prompt:'Sembrador, campo, buena semilla, cizaña, enemigo, siega y segadores son…', items:[L('El Hijo del Hombre','hijo del hombre'),L('El mundo','mundo'),L('Los hijos del reino','hijos del reino','reino'),L('Los hijos del malo','hijos del malo','malo'),L('El diablo','diablo'),L('El fin del siglo','fin'),L('Los ángeles','angeles')], intruders:['Los profetas','El cielo'] },
  { id:'fin', ref:'Mateo 13:41–42', prompt:'¿Qué pasará en el fin del siglo?', items:[L('Enviará a sus ángeles','envia','angeles'),L('Recogerán a los que sirven de tropiezo','tropiezo'),L('Y a los que hacen iniquidad','iniquidad'),L('Los echarán en el horno de fuego','horno'),L('Allí será el lloro y el crujir de dientes','lloro','crujir')], intruders:['Serán echados a las tinieblas de afuera'] },
  { id:'amaras', ref:'Lucas 10:27', prompt:'Amarás al Señor tu Dios con todo tu…', items:[L('Corazón','corazon'),L('Alma','alma'),L('Fuerzas','fuerza'),L('Mente','mente')], intruders:['Voluntad','Entendimiento','Ser'] },
  { id:'ladrones', ref:'Lucas 10:30', prompt:'¿Qué le hicieron los ladrones al hombre?', items:[L('Le despojaron','despoj'),L('Le hirieron','hiri','heri'),L('Se fueron','fueron','fue'),L('Le dejaron medio muerto','medio muerto','muerto')], intruders:['Le ataron','Le encerraron'] },
  { id:'pasaron', ref:'Lucas 10:31–33', prompt:'¿Quiénes pasaron por el camino?', items:[L('Un sacerdote','sacerdote'),L('Un levita','levita'),L('Un samaritano','samaritano')], intruders:['Un fariseo','Un escriba'] },
  { id:'samaritano', ref:'Lucas 10:34', prompt:'¿Qué hizo el samaritano con el herido?', items:[L('Se acercó','acerc'),L('Vendó sus heridas','vend'),L('Echó aceite y vino','aceite','vino'),L('Lo puso en su cabalgadura','cabalgadura'),L('Lo llevó al mesón','meson'),L('Cuidó de él','cuid')], intruders:['Le dio de comer','Oró por él'] },
  { id:'partir', ref:'Lucas 10:35', prompt:'Al partir, ¿qué hizo y dijo el samaritano?', items:[L('Sacó dos denarios','denario','dos'),L('Los dio al mesonero','mesonero'),L('Le dijo: Cuídamele','cuidamele'),L('Todo lo que gastes de más, yo te lo pagaré cuando regrese','pagare','gastes')], intruders:['Le dejó su cabalgadura'] },
];

export const memoryGames: { id:GameId; name:string; desc:string; family:'trata'|'exacto'|'listas'; level:number; icon:typeof Brain }[] = [
  { id:'trata', family:'trata', level:4, icon:Brain, name:'Referencia → idea', desc:'Aparece la referencia y tienes que decir de qué trata. Luego ves la respuesta y te calificas con honestidad.' },
  { id:'cita', family:'trata', level:4, icon:Hash, name:'Idea → referencia', desc:'Lees de qué trata un versículo y escribes el número exacto, sin opciones.' },
  { id:'mapa', family:'trata', level:2, icon:MapIcon, name:'Mapa del capítulo', desc:'Coloca cada bloque del capítulo en su rango de versículos. Si sabes dónde estás, no te pierdes.' },
  { id:'encadena', family:'exacto', level:3, icon:Link2, name:'Encadena versículos', desc:'Te damos cómo termina un versículo; tú dices cómo empieza el siguiente. Ahí es donde uno se queda en blanco.' },
  { id:'termina', family:'exacto', level:4, icon:PenLine, name:'Termina la frase', desc:'Aparece la primera mitad del versículo. Complétalo palabra por palabra.' },
  { id:'recita', family:'exacto', level:5, icon:Mic, name:'Recítalo completo', desc:'Solo la referencia y su idea. Dilo en voz alta o escríbelo; marcamos cada palabra que faltó.' },
  { id:'lista', family:'listas', level:4, icon:ListChecks, name:'Di la lista completa', desc:'Te decimos cuántos elementos son. Nómbralos todos y en el orden del texto.' },
  { id:'sigue', family:'listas', level:3, icon:ChevronsRight, name:'¿Qué sigue?', desc:'Te damos el primer elemento y tú dices el siguiente, uno por uno, hasta terminar la lista. Para no quedarte en blanco a la mitad.' },
  { id:'sobra', family:'listas', level:1, icon:CircleSlash, name:'¿Qué sobra?', desc:'Se coló un elemento que suena creíble pero no está en el texto. Encuéntralo.' },
  { id:'ordena', family:'listas', level:2, icon:ArrowDownUp, name:'Ordena la lista', desc:'Los elementos están revueltos. Ponlos en el orden exacto del pasaje.' },
];
const families = [
  { id:'trata', name:'¿De qué trata?', note:'La idea de cada versículo y dónde está.' },
  { id:'exacto', name:'Texto exacto', note:'Lo que decía, palabra por palabra.' },
  { id:'listas', name:'Listas', note:'Objetos, personas y sucesos en orden.' },
] as const;
const ladder = ['Reconoce','Ordena','Con pistas','De memoria','Escenario'];

const modes: { id:ModeId; name:string; desc:string; meta:string; icon:typeof Brain }[] = [
  { id:'pantalla', name:'Práctica en pantalla', desc:'La pregunta aparece con su tiempo límite, como en la competencia. Lo que falles vuelve a salir.', meta:'Tiempo normal', icon:MonitorPlay },
  { id:'escenario', name:'Modo escenario', desc:'Cuenta regresiva, una voz lee la pregunta, murmullo de público y 25 % menos de tiempo. Medimos cuánto tardas en arrancar.', meta:'Presión alta', icon:Presentation },
  { id:'subita', name:'Muerte súbita', desc:'Preguntas sin parar. El primer error termina la ronda. Supera tu récord.', meta:'Un solo error', icon:Skull },
];

/* ----------------------------- Preguntas ---------------------------- */

type Base = { id:string; seed:Seed; game:GameId; ref:string; prompt:string; speak:string; limit:number };
type Q = Base & (
  | { kind:'self'; show:string; answer:string; text:string }
  | { kind:'number'; show:string; book:string; chapter:number; n:number; text:string }
  | { kind:'text'; cue?:string; cueLabel?:string; expected:string; threshold:number }
  | { kind:'recall'; items:ListItem[] }
  | { kind:'next'; items:ListItem[] }
  | { kind:'intruder'; list:string[]; intruder:number }
  | { kind:'order'; pieces:string[]; slots?:string[] }
);

function build(seed:Seed):Q {
  const { game } = seed;
  const verse = (filter:(v:Verse)=>boolean = ()=>true) => (seed.book && seed.n ? findVerse(seed.book, seed.n) : undefined) ?? pick(allVerses.filter(filter));
  const list = (min=1) => lists.find(l=>l.id===seed.list) ?? pick(lists.filter(l=>l.items.length>=min));
  if (game==='trata') { const v=verse(); return { id:`trata:${refOf(v)}`, seed:{game,book:v.book,n:v.n}, game, ref:refOf(v), prompt:'¿De qué trata este versículo?', speak:`${refOf(v)}. ¿De qué trata?`, limit:12, kind:'self', show:refOf(v), answer:v.meaning, text:v.text } }
  if (game==='cita') { const v=verse(); return { id:`cita:${refOf(v)}`, seed:{game,book:v.book,n:v.n}, game, ref:refOf(v), prompt:'¿Qué versículo es?', speak:v.meaning, limit:14, kind:'number', show:v.meaning, book:v.book, chapter:v.chapter, n:v.n, text:v.text } }
  if (game==='mapa') { const book=seed.book ?? pick(Object.keys(blocks)); const c=chapters.find(x=>x.book===book)!; const bs=blocks[book]; return { id:`mapa:${book}`, seed:{game,book}, game, ref:`${book} ${c.chapter}`, prompt:`Ordena los bloques de ${book} ${c.chapter}`, speak:`Ordena los bloques de ${book} ${c.chapter}`, limit:bs.length*6+8, kind:'order', pieces:bs.map(b=>b.title), slots:bs.map(b=>b.from===b.to?`${b.from}`:`${b.from}–${b.to}`) } }
  if (game==='encadena') {
    const v=verse(x=>!!findVerse(x.book,x.n+1)); const next=findVerse(v.book,v.n+1)!;
    const w=v.text.split(' '); const nw=next.text.split(' ');
    return { id:`encadena:${refOf(v)}`, seed:{game,book:v.book,n:v.n}, game, ref:refOf(next), prompt:`¿Cómo empieza ${refOf(next)}?`, speak:`${refOf(v)} termina así: ${w.slice(-7).join(' ')}. ¿Cómo empieza el siguiente?`, limit:20, kind:'text', cueLabel:`Así termina ${refOf(v)}`, cue:(w.length>7?'… ':'')+w.slice(-7).join(' '), expected:nw.slice(0,Math.min(7,nw.length)).join(' '), threshold:.8 };
  }
  if (game==='termina') {
    const v=verse(x=>x.text.split(' ').length>=10); const w=v.text.split(' '); const cut=Math.max(3,Math.round(w.length*.42));
    const rest=w.slice(cut);
    return { id:`termina:${refOf(v)}`, seed:{game,book:v.book,n:v.n}, game, ref:refOf(v), prompt:`Termina ${refOf(v)}`, speak:`Termina el versículo: ${w.slice(0,cut).join(' ')}`, limit:Math.max(20,Math.ceil(rest.length*2.2)), kind:'text', cueLabel:refOf(v), cue:w.slice(0,cut).join(' ')+' …', expected:rest.join(' '), threshold:.85 };
  }
  if (game==='recita') { const v=verse(); const n=v.text.split(' ').length; return { id:`recita:${refOf(v)}`, seed:{game,book:v.book,n:v.n}, game, ref:refOf(v), prompt:`Recita ${refOf(v)}`, speak:`Recita ${refOf(v)}`, limit:Math.max(25,Math.ceil(n*2.4)), kind:'text', cueLabel:'De qué trata', cue:v.meaning, expected:v.text, threshold:.85 } }
  if (game==='lista') { const l=list(2); return { id:`lista:${l.id}`, seed:{game,list:l.id}, game, ref:l.ref, prompt:l.prompt, speak:`${l.ref}. ${l.prompt} Son ${l.items.length}.`, limit:l.items.length*7+6, kind:'recall', items:l.items } }
  if (game==='sigue') { const l=list(3); return { id:`sigue:${l.id}`, seed:{game,list:l.id}, game, ref:l.ref, prompt:l.prompt, speak:`${l.ref}. ${l.prompt} Empieza con: ${l.items[0].t}. ¿Qué sigue?`, limit:(l.items.length-1)*8+4, kind:'next', items:l.items } }
  if (game==='sobra') { const l=list(2); const at=Math.floor(Math.random()*(l.items.length+1)); const items=l.items.map(i=>i.t); items.splice(at,0,pick(l.intruders)); return { id:`sobra:${l.id}`, seed:{game,list:l.id}, game, ref:l.ref, prompt:`${l.prompt} ¿Qué sobra?`, speak:`${l.ref}. ¿Qué elemento no está en el texto?`, limit:10+items.length*2, kind:'intruder', list:items, intruder:at } }
  const l=list(3); return { id:`ordena:${l.id}`, seed:{game,list:l.id}, game, ref:l.ref, prompt:`${l.prompt} Ponlo en orden.`, speak:`${l.ref}. Ordena la lista.`, limit:l.items.length*4+8, kind:'order', pieces:l.items.map(i=>i.t) };
}

/* ------------------------- Mazo de repaso --------------------------- */

type DeckEntry = { seed:Seed; ref:string; game:GameId; box:number; misses:number; seen:number };
const DECK_KEY = 'biblaze.memoria.deck.v1';
const RECORD_KEY = 'biblaze.memoria.subita.v1';
function loadDeck():Record<string,DeckEntry> { try { const d=JSON.parse(localStorage.getItem(DECK_KEY) ?? '{}') as Record<string,DeckEntry>; return Object.fromEntries(Object.entries(d).filter(([,e])=>memoryGames.some(g=>g.id===e.game))) } catch { return {} } }
function saveDeck(d:Record<string,DeckEntry>) { try { localStorage.setItem(DECK_KEY, JSON.stringify(d)) } catch { /* sin almacenamiento */ } }
function loadRecord() { try { return Number(localStorage.getItem(RECORD_KEY) ?? 0) || 0 } catch { return 0 } }
function saveRecord(n:number) { try { localStorage.setItem(RECORD_KEY, String(n)) } catch { /* sin almacenamiento */ } }
function remember(q:Q, correct:boolean) {
  const d=loadDeck(); const e=d[q.id] ?? { seed:q.seed, ref:q.ref, game:q.game, box:1, misses:0, seen:0 };
  e.seen++; if(correct) e.box=Math.min(5,e.box+1); else { e.box=1; e.misses++ }
  d[q.id]=e; saveDeck(d);
}

/* --------------------------- Utilidades ----------------------------- */

function diffWords(expected:string, given:string){
  const ew=expected.split(' '); const en=ew.map(norm); const gn=norm(given).split(' ').filter(Boolean);
  const dp=Array.from({length:en.length+1},()=>new Array(gn.length+1).fill(0));
  for(let i=en.length-1;i>=0;i--) for(let j=gn.length-1;j>=0;j--) dp[i][j]= en[i]===gn[j] ? dp[i+1][j+1]+1 : Math.max(dp[i+1][j],dp[i][j+1]);
  const flags=new Array(ew.length).fill(false); let i=0,j=0;
  while(i<en.length&&j<gn.length){ if(en[i]===gn[j]){flags[i]=true;i++;j++} else if(dp[i+1][j]>=dp[i][j+1]) i++; else j++ }
  const ok=flags.filter(Boolean).length;
  return { words:ew, flags, ratio: ew.length ? ok/ew.length : 0 };
}
const hasKey = (text:string, keys:string[]) => { const t=' '+norm(text)+' '; return keys.some(k=>t.includes(' '+norm(k))) };
const keyPos = (t:string, keys:string[]) => keys.reduce((best,k)=>{ const i=t.indexOf(' '+norm(k)); return i>=0&&(best<0||i<best)?i:best },-1);

function useSpeech(onText:(t:string)=>void){
  const w = window as unknown as { SpeechRecognition?:new()=>any; webkitSpeechRecognition?:new()=>any }; // eslint-disable-line @typescript-eslint/no-explicit-any
  const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  const rec = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const cb = useRef(onText); cb.current = onText;
  const [listening,setListening] = useState(false);
  useEffect(()=>()=>{ try{ rec.current?.stop() }catch{ /* ya detenido */ } },[]);
  function start(){ if(!Rec) return; const r=new Rec(); r.lang='es-GT'; r.continuous=true; r.interimResults=false;
    r.onresult=(e:any)=>{ let t=''; for(let i=e.resultIndex;i<e.results.length;i++) if(e.results[i].isFinal) t+=e.results[i][0].transcript+' '; if(t.trim()) cb.current(t.trim()) }; // eslint-disable-line @typescript-eslint/no-explicit-any
    r.onend=()=>setListening(false); r.onerror=()=>setListening(false); rec.current=r; try{ r.start(); setListening(true) }catch{ setListening(false) } }
  function stop(){ try{ rec.current?.stop() }catch{ /* ya detenido */ } setListening(false) }
  return { supported:!!Rec, listening, start, stop };
}

function useCrowd(on:boolean){
  useEffect(()=>{ if(!on) return; let ctx:AudioContext; try{ ctx=new AudioContext() }catch{ return }
    const len=ctx.sampleRate*3; const buf=ctx.createBuffer(1,len,ctx.sampleRate); const d=buf.getChannelData(0); let last=0;
    for(let i=0;i<len;i++){ last=(last+.02*(Math.random()*2-1))/1.02; d[i]=last*3.5 }
    const src=ctx.createBufferSource(); src.buffer=buf; src.loop=true;
    const f=ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=480; f.Q.value=.6;
    const g=ctx.createGain(); g.gain.value=.22; const lfo=ctx.createOscillator(); lfo.frequency.value=.3; const lg=ctx.createGain(); lg.gain.value=.08;
    lfo.connect(lg).connect(g.gain); src.connect(f).connect(g).connect(ctx.destination); src.start(); lfo.start(); void ctx.resume();
    return ()=>{ try{ src.stop(); lfo.stop(); void ctx.close() }catch{ /* ya cerrado */ } };
  },[on]);
}
function say(text:string){ if(!('speechSynthesis' in window)) return; window.speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(text); u.lang='es-GT'; u.rate=.95; window.speechSynthesis.speak(u) }

/* ------------------------------ Vistas ------------------------------ */

type Plan = { kind:'games'; games:GameId[]; count:number } | { kind:'seeds'; seeds:Seed[] };

export default function Memoria(){
  const [mode,setMode] = useState<ModeId>('pantalla');
  const [plan,setPlan] = useState<Plan|null>(null);
  const [run,setRun] = useState(0);
  const deck = useMemo(()=>loadDeck(),[plan]); // se relee al volver de una sesión
  const record = useMemo(()=>loadRecord(),[plan]);
  const entries = Object.values(deck);
  const boxes = [1,2,3,4,5].map(b=>entries.filter(e=>e.box===b).length);
  const due = entries.filter(e=>e.box<=2).sort((a,b)=>a.box-b.box||b.misses-a.misses).slice(0,10);
  const start = (p:Plan) => { setPlan(p); setRun(x=>x+1) };
  const all = memoryGames.map(g=>g.id);

  if(plan) return <Session key={run} mode={mode} plan={plan} onExit={()=>setPlan(null)} onReplay={()=>start(plan)}/>;
  return <section className="ar-lobby">
    <div className="ar-hero">
      <div>
        <div className="eyebrow"><Brain size={14}/> VISTA PREVIA · MEMORIA</div>
        <h1>Que no se te olvide<br/>frente al público<span>.</span></h1>
        <p>Sin opciones que te salven: la pregunta en pantalla, un tiempo límite y tu memoria. Lo que falles vuelve a salir hasta que se quede.</p>
      </div>
      <button className="primary-button" onClick={()=>start({kind:'games',games:all,count:10})}><Play size={17}/> Sesión mixta · 10</button>
    </div>

    <div className="mm-top">
      <div className="ar-block mm-modes-block">
        <div className="ar-block-head"><span className="section-kicker">01 · ESCENARIO</span><h2>¿Cómo quieres practicar?</h2></div>
        <div className="ar-formats" role="radiogroup" aria-label="Escenario">
          {modes.map(m=>{const Icon=m.icon;return <button key={m.id} role="radio" aria-checked={mode===m.id} className={`ar-format ${mode===m.id?'is-on':''}`} onClick={()=>setMode(m.id)}>
            <span className="ar-format-icon"><Icon size={20}/></span><strong>{m.name}</strong><p>{m.desc}</p><small>{m.id==='subita'&&record>0?`Tu récord: ${record}`:m.meta}</small>
          </button>})}
        </div>
      </div>
      <aside className="mm-deck">
        <span className="section-kicker">LO QUE SE ME OLVIDA</span>
        <h3>{entries.length ? `${due.length} por repasar` : 'Aún no hay repasos'}</h3>
        <p>{entries.length ? 'Cada fallo vuelve a la caja 1. Cada acierto lo sube una caja y sale menos.' : 'Juega una sesión: lo que falles se guardará aquí.'}</p>
        <div className="mm-boxes">{boxes.map((n,i)=><div key={i}><span style={{height:`${Math.max(6,Math.min(100,n*12))}%`}} className={`b${i+1}`}/><small>{i+1}</small><b>{n}</b></div>)}</div>
        <div className="mm-boxes-legend"><span>Débil</span><span>Dominado</span></div>
        <button className="primary-button" disabled={!due.length} onClick={()=>start({kind:'seeds',seeds:due.map(d=>d.seed)})}><RotateCcw size={16}/> Repasar ahora</button>
      </aside>
    </div>

    <div className="ar-block">
      <div className="ar-block-head"><span className="section-kicker">02 · JUEGOS</span><h2>Prueba cada juego</h2><p>Cada prueba son 5 preguntas en <strong>{modes.find(m=>m.id===mode)!.name.toLowerCase()}</strong>. El número indica el escalón: de reconocer (1) a recitar en escenario (5).</p></div>
      <div className="mm-ladder">{ladder.map((l,i)=><span key={l}><b>{i+1}</b>{l}</span>)}</div>
      {families.map(f=><div key={f.id} className="mm-family">
        <div className="mm-family-head"><h3>{f.name}</h3><p>{f.note}</p><button className="ar-try ghost" onClick={()=>start({kind:'games',games:memoryGames.filter(g=>g.family===f.id).map(g=>g.id),count:6})}>Ronda de la familia <ArrowRight size={14}/></button></div>
        <div className="ar-games">{memoryGames.filter(g=>g.family===f.id).map(g=>{const Icon=g.icon;return <article key={g.id} className="ar-game">
          <div className="ar-game-top"><span className="ar-game-icon"><Icon size={20}/></span><span className="mm-step" title={ladder[g.level-1]}>Escalón {g.level}</span></div>
          <h3>{g.name}</h3><p>{g.desc}</p>
          <div className="ar-game-foot"><span className="ar-tag">{ladder[g.level-1]}</span><button className="ar-try" onClick={()=>start({kind:'games',games:[g.id],count:5})}>Probar <ArrowRight size={15}/></button></div>
        </article>})}</div>
      </div>)}
    </div>
  </section>;
}

type Result = { correct:boolean; quality:number; note:string };
type Item = Q & { uid:number; retry:number };
type Phase = 'count'|'q'|'fb'|'end';

function Session({mode,plan,onExit,onReplay}:{mode:ModeId;plan:Plan;onExit:()=>void;onReplay:()=>void}){
  const uid = useRef(0);
  const games = plan.kind==='games' ? plan.games : [];
  const make = (seed:Seed, retry=0):Item => { const q=build(seed); return {...q, limit:mode==='escenario'?Math.ceil(q.limit*.75):q.limit, uid:++uid.current, retry} };
  const fresh = (avoid:string[]=[]) => { for(let t=0;t<12;t++){ const it=make({game:pick(games)}); if(!avoid.includes(it.id)) return it } return make({game:pick(games)}) };
  const [queue,setQueue] = useState<Item[]>(()=>{
    if(plan.kind==='seeds') return plan.seeds.map(s=>make(s));
    const out:Item[]=[]; const n=mode==='subita'?1:plan.count;
    for(let i=0;i<n;i++) out.push(fresh(out.map(x=>x.id)));
    return out;
  });
  const [idx,setIdx] = useState(0);
  const [phase,setPhase] = useState<Phase>(mode==='escenario'?'count':'q');
  const [startAt,setStartAt] = useState(Date.now());
  const [now,setNow] = useState(Date.now());
  const [touch,setTouch] = useState<number|null>(null);
  const [answeredAt,setAnsweredAt] = useState<number|null>(null);
  const [res,setRes] = useState<Result|null>(null);
  const [log,setLog] = useState<{q:Item;res:Result;reaction:number|null}[]>([]);
  const [crowd,setCrowd] = useState(mode==='escenario');
  const [record] = useState(loadRecord);
  useCrowd(crowd && phase!=='end');
  const q = queue[idx];
  const elapsed = (now-startAt)/1000;
  const timeUp = phase==='q' && elapsed>=q.limit;

  useEffect(()=>{ const t=setInterval(()=>setNow(Date.now()),100); return ()=>{ clearInterval(t); if('speechSynthesis' in window) window.speechSynthesis.cancel() } },[]);
  useEffect(()=>{ if(phase==='count' && elapsed>=3){ setStartAt(Date.now()); setNow(Date.now()); setPhase('q') } },[now]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ if(phase==='q' && mode==='escenario') say(q.speak) },[phase,idx]); // eslint-disable-line react-hooks/exhaustive-deps

  function onResult(r:Result){
    if(phase!=='q') return;
    const reaction = touch ? (touch-startAt)/1000 : null;
    setRes(r); setAnsweredAt(Date.now()); setPhase('fb');
    setLog(l=>[...l,{q,res:r,reaction}]);
    remember(q, r.correct);
    if(mode==='subita'){ if(r.correct) setQueue(qs=>[...qs, fresh(qs.slice(-4).map(x=>x.id))]); return }
    if(!r.correct && q.retry<2) setQueue(qs=>{ const copy=make(q.seed,q.retry+1); const at=Math.min(idx+4,qs.length); return [...qs.slice(0,at),copy,...qs.slice(at)] });
  }
  function next(){
    if((mode==='subita' && !res?.correct) || idx+1>=queue.length){
      if(mode==='subita'){ const streak=log.filter(x=>x.res.correct).length; if(streak>record) saveRecord(streak) }
      setPhase('end'); return;
    }
    setIdx(i=>i+1); setRes(null); setTouch(null); setAnsweredAt(null); setStartAt(Date.now()); setNow(Date.now());
    setPhase(mode==='escenario'?'count':'q');
  }

  if(phase==='end') return <Summary mode={mode} log={log} record={record} onExit={onExit} onReplay={onReplay}/>;

  const shownElapsed = answeredAt ? (answeredAt-startAt)/1000 : elapsed;
  const left = Math.max(0, q.limit-shownElapsed);
  const pct = phase==='count' ? 1 : left/q.limit;
  const game = memoryGames.find(g=>g.id===q.game)!;
  const reaction = log.length && res ? log[log.length-1].reaction : null;
  const pending = queue.length-idx-1;
  const streak = (()=>{ let s=0; for(let i=log.length-1;i>=0&&log[i].res.correct;i--) s++; return s })();

  return <section className="ar-match">
    <div className="ar-matchbar">
      <button className="exit-button" onClick={onExit}><ArrowLeft size={17}/> Salir</button>
      <span className="ar-pin">{modes.find(m=>m.id===mode)!.name.toUpperCase()}</span>
      <span className="ar-count">{mode==='subita' ? `Racha ${streak}${record?` · récord ${record}`:''}` : `${idx+1} / ${queue.length}`}</span>
      {mode!=='subita' && pending>0 && <span className="mm-pending">{pending} por delante</span>}
      {mode==='escenario' && <button className="mm-crowd" onClick={()=>setCrowd(c=>!c)} aria-pressed={crowd}>{crowd?<Volume2 size={15}/>:<VolumeX size={15}/>} Público</button>}
    </div>

    {phase==='count' ? <div className="mm-countdown"><span className="eyebrow">{game.name.toUpperCase()}</span><b key={Math.ceil(3-elapsed)}>{Math.max(1,Math.ceil(3-elapsed))}</b><p>Respira. Prepárate para responder sin opciones.</p></div> :
    <div className="mm-stage" onPointerDownCapture={()=>{ if(phase==='q'&&touch===null) setTouch(Date.now()) }} onKeyDownCapture={()=>{ if(phase==='q'&&touch===null) setTouch(Date.now()) }}>
      <div className="mm-card">
        <div className="mm-head">
          <div><span className="mm-game"><game.icon size={14}/> {game.name.toUpperCase()}</span>{q.game!=='cita'&&q.game!=='trata'&&<span className="mm-ref">{q.ref}</span>}</div>
          <div className={`mm-clock ${left<=5&&phase==='q'?'low':''}`} style={{background:`conic-gradient(${left<=5&&phase==='q'?'#e0566b':'#8a69e0'} ${pct*360}deg, #efecf1 0)`}}><span>{Math.ceil(left)}</span></div>
        </div>
        <h1 className="ar-prompt">{q.prompt}</h1>
        <Answer key={q.uid} q={q} timeUp={timeUp} onResult={onResult}/>
        {res && <div className={`ar-feedback ${res.correct?'ok':res.quality>=.5?'partial':'bad'}`}>
          <div className="ar-feedback-icon">{res.correct?<Check size={22}/>:<X size={22}/>}</div>
          <div><strong>{timeUp&&!res.correct?'Se acabó el tiempo':res.correct?'¡Lo recordaste!':res.quality>=.5?'A medias':'Se te olvidó'}</strong>
            <p>{res.note}{reaction!==null&&<> · Empezaste a responder en <b className={reaction>3?'mm-slow':''}>{reaction.toFixed(1)} s</b>{reaction>3&&mode==='escenario'?' (frente al público, arranca antes)':''}</>}</p>
            {!res.correct && mode!=='subita' && q.retry<2 && <p className="mm-again"><RotateCcw size={12}/> Volverá a salir en unas preguntas para que lo fijes.</p>}
          </div>
          <button className="primary-button" onClick={next} autoFocus>{(mode==='subita'&&!res.correct)||idx+1>=queue.length?'Ver resumen':'Siguiente'} <ArrowRight size={17}/></button>
        </div>}
      </div>
    </div>}
  </section>;
}

/* --------------------------- Respuestas ----------------------------- */

function Answer({q,timeUp,onResult}:{q:Item;timeUp:boolean;onResult:(r:Result)=>void}){
  if(q.kind==='self') return <SelfGrade q={q} timeUp={timeUp} onResult={onResult}/>;
  if(q.kind==='number') return <NumberAnswer q={q} timeUp={timeUp} onResult={onResult}/>;
  if(q.kind==='text') return <TextAnswer q={q} timeUp={timeUp} onResult={onResult}/>;
  if(q.kind==='recall') return <RecallList q={q} timeUp={timeUp} onResult={onResult}/>;
  if(q.kind==='next') return <NextAnswer q={q} timeUp={timeUp} onResult={onResult}/>;
  if(q.kind==='intruder') return <Intruder q={q} timeUp={timeUp} onResult={onResult}/>;
  return <OrderAnswer q={q} timeUp={timeUp} onResult={onResult}/>;
}
type P<K extends Q['kind']> = { q:Extract<Item,{kind:K}>; timeUp:boolean; onResult:(r:Result)=>void };

function MicButton({speech}:{speech:ReturnType<typeof useSpeech>}){
  if(!speech.supported) return <span className="mm-mic-off" title="Tu navegador no permite dictado; usa Chrome o Edge"><MicOff size={14}/> Sin dictado</span>;
  return <button type="button" className={`mm-mic ${speech.listening?'on':''}`} onClick={()=>speech.listening?speech.stop():speech.start()}>{speech.listening?<><span className="mm-rec"/> Escuchando… toca para parar</>:<><Mic size={15}/> Decirlo en voz alta</>}</button>;
}

function SelfGrade({q,timeUp,onResult}:P<'self'>){
  const [open,setOpen] = useState(false);
  const [done,setDone] = useState(false);
  useEffect(()=>{ if(timeUp) setOpen(true) },[timeUp]);
  const grade = (v:'si'|'medio'|'no') => { if(done) return; setDone(true); onResult(v==='si'?{correct:true,quality:1,note:'Lo recordaste sin ayuda.'}:v==='medio'?{correct:false,quality:.5,note:'Recordaste una parte.'}:{correct:false,quality:0,note:'Vuelve a leerlo con calma.'}) };
  return <>
    <div className="mm-bigref">{q.show}</div>
    {!open ? <div className="mm-self-wait"><p>Dilo en voz alta antes de ver la respuesta.</p><button className="secondary-button" onClick={()=>setOpen(true)}>Ver respuesta</button></div> : <>
      <div className="mm-answer"><span>DE QUÉ TRATA</span><strong>{q.answer}</strong><p>“{q.text}”</p></div>
      {!done && <div className="mm-grade"><span>¿Lo sabías?</span><button className="g-yes" onClick={()=>grade('si')}><Check size={16}/> Sí, completo</button><button className="g-mid" onClick={()=>grade('medio')}>A medias</button><button className="g-no" onClick={()=>grade('no')}><X size={16}/> No lo sabía</button></div>}
    </>}
  </>;
}

function NumberAnswer({q,timeUp,onResult}:P<'number'>){
  const [val,setVal] = useState('');
  const [done,setDone] = useState<null|boolean>(null);
  const submit = () => { if(done!==null) return; const ok=Number(val)===q.n; setDone(ok); onResult({correct:ok,quality:ok?1:0,note:`Es ${q.book} ${q.chapter}:${q.n}.`}) };
  useEffect(()=>{ if(timeUp) submit() },[timeUp]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <blockquote className="ar-quote">{q.show}</blockquote>
    <form className="mm-number" onSubmit={e=>{e.preventDefault();submit()}}>
      <label>{q.book} {q.chapter}:</label>
      <input autoFocus inputMode="numeric" value={val} disabled={done!==null} onChange={e=>setVal(e.target.value.replace(/\D/g,'').slice(0,2))} placeholder="__" className={done===null?'':done?'ok':'bad'}/>
      {done===null ? <button className="primary-button" disabled={!val}>Responder <Check size={16}/></button> : !done && <span className="mm-correct">→ {q.n}</span>}
    </form>
    {done!==null && <p className="mm-verse">“{q.text}”</p>}
  </>;
}

function TextAnswer({q,timeUp,onResult}:P<'text'>){
  const [val,setVal] = useState('');
  const [done,setDone] = useState<ReturnType<typeof diffWords>|null>(null);
  const speech = useSpeech(t=>setVal(v=>(v+' '+t).trim()));
  const submit = () => { if(done) return; speech.stop(); const d=diffWords(q.expected,val); setDone(d); onResult({correct:d.ratio>=q.threshold,quality:d.ratio,note:`${Math.round(d.ratio*100)} % de las palabras exactas (se necesita ${Math.round(q.threshold*100)} %).`}) };
  useEffect(()=>{ if(timeUp) submit() },[timeUp]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    {q.cue && <div className="mm-cue"><span>{q.cueLabel}</span><p>{q.cue}</p></div>}
    {!done ? <>
      <textarea className="mm-input" autoFocus value={val} onChange={e=>setVal(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); submit() } }} placeholder="Escribe o dilo en voz alta…" rows={q.expected.split(' ').length>12?4:2}/>
      <div className="mm-row"><MicButton speech={speech}/><button className="primary-button" onClick={submit} disabled={!val.trim()}>Comprobar <Check size={16}/></button></div>
    </> : <div className="mm-diff">
      <span>EL TEXTO EXACTO</span>
      <p>{done.words.map((w,i)=><span key={i} className={done.flags[i]?'hit':'miss'}>{w} </span>)}</p>
      {val.trim() && <small>Tu respuesta: “{val.trim()}”</small>}
    </div>}
  </>;
}

function RecallList({q,timeUp,onResult}:P<'recall'>){
  const [val,setVal] = useState('');
  const [done,setDone] = useState<null|{pos:number[];inOrder:boolean}>(null);
  const speech = useSpeech(t=>setVal(v=>(v+', '+t).replace(/^, /,'')));
  const n = q.items.length;
  const submit = () => {
    if(done) return; speech.stop();
    const t=' '+norm(val)+' '; const pos=q.items.map(it=>keyPos(t,it.k));
    const found=pos.filter(p=>p>=0); const inOrder=found.every((p,i)=>i===0||p>found[i-1]);
    const hits=found.length; setDone({pos,inOrder});
    onResult({ correct:hits===n&&inOrder, quality:hits/n*(inOrder?1:.85), note:`${hits} de ${n} elementos${hits>1&&!inOrder?' · el orden no fue el del texto':''}.` });
  };
  useEffect(()=>{ if(timeUp) submit() },[timeUp]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <div className="mm-count-pill">Son <b>{n}</b> elementos · en el orden del texto</div>
    {!done ? <>
      <textarea className="mm-input" autoFocus value={val} onChange={e=>setVal(e.target.value)} placeholder="Uno por línea, separados por comas, o dilo en voz alta…" rows={Math.min(6,n)}/>
      <div className="mm-row"><MicButton speech={speech}/><button className="primary-button" onClick={submit} disabled={!val.trim()}>Comprobar <Check size={16}/></button></div>
    </> : <ol className="mm-list">{q.items.map((it,i)=><li key={i} className={done.pos[i]>=0?'hit':'miss'}><span>{i+1}</span>{it.t}{done.pos[i]>=0?<Check size={15}/>:<X size={15}/>}</li>)}</ol>}
  </>;
}

function NextAnswer({q,timeUp,onResult}:P<'next'>){
  const n = q.items.length;
  const [results,setResults] = useState<boolean[]>([]);
  const [said,setSaid] = useState<string[]>([]);
  const [val,setVal] = useState('');
  const [done,setDone] = useState(false);
  const speech = useSpeech(t=>setVal(t));
  const step = results.length+1; // índice del elemento que se pregunta
  const finish = (res:boolean[]) => { setDone(true); speech.stop(); const hits=res.filter(Boolean).length; onResult({ correct:hits===n-1, quality:hits/(n-1), note:`${hits} de ${n-1} elementos seguidos sin ayuda.` }) };
  const answer = (skip=false) => {
    if(done) return; speech.stop();
    const text = skip ? '' : val.trim();
    const res = [...results, !skip && hasKey(text,q.items[step].k)];
    setResults(res); setSaid(s=>[...s,text]); setVal('');
    if(res.length>=n-1) finish(res);
  };
  useEffect(()=>{ if(timeUp && !done){ const res=[...results]; while(res.length<n-1) res.push(false); setResults(res); finish(res) } },[timeUp]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <div className="mm-count-pill">Son <b>{n}</b> elementos · te damos el primero, tú sigues</div>
    <ol className="mm-list">
      <li className="given"><span>1</span>{q.items[0].t}<small className="mm-given">punto de partida</small></li>
      {q.items.slice(1).map((it,j)=>{ const i=j+1;
        if(i<=results.length){ const ok=results[i-1]; return <li key={i} className={ok?'hit':'miss'}><span>{i+1}</span>{it.t}{!ok&&said[i-1]&&<small> (dijiste: {said[i-1]})</small>}{ok?<Check size={15}/>:<X size={15}/>}</li> }
        if(i===step && !done) return <li key={`ask${i}`} className="ask"><span>{i+1}</span><input autoFocus value={val} onChange={e=>setVal(e.target.value)} onKeyDown={e=>{ if(e.key==='Enter'&&val.trim()) answer() }} placeholder={`¿Qué sigue después de «${q.items[i-1].t}»?`}/></li>;
        return <li key={i} className="todo"><span>{i+1}</span><em>…</em></li>; })}
    </ol>
    {!done && <div className="mm-row"><MicButton speech={speech}/><div className="mm-row-actions"><button type="button" className="secondary-button" onClick={()=>answer(true)}>No me acuerdo</button><button className="primary-button" onClick={()=>answer()} disabled={!val.trim()}>Responder <ArrowRight size={16}/></button></div></div>}
  </>;
}

function Intruder({q,timeUp,onResult}:P<'intruder'>){
  const [picked,setPicked] = useState<number|null>(null);
  const [done,setDone] = useState(false);
  const choose = (i:number|null) => { if(done) return; setDone(true); setPicked(i); const ok=i===q.intruder; onResult({correct:ok,quality:ok?1:0,note:`“${q.list[q.intruder]}” no está en ${q.ref}.`}) };
  useEffect(()=>{ if(timeUp) choose(null) },[timeUp]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="ar-options">{q.list.map((t,i)=>{ const state=done?(i===q.intruder?'correct':picked===i?'wrong':'dim'):''; return <button key={i} className={`ar-option ${state}`} disabled={done} onClick={()=>choose(i)}><span className="ar-letter">{i+1}</span><span>{t}</span>{done&&i===q.intruder&&<small className="mm-tag-out">no está en el texto</small>}</button>})}</div>;
}

function OrderAnswer({q,timeUp,onResult}:P<'order'>){
  const [bank] = useState(()=>{ let s=mix(q.pieces.map((_,i)=>i)); while(s.length>1&&s.every((x,i)=>x===i)) s=mix(s); return s });
  const [placed,setPlaced] = useState<number[]>([]);
  const [done,setDone] = useState(false);
  const submit = () => { if(done) return; setDone(true); const hits=q.pieces.filter((_,i)=>placed[i]===i).length; onResult({correct:hits===q.pieces.length,quality:hits/q.pieces.length,note:`${hits} de ${q.pieces.length} en su lugar.`}) };
  useEffect(()=>{ if(timeUp) submit() },[timeUp]); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <ol className="mm-slots">{q.pieces.map((_,i)=>{ const p=placed[i]; const state=done?(p===i?'hit':'miss'):''; return <li key={i} className={`${state} ${p===undefined?'empty':''}`}>
      <span className="mm-slot-label">{q.slots?.[i] ?? i+1}</span>
      {p!==undefined ? <button disabled={done} onClick={()=>setPlaced(pl=>pl.filter((_,j)=>j!==i))}>{q.pieces[p]}</button> : <em>{done?'—':i===placed.length?'Toca una pieza…':''}</em>}
      {done && p!==i && <small>→ {q.pieces[i]}</small>}
    </li>})}</ol>
    {!done && <>
      <div className="mm-bank">{bank.filter(i=>!placed.includes(i)).map(i=><button key={i} onClick={()=>setPlaced(pl=>[...pl,i])}>{q.pieces[i]}</button>)}</div>
      <div className="mm-row end"><button className="primary-button" onClick={submit} disabled={placed.length<q.pieces.length}>Comprobar <Check size={16}/></button></div>
    </>}
  </>;
}

/* ----------------------------- Resumen ------------------------------ */

function Summary({mode,log,record,onExit,onReplay}:{mode:ModeId;log:{q:Item;res:Result;reaction:number|null}[];record:number;onExit:()=>void;onReplay:()=>void}){
  const ok = log.filter(x=>x.res.correct).length;
  const reactions = log.map(x=>x.reaction).filter((x):x is number=>x!==null);
  const avg = reactions.length ? reactions.reduce((a,b)=>a+b,0)/reactions.length : null;
  const missed = [...new Map(log.filter(x=>!x.res.correct).map(x=>[x.q.id,x.q])).values()];
  const newRecord = mode==='subita' && ok>record;
  return <section className="ar-final">
    <div className="eyebrow"><Timer size={14}/> SESIÓN TERMINADA</div>
    <h1>{mode==='subita' ? (newRecord?`¡Nuevo récord: ${ok}!`:`Racha de ${ok}`) : `${ok} de ${log.length} recordados`}</h1>
    <p>{mode==='subita' ? `Tu récord anterior: ${record}.` : 'Los fallos ya están en “Lo que se me olvida” para tu próximo repaso.'}</p>
    <div className="mm-stats">
      <div><b>{log.length?Math.round(ok/log.length*100):0}%</b><span>de acierto</span></div>
      <div><b>{avg!==null?`${avg.toFixed(1)} s`:'—'}</b><span>para empezar a responder</span></div>
      <div><b>{missed.length}</b><span>para repasar</span></div>
    </div>
    {missed.length>0 && <div className="mm-missed"><span className="section-kicker">REPASA ESTOS</span><ul>{missed.map(q=><li key={q.id}><b>{q.ref}</b>{memoryGames.find(g=>g.id===q.game)!.name}</li>)}</ul></div>}
    <div className="result-actions"><button className="secondary-button" onClick={onExit}><ArrowLeft size={17}/> Volver</button><button className="primary-button" onClick={onReplay}><RotateCcw size={17}/> Otra sesión</button></div>
  </section>;
}
