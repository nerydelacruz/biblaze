import { useEffect, useMemo, useState } from 'react';
import { BarChart3, KeyRound, LogOut, RefreshCw, Trophy } from 'lucide-react';
import { chapters } from './scripture';
import { blocks } from './estructura';
import { games } from './Arena';
import { realtimeReady, supabase } from './realtime';

/* ------------------------------------------------------------------ */
/*  Panel del organizador: quién sabe más de cada cosa y quién está    */
/*  listo para Mateo o Lucas. Los datos solo se leen con la clave.     */
/* ------------------------------------------------------------------ */

type Row = { creado:string; dispositivo:string; apodo:string; modo:string; sala:string|null; juego:string; libro:string|null; capitulo:number|null; versiculo:number|null; correcto:boolean; calidad:number; segundos:number|null };
const KEY = 'biblaze.organizador.clave';
const BOOK_COLOR: Record<string,string> = { Mateo:'#7452c7', Lucas:'#d0743c' };
const versesIn = (book:string) => chapters.find(c=>c.verses[0]?.book===book)?.verses.length ?? 0;
const pct = (x:number) => `${Math.round(x*100)}%`;

const skills: { id:string; name:string; desc:string; games:string[] }[] = [
  { id:'texto', name:'Texto exacto', desc:'Termina, palabra cambiada, ordena', games:['termina','cambiada','ordena'] },
  { id:'ubicar', name:'Ubicar versículos', desc:'Cita, referencia, número, anterior y siguiente', games:['cita','cual','numero','anterior','vecino','reveal'] },
  { id:'contenido', name:'Contenido', desc:'Según el versículo, detalles, quién lo dijo', games:['segun','detalle','quien','interpreta'] },
  { id:'estructura', name:'Estructura', desc:'Secciones, orden de los sucesos, libro', games:['secciones','antes','libro'] },
];
const sectionOf = (r:Row) => r.libro && r.versiculo ? blocks[r.libro]?.find(b=>r.versiculo!>=b.from && r.versiculo!<=b.to) : undefined;
const modos: { id:string; name:string; test:(m:string)=>boolean }[] = [
  { id:'todo', name:'Todo', test:()=>true },
  { id:'vivo', name:'En vivo', test:m=>m==='vivo' },
  { id:'practica', name:'Práctica', test:m=>m==='practica' },
  { id:'juegos', name:'Juegos de aventura', test:m=>['campo','jerico','torre'].includes(m) },
];
const periods = [{ id:7, name:'7 días' },{ id:30, name:'30 días' },{ id:0, name:'Todo' }];

type Agg = { n:number; ok:number };
const acc = (a?:Agg) => a && a.n ? a.ok/a.n : 0;

export default function Estadisticas(){
  const [clave,setClave] = useState(()=>sessionStorage.getItem(KEY) ?? '');
  const [rows,setRows] = useState<Row[]|null>(null);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(false);
  const [modo,setModo] = useState('todo');
  const [days,setDays] = useState(30);

  async function load(k=clave){
    if(!realtimeReady){ setError('Falta configurar Supabase.'); return }
    setLoading(true); setError('');
    const { data, error } = await supabase().rpc('estadisticas', { clave:k });
    setLoading(false);
    if(error){ setRows(null); setError(/clave/i.test(error.message) ? 'Clave incorrecta.' : /function|schema cache/i.test(error.message) ? 'Falta ejecutar supabase/estadisticas.sql en tu proyecto de Supabase.' : error.message); sessionStorage.removeItem(KEY); return }
    sessionStorage.setItem(KEY,k); setRows(data as Row[]);
  }
  useEffect(()=>{ if(clave && !rows) load(clave) },[]); // eslint-disable-line react-hooks/exhaustive-deps

  if(!rows) return <section className="st-wrap"><form className="st-login" onSubmit={e=>{e.preventDefault(); load()}}>
    <span className="st-login-icon"><KeyRound size={24}/></span>
    <h1>Estadísticas del grupo</h1>
    <p>Solo el organizador puede verlas. Escribe la clave que definiste en Supabase.</p>
    <input type="password" value={clave} onChange={e=>setClave(e.target.value)} placeholder="Clave del organizador" aria-label="Clave del organizador" autoFocus/>
    {error && <p className="st-error" role="alert">{error}</p>}
    <button className="primary-button" disabled={!clave || loading}>{loading?'Cargando…':'Ver estadísticas'}</button>
  </form></section>;

  return <Panel rows={rows} modo={modo} setModo={setModo} days={days} setDays={setDays} onReload={()=>load()} onLogout={()=>{ sessionStorage.removeItem(KEY); setRows(null); setClave('') }} loading={loading}/>;
}

function Panel({rows,modo,setModo,days,setDays,onReload,onLogout,loading}:{rows:Row[];modo:string;setModo:(m:string)=>void;days:number;setDays:(d:number)=>void;onReload:()=>void;onLogout:()=>void;loading:boolean}){
  const data = useMemo(()=>{
    const since = days ? Date.now()-days*864e5 : 0;
    const test = modos.find(m=>m.id===modo)!.test;
    const list = rows.filter(r=>test(r.modo) && (!since || Date.parse(r.creado)>=since));

    // Jugadores por dispositivo (con su apodo más reciente)
    const players = new Map<string,{ id:string; name:string; last:string; all:Agg; books:Record<string,Agg&{verses:Set<number>}>; skill:Record<string,Agg>; section:Record<string,Agg> }>();
    const verses = new Map<string,Agg&{ libro:string; versiculo:number }>();
    for (const r of list) {
      let p = players.get(r.dispositivo);
      if (!p) { p = { id:r.dispositivo, name:r.apodo, last:r.creado, all:{n:0,ok:0}, books:{}, skill:{}, section:{} }; players.set(r.dispositivo,p) }
      if (r.creado>p.last) { p.last=r.creado; p.name=r.apodo }
      p.all.n++; if(r.correcto) p.all.ok++;
      if (r.libro) { const b = p.books[r.libro] ??= { n:0, ok:0, verses:new Set() }; b.n++; if(r.correcto){ b.ok++; if(r.versiculo) b.verses.add(r.versiculo) } }
      const sk = skills.find(s=>s.games.includes(r.juego)); if (sk) { const a = p.skill[sk.id] ??= {n:0,ok:0}; a.n++; if(r.correcto) a.ok++ }
      const sec = sectionOf(r); if (sec) { const k=`${r.libro}|${sec.title}`; const a = p.section[k] ??= {n:0,ok:0}; a.n++; if(r.correcto) a.ok++ }
      if (r.libro && r.versiculo) { const k=`${r.libro} ${r.capitulo}:${r.versiculo}`; const v = verses.get(k) ?? { n:0, ok:0, libro:r.libro, versiculo:r.versiculo }; v.n++; if(r.correcto) v.ok++; verses.set(k,v) }
    }
    const all = [...players.values()];
    // Preparación por libro: 60 % acierto + 40 % versículos dominados (respondidos bien al menos una vez)
    const ready = (p:typeof all[number], book:string) => { const b=p.books[book]; if(!b || b.n<8) return null; return { score:.6*acc(b)+.4*(b.verses.size/versesIn(book)), acc:acc(b), covered:b.verses.size, n:b.n } };
    return { list, all, verses, ready };
  },[rows,modo,days]);

  const { list, all, verses, ready } = data;
  const total = list.length, ok = list.filter(r=>r.correcto).length;
  const hardest = [...verses.entries()].filter(([,v])=>v.n>=3).sort((a,b)=>acc(a[1])-acc(b[1])).slice(0,8);
  const top = (get:(p:typeof all[number])=>Agg|undefined, min=5) => all.map(p=>({ p, a:get(p) })).filter(x=>x.a && x.a.n>=min).sort((x,y)=>acc(y.a)-acc(x.a) || y.a!.n-x.a!.n).slice(0,3);
  const sectionKeys = Object.entries(blocks).flatMap(([book,bs])=>bs.map(b=>({ key:`${book}|${b.title}`, book, title:b.title, range:`${b.from}–${b.to}` })));

  return <section className="st-wrap">
    <div className="st-head">
      <div><div className="eyebrow"><BarChart3 size={14}/> SOLO ORGANIZADOR</div><h1>Estadísticas del grupo<span>.</span></h1></div>
      <div className="st-head-actions"><button className="secondary-button" onClick={onReload} disabled={loading}><RefreshCw size={15}/> Actualizar</button><button className="secondary-button" onClick={onLogout}><LogOut size={15}/> Salir</button></div>
    </div>

    <div className="st-filters">
      <div className="ol-seg" role="radiogroup" aria-label="Periodo">{periods.map(p=><button key={p.id} role="radio" aria-checked={days===p.id} className={days===p.id?'is-on':''} onClick={()=>setDays(p.id)}>{p.name}</button>)}</div>
      <div className="ol-seg" role="radiogroup" aria-label="Modo">{modos.map(m=><button key={m.id} role="radio" aria-checked={modo===m.id} className={modo===m.id?'is-on':''} onClick={()=>setModo(m.id)}>{m.name}</button>)}</div>
    </div>

    {total===0 ? <p className="st-empty">Todavía no hay respuestas en este periodo. Se guardan automáticamente cuando alguien juega en vivo, practica o juega una aventura.</p> : <>
    <div className="st-tiles">
      <div className="st-tile"><span>Jugadores</span><strong>{all.length}</strong></div>
      <div className="st-tile"><span>Respuestas</span><strong>{total.toLocaleString('es')}</strong></div>
      <div className="st-tile"><span>Acierto del grupo</span><strong>{pct(ok/total)}</strong></div>
      <div className="st-tile"><span>Versículo que más cuesta</span><strong>{hardest[0]?.[0] ?? '—'}</strong>{hardest[0] && <small>{pct(acc(hardest[0][1]))} de acierto en {hardest[0][1].n} respuestas</small>}</div>
    </div>

    <div className="st-block">
      <div className="ar-block-head"><span className="section-kicker">PREPARACIÓN POR LIBRO</span><h2>¿Quién está listo para Mateo o para Lucas?</h2>
        <p>Combina el acierto en ese libro (60 %) con cuántos de sus versículos ha respondido bien (40 %). Se necesitan al menos 8 respuestas del libro.</p></div>
      <div className="st-legend"><span><i style={{background:BOOK_COLOR.Mateo}}/> Mateo 13 · {versesIn('Mateo')} versículos</span><span><i style={{background:BOOK_COLOR.Lucas}}/> Lucas 10:25–37 · {versesIn('Lucas')} versículos</span></div>
      <table className="st-table">
        <thead><tr><th>Jugador</th><th>Mateo</th><th>Lucas</th><th>Recomendación</th></tr></thead>
        <tbody>{[...all].sort((a,b)=>Math.max(ready(b,'Mateo')?.score??0,ready(b,'Lucas')?.score??0)-Math.max(ready(a,'Mateo')?.score??0,ready(a,'Lucas')?.score??0)).map(p=>{
          const m = ready(p,'Mateo'), l = ready(p,'Lucas');
          const best = (m?.score??-1)>=(l?.score??-1) ? ['Mateo',m] as const : ['Lucas',l] as const;
          const verdict = !best[1] ? { t:'Faltan datos', c:'none' } : (m?.score??0)>=.75 && (l?.score??0)>=.75 ? { t:'Listo para ambos', c:'good' } : best[1].score>=.75 ? { t:`Listo para ${best[0]}`, c:'good' } : best[1].score>=.5 ? { t:`Casi listo para ${best[0]}`, c:'warn' } : { t:'Necesita repasar', c:'bad' };
          return <tr key={p.id}><td><strong>{p.name}</strong><small>{p.all.n} respuestas</small></td>
            {(['Mateo','Lucas'] as const).map(book=>{ const r = book==='Mateo'?m:l; return <td key={book}>{r ? <div className="st-meter" title={`${book}: ${pct(r.acc)} de acierto · ${r.covered} de ${versesIn(book)} versículos respondidos bien · ${r.n} respuestas`}>
              <div className="st-bar"><span style={{width:pct(r.score),background:BOOK_COLOR[book]}}/></div><b>{pct(r.score)}</b><small>{r.covered}/{versesIn(book)} vers.</small></div> : <span className="st-na">Faltan datos</span>}</td> })}
            <td><span className={`st-verdict ${verdict.c}`}>{verdict.t}</span></td></tr> })}</tbody>
      </table>
    </div>

    <div className="st-block">
      <div className="ar-block-head"><span className="section-kicker">FORTALEZAS</span><h2>¿Quién sabe más de cada cosa?</h2><p>Los 3 mejores en cada habilidad (mínimo 5 respuestas).</p></div>
      <div className="st-cards">{skills.map(s=>{ const t = top(p=>p.skill[s.id]); return <article key={s.id} className="st-card">
        <h3>{s.name}</h3><p>{s.desc}</p>
        {t.length ? <ol>{t.map(({p,a},i)=><li key={p.id}>{i===0 && <Trophy size={13}/>}<span>{p.name}</span><div className="st-bar small" title={`${a!.ok} de ${a!.n} correctas`}><span style={{width:pct(acc(a))}}/></div><b>{pct(acc(a))}</b></li>)}</ol> : <p className="st-na">Aún no hay suficientes respuestas.</p>}
      </article> })}</div>
    </div>

    <div className="st-block">
      <div className="ar-block-head"><span className="section-kicker">POR SECCIÓN</span><h2>¿Quién domina cada parte del pasaje?</h2><p>El mejor de cada sección (mínimo 3 respuestas).</p></div>
      <table className="st-table compact">
        <thead><tr><th>Sección</th><th>Mejor jugador</th><th>Acierto</th><th>Acierto del grupo</th></tr></thead>
        <tbody>{sectionKeys.map(s=>{ const t = top(p=>p.section[s.key],3)[0]; const group = all.reduce((g,p)=>{ const a=p.section[s.key]; if(a){ g.n+=a.n; g.ok+=a.ok } return g },{n:0,ok:0});
          return <tr key={s.key}><td><strong>{s.title}</strong><small>{s.book} {s.range}</small></td><td>{t ? t.p.name : <span className="st-na">—</span>}</td><td>{t ? pct(acc(t.a)) : '—'}</td>
            <td>{group.n ? <div className="st-meter" title={`${group.ok} de ${group.n} correctas`}><div className="st-bar"><span style={{width:pct(acc(group))}}/></div><b>{pct(acc(group))}</b></div> : <span className="st-na">Sin datos</span>}</td></tr> })}</tbody>
      </table>
    </div>

    <div className="st-block">
      <div className="ar-block-head"><span className="section-kicker">PARA REPASAR</span><h2>Versículos que más le cuestan al grupo</h2><p>Menor acierto, con al menos 3 respuestas.</p></div>
      {hardest.length ? <table className="st-table compact"><thead><tr><th>Versículo</th><th>Acierto</th><th>Respuestas</th></tr></thead>
        <tbody>{hardest.map(([k,v])=><tr key={k}><td><strong>{k}</strong><small>{chapters.flatMap(c=>c.verses).find(x=>x.book===v.libro && x.n===v.versiculo)?.meaning}</small></td>
          <td><div className="st-meter" title={`${v.ok} de ${v.n} correctas`}><div className="st-bar"><span style={{width:pct(acc(v)),background:'#c0473b'}}/></div><b>{pct(acc(v))}</b></div></td><td>{v.n}</td></tr>)}</tbody></table>
        : <p className="st-na">Aún no hay suficientes respuestas por versículo.</p>}
    </div>

    <div className="st-block">
      <div className="ar-block-head"><span className="section-kicker">DETALLE</span><h2>Cada jugador</h2></div>
      <table className="st-table compact">
        <thead><tr><th>Jugador</th><th>Respuestas</th><th>Acierto</th><th>Su fuerte</th><th>Le cuesta</th><th>Última vez</th></tr></thead>
        <tbody>{[...all].sort((a,b)=>b.all.n-a.all.n).map(p=>{ const ranked = skills.map(s=>({ s, a:p.skill[s.id] })).filter(x=>x.a && x.a.n>=3).sort((x,y)=>acc(y.a)-acc(x.a));
          return <tr key={p.id}><td><strong>{p.name}</strong></td><td>{p.all.n}</td><td>{pct(acc(p.all))}</td><td>{ranked[0]?.s.name ?? '—'}</td><td>{ranked.length>1 ? ranked[ranked.length-1].s.name : '—'}</td><td>{new Date(p.last).toLocaleDateString('es')}</td></tr> })}</tbody>
      </table>
      <p className="st-note">Juegos incluidos en cada habilidad: {skills.map(s=>`${s.name}: ${s.games.map(g=>games.find(x=>x.id===g)?.name ?? g).join(', ')}`).join(' · ')}.</p>
    </div>
    </>}
  </section>;
}
