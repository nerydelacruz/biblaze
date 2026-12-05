import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Crown, Flag, Flame, Heart, LogIn, Play, Plus, RotateCcw, SkipForward, Trophy, Users, WifiOff, X } from 'lucide-react';
import { award, Board, build, formats, games, mix, mixPool, multiplier, PENALTY, QuestionBody, rank, type FormatId, type GameId, type Player, type Question, type YourAnswer } from './Arena';
import { record } from './stats';
import { adventures, fmtTime, GameShell, Ghosts, LiveView, makeEngine, type AdventureId } from './juegos';
import { formatPin, joinRoom, myId, newPin, realtimeReady } from './realtime';

/* ------------------------------------------------------------------ */
/*  Salas en línea: el anfitrión lleva el reloj, envía las preguntas   */
/*  y calcula los puntos; los jugadores solo mandan sus respuestas.    */
/* ------------------------------------------------------------------ */

type RoomPhase = 'lobby'|'intro'|'question'|'result'|'play'|'final';
type Modo = 'preguntas'|AdventureId;
type PoseMsg = { id:string; sid:string; s:number[]; q:boolean };
type ProgressMsg = { id:string; p:number; done:boolean; time?:number };
type NetPlayer = { id:string; name:string; color:string; score:number; streak:number; lives:number; last:number|null; ok?:boolean; answered:boolean; online:boolean; progress?:number; done?:boolean; time?:number };
type Room = { sid:string; seq:number; phase:RoomPhase; format:FormatId; plan:GameId[]; index:number; question:Question|null; players:NetPlayer[]; prevRank:Record<string,number>; hostId:string; hostName:string; hostPlays:boolean; modo:Modo; seed:number; closed?:boolean };
type AnswerMsg = { id:string; index:number; at:number; correct:boolean; quality:number };
type Setup = { modo:Modo; format:FormatId; game:GameId|'mix'; count:number; hostPlays:boolean };

const palette = ['#8a69e0','#e0896a','#4f9bd9','#58b38a','#d5ad40','#d96a9a','#4fb3b3','#9a7b5c','#6c7ae0','#c0784a'];
const MAX_PLAYERS = 20;
const INTRO_MS = 2500;
const GRACE_S = 2;          // margen para la latencia antes de cerrar la pregunta
const NAME_KEY = 'biblaze.online.name';

const alive = (r:Room, p:NetPlayer) => r.format!=='eliminacion' || p.lives>0;
const asPlayers = (ps:NetPlayer[], me:string):Player[] => ps.map(p=>({...p, acc:1, you:p.id===me}));
const minPlayers = (f:FormatId) => f==='sala' ? 1 : 2;
function newPlayer(id:string, name:string, taken:NetPlayer[]):NetPlayer {
  const color = palette.find(c=>!taken.some(p=>p.color===c)) ?? palette[taken.length%palette.length];
  return { id, name, color, score:0, streak:0, lives:3, last:null, answered:false, online:true };
}
function makePlan(s:Setup):GameId[] {
  if(s.game!=='mix') return Array(s.count).fill(s.game);
  const out:GameId[] = [];
  while(out.length<s.count) out.push(...mix(mixPool));
  return out.slice(0,s.count);
}
const cleanName = (s:string) => s.replace(/\s+/g,' ').trim().slice(0,18);

/* ------------------------------ Entrada ----------------------------- */

export default function Online({onBack}:{onBack:()=>void}){
  const [entry,setEntry] = useState<null|{role:'host';pin:string;name:string;setup:Setup}|{role:'player';pin:string;name:string}>(null);
  const [key,setKey] = useState(0);
  if(!realtimeReady) return <section className="ol-wrap"><button className="exit-button" onClick={onBack}><ArrowLeft size={17}/> Volver</button>
    <div className="ol-notice"><WifiOff size={26}/><h2>Falta configurar el tiempo real</h2><p>Define <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> en un archivo <code>.env</code> (ver <code>.env.example</code>) y reinicia el servidor de desarrollo.</p></div></section>;
  const leave = () => { setEntry(null); history.replaceState(null,'',location.pathname) };
  if(entry?.role==='host') return <HostRoom key={key} pin={entry.pin} name={entry.name} setup={entry.setup} onExit={leave}/>;
  if(entry?.role==='player') return <PlayerRoom key={key} pin={entry.pin} name={entry.name} onExit={leave} onRetry={()=>setKey(k=>k+1)}/>;
  return <Entry onBack={onBack} onHost={(name,setup)=>setEntry({role:'host',pin:newPin(),name,setup})} onJoin={(pin,name)=>setEntry({role:'player',pin,name})}/>;
}

function Entry({onBack,onHost,onJoin}:{onBack:()=>void;onHost:(name:string,s:Setup)=>void;onJoin:(pin:string,name:string)=>void}){
  const [name,setName] = useState(()=>localStorage.getItem(NAME_KEY) ?? '');
  const [pin,setPin] = useState(()=>(new URLSearchParams(location.search).get('sala') ?? '').replace(/\D/g,'').slice(0,6));
  const [setup,setSetup] = useState<Setup>({ modo:'preguntas', format:'sala', game:'mix', count:10, hostPlays:false });
  const n = cleanName(name);
  const keep = () => localStorage.setItem(NAME_KEY, n);
  return <section className="ol-wrap">
    <button className="exit-button" onClick={onBack}><ArrowLeft size={17}/> Volver a la arena</button>
    <div className="ar-hero"><div>
      <div className="eyebrow"><Users size={14}/> EN LÍNEA · TIEMPO REAL</div>
      <h1>Compite con tu grupo<span>.</span></h1>
      <p>Una persona crea la sala y la proyecta; los demás entran desde su teléfono con el PIN. Todos ven la misma pregunta al mismo tiempo.</p>
    </div></div>

    <label className="ol-field ol-name"><span>Tu apodo</span><input value={name} maxLength={18} placeholder="Ej. Rut" onChange={e=>setName(e.target.value)}/></label>

    <div className="ol-grid">
      <form className="ol-card" onSubmit={e=>{e.preventDefault(); if(n && pin.length===6){keep(); onJoin(pin,n)}}}>
        <span className="section-kicker">UNIRSE</span><h2>Tengo un PIN</h2>
        <input className="ol-pin-input" inputMode="numeric" autoComplete="off" value={pin} placeholder="000000" aria-label="PIN de la sala" onChange={e=>setPin(e.target.value.replace(/\D/g,'').slice(0,6))}/>
        <button className="primary-button" disabled={!n || pin.length!==6}><LogIn size={17}/> Entrar a la sala</button>
        {!n && <small className="ol-hint">Escribe tu apodo para entrar.</small>}
      </form>

      <form className="ol-card" onSubmit={e=>{e.preventDefault(); if(n){keep(); onHost(n,setup)}}}>
        <span className="section-kicker">CREAR SALA</span><h2>Soy el anfitrión</h2>
        <div className="ol-field"><span>Modo de juego</span><div className="ol-seg" role="radiogroup" aria-label="Modo de juego">
          <button type="button" role="radio" aria-checked={setup.modo==='preguntas'} className={setup.modo==='preguntas'?'is-on':''} onClick={()=>setSetup(s=>({...s,modo:'preguntas'}))}>Preguntas</button>
          {adventures.map(a=><button type="button" key={a.id} role="radio" aria-checked={setup.modo===a.id} className={setup.modo===a.id?'is-on':''} onClick={()=>setSetup(s=>({...s,modo:a.id,format:'sala'}))}>{a.name}</button>)}
        </div>{setup.modo!=='preguntas' && <small className="ol-hint">{adventures.find(a=>a.id===setup.modo)!.desc} {adventures.find(a=>a.id===setup.modo)!.rule}</small>}</div>
        {setup.modo==='preguntas' && <><div className="ol-seg" role="radiogroup" aria-label="Formato">{formats.map(f=><button type="button" key={f.id} role="radio" aria-checked={setup.format===f.id} className={setup.format===f.id?'is-on':''} onClick={()=>setSetup(s=>({...s,format:f.id}))}><f.icon size={15}/> {f.name}</button>)}</div>
        <label className="ol-field"><span>Juegos</span><select value={setup.game} onChange={e=>setSetup(s=>({...s,game:e.target.value as Setup['game']}))}><option value="mix">Ronda mixta (versículo por versículo)</option>{games.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
        <div className="ol-field"><span>Preguntas</span><div className="ol-seg">{[5,10,15].map(c=><button type="button" key={c} className={setup.count===c?'is-on':''} onClick={()=>setSetup(s=>({...s,count:c}))}>{c}</button>)}</div></div></>}
        <label className="ol-check"><input type="checkbox" checked={setup.hostPlays} onChange={e=>setSetup(s=>({...s,hostPlays:e.target.checked}))}/> Yo también juego desde este dispositivo</label>
        <button className="primary-button" disabled={!n}><Plus size={17}/> Crear sala</button>
      </form>
    </div>
  </section>;
}

/* ----------------------------- Anfitrión ---------------------------- */

function HostRoom({pin,name,setup,onExit}:{pin:string;name:string;setup:Setup;onExit:()=>void}){
  const me = useMemo(myId,[]);
  const [room,setRoom] = useState<Room>(()=>({ sid:crypto.randomUUID(), seq:0, phase:'lobby', format:setup.format, plan:makePlan(setup), index:0, question:null,
    players: setup.hostPlays ? [newPlayer(me,name,[])] : [], prevRank:{}, hostId:me, hostName:name, hostPlays:setup.hostPlays, modo:setup.modo, seed:0 }));
  const dirty = useRef(false);
  const roomRef = useRef(room);
  const net = useRef<ReturnType<typeof joinRoom>|null>(null);
  const answers = useRef<Record<string,AnswerMsg>>({});
  const qStart = useRef(0);
  const introTimer = useRef<number|undefined>(undefined);
  const [connected,setConnected] = useState(false);
  const ghosts = useMemo(()=>new Ghosts(),[]);

  function commit(next:Room){ const r={...next, seq:roomRef.current.seq+1}; roomRef.current=r; setRoom(r); net.current?.send('state', r) }
  const update = (fn:(r:Room)=>Room) => commit(fn(roomRef.current));

  function receiveAnswer(a:AnswerMsg){
    const r = roomRef.current;
    if(r.phase!=='question' || a.index!==r.index || answers.current[a.id]) return;
    const p = r.players.find(x=>x.id===a.id);
    if(!p || !alive(r,p)) return;
    const limit = r.question!.limit;
    answers.current[a.id] = { ...a, at:Math.max(0,Math.min(limit,Number(a.at)||limit)), quality:Math.max(0,Math.min(1,Number(a.quality)||0)), correct:!!a.correct };
    update(r=>({...r, players:r.players.map(x=>x.id===a.id?{...x,answered:true}:x)}));
  }

  function goIntro(i:number){
    answers.current = {};
    update(r=>({...r, phase:'intro', index:i, question:build(r.plan[i]), players:r.players.map(p=>({...p,answered:false,last:null,ok:undefined}))}));
    clearTimeout(introTimer.current);
    introTimer.current = window.setTimeout(()=>{ qStart.current=Date.now(); update(r=>({...r,phase:'question'})) }, INTRO_MS);
  }

  function closeQuestion(){
    const r = roomRef.current;
    if(r.phase!=='question') return;
    const q = r.question!;
    const prevRank = Object.fromEntries(rank(asPlayers(r.players,me)).map((p,i)=>[p.id,i]));
    const players = r.players.map(p=>{
      if(!alive(r,p)) return {...p,last:null,ok:undefined};
      const a = answers.current[p.id];
      const quality = a?.quality ?? 0, correct = a?.correct ?? false, at = a?.at ?? q.limit;
      const streak = correct ? p.streak+1 : 0;
      const gained = quality>0 ? award(quality,at,q.limit,streak) : -Math.min(PENALTY,p.score);
      return {...p, score:p.score+gained, streak, last:gained, ok:correct, lives:correct?p.lives:p.lives-1};
    });
    commit({...r, phase:'result', players, prevRank});
  }

  function next(){
    const r = roomRef.current;
    const left = r.players.filter(p=>alive(r,p)).length;
    const over = r.index>=r.plan.length-1 || (r.format==='eliminacion' && left<=(r.players.length>1?1:0));
    if(over) update(r=>({...r,phase:'final'})); else goIntro(r.index+1);
  }

  /* ----- Carreras (juegos de aventura) ----- */
  function startRace(){
    update(r=>({...r, sid:crypto.randomUUID(), phase:'play', seed:Math.floor(Math.random()*2**31), players:r.players.map(p=>({...p,progress:0,done:false,time:undefined,score:0}))}));
  }
  function receiveProgress(m:ProgressMsg){
    const r = roomRef.current;
    if(r.phase!=='play') return;
    const p = r.players.find(x=>x.id===m.id);
    if(!p || p.done) return;
    const prog = Math.max(p.progress??0, Math.max(0,Math.min(1,Number(m.p)||0)));
    const time = m.done ? Math.max(1,Number(m.time)||0) : undefined;
    const np:NetPlayer = {...p, progress:m.done?1:prog, done:!!m.done, time, score: m.done ? 1_000_000-Math.round(time!*100) : Math.round(prog*1000)};
    const next = {...r, players:r.players.map(x=>x.id===m.id?np:x)};
    if(m.done){
      commit(next);
      if(next.players.filter(x=>x.online).every(x=>x.done)) update(r=>({...r,phase:'final'}));
    } else { roomRef.current=next; setRoom(next); dirty.current=true }
  }
  const endRace = () => update(r=>({...r,phase:'final'}));

  function rematch(){
    clearTimeout(introTimer.current);
    update(r=>({...r, sid:crypto.randomUUID(), phase:'lobby', index:0, question:null, prevRank:{}, plan:makePlan(setup),
      players:r.players.filter(p=>p.online).map(p=>({...p,score:0,streak:0,lives:3,last:null,ok:undefined,answered:false,progress:0,done:false,time:undefined}))}));
  }

  function close(){ net.current?.send('state',{...roomRef.current,closed:true}); onExit() }

  useEffect(()=>{
    const n = joinRoom(pin,{id:me,name,role:'host'},{
      onEvent:(e,p)=>{
        if(e==='pos'){ const m=p as PoseMsg; if(m.sid===roomRef.current.sid && m.id!==me) ghosts.set(m.id,m.s,!!m.q); return }
        if(e==='hello') n.send('state',roomRef.current); if(e==='answer') receiveAnswer(p as AnswerMsg); if(e==='progress') receiveProgress(p as ProgressMsg) },
      onPresence:people=>update(r=>{
        const online = new Set(people.map(p=>p.id));
        let players = r.players.map(p=>({...p, online:p.id===me || online.has(p.id)}));
        if(r.phase==='lobby'){
          players = players.filter(p=>p.online);
          const cap = r.format==='duelo' ? 2 : MAX_PLAYERS;
          for(const person of people) if(person.role==='player' && !players.some(p=>p.id===person.id) && players.length<cap) players.push(newPlayer(person.id, cleanName(String(person.name)) || 'Jugador', players));
        }
        return {...r, players};
      }),
      // Al conectar (o reconectar tras un corte) reenvía el estado: lo enviado durante el corte se perdió
      onStatus:ok=>{ setConnected(ok); if(ok) n.send('state',roomRef.current) },
    });
    net.current = n;
    // Reenvío periódico: quien perdió un mensaje se pone al día en pocos segundos
    const resync = window.setInterval(()=>n.send('state',roomRef.current),3000);
    // Avance de la carrera: se agrupa y se envía como mucho cada 1.5 s
    const flush = window.setInterval(()=>{ if(dirty.current){ dirty.current=false; commit(roomRef.current) } },1500);
    const bye = () => n.send('state',{...roomRef.current,closed:true});
    window.addEventListener('beforeunload', bye);
    // El reloj de la sala: cierra la pregunta cuando todos respondieron o se acabó el tiempo
    const tick = window.setInterval(()=>{
      const r = roomRef.current;
      if(r.phase!=='question') return;
      const pending = r.players.filter(p=>alive(r,p) && p.online && !p.answered).length;
      if(pending===0 || (Date.now()-qStart.current)/1000 > r.question!.limit+GRACE_S) closeQuestion();
    },250);
    return ()=>{ window.removeEventListener('beforeunload', bye); clearInterval(tick); clearInterval(resync); clearInterval(flush); clearTimeout(introTimer.current); n.leave(); net.current=null };
  },[]); // eslint-disable-line react-hooks/exhaustive-deps

  const canStart = room.players.length>=minPlayers(room.format) && (room.format!=='duelo' || room.players.length===2);
  return <RoomView room={room} me={me} pin={pin} isHost connected={connected} ghosts={ghosts}
    onPose={(s,q)=>net.current?.send('pos',{id:me,sid:roomRef.current.sid,s,q} satisfies PoseMsg)}
    onAnswer={a=>receiveAnswer(a)} onProgress={receiveProgress} onEnd={endRace} onStart={canStart?()=>(room.modo==='preguntas'?goIntro(0):startRace()):undefined} onSkip={closeQuestion} onNext={next} onRematch={rematch} onExit={close}/>;
}

/* ------------------------------ Jugador ----------------------------- */

function PlayerRoom({pin,name,onExit,onRetry}:{pin:string;name:string;onExit:()=>void;onRetry:()=>void}){
  const me = useMemo(myId,[]);
  const [room,setRoom] = useState<Room|null>(null);
  const [hostHere,setHostHere] = useState(true);
  const [missing,setMissing] = useState(false);
  const hostSeen = useRef(false);
  const net = useRef<ReturnType<typeof joinRoom>|null>(null);
  const last = useRef({sid:'',seq:-1});
  const ghosts = useMemo(()=>new Ghosts(),[]);

  useEffect(()=>{
    const n = joinRoom(pin,{id:me,name,role:'player'},{
      onEvent:(e,p)=>{
        if(e==='pos'){ const m=p as PoseMsg; if(m.sid===last.current.sid && m.id!==me) ghosts.set(m.id,m.s,!!m.q); return }
        if(e!=='state') return;
        const r = p as Room;
        if(r.sid===last.current.sid && r.seq<=last.current.seq && !r.closed) return;
        last.current = {sid:r.sid, seq:r.seq};
        setRoom(r);
      },
      onPresence:people=>{ const here=people.some(p=>p.role==='host'); if(here) hostSeen.current=true; setHostHere(here) },
      onStatus:ok=>{ if(ok) n.send('hello',{id:me}) },
    });
    net.current = n;
    // Pide el estado hasta recibirlo: un mensaje perdido ya no deja al jugador fuera
    const ask = window.setInterval(()=>{ if(!last.current.sid) n.send('hello',{id:me}) },2000);
    // Solo dice "no encontrada" si en 12 s nunca vio al anfitrión; aun así sigue intentando
    const t = window.setTimeout(()=>{ if(!last.current.sid && !hostSeen.current) setMissing(true) },12000);
    // Al volver a la app (pantalla bloqueada, otra pestaña) pide ponerse al día
    const wake = () => { if(document.visibilityState==='visible') n.send('hello',{id:me}) };
    document.addEventListener('visibilitychange', wake);
    return ()=>{ clearTimeout(t); clearInterval(ask); document.removeEventListener('visibilitychange', wake); n.leave(); net.current=null };
  },[]); // eslint-disable-line react-hooks/exhaustive-deps

  if(room?.closed) return <Notice icon={<X size={26}/>} title="El anfitrión cerró la sala" text="Gracias por jugar. Puedes entrar a otra sala con un PIN nuevo." onExit={onExit}/>;
  if(!room) return missing
    ? <Notice icon={<WifiOff size={26}/>} title={`No encontramos la sala ${formatPin(pin)}`} text="Revisa el PIN o pide al anfitrión que confirme que la sala sigue abierta. Seguimos intentando conectar…" onExit={onExit} onRetry={onRetry}/>
    : <Notice icon={<span className="ar-dots"><i/><i/><i/></span>} title="Conectando a la sala…" text={`PIN ${formatPin(pin)}`} onExit={onExit}/>;
  return <RoomView room={room} me={me} pin={pin} isHost={false} connected={hostHere} ghosts={ghosts}
    onPose={(s,q)=>net.current?.send('pos',{id:me,sid:room.sid,s,q} satisfies PoseMsg)}
    onAnswer={a=>net.current?.send('answer',a)} onProgress={m=>net.current?.send('progress',m)} onExit={onExit}/>;
}

function Notice({icon,title,text,onExit,onRetry}:{icon:ReactNode;title:string;text:string;onExit:()=>void;onRetry?:()=>void}){
  return <section className="ol-wrap"><div className="ol-notice">{icon}<h2>{title}</h2><p>{text}</p>
    <div className="result-actions"><button className="secondary-button" onClick={onExit}><ArrowLeft size={17}/> Salir</button>{onRetry && <button className="primary-button" onClick={onRetry}><RotateCcw size={17}/> Reintentar</button>}</div>
  </div></section>;
}

/* ------------------------------- Vista ------------------------------ */

type ViewProps = { room:Room; me:string; pin:string; isHost:boolean; connected:boolean; ghosts:Ghosts; onPose:(s:number[],q:boolean)=>void; onAnswer:(a:AnswerMsg)=>void; onProgress:(m:ProgressMsg)=>void; onEnd?:()=>void; onExit:()=>void;
  onStart?:()=>void; onSkip?:()=>void; onNext?:()=>void; onRematch?:()=>void };

function RoomView({room,me,pin,isHost,connected,ghosts,onPose,onAnswer,onProgress,onEnd,onExit,onStart,onSkip,onNext,onRematch}:ViewProps){
  const players = asPlayers(room.players,me);
  const mine = room.players.find(p=>p.id===me);
  const canPlay = !!mine && alive(room,mine);
  const [own,setOwn] = useState<{sid:string;index:number;a:YourAnswer}|null>(null);
  const [localStart,setLocalStart] = useState(Date.now());
  const [now,setNow] = useState(Date.now());
  const q = room.question;
  const answer = own && own.sid===room.sid && own.index===room.index ? own.a : null;
  const elapsed = Math.max(0,(now-localStart)/1000);

  useEffect(()=>{ const t=setInterval(()=>setNow(Date.now()),100); return ()=>clearInterval(t) },[]);
  // Carrera nueva: se olvidan las posiciones de la anterior
  useEffect(()=>{ ghosts.clear() },[room.sid,ghosts]);
  // El reloj de cada jugador arranca cuando le llega la pregunta: la latencia no le resta tiempo
  useEffect(()=>{ if(room.phase==='question'){ setLocalStart(Date.now()); setNow(Date.now()) } },[room.phase,room.index,room.sid]);

  function submit(a:Omit<YourAnswer,'at'>, timeout=false){
    if(!q || room.phase!=='question' || answer || !canPlay || mine?.answered) return;
    const at = timeout ? q.limit : Math.min(q.limit,(Date.now()-localStart)/1000);
    const full:YourAnswer = {...a, at, timeout};
    setOwn({sid:room.sid,index:room.index,a:full});
    record({ game:q.game, ref:q.ref, correct:full.correct, quality:full.quality, seconds:at }, { modo:'vivo', sala:pin, apodo:mine?.name });
    onAnswer({id:me,index:room.index,at,correct:full.correct,quality:full.quality});
  }
  useEffect(()=>{ if(q && room.phase==='question' && elapsed>=q.limit) submit({correct:false,quality:0},true) },[now]); // eslint-disable-line react-hooks/exhaustive-deps

  const bar = <div className="ar-matchbar">
    <button className="exit-button" onClick={()=>{ if(!isHost || room.phase==='lobby' || room.phase==='final' || confirm('¿Cerrar la sala para todos?')) onExit() }}><ArrowLeft size={17}/> {isHost?'Cerrar sala':'Salir'}</button>
    <span className="ar-pin">SALA <strong>{formatPin(pin)}</strong></span>
    {room.phase!=='lobby' && room.phase!=='final' && room.phase!=='play' && <span className="ar-count">{room.index+1} / {room.plan.length}</span>}
    {mine && room.phase!=='lobby' && <span className="ar-you-score"><Trophy size={15}/> {mine.score.toLocaleString('es')}</span>}
    {mine && room.format==='eliminacion' && room.phase!=='lobby' && <span className="ar-lives" aria-label={`${mine.lives} vidas`}>{[0,1,2].map(i=><Heart key={i} size={16} className={i<mine.lives?'on':''}/>)}</span>}
    {mine && mine.streak>=2 && <span className="ar-streak"><Flame size={15}/> {mine.streak} {multiplier(mine.streak+1)>1 && <em>×{multiplier(mine.streak+1)}</em>}</span>}
    {!connected && <span className="ol-offline"><WifiOff size={14}/> {isHost?'Sin conexión':'Anfitrión desconectado'}</span>}
  </div>;

  if(room.phase==='lobby') return <section className="ar-match">{bar}<Lobby room={room} me={me} pin={pin} isHost={isHost} onStart={onStart}/></section>;
  if(room.phase==='final') return <section className="ar-match">{bar}<OnlinePodium players={players} format={room.format} modo={room.modo} isHost={isHost} onExit={onExit} onRematch={onRematch}/></section>;
  if(room.phase==='play'){
    const adv = adventures.find(a=>a.id===room.modo)!;
    const rivals = room.players.map(p=>({ id:p.id, name:p.name, color:p.color, progress:p.progress??0, done:!!p.done, time:p.time, you:p.id===me }));
    const hostBar = isHost && <div className="ol-race-host"><span>Carrera en curso · {room.players.filter(p=>p.done).length} de {room.players.length} llegaron</span><button className="secondary-button" onClick={onEnd}><Flag size={15}/> Terminar carrera</button></div>;
    if(mine) return <>{hostBar}<GameShell key={room.sid} title={adv.name} modo={room.modo} sala={pin} apodo={mine.name} rivals={rivals} ghosts={ghosts} onPose={onPose}
      make={()=>makeEngine(room.modo as AdventureId, room.seed)}
      onProgress={(p)=>onProgress({id:me,p,done:false})} onFinish={r=>onProgress({id:me,p:1,done:true,time:r.seconds})}
      onExit={()=>{ if(!isHost || confirm('¿Cerrar la sala para todos?')) onExit() }}/></>;
    return <section className="ar-match">{bar}{hostBar}<div className="ol-race ol-race-live">
      <LiveView key={room.sid} make={()=>makeEngine(room.modo as AdventureId, room.seed)} ghosts={ghosts} rivals={rivals}/>
      <div className="ol-race-board"><h1>{adv.name}</h1><p>{adv.desc}</p>
      {[...rivals].sort((a,b)=>(+b.done)-(+a.done) || (a.done&&b.done ? (a.time??0)-(b.time??0) : b.progress-a.progress)).map((r,i)=><div key={r.id} className="ol-race-row">
        <span className="gm-pos">{i+1}</span><span className="ar-avatar" style={{background:r.color}}>{r.name[0]?.toUpperCase()}</span><strong>{r.name}</strong>
        <div className="gm-track big"><span style={{width:`${Math.round(r.progress*100)}%`,background:r.color}}/></div>
        <b>{r.done ? fmtTime(r.time??0) : `${Math.round(r.progress*100)}%`}</b></div>)}
    </div></div></section>;
  }
  if(!q) return null;

  const game = games.find(g=>g.id===q.game)!;
  const reveal = room.phase==='result';
  const timeLeft = Math.max(0,q.limit-elapsed);
  const locked = room.phase!=='question' || (canPlay ? !!answer || !!mine?.answered : false);
  const answeredCount = room.players.filter(p=>alive(room,p) && p.answered).length;
  const aliveCount = room.players.filter(p=>alive(room,p)).length;

  return <section className="ar-match">{bar}
    {room.phase==='intro' ? <div className="ar-intro" key={room.index}>
      <span className="ar-intro-icon"><game.icon size={30}/></span>
      <span className="eyebrow">PREGUNTA {room.index+1} · {game.tag.toUpperCase()}</span>
      <h1>{game.name}</h1><p>{game.desc}</p>
      {mine && !canPlay && <p className="ol-hint">Te quedaste sin vidas: sigue la partida como espectador.</p>}
      <div className="ar-intro-bar"><span/></div>
    </div> :
    <div className={`ar-stage ${room.format==='duelo'?'is-duel':''}`}>
      <div className="ar-question" key={`${room.sid}-${room.index}`}>
        <div className="ar-timer"><span style={{width:`${(room.phase==='question'?timeLeft/q.limit:(answer?Math.max(0,1-answer.at/q.limit):0))*100}%`}} className={timeLeft<q.limit*.25&&room.phase==='question'?'low':''}/></div>
        <div className="ar-qmeta"><span><game.icon size={14}/> {game.name.toUpperCase()}</span><span className="ar-seconds">{room.phase==='question'?Math.ceil(timeLeft):'—'} s</span></div>
        <QuestionBody q={q} elapsed={elapsed} locked={locked} reveal={reveal} answer={answer} onSubmit={a=>submit(a)}/>
        {room.phase==='question' && (answer || mine?.answered) && <div className="ar-wait"><span className="ar-dots"><i/><i/><i/></span> Esperando a los demás jugadores… ({answeredCount}/{aliveCount})</div>}
        {room.phase==='question' && isHost && !canPlay && <div className="ar-wait">{answeredCount} de {aliveCount} respondieron <button className="secondary-button ol-skip" onClick={onSkip}><SkipForward size={15}/> Cerrar pregunta</button></div>}
        {reveal && <Feedback q={q} answer={answer} player={mine} isHost={isHost} last={room.index===room.plan.length-1} onNext={onNext}/>}
      </div>
      <Board players={players} format={room.format} phase={room.phase==='result'?'result':'question'} isDone={p=>!!room.players.find(x=>x.id===p.id)?.answered} prevRank={room.prevRank}/>
    </div>}
  </section>;
}

function Feedback({q,answer,player,isHost,last,onNext}:{q:Question;answer:YourAnswer|null;player?:NetPlayer;isHost:boolean;last:boolean;onNext?:()=>void}){
  const played = !!player && player.last!==null;
  const ok = played && !!player!.ok;
  const partial = played && !ok && (player!.last ?? 0)>0;
  const gain = player?.last ?? 0;
  const title = !played ? 'Respuesta correcta' : ok ? '¡Correcto!' : partial ? 'Casi: acierto parcial' : answer?.timeout || !answer ? 'Se acabó el tiempo' : 'Incorrecto';
  return <div className={`ar-feedback ${!played||ok?'ok':partial?'partial':'bad'}`}>
    <div className="ar-feedback-icon">{!played||ok?<Check size={22}/>:<X size={22}/>}</div>
    <div><strong>{title}</strong><p>{q.explain}</p></div>
    {played && <span className={`ar-gain ${gain<0?'neg':gain===0?'zero':''}`}>{gain>0?`+${gain}`:gain<0?gain:'0 pts'}</span>}
    {isHost ? <button className="primary-button" onClick={onNext}>{last?'Ver podio':'Siguiente'} <ArrowRight size={17}/></button>
      : <span className="ol-hint">Esperando al anfitrión…</span>}
  </div>;
}

function Lobby({room,me,pin,isHost,onStart}:{room:Room;me:string;pin:string;isHost:boolean;onStart?:()=>void}){
  const [copied,setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}?sala=${pin}`;
  const format = formats.find(f=>f.id===room.format)!;
  const mixed = new Set(room.plan).size>1;
  const inRoom = room.players.some(p=>p.id===me);
  const need = minPlayers(room.format);
  return <div className="ol-lobby">
    <div className="ol-pin-card">
      <span className="section-kicker">ENTRA CON ESTE PIN</span>
      <strong className="ol-pin">{formatPin(pin)}</strong>
      {isHost && <button className="secondary-button" onClick={()=>{ navigator.clipboard?.writeText(link).then(()=>{setCopied(true); setTimeout(()=>setCopied(false),1800)}) }}>{copied?<Check size={15}/>:<Copy size={15}/>} {copied?'Enlace copiado':'Copiar enlace de invitación'}</button>}
      <p>{room.modo!=='preguntas' ? `Carrera · ${adventures.find(a=>a.id===room.modo)!.name}` : `${format.name} · ${room.plan.length} preguntas · ${mixed ? 'ronda mixta' : games.find(g=>g.id===room.plan[0])!.name}`}<br/>Anfitrión: {room.hostName}</p>
    </div>
    <div className="ol-players">
      <div className="ol-players-head"><span className="section-kicker">JUGADORES</span><b>{room.players.length}{room.format==='duelo'?' / 2':` / ${MAX_PLAYERS}`}</b></div>
      {room.players.length===0 ? <p className="ol-hint">Aún no hay nadie. Comparte el PIN para que entren.</p> :
      <ul>{room.players.map(p=><li key={p.id} className={p.id===me?'is-you':''}><span className="ar-avatar" style={{background:p.color}}>{p.name[0]?.toUpperCase()}</span>{p.name}{p.id===me&&<em> (tú)</em>}</li>)}</ul>}
      {isHost ? <button className="primary-button" disabled={!onStart} onClick={onStart}><Play size={17}/> {onStart ? 'Comenzar partida' : room.format==='duelo' ? 'El duelo necesita 2 jugadores' : `Se necesitan al menos ${need} jugadores`}</button>
        : inRoom ? <div className="ar-wait"><span className="ar-dots"><i/><i/><i/></span> Esperando a que el anfitrión comience…</div>
        : <p className="ol-hint">La sala está llena: verás la partida como espectador.</p>}
    </div>
  </div>;
}

function OnlinePodium({players,format,modo,isHost,onExit,onRematch}:{players:Player[];format:FormatId;modo:Modo;isHost:boolean;onExit:()=>void;onRematch?:()=>void}){
  const race = modo!=='preguntas';
  const label = (p:Player&{progress?:number;done?:boolean;time?:number}) => !race ? p.score.toLocaleString('es') : p.done ? fmtTime(p.time??0) : `${Math.round((p.progress??0)*100)}%`;
  const sorted = rank(players);
  const pos = sorted.findIndex(p=>p.you);
  const you = sorted[pos];
  const top = sorted.slice(0,3);
  const order = [top[1],top[0],top[2]].filter(Boolean);
  const jug = `${sorted.length} ${sorted.length===1?'jugador':'jugadores'}`;
  const out = !!you && format==='eliminacion' && you.lives<=0 && pos!==0;
  return <section className="ar-final">
    <div className="eyebrow"><Trophy size={14}/> PARTIDA TERMINADA</div>
    <h1>{!you ? `¡${sorted[0]?.name ?? 'Nadie'} ganó la partida!` : out ? 'Te quedaste sin vidas.' : pos===0 ? '¡Ganaste la partida!' : `Quedaste en el puesto ${pos+1}.`}</h1>
    <p>{you ? (race ? `${label(you)} · ${jug}` : `${you.score.toLocaleString('es')} puntos de ${jug}`) : `${jug} en la sala`}</p>
    <div className="ar-podium">{order.map(p=>{ const place=sorted.indexOf(p)+1; return <div key={p.id} className={`ar-step place-${place} ${p.you?'is-you':''}`}>
      <span className="ar-avatar big" style={{background:p.color}}>{p.name[0]?.toUpperCase()}</span><strong>{p.name}</strong><small>{label(p)}</small>
      <div className="ar-step-block">{place===1?<Crown size={22}/>:place}</div></div>})}</div>
    {sorted.length>3 && <ol className="ol-rest" start={4}>{sorted.slice(3).map(p=><li key={p.id} className={p.you?'is-you':''}><span>{p.name}</span><b>{label(p)}</b></li>)}</ol>}
    <div className="result-actions"><button className="secondary-button" onClick={onExit}><ArrowLeft size={17}/> {isHost?'Cerrar sala':'Salir'}</button>
      {isHost ? <button className="primary-button" onClick={onRematch}><RotateCcw size={17}/> Revancha con el mismo grupo</button> : <span className="ol-hint">El anfitrión puede iniciar una revancha.</span>}</div>
  </section>;
}
