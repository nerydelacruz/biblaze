import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownUp, ArrowLeft, ArrowRight, BookOpen, BookOpenCheck, Bookmark, Check, Columns2, Hash, LayoutList, Puzzle, Replace, Undo2, Crown, Eye, Flame, Heart, Hourglass, ListOrdered, MessageSquareQuote, Play, ScanSearch, Sprout, Swords, Timer, Trophy, Users, X, Zap } from 'lucide-react';
import { chapters } from './scripture';
import Online from './Online';
import { buildVerseQuestion, verseGames } from './preguntas';
import { record } from './stats';
import { adventures, GameShell, makeEngine, type AdventureId } from './juegos';

/* ------------------------------------------------------------------ */
/*  Vista previa del modo competitivo (rivales simulados, sin red)     */
/* ------------------------------------------------------------------ */

type Verse = { n:number; text:string; meaning:string; book:string; chapter:number };
export type GameId = 'cita'|'cual'|'numero'|'termina'|'cambiada'|'segun'|'anterior'|'ordena'|'secciones'|'reveal'|'quien'|'vecino'|'interpreta'|'libro'|'detalle'|'antes';
export type FormatId = 'sala'|'duelo'|'eliminacion';

const allVerses: Verse[] = chapters.flatMap(c => c.verses as Verse[]);
const ref = (v:Verse) => `${v.book} ${v.chapter}:${v.n}`;
export const mix = <T,>(items:T[]):T[] => { const a=[...items]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]} return a };
const pick = <T,>(items:T[]) => items[Math.floor(Math.random()*items.length)];
const clip = (s:string, n=15) => { const w=s.split(' '); return w.length>n ? w.slice(0,n).join(' ')+'…' : s };

export const games: { id:GameId; name:string; desc:string; tag:string; level:number; icon:typeof Eye }[] = [
  { id:'cita', name:'Cita el versículo', desc:'Te damos la referencia y tres textos parecidos de versículos vecinos. Elige el que dice exactamente ese versículo.', tag:'Versículo', level:2, icon:BookOpen },
  { id:'cual', name:'¿Qué versículo es?', desc:'Lees un versículo completo y eliges su referencia entre versículos cercanos.', tag:'Referencia', level:2, icon:Bookmark },
  { id:'numero', name:'¿En qué versículo?', desc:'Una frase del capítulo y cuatro números de versículo. Ubica dónde está escrita.', tag:'Ubicación', level:3, icon:Hash },
  { id:'termina', name:'Termina el versículo', desc:'Arma el final del versículo, o el versículo completo, con sus palabras en desorden. Hay palabras de más.', tag:'Texto exacto', level:3, icon:Puzzle },
  { id:'cambiada', name:'Palabra cambiada', desc:'Una palabra del versículo fue cambiada por otra del capítulo. Tócala.', tag:'Precisión', level:3, icon:Replace },
  { id:'segun', name:'Según el versículo', desc:'Preguntas sobre lo que dice cada versículo: qué ocurre, quién, cuánto, dónde.', tag:'Contenido', level:2, icon:BookOpenCheck },
  { id:'anterior', name:'Versículo anterior', desc:'Ves un versículo; elige el que va justo antes. El capítulo en orden, sin huecos.', tag:'Secuencia', level:3, icon:Undo2 },
  { id:'ordena', name:'Ordena el versículo', desc:'Un versículo largo partido en fragmentos desordenados. Tócalos en el orden correcto.', tag:'Estructura', level:3, icon:ArrowDownUp },
  { id:'secciones', name:'Estructura del capítulo', desc:'Une cada grupo de versículos con la sección del capítulo a la que pertenece.', tag:'Capítulo', level:2, icon:LayoutList },
  { id:'reveal', name:'Revelación progresiva', desc:'El versículo aparece palabra por palabra. Elige la referencia en cuanto la reconozcas: mientras menos palabras necesites, más puntos.', tag:'Velocidad', level:3, icon:Eye },
  { id:'quien', name:'¿Quién lo dijo?', desc:'Una frase del pasaje y cuatro personajes. Identifica quién la pronunció.', tag:'Personajes', level:2, icon:MessageSquareQuote },
  { id:'vecino', name:'Versículo vecino', desc:'Te mostramos un versículo; elige el que viene justo después. Conoce la secuencia, no solo frases sueltas.', tag:'Secuencia', level:3, icon:ListOrdered },
  { id:'interpreta', name:'Interpreta la parábola', desc:'Une cada elemento de la parábola con la explicación que dio el mismo Jesús. Las cuatro parejas deben ser correctas.', tag:'Comprensión', level:3, icon:Sprout },
  { id:'libro', name:'¿Mateo o Lucas?', desc:'Cinco fragmentos cortos, cuatro segundos cada uno. Clasifícalos sin pensarlo dos veces.', tag:'Reflejos', level:2, icon:Columns2 },
  { id:'detalle', name:'Detalle exacto', desc:'Cifras, lugares y objetos con distractores casi idénticos. Solo la lectura atenta gana.', tag:'Precisión', level:3, icon:ScanSearch },
  { id:'antes', name:'Antes o después', desc:'Dos sucesos del mismo capítulo: toca el que ocurre primero. Cuatro rondas relámpago.', tag:'Cronología', level:2, icon:Hourglass },
];

export const formats: { id:FormatId; name:string; desc:string; icon:typeof Users; meta:string }[] = [
  { id:'sala', name:'Sala en vivo', desc:'Todos ven la misma pregunta a la vez. Tabla de posiciones entre preguntas.', icon:Users, meta:'Hasta 20 jugadores · PIN' },
  { id:'duelo', name:'Duelo 1 vs 1', desc:'Tú contra un rival. Misma pregunta, gana quien acierte primero.', icon:Swords, meta:'2 jugadores' },
  { id:'eliminacion', name:'Eliminación', desc:'Tres vidas. Cada error o tiempo agotado cuesta una. Gana el último en pie.', icon:Heart, meta:'3 vidas por jugador' },
];

/* ----------------------------- Contenido ---------------------------- */

const sayings = [
  { q:'¿Por qué les hablas por parábolas?', who:'Los discípulos', ref:'Mateo 13:10' },
  { q:'Explícanos la parábola de la cizaña del campo.', who:'Los discípulos', ref:'Mateo 13:36' },
  { q:'Señor, ¿no sembraste buena semilla en tu campo? ¿De dónde, pues, tiene cizaña?', who:'Los siervos', ref:'Mateo 13:27' },
  { q:'¿Quieres, pues, que vayamos y la arranquemos?', who:'Los siervos', ref:'Mateo 13:28' },
  { q:'Un enemigo ha hecho esto.', who:'El padre de familia', ref:'Mateo 13:28' },
  { q:'No, no sea que al arrancar la cizaña, arranquéis también con ella el trigo.', who:'El padre de familia', ref:'Mateo 13:29' },
  { q:'Oíd, pues, vosotros la parábola del sembrador.', who:'Jesús', ref:'Mateo 13:18' },
  { q:'Maestro, ¿haciendo qué cosa heredaré la vida eterna?', who:'El intérprete de la ley', ref:'Lucas 10:25' },
  { q:'¿Qué está escrito en la ley? ¿Cómo lees?', who:'Jesús', ref:'Lucas 10:26' },
  { q:'¿Y quién es mi prójimo?', who:'El intérprete de la ley', ref:'Lucas 10:29' },
  { q:'Cuídamele; y todo lo que gastes de más, yo te lo pagaré cuando regrese.', who:'El samaritano', ref:'Lucas 10:35' },
  { q:'El que usó de misericordia con él.', who:'El intérprete de la ley', ref:'Lucas 10:37' },
  { q:'Ve, y haz tú lo mismo.', who:'Jesús', ref:'Lucas 10:37' },
  { q:'Bien has respondido; haz esto, y vivirás.', who:'Jesús', ref:'Lucas 10:28' },
];
const speakers: Record<string,string[]> = {
  Mateo: ['Jesús','Los discípulos','Los siervos','El padre de familia','Los segadores'],
  Lucas: ['Jesús','El intérprete de la ley','El samaritano','El mesonero','El levita'],
};

const details = [
  { q:'¿A cuánto por uno dio fruto la buena tierra, en el orden del texto?', a:'A ciento, a sesenta y a treinta', d:['A ciento, a treinta y a sesenta','A sesenta, a treinta y a diez','A cien, a cincuenta y a diez'], ref:'Mateo 13:8' },
  { q:'¿Cuántos denarios dio el samaritano al mesonero?', a:'Dos denarios', d:['Tres denarios','Un denario','Cinco denarios'], ref:'Lucas 10:35' },
  { q:'¿En cuántas medidas de harina escondió la mujer la levadura?', a:'Tres', d:['Dos','Siete','Cuatro'], ref:'Mateo 13:33' },
  { q:'¿Por dónde descendía el hombre que cayó en manos de ladrones?', a:'De Jerusalén a Jericó', d:['De Jericó a Jerusalén','De Jerusalén a Samaria','De Galilea a Jerusalén'], ref:'Lucas 10:30' },
  { q:'¿Qué echó el samaritano sobre las heridas?', a:'Aceite y vino', d:['Agua y vino','Aceite y sal','Mirra y aceite'], ref:'Lucas 10:34' },
  { q:'¿Desde dónde enseñó Jesús a la multitud?', a:'Sentado en la barca', d:['De pie en la playa','Sentado en la casa','Sentado en el monte'], ref:'Mateo 13:2' },
  { q:'¿Qué hacían los hombres cuando el enemigo sembró la cizaña?', a:'Dormían', d:['Comían','Segaban','Oraban'], ref:'Mateo 13:25' },
  { q:'¿En qué orden pasaron de largo junto al herido?', a:'Un sacerdote y luego un levita', d:['Un levita y luego un sacerdote','Un fariseo y luego un levita','Un sacerdote y luego un escriba'], ref:'Lucas 10:31–32' },
  { q:'¿Qué se recoge primero en la siega, según el padre de familia?', a:'La cizaña, atada en manojos', d:['El trigo, para el granero','El trigo y la cizaña juntos','La cizaña, arrancada de raíz'], ref:'Mateo 13:30' },
  { q:'¿En qué se convierte el grano de mostaza cuando crece?', a:'En árbol donde anidan las aves', d:['En la mayor de las semillas','En arbusto que da sombra','En hortaliza que da fruto'], ref:'Mateo 13:32' },
];

const meanings = [
  { a:'Semilla junto al camino', b:'Oye y no entiende; el malo arrebata lo sembrado' },
  { a:'Semilla en pedregales', b:'Recibe con gozo, pero tropieza en la aflicción' },
  { a:'Semilla entre espinos', b:'El afán y las riquezas ahogan la palabra' },
  { a:'Semilla en buena tierra', b:'Oye, entiende y da fruto' },
  { a:'El que siembra la buena semilla', b:'El Hijo del Hombre' },
  { a:'El campo', b:'El mundo' },
  { a:'La cizaña', b:'Los hijos del malo' },
  { a:'El enemigo', b:'El diablo' },
  { a:'La siega', b:'El fin del siglo' },
  { a:'Los segadores', b:'Los ángeles' },
];

/* ----------------------------- Preguntas ---------------------------- */

type RapidItem = { prompt:string; choices:string[]; answer:number };
export type Question =
  | { kind:'reveal'; game:GameId; words:string[]; options:string[]; answer:number; ref:string; limit:number; explain:string }
  | { kind:'choice'; game:GameId; prompt:string; quote?:string; options:string[]; answer:number; ref:string; limit:number; explain:string }
  | { kind:'match'; game:GameId; prompt:string; left:string[]; right:string[]; solution:number[]; ref:string; limit:number; explain:string }
  | { kind:'rapid'; game:GameId; prompt:string; items:RapidItem[]; itemTime:number; ref:string; limit:number; explain:string }
  | { kind:'build'; game:GameId; prompt:string; prefix:string; words:string[]; bank:string[]; ref:string; limit:number; explain:string }
  | { kind:'spot'; game:GameId; prompt:string; words:string[]; wrong:number; original:string; ref:string; limit:number; explain:string }
  | { kind:'order'; game:GameId; prompt:string; pieces:string[]; shuffled:number[]; ref:string; limit:number; explain:string };

/** Ronda mixta: sobre todo preguntas que exigen saberse cada versículo. */
export const mixPool: GameId[] = ['cita','cual','numero','termina','cambiada','segun','anterior','ordena','secciones','vecino','detalle','quien'];

const REVEAL_STEP = 0.32;

export function build(game:GameId):Question {
  if ((verseGames as string[]).includes(game)) return buildVerseQuestion(game);
  if (game==='reveal') {
    const v = pick(allVerses.filter(x=>x.text.split(' ').length>=12));
    const near = mix(allVerses.filter(x=>x.book===v.book && x.n!==v.n).sort((a,b)=>Math.abs(a.n-v.n)-Math.abs(b.n-v.n)).slice(0,6)).slice(0,3);
    const options = mix([v,...near]).map(ref);
    const words = v.text.split(' ');
    return { kind:'reveal', game, words, options, answer:options.indexOf(ref(v)), ref:ref(v), limit:Math.ceil(words.length*REVEAL_STEP)+5, explain:v.meaning };
  }
  if (game==='quien') {
    const s = pick(sayings);
    const book = s.ref.split(' ')[0];
    const options = mix([s.who, ...mix(speakers[book].filter(x=>x!==s.who)).slice(0,3)]);
    return { kind:'choice', game, prompt:'¿Quién lo dijo?', quote:s.q, options, answer:options.indexOf(s.who), ref:s.ref, limit:12, explain:`${s.who} — ${s.ref}` };
  }
  if (game==='vecino') {
    const candidates = allVerses.filter(v=>allVerses.some(x=>x.book===v.book && x.n===v.n+1));
    const v = pick(candidates);
    const next = allVerses.find(x=>x.book===v.book && x.n===v.n+1)!;
    const prev = allVerses.find(x=>x.book===v.book && x.n===v.n-1) ?? allVerses.find(x=>x.book===v.book && x.n===v.n+2)!;
    const other = pick(allVerses.filter(x=>x.book===v.book && ![v.n,next.n,prev.n].includes(x.n)));
    const pool = mix([next,prev,other]);
    return { kind:'choice', game, prompt:`¿Qué versículo sigue a ${ref(v)}?`, quote:v.text, options:pool.map(x=>clip(x.text)), answer:pool.indexOf(next), ref:ref(next), limit:20, explain:`${ref(next)}: ${next.meaning}` };
  }
  if (game==='interpreta') {
    const set = mix(meanings).slice(0,4);
    const order = mix([0,1,2,3]);
    return { kind:'match', game, prompt:'Une cada elemento con su significado', left:set.map(x=>x.a), right:order.map(i=>set[i].b), solution:set.map((_,i)=>order.indexOf(i)), ref:'Mateo 13:18–23, 37–39', limit:35, explain:'Jesús mismo explica la parábola del sembrador y la de la cizaña.' };
  }
  if (game==='libro') {
    const items = mix(allVerses).slice(0,5).map(v=>{ const w=v.text.split(' '); const len=Math.min(5,w.length); const start=Math.floor(Math.random()*(w.length-len+1)); return { prompt:'…'+w.slice(start,start+len).join(' ')+'…', choices:['Mateo','Lucas'], answer:v.book==='Mateo'?0:1 } });
    return { kind:'rapid', game, prompt:'¿De qué libro es el fragmento?', items, itemTime:4, ref:'Mateo 13 · Lucas 10', limit:5*4.5+2, explain:'Fragmentos cortos de Mateo 13 y Lucas 10.' };
  }
  if (game==='detalle') {
    const d = pick(details);
    const options = mix([d.a,...d.d]);
    return { kind:'choice', game, prompt:d.q, options, answer:options.indexOf(d.a), ref:d.ref, limit:14, explain:`${d.a} — ${d.ref}` };
  }
  const items:RapidItem[] = Array.from({length:4},()=>{ const c=pick(chapters); const vs=c.verses as Verse[]; let a=pick(vs), b=pick(vs); while(Math.abs(a.n-b.n)<2){a=pick(vs);b=pick(vs)} return { prompt:'', choices:[a.meaning,b.meaning], answer:a.n<b.n?0:1 } });
  return { kind:'rapid', game, prompt:'Toca el suceso que ocurre primero', items, itemTime:6, ref:'Mateo 13 · Lucas 10', limit:4*6.5+2, explain:'Cada pareja sale del mismo capítulo.' };
}

/* ----------------------------- Jugadores ---------------------------- */

export type Player = { id:string; name:string; color:string; you?:boolean; acc:number; score:number; streak:number; lives:number; last:number|null; ok?:boolean };
type BotPlan = Record<string,{ at:number; correct:boolean }>;
const rivals = [
  { id:'ana', name:'Ana', color:'#e0896a', acc:.78 },
  { id:'josue', name:'Josué', color:'#4f9bd9', acc:.72 },
  { id:'rut', name:'Rut', color:'#58b38a', acc:.64 },
  { id:'caleb', name:'Caleb', color:'#d5ad40', acc:.55 },
];
export const multiplier = (streak:number) => streak>=5 ? 2 : streak>=3 ? 1.5 : 1;
export const award = (quality:number, at:number, limit:number, streakAfter:number) => Math.round(1000*(.5+.5*Math.max(0,1-at/limit))*quality*multiplier(streakAfter));
export const PENALTY = 200;

/* ------------------------------ Vistas ------------------------------ */

export default function Arena(){
  const [format,setFormat] = useState<FormatId>('sala');
  const [plan,setPlan] = useState<GameId[]|null>(null);
  const [runId,setRunId] = useState(0);
  const [online,setOnline] = useState(()=>new URLSearchParams(location.search).has('sala'));
  const [adventure,setAdventure] = useState<AdventureId|null>(null);
  const start = (p:GameId[]) => { setPlan(p); setRunId(x=>x+1) };
  if (online) return <Online onBack={()=>setOnline(false)}/>;
  if (adventure) return <GameShell key={runId} title={adventures.find(a=>a.id===adventure)!.name} modo={adventure} make={()=>makeEngine(adventure, Date.now())} onExit={()=>setAdventure(null)}/>;
  if (plan) return <Match key={runId} format={format} plan={plan} onExit={()=>setPlan(null)} onReplay={()=>start(plan)}/>;
  return <section className="ar-lobby">
    <div className="ar-hero">
      <div>
        <div className="eyebrow"><Zap size={14}/> MODO COMPETITIVO</div>
        <h1>Compite en tiempo real<span>.</span></h1>
        <p>Siete juegos nuevos, más exigentes y contra el reloj. Crea una sala y compite en vivo con tu grupo, o practica primero contra rivales simulados.</p>
      </div>
      <div className="ar-hero-actions"><button className="primary-button" onClick={()=>setOnline(true)}><Users size={17}/> Jugar en línea</button><button className="secondary-button" onClick={()=>start(mix(mixPool).slice(0,8))}><Play size={17}/> Práctica con bots</button></div>
    </div>

    <div className="ar-block">
      <div className="ar-block-head"><span className="section-kicker">JUEGOS DE AVENTURA</span><h2>Corre, escapa y responde</h2><p>Cada vez que te alcanzan aparece una pregunta, y las puertas no se abren hasta que respondas bien. En vivo, gana quien llega primero.</p></div>
      <div className="ad-cards">{adventures.map(a=><article key={a.id} className={`ad-card ad-${a.id}`}>
        <span className="ad-place">{a.place}</span><h3>{a.name}</h3><p>{a.desc}</p><small>{a.rule}</small>
        <button className="primary-button" onClick={()=>{ setRunId(x=>x+1); setAdventure(a.id) }}><Play size={16}/> Jugar solo</button>
      </article>)}</div>
    </div>

    <div className="ar-block">
      <div className="ar-block-head"><span className="section-kicker">01 · FORMATO</span><h2>¿Cómo quieres competir?</h2></div>
      <div className="ar-formats" role="radiogroup" aria-label="Formato de juego">
        {formats.map(f=>{const Icon=f.icon;return <button key={f.id} role="radio" aria-checked={format===f.id} className={`ar-format ${format===f.id?'is-on':''}`} onClick={()=>setFormat(f.id)}>
          <span className="ar-format-icon"><Icon size={20}/></span><strong>{f.name}</strong><p>{f.desc}</p><small>{f.meta}</small>
        </button>})}
      </div>
    </div>

    <div className="ar-block">
      <div className="ar-block-head"><span className="section-kicker">02 · JUEGOS</span><h2>Practica cada juego</h2><p>Cada práctica son 3 preguntas contra rivales simulados en formato <strong>{formats.find(f=>f.id===format)!.name.toLowerCase()}</strong>.</p></div>
      <div className="ar-games">
        {games.map((g,i)=>{const Icon=g.icon;return <article key={g.id} className="ar-game">
          <div className="ar-game-top"><span className="ar-game-icon"><Icon size={20}/></span><span className="ar-game-num">{String(i+1).padStart(2,'0')}</span></div>
          <h3>{g.name}</h3><p>{g.desc}</p>
          <div className="ar-game-foot"><span className="ar-tag">{g.tag}</span><span className="ar-level" aria-label={`Dificultad ${g.level} de 3`}>{[1,2,3].map(n=><i key={n} className={n<=g.level?'on':''}/>)}</span>
            <button className="ar-try" onClick={()=>start([g.id,g.id,g.id])}>Practicar <ArrowRight size={15}/></button></div>
        </article>})}
      </div>
    </div>

    <div className="ar-rules">
      <div><Timer size={18}/><strong>Puntos por velocidad</strong><p>Hasta 1000 por pregunta; bajan con el tiempo.</p></div>
      <div><Flame size={18}/><strong>Rachas</strong><p>×1.5 desde 3 aciertos seguidos, ×2 desde 5.</p></div>
      <div><X size={18}/><strong>Penalización</strong><p>Un error resta {PENALTY} puntos: adivinar no conviene.</p></div>
      <div><Crown size={18}/><strong>Sin ayudas</strong><p>Ni pistas ni audio durante la partida.</p></div>
    </div>
  </section>;
}

export type Phase = 'intro'|'question'|'waiting'|'result'|'final';
export type YourAnswer = { at:number; correct:boolean; quality:number; timeout?:boolean; picked?:number; match?:number[]; marks?:boolean[]; seq?:number[] };

function Match({format,plan,onExit,onReplay}:{format:FormatId;plan:GameId[];onExit:()=>void;onReplay:()=>void}){
  const questions = useMemo(()=>plan.map(build),[plan]);
  const pin = useMemo(()=>String(Math.floor(100000+Math.random()*900000)).replace(/(\d{3})(\d{3})/,'$1 $2'),[]);
  const [players,setPlayers] = useState<Player[]>(()=>[
    { id:'you', name:'Tú', color:'#8a69e0', you:true, acc:1, score:0, streak:0, lives:3, last:null },
    ...(format==='duelo' ? rivals.slice(1,2) : rivals).map(r=>({...r,score:0,streak:0,lives:3,last:null})),
  ]);
  const [index,setIndex] = useState(0);
  const [phase,setPhase] = useState<Phase>('intro');
  const [startAt,setStartAt] = useState(0);
  const [now,setNow] = useState(Date.now());
  const [bots,setBots] = useState<BotPlan>({});
  const [answer,setAnswer] = useState<YourAnswer|null>(null);
  const [prevRank,setPrevRank] = useState<Record<string,number>>({});
  const q = questions[index];
  const game = games.find(g=>g.id===q.game)!;
  const elapsed = Math.max(0,(now-startAt)/1000);
  const alive = (p:Player) => format!=='eliminacion' || p.lives>0;

  useEffect(()=>{ const t=setInterval(()=>setNow(Date.now()),100); return ()=>clearInterval(t) },[]);

  // Intro de cada pregunta (cuenta regresiva)
  useEffect(()=>{ if(phase!=='intro') return; const t=setTimeout(()=>{
    const plan:BotPlan={};
    players.filter(p=>!p.you && alive(p)).forEach(p=>{ const hard=q.kind==='match'||q.kind==='rapid'||q.kind==='build'||q.kind==='order'||q.kind==='spot'; plan[p.id]={ at:q.limit*(hard?.5+Math.random()*.42:q.kind==='reveal'?.4+Math.random()*.45:.22+Math.random()*.55), correct:Math.random()<p.acc*(hard?.85:1) } });
    setBots(plan); setAnswer(null); setStartAt(Date.now()); setNow(Date.now()); setPhase('question');
  },2200); return ()=>clearTimeout(t) },[phase,index]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tiempo agotado
  useEffect(()=>{ if(phase==='question' && elapsed>=q.limit) submit({ at:q.limit, correct:false, quality:0, timeout:true }) },[now]); // eslint-disable-line react-hooks/exhaustive-deps

  // Esperando a los rivales que aún no responden
  useEffect(()=>{ if(phase==='waiting' && Object.values(bots).every(b=>b.at<=elapsed)) finish() },[now,phase]); // eslint-disable-line react-hooks/exhaustive-deps

  function submit(a:YourAnswer){
    if(phase!=='question') return;
    setAnswer(a);
    record({ game:q.game, ref:q.ref, correct:a.correct, quality:a.quality, seconds:a.at }, { modo:'practica' });
    // Los rivales que aún piensan responden en el siguiente segundo y medio
    setBots(b=>Object.fromEntries(Object.entries(b).map(([id,x])=>[id, x.at>a.at ? {...x, at:Math.min(q.limit, a.at+.3+Math.random()*1.2)} : x])));
    setPhase('waiting');
  }

  function finish(){
    const a = answer!;
    setPrevRank(Object.fromEntries(rank(players).map((p,i)=>[p.id,i])));
    setPlayers(ps=>ps.map(p=>{
      if(!alive(p)) return {...p,last:null};
      const r = p.you ? { at:a.at, correct:a.correct, quality:a.quality } : { at:bots[p.id].at, correct:bots[p.id].correct, quality:bots[p.id].correct?1:0 };
      const streak = r.correct ? p.streak+1 : 0;
      const gained = r.quality>0 ? award(r.quality, r.at, q.limit, streak) : -Math.min(PENALTY,p.score);
      return {...p, score:p.score+gained, streak, last:gained, ok:r.correct, lives: r.correct ? p.lives : p.lives-1};
    }));
    setPhase('result');
  }

  function next(){
    const you = players.find(p=>p.you)!;
    const othersAlive = players.filter(p=>!p.you && p.lives>0).length;
    const knockedOut = format==='eliminacion' && (you.lives<=0 || othersAlive===0);
    if(index===questions.length-1 || knockedOut){ setPhase('final'); return }
    setIndex(i=>i+1); setPhase('intro');
  }

  const you = players.find(p=>p.you)!;
  const reveal = phase==='result';
  const timeLeft = Math.max(0,q.limit-elapsed);

  if(phase==='final') return <Podium players={players} format={format} onExit={onExit} onReplay={onReplay}/>;

  return <section className="ar-match">
    <div className="ar-matchbar">
      <button className="exit-button" onClick={onExit}><ArrowLeft size={17}/> Salir</button>
      <span className="ar-pin">SALA <strong>{pin}</strong></span>
      <span className="ar-count">{index+1} / {questions.length}</span>
      <span className="ar-you-score"><Trophy size={15}/> {you.score.toLocaleString('es')}</span>
      {format==='eliminacion' && <span className="ar-lives" aria-label={`${you.lives} vidas`}>{[0,1,2].map(i=><Heart key={i} size={16} className={i<you.lives?'on':''}/>)}</span>}
      {you.streak>=2 && <span className="ar-streak"><Flame size={15}/> {you.streak} {multiplier(you.streak+1)>1 && <em>×{multiplier(you.streak+1)}</em>}</span>}
    </div>

    {phase==='intro' ? <div className="ar-intro">
      <span className="ar-intro-icon"><game.icon size={30}/></span>
      <span className="eyebrow">PREGUNTA {index+1} · {game.tag.toUpperCase()}</span>
      <h1>{game.name}</h1>
      <p>{game.desc}</p>
      <div className="ar-intro-bar"><span/></div>
    </div> :
    <div className={`ar-stage ${format==='duelo'?'is-duel':''}`}>
      <div className="ar-question">
        <div className="ar-timer"><span style={{width:`${(phase==='question'?timeLeft/q.limit:(answer?Math.max(0,1-answer.at/q.limit):0))*100}%`}} className={timeLeft<q.limit*.25&&phase==='question'?'low':''}/></div>
        <div className="ar-qmeta"><span><game.icon size={14}/> {game.name.toUpperCase()}</span><span className="ar-seconds">{phase==='question'?Math.ceil(timeLeft):'—'} s</span></div>
        <QuestionBody q={q} elapsed={elapsed} locked={phase!=='question'} reveal={reveal} answer={answer} onSubmit={a=>submit({...a, at:Math.min(q.limit,(Date.now()-startAt)/1000)})}/>
        {phase==='waiting' && <div className="ar-wait"><span className="ar-dots"><i/><i/><i/></span> Esperando a los demás jugadores…</div>}
        {reveal && answer && <div className={`ar-feedback ${answer.correct?'ok':answer.quality>0?'partial':'bad'}`}>
          <div className="ar-feedback-icon">{answer.correct?<Check size={22}/>:<X size={22}/>}</div>
          <div><strong>{answer.timeout?'Se acabó el tiempo':answer.correct?'¡Correcto!':answer.quality>0?'Casi: acierto parcial':'Incorrecto'}</strong><p>{q.explain}</p></div>
          <span className={`ar-gain ${(you.last??0)<0?'neg':(you.last??0)===0?'zero':''}`}>{(you.last??0)>0?`+${you.last}`:(you.last??0)<0?you.last:'0 pts'}</span>
          <button className="primary-button" onClick={next}>{index===questions.length-1?'Ver podio':'Siguiente'} <ArrowRight size={17}/></button>
        </div>}
      </div>
      <Board players={players} format={format} phase={phase} isDone={p=>p.you ? !!answer : (bots[p.id]?.at ?? Infinity) <= elapsed} prevRank={prevRank}/>
    </div>}
  </section>;
}

export const rank = (ps:Player[]) => [...ps].sort((a,b)=>b.score-a.score || (a.you?-1:1));

export function Board({players,format,phase,isDone,prevRank}:{players:Player[];format:FormatId;phase:Phase;isDone:(p:Player)=>boolean;prevRank:Record<string,number>}){
  const sorted = rank(players);
  const status = (p:Player) => {
    if(format==='eliminacion' && p.lives<=0) return <span className="ar-status out">eliminado</span>;
    if(phase==='result') return p.last===null ? null : p.last<=0 && !p.ok ? <span className="ar-status loss"><X size={12}/> falló{p.last<0?` ${p.last}`:''}</span> : <span className={`ar-status ${p.last>=0?'gain':'loss'}`}>{p.last>=0?'+':''}{p.last}</span>;
    return isDone(p) ? <span className="ar-status done"><Check size={12}/> respondió</span> : <span className="ar-status thinking">pensando…</span>;
  };
  if(format==='duelo'){ const [a,b]=[players[0],players[1]]; const total=Math.max(1,a.score+b.score); return <aside className="ar-board ar-duel">
    <span className="section-kicker">DUELO</span>
    {[a,b].map(p=><div key={p.id} className="ar-duelist"><span className="ar-avatar" style={{background:p.color}}>{p.name[0]}</span><div><strong>{p.name}</strong>{status(p)}</div><b>{p.score.toLocaleString('es')}</b></div>)}
    <div className="ar-tug"><span style={{width:`${a.score/total*100}%`,background:a.color}}/><span style={{width:`${b.score/total*100}%`,background:b.color}}/></div>
  </aside> }
  return <aside className="ar-board">
    <span className="section-kicker">{phase==='result'?'POSICIONES':'EN VIVO'}</span>
    <ol>{sorted.map((p,i)=>{ const moved = phase==='result' && prevRank[p.id]!==undefined ? prevRank[p.id]-i : 0; return <li key={p.id} className={`${p.you?'is-you':''} ${format==='eliminacion'&&p.lives<=0?'is-out':''}`}>
      <span className="ar-rank">{i+1}{moved>0&&<em className="up">▲</em>}{moved<0&&<em className="down">▼</em>}</span>
      <span className="ar-avatar" style={{background:p.color}}>{p.name[0]}</span>
      <div className="ar-who"><strong>{p.name}{p.streak>=3&&<Flame size={13}/>}</strong>{status(p)}</div>
      {format==='eliminacion' && <span className="ar-mini-lives">{[0,1,2].map(n=><i key={n} className={n<p.lives?'on':''}/>)}</span>}
      <b>{p.score.toLocaleString('es')}</b>
    </li>})}</ol>
  </aside>;
}

export function QuestionBody({q,elapsed,locked,reveal,answer,onSubmit}:{q:Question;elapsed:number;locked:boolean;reveal:boolean;answer:YourAnswer|null;onSubmit:(a:Omit<YourAnswer,'at'>)=>void}){
  if(q.kind==='reveal'){
    const shown = locked ? q.words.length : Math.min(q.words.length, Math.floor(elapsed/REVEAL_STEP)+1);
    return <>
      <h1 className="ar-prompt">¿De qué versículo se trata?</h1>
      <p className="ar-reveal">{q.words.map((w,i)=>i<shown ? <span key={i} className={!locked&&i===shown-1?'fresh':''}>{w} </span> : <span key={i} className="ar-blank" style={{width:`${Math.max(1.4,w.length*.5)}em`}}/>)}</p>
      {!locked && <small className="ar-hint">{shown} de {q.words.length} palabras visibles</small>}
      <Options options={q.options} answer={q.answer} picked={answer?.picked} locked={locked} reveal={reveal} grid onPick={i=>onSubmit({picked:i,correct:i===q.answer,quality:i===q.answer?1:0})}/>
    </>;
  }
  if(q.kind==='choice') return <>
    <h1 className="ar-prompt">{q.prompt}</h1>
    {q.quote && <blockquote className="ar-quote">{q.quote}</blockquote>}
    <Options options={q.options} answer={q.answer} picked={answer?.picked} locked={locked} reveal={reveal} grid={q.options.every(o=>o.length<40)} onPick={i=>onSubmit({picked:i,correct:i===q.answer,quality:i===q.answer?1:0})}/>
  </>;
  if(q.kind==='match') return <MatchBoard q={q} locked={locked} reveal={reveal} answer={answer} onSubmit={onSubmit}/>;
  if(q.kind==='build') return <BuildBoard q={q} locked={locked} reveal={reveal} answer={answer} onSubmit={onSubmit}/>;
  if(q.kind==='spot') return <SpotBoard q={q} locked={locked} reveal={reveal} answer={answer} onSubmit={onSubmit}/>;
  if(q.kind==='order') return <OrderBoard q={q} locked={locked} reveal={reveal} answer={answer} onSubmit={onSubmit}/>;
  return <Rapid q={q} locked={locked} reveal={reveal} answer={answer} onSubmit={onSubmit}/>;
}

function Options({options,answer,picked,locked,reveal,grid,onPick}:{options:string[];answer:number;picked?:number;locked:boolean;reveal:boolean;grid?:boolean;onPick:(i:number)=>void}){
  return <div className={`ar-options ${grid?'grid':''}`}>{options.map((o,i)=>{
    const state = reveal ? (i===answer?'correct':picked===i?'wrong':'dim') : picked===i ? 'picked' : '';
    return <button key={i} className={`ar-option ${state}`} disabled={locked} onClick={()=>onPick(i)}>
      <span className="ar-letter">{String.fromCharCode(65+i)}</span><span>{o}</span>
      {reveal&&i===answer&&<Check size={18}/>}{reveal&&picked===i&&i!==answer&&<X size={18}/>}
    </button>})}</div>;
}

function MatchBoard({q,locked,reveal,answer,onSubmit}:{q:Extract<Question,{kind:'match'}>;locked:boolean;reveal:boolean;answer:YourAnswer|null;onSubmit:(a:Omit<YourAnswer,'at'>)=>void}){
  const [pairs,setPairs] = useState<(number|null)[]>(q.left.map(()=>null));
  const [active,setActive] = useState<number|null>(0);
  const current = answer?.match ?? pairs;
  const colors = ['#8a69e0','#e0896a','#4f9bd9','#58b38a'];
  function chooseRight(r:number){ if(locked||active===null) return; const next=pairs.map(x=>x===r?null:x); next[active]=r; setPairs(next); const free=next.findIndex(x=>x===null); setActive(free===-1?null:free) }
  const complete = pairs.every(x=>x!==null);
  function send(){ const hits=pairs.filter((r,i)=>r===q.solution[i]).length; onSubmit({ match:pairs as number[], correct:hits===q.left.length, quality:hits/q.left.length }) }
  return <>
    <h1 className="ar-prompt">{q.prompt}</h1>
    <div className="ar-match-grid">
      <div>{q.left.map((l,i)=>{ const ok=reveal&&current[i]===q.solution[i]; const bad=reveal&&current[i]!==q.solution[i]; return <button key={i} disabled={locked} className={`ar-pair-left ${active===i&&!locked?'is-active':''} ${ok?'correct':''} ${bad?'wrong':''}`} onClick={()=>setActive(i)} style={{borderColor:current[i]!==null?colors[i]:undefined}}>
        <span className="ar-swatch" style={{background:colors[i]}}/>{l}{reveal&&bad&&<small>→ {q.right[q.solution[i]]}</small>}</button>})}</div>
      <div>{q.right.map((r,j)=>{ const owner=current.indexOf(j); return <button key={j} disabled={locked} className={`ar-pair-right ${owner>=0?'is-linked':''}`} style={owner>=0?{borderColor:colors[owner],background:colors[owner]+'14'}:undefined} onClick={()=>chooseRight(j)}>
        {owner>=0&&<span className="ar-swatch" style={{background:colors[owner]}}/>}{r}</button>})}</div>
    </div>
    {!locked && <div className="ar-actions"><small className="ar-hint">Elige un elemento a la izquierda y luego su significado.</small><button className="primary-button" disabled={!complete} onClick={send}>Enviar parejas <Check size={17}/></button></div>}
  </>;
}

type BoardProps<K extends Question['kind']> = { q:Extract<Question,{kind:K}>; locked:boolean; reveal:boolean; answer:YourAnswer|null; onSubmit:(a:Omit<YourAnswer,'at'>)=>void };

/** Arma el versículo tocando palabras en desorden (hay palabras de más). */
function BuildBoard({q,locked,reveal,answer,onSubmit}:BoardProps<'build'>){
  const [seq,setSeq] = useState<number[]>([]);
  const shown = answer?.seq ?? seq;
  const full = seq.length===q.words.length;
  const ok = (i:number) => q.bank[shown[i]]===q.words[i];
  function send(){ const hits=q.words.filter((w,i)=>q.bank[seq[i]]===w).length; onSubmit({ seq, correct:hits===q.words.length, quality:hits/q.words.length }) }
  return <>
    <h1 className="ar-prompt">{q.prompt}</h1>
    <p className="ar-build">{q.prefix && <span className="ar-build-prefix">{q.prefix} </span>}
      {q.words.map((_,i)=> i<shown.length
        ? <button key={i} type="button" disabled={locked} className={`ar-chip placed ${reveal?(ok(i)?'right':'wrong'):''}`} onClick={()=>setSeq(s=>s.slice(0,i))}>{q.bank[shown[i]]}</button>
        : <span key={i} className={`ar-slot ${i===shown.length&&!locked?'next':''}`}>{reveal ? q.words[i] : ''}</span>)}
    </p>
    {reveal && shown.some((_,i)=>!ok(i)) && <p className="ar-build-answer"><strong>Texto correcto:</strong> {q.prefix} {q.words.join(' ')}</p>}
    {!locked && <>
      <div className="ar-bank">{q.bank.map((w,i)=><button key={i} type="button" className="ar-chip" disabled={seq.includes(i)||full} onClick={()=>setSeq(s=>[...s,i])}>{w}</button>)}</div>
      <div className="ar-actions"><small className="ar-hint">Toca las palabras en orden. Toca una ya colocada para quitarla (y las que siguen).</small><button className="primary-button" disabled={!full} onClick={send}>Enviar <Check size={17}/></button></div>
    </>}
  </>;
}

/** Encuentra la palabra que fue cambiada. */
function SpotBoard({q,locked,reveal,answer,onSubmit}:BoardProps<'spot'>){
  const picked = answer?.picked;
  return <>
    <h1 className="ar-prompt">{q.prompt}</h1>
    <p className="ar-spot">{q.words.map((w,i)=>{
      const state = reveal ? (i===q.wrong?'wrong':picked===i?'missed':'') : picked===i?'picked':'';
      return <span key={i}><button type="button" disabled={locked} className={`ar-word ${state}`} onClick={()=>onSubmit({picked:i,correct:i===q.wrong,quality:i===q.wrong?1:0})}>{w}</button>{reveal&&i===q.wrong&&<em className="ar-original">{q.original}</em>} </span>})}
    </p>
    {!locked && <small className="ar-hint">Toca la palabra que no es la del texto.</small>}
  </>;
}

/** Ordena los fragmentos del versículo. */
function OrderBoard({q,locked,reveal,answer,onSubmit}:BoardProps<'order'>){
  const [seq,setSeq] = useState<number[]>([]);
  const shown = answer?.seq ?? seq;
  const full = seq.length===q.pieces.length;
  function send(){ const hits=seq.filter((p,i)=>p===i).length; onSubmit({ seq, correct:hits===q.pieces.length, quality:hits/q.pieces.length }) }
  return <>
    <h1 className="ar-prompt">{q.prompt}</h1>
    <ol className="ar-order">{q.pieces.map((_,i)=> i<shown.length
      ? <li key={i}><button type="button" disabled={locked} className={`ar-piece placed ${reveal?(shown[i]===i?'right':'wrong'):''}`} onClick={()=>setSeq(s=>s.slice(0,i))}>{q.pieces[shown[i]]}</button></li>
      : <li key={i}><span className="ar-piece empty">{reveal ? q.pieces[i] : ''}</span></li>)}
    </ol>
    {reveal && q.pieces.some((_,i)=>shown[i]!==i) && <p className="ar-build-answer"><strong>Orden correcto:</strong> {q.pieces.map((p,i)=><span key={i}>{i+1}. {p} </span>)}</p>}
    {!locked && <>
      <div className="ar-bank">{q.shuffled.map(p=><button key={p} type="button" className="ar-piece" disabled={seq.includes(p)} onClick={()=>setSeq(s=>[...s,p])}>{q.pieces[p]}</button>)}</div>
      <div className="ar-actions"><small className="ar-hint">Toca los fragmentos en orden.</small><button className="primary-button" disabled={!full} onClick={send}>Enviar <Check size={17}/></button></div>
    </>}
  </>;
}

function Rapid({q,locked,reveal,answer,onSubmit}:{q:Extract<Question,{kind:'rapid'}>;locked:boolean;reveal:boolean;answer:YourAnswer|null;onSubmit:(a:Omit<YourAnswer,'at'>)=>void}){
  const [i,setI] = useState(0);
  const [marks,setMarks] = useState<boolean[]>([]);
  const [flash,setFlash] = useState<null|{pick:number;ok:boolean}>(null);
  const [itemStart,setItemStart] = useState(Date.now());
  const [tick,setTick] = useState(Date.now());
  const doneRef = useRef(false);
  useEffect(()=>{ const t=setInterval(()=>setTick(Date.now()),100); return ()=>clearInterval(t) },[]);
  const item = q.items[Math.min(i,q.items.length-1)];
  const left = Math.max(0,q.itemTime-(tick-itemStart)/1000);
  function choose(pick:number|null){
    if(locked||flash||doneRef.current) return;
    const ok = pick===item.answer;
    const nextMarks=[...marks,ok];
    setMarks(nextMarks); setFlash({pick:pick??-1,ok});
    setTimeout(()=>{
      setFlash(null);
      if(nextMarks.length===q.items.length){ doneRef.current=true; const hits=nextMarks.filter(Boolean).length; onSubmit({ marks:nextMarks, correct:hits/q.items.length>=.75, quality:hits/q.items.length }) }
      else { setI(x=>x+1); setItemStart(Date.now()) }
    },420);
  }
  useEffect(()=>{ if(!locked && !flash && left<=0) choose(null) },[tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownMarks = answer?.marks ?? marks;
  return <>
    <h1 className="ar-prompt">{q.prompt}</h1>
    <div className="ar-rapid-steps">{q.items.map((_,n)=><span key={n} className={n<shownMarks.length?(shownMarks[n]?'ok':'bad'):n===i&&!locked?'now':''}/>)}</div>
    {locked ? <p className="ar-rapid-summary">{reveal||answer ? `${shownMarks.filter(Boolean).length} de ${q.items.length} aciertos` : ''}</p> : <>
      {item.prompt && <blockquote className="ar-quote big">{item.prompt}</blockquote>}
      <div className="ar-item-timer"><span style={{width:`${left/q.itemTime*100}%`}}/></div>
      <div className={`ar-rapid ${item.choices[0].length>20?'long':''}`}>{item.choices.map((c,n)=><button key={n} className={`ar-rapid-btn ${flash&&flash.pick===n?(flash.ok?'correct':'wrong'):''} ${flash&&!flash.ok&&n===item.answer?'correct':''}`} onClick={()=>choose(n)}>{c}</button>)}</div>
    </>}
  </>;
}

function Podium({players,format,onExit,onReplay}:{players:Player[];format:FormatId;onExit:()=>void;onReplay:()=>void}){
  const sorted = rank(players);
  const pos = sorted.findIndex(p=>p.you);
  const you = sorted[pos];
  const top = sorted.slice(0,3);
  const order = [top[1],top[0],top[2]].filter(Boolean);
  const out = format==='eliminacion' && you.lives<=0;
  return <section className="ar-final">
    <div className="eyebrow"><Trophy size={14}/> PARTIDA TERMINADA</div>
    <h1>{out?'Te quedaste sin vidas.':pos===0?'¡Ganaste la partida!':`Quedaste en el puesto ${pos+1}.`}</h1>
    <p>{you.score.toLocaleString('es')} puntos · {out?'Sigue practicando y vuelve a la arena.':'Los rivales son simulados en esta vista previa.'}</p>
    <div className="ar-podium">{order.map(p=>{ const place=sorted.indexOf(p)+1; return <div key={p.id} className={`ar-step place-${place} ${p.you?'is-you':''}`}>
      <span className="ar-avatar big" style={{background:p.color}}>{p.name[0]}</span><strong>{p.name}</strong><small>{p.score.toLocaleString('es')}</small>
      <div className="ar-step-block">{place===1?<Crown size={22}/>:place}</div></div>})}</div>
    <div className="result-actions"><button className="secondary-button" onClick={onExit}><ArrowLeft size={17}/> Volver a la arena</button><button className="primary-button" onClick={onReplay}><Play size={17}/> Jugar otra vez</button></div>
  </section>;
}
