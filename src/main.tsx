import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, BookOpen, Check, GripVertical, Headphones, Brain, Home, Radio, RotateCcw, Sparkles, Swords, Target, Trophy, X } from 'lucide-react';
import './styles.css';
import Trainer from './Trainer';
import Arena from './Arena';
import Memoria from './Memoria';
import Online from './Online';
import { chapters } from './scripture';

type ChoiceQuestion = { type: 'choice'; eyebrow: string; prompt: string; instruction: string; options: string[]; answer: number; reference: string; explanation: string };
type ArrangeQuestion = { type: 'arrange'; eyebrow: string; prompt: string; instruction: string; pieces: string[]; reference: string; explanation: string };
type Question = ChoiceQuestion | ArrangeQuestion;

const questions: Question[] = [
  { type:'choice', eyebrow:'OBSERVA EL VERSÍCULO', prompt:'¿Qué sucede en Mateo 13:8?', instruction:'Elige la opción que describe mejor el versículo.', options:['La semilla cae en buena tierra y produce fruto en distintas cantidades.','Las aves comen la semilla que cayó junto al camino.','Los espinos crecen y ahogan la semilla.'], answer:0, reference:'Mateo 13:8', explanation:'La buena tierra sí da fruto: a ciento, a sesenta y a treinta por uno.' },
  { type:'arrange', eyebrow:'RECONSTRUYE EL TEXTO', prompt:'Ordena Mateo 13:4', instruction:'Arrastra los fragmentos hasta reconstruir la idea del versículo.', pieces:['parte de la semilla cayó','junto al camino;','y vinieron las aves','y la comieron.'], reference:'Mateo 13:4', explanation:'El orden muestra primero dónde cae la semilla y después qué ocurre con ella.' },
  { type:'choice', eyebrow:'ENCUENTRA EL MEJOR RESUMEN', prompt:'¿Cuál resume mejor Mateo 13:5–6?', instruction:'Busca la opción que conserve la causa y el resultado.', options:['La semilla brotó pronto, pero el sol la secó porque no tenía raíz.','La semilla creció lentamente y produjo mucho fruto bajo el sol.','La semilla fue recogida antes de que pudiera brotar.'], answer:0, reference:'Mateo 13:5–6', explanation:'Brotó pronto por la poca profundidad de la tierra, pero se secó por no tener raíz.' },
  { type:'choice', eyebrow:'UBICA LA IDEA', prompt:'¿En qué versículo aparecen los espinos?', instruction:'Relaciona el detalle con su referencia exacta.', options:['Mateo 13:4','Mateo 13:7','Mateo 13:9'], answer:1, reference:'Mateo 13:7', explanation:'En el versículo 7 la semilla cae entre espinos, que crecen y la ahogan.' },
  { type:'arrange', eyebrow:'ARMA LA SECUENCIA', prompt:'Reconstruye la secuencia de Mateo 13:7', instruction:'Pon los sucesos en el mismo orden en que aparecen.', pieces:['y parte cayó','entre espinos;','y crecieron los espinos,','y la ahogaron.'], reference:'Mateo 13:7', explanation:'La secuencia va de la caída de la semilla al crecimiento de los espinos y su consecuencia.' },
  { type:'choice', eyebrow:'COMPARA LOS VERSÍCULOS', prompt:'¿Qué distingue a la semilla de Mateo 13:8?', instruction:'Compárala con las semillas de los versículos 4–7.', options:['Es la única que produce fruto.','Es la única que brota rápidamente.','Es la única que cae fuera del campo.'], answer:0, reference:'Mateo 13:4–8', explanation:'Las otras semillas son comidas, se secan o quedan ahogadas; la de buena tierra produce fruto.' },
  { type:'choice', eyebrow:'CIERRA LA IDEA', prompt:'¿Cómo termina esta parte de la parábola?', instruction:'Elige la frase que corresponde a Mateo 13:9.', options:['El que tiene oídos para oír, oiga.','El que tenga semilla, que la siembre.','El que vea buena tierra, que dé fruto.'], answer:0, reference:'Mateo 13:9', explanation:'Jesús termina con una invitación a escuchar atentamente y comprender.' },
];

const shuffled = <T,>(items: T[]) => {
  const result = [...items].sort(() => Math.random() - 0.5);
  if (result.length > 1 && result.every((item, index) => item === items[index])) result.push(result.shift()!);
  return result;
};

function App() {
  const [training, setTraining] = useState(false);
  const [selectedPassageId, setSelectedPassageId] = useState(chapters[0].id);
  const [screen, setScreen] = useState<'home'|'practice'|'result'|'arena'|'memoria'|'online'>(()=>new URLSearchParams(location.search).has('sala')?'online':'home');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number|null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const [draggedIndex, setDraggedIndex] = useState<number|null>(null);
  const [completed, setCompleted] = useState(false);
  const question = questions[questionIndex];
  const isCorrect = useMemo(() => question.type === 'choice' ? selected === question.answer : order.every((piece,index) => piece === question.pieces[index]), [question,selected,order]);

  function prepareQuestion(index:number){ const next=questions[index]; setSelected(null); setChecked(false); setOrder(next.type==='arrange'?shuffled(next.pieces):[]); setQuestionIndex(index) }
  function startSession(){ setTraining(true) }
  function checkAnswer(){ if(checked || (question.type==='choice'&&selected===null)) return; setChecked(true); if(isCorrect)setScore(v=>v+1) }
  function continueSession(){ if(questionIndex===questions.length-1){setCompleted(true);setScreen('result')}else prepareQuestion(questionIndex+1) }
  function movePiece(from:number,to:number){ if(checked||from===to)return; setOrder(items=>{const next=[...items];const [piece]=next.splice(from,1);next.splice(to,0,piece);return next}) }

  if(training) return <main><Trainer initialPassageId={selectedPassageId} onPassageChange={setSelectedPassageId} onHome={()=>setTraining(false)}/></main>;
  return <div className="app-shell">
    <aside className="sidebar"><button className="brand" onClick={()=>setScreen('home')} aria-label="Ir al inicio"><span className="brand-mark"><BookOpen size={20}/></span><span>biblaze<span className="brand-dot">.</span></span></button><nav className="nav" aria-label="Navegación principal"><button className={`nav-live ${screen==='online'?'active':''}`} onClick={()=>setScreen('online')}><Radio size={19}/> <span>En vivo</span></button><button className={screen==='home'?'active':''} onClick={()=>setScreen('home')}><Home size={19}/> Inicio</button><button onClick={startSession}><Target size={19}/> Practicar</button><button className={screen==='arena'?'active':''} onClick={()=>setScreen('arena')}><Swords size={19}/> Competir</button><button className={screen==='memoria'?'active':''} onClick={()=>setScreen('memoria')}><Brain size={19}/> Memoria</button></nav><div className="sidebar-bottom"><div className="streak-card"><span className="streak-icon">✦</span><strong>Tu meta de hoy</strong><p>Completa una sesión corta y conoce cada versículo un poco mejor.</p><div className="mini-progress"><span style={{width:completed?'100%':'0%'}}/></div><small>{completed?'1 de 1 sesión':'0 de 1 sesión'}</small></div><p className="side-footer">HECHO CON <span>♥</span> Y FE</p></div></aside>
    <main className={screen==='practice'?'main-content practice-main':'main-content'}><header className="topbar"><div className="breadcrumb">BIBLAZE <span>/</span> <strong>{screen==='practice'?'SESIÓN EN CURSO':screen==='result'?'RESULTADO':screen==='arena'?'COMPETIR':screen==='memoria'?'MEMORIA':screen==='online'?'EN VIVO':'INICIO'}</strong></div></header>
      {screen==='home'&&<LiveBanner onJoin={pin=>{history.replaceState(null,'',`?sala=${pin}`);setScreen('online')}} onHost={()=>setScreen('online')}/>}{screen==='home'&&<HomeScreen onStart={startSession} passageId={selectedPassageId} onSelectPassage={setSelectedPassageId}/>} {screen==='practice'&&<PracticeScreen question={question} index={questionIndex} selected={selected} order={order} checked={checked} correct={isCorrect} draggedIndex={draggedIndex} onSelect={setSelected} onCheck={checkAnswer} onContinue={continueSession} onExit={()=>setScreen('home')} onMove={movePiece} onDragStart={setDraggedIndex} onDragEnd={()=>setDraggedIndex(null)}/>} {screen==='arena'&&<Arena/>} {screen==='memoria'&&<Memoria/>} {screen==='online'&&<Online onBack={()=>setScreen('home')}/>} {screen==='result'&&<ResultScreen score={score} onRestart={startSession} onHome={()=>setScreen('home')}/>} </main>
  </div>
}

function LiveBanner({onJoin,onHost}:{onJoin:(pin:string)=>void;onHost:()=>void}){
  const [pin,setPin]=useState('');
  return <section className="live-banner">
    <div className="live-copy"><span className="live-dot"/><div><strong>Jugar en vivo</strong><p>Compite con tu grupo en tiempo real, cada quien desde su teléfono.</p></div></div>
    <form className="live-join" onSubmit={e=>{e.preventDefault();if(pin.length===6)onJoin(pin)}}>
      <input inputMode="numeric" autoComplete="off" placeholder="PIN de la sala" aria-label="PIN de la sala" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,'').slice(0,6))}/>
      <button className="primary-button" disabled={pin.length!==6}>Unirme <ArrowRight size={16}/></button>
    </form>
    <button className="live-host" onClick={onHost}>o crea una sala</button>
  </section>;
}

function HomeScreen({onStart,passageId,onSelectPassage}:{onStart:()=>void;passageId:string;onSelectPassage:(id:string)=>void}){
  const passage=chapters.find(item=>item.id===passageId)??chapters[0];
  const title=passage.id==='lucas'?'El buen samaritano':'Parábolas del reino';
  return <><section className="welcome"><div className="welcome-copy"><div className="eyebrow"><Sparkles size={14}/> TU PRÁCTICA DE HOY</div><h1>Un capítulo.<br/><span>Versículo por versículo.</span></h1><p>Practica con una sesión corta y guiada. Observa, ordena, compara y descubre qué dice cada versículo.</p></div><div className="verse-art" aria-hidden="true"><span className="orbit orbit-one"/><span className="orbit orbit-two"/><span className="art-star">✦</span><div className="open-book"><div className="book-page left-page"><i/><i/><i/></div><div className="book-page right-page"><i/><i/><i/></div><span className="book-ribbon"/></div></div></section><section className="session-section"><div className="section-heading"><div><span className="section-kicker">LISTO PARA COMENZAR</span><h2>Tu sesión de hoy</h2></div><span className="session-time">7 ejercicios · 5–7 min</span></div><article className="session-card"><div className="session-number" data-book={passage.book.toUpperCase()}>{passage.chapter}</div><div className="session-info"><span className="book-label">EVANGELIO DE {passage.book.toUpperCase()}</span><div className="passage-options" role="group" aria-label="Elige un pasaje para practicar">{chapters.map(item=><button key={item.id} type="button" className={`passage-option ${item.id===passage.id?'is-selected':''}`} aria-pressed={item.id===passage.id} onClick={()=>onSelectPassage(item.id)}>{item.book} {item.chapter}<small>{item.range}</small></button>)}</div><h3>{title}</h3><p>{passage.book} {passage.chapter}:{passage.range}</p><div className="session-tags"><span>Intermedio</span><span>Versículos específicos</span><span>Práctica interactiva</span></div></div><div className="session-summary"><div><span>EN ESTA SESIÓN</span><p>Ordenarás versículos, reconocerás detalles y elegirás el mejor resumen.</p></div><button className="primary-button" onClick={onStart}>Empezar sesión <ArrowRight size={18}/></button></div></article></section><section className="how-section"><div><span className="section-kicker">CÓMO APRENDERÁS</span><h2>No se trata solo de recordar la historia.</h2></div><div className="learning-points"><div><span>01</span><strong>Observa</strong><p>Qué dice cada versículo.</p></div><div><span>02</span><strong>Relaciona</strong><p>Ideas con referencias exactas.</p></div><div><span>03</span><strong>Reconstruye</strong><p>El texto y su secuencia.</p></div></div></section></>;
}

type PracticeProps={question:Question;index:number;selected:number|null;order:string[];checked:boolean;correct:boolean;draggedIndex:number|null;onSelect:(i:number)=>void;onCheck:()=>void;onContinue:()=>void;onExit:()=>void;onMove:(f:number,t:number)=>void;onDragStart:(i:number)=>void;onDragEnd:()=>void};
function PracticeScreen(p:PracticeProps){const {question,index,selected,order,checked,correct,draggedIndex,onSelect,onCheck,onContinue,onExit,onMove,onDragStart,onDragEnd}=p;const ready=question.type==='arrange'||selected!==null;function listen(){if(!('speechSynthesis' in window))return;window.speechSynthesis.cancel();const text=checked?`${question.reference}. ${question.explanation}`:`${question.reference}. ${question.prompt}`;const utterance=new SpeechSynthesisUtterance(text);utterance.lang='es-GT';window.speechSynthesis.speak(utterance)}return <section className="practice-screen"><div className="practice-bar"><button className="exit-button" onClick={onExit}><X size={18}/> Salir</button><div className="practice-progress"><span style={{width:`${((index+1)/questions.length)*100}%`}}/></div><strong>{index+1} / {questions.length}</strong></div><div className="question-card"><div className="question-meta"><span>{question.eyebrow}</span><span className="reference-pill"><BookOpen size={14}/>{question.reference}</span></div><h1>{question.prompt}</h1><p className="instruction">{question.instruction}</p>
  {question.type==='choice'?<div className="choice-list">{question.options.map((option,i)=>{const state=checked?(i===question.answer?'correct':selected===i?'incorrect':''):selected===i?'selected':'';return <button key={option} className={state} disabled={checked} onClick={()=>onSelect(i)}><span className="option-letter">{String.fromCharCode(65+i)}</span><span>{option}</span>{checked&&i===question.answer&&<Check size={20}/>} {checked&&selected===i&&i!==question.answer&&<X size={20}/>}</button>})}</div>:<div className="arrange-list">{order.map((piece,i)=><div key={piece} className={`arrange-piece ${draggedIndex===i?'dragging':''} ${checked?(piece===question.pieces[i]?'correct-piece':'wrong-piece'):''}`} draggable={!checked} onDragStart={()=>onDragStart(i)} onDragEnd={onDragEnd} onDragOver={e=>e.preventDefault()} onDrop={()=>draggedIndex!==null&&onMove(draggedIndex,i)}><GripVertical size={19}/><span className="piece-number">{i+1}</span><strong>{piece}</strong><div className="piece-controls"><button disabled={checked||i===0} onClick={()=>onMove(i,i-1)} aria-label="Mover arriba">↑</button><button disabled={checked||i===order.length-1} onClick={()=>onMove(i,i+1)} aria-label="Mover abajo">↓</button></div></div>)}</div>}
  {checked&&<div className={`feedback ${correct?'success':'try-again'}`}><div className="feedback-icon">{correct?<Check size={22}/>:<BookOpen size={21}/>}</div><div><strong>{correct?'¡Muy bien! Lo observaste con atención.':'Casi. Mira cómo se conecta la idea.'}</strong><p>{question.explanation}</p></div></div>}<div className="question-footer"><button className="listen-button" onClick={listen}><Headphones size={17}/> Escuchar referencia</button>{checked?<button className="primary-button" onClick={onContinue}>{index===questions.length-1?'Ver resultado':'Continuar'} <ArrowRight size={18}/></button>:<button className="primary-button" disabled={!ready} onClick={onCheck}>Comprobar <Check size={18}/></button>}</div></div></section>}

function ResultScreen({score,onRestart,onHome}:{score:number;onRestart:()=>void;onHome:()=>void}){const percentage=Math.round(score/questions.length*100);return <section className="result-screen"><div className="result-card"><div className="result-badge"><Trophy size={38}/><span>✦</span></div><div className="eyebrow"><Sparkles size={14}/> SESIÓN COMPLETADA</div><h1>Hoy conoces mejor<br/>Mateo 13:1–9.</h1><p>Terminaste los siete ejercicios de la parábola del sembrador.</p><div className="score-row"><div><strong>{score}/{questions.length}</strong><span>respuestas correctas</span></div><div><strong>{percentage}%</strong><span>dominio de la sesión</span></div></div><div className="result-actions"><button className="secondary-button" onClick={onHome}><ArrowLeft size={17}/> Volver al inicio</button><button className="primary-button" onClick={onRestart}><RotateCcw size={17}/> Practicar de nuevo</button></div></div></section>}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
