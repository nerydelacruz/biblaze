import { chapters } from './scripture';
import { blocks } from './estructura';
import { lucasTopics } from './lucas';
import type { GameId, Question } from './Arena';

/* ------------------------------------------------------------------ */
/*  Preguntas por versículo: cada una pone a prueba que la persona     */
/*  sepa qué dice cada versículo, completo y en su lugar. Nada se      */
/*  escribe: se elige entre opciones o se arma con palabras en         */
/*  desorden.                                                          */
/* ------------------------------------------------------------------ */

type Verse = { n:number; text:string; meaning:string; book:string; chapter:number };

const allVerses: Verse[] = chapters.flatMap(c => c.verses as Verse[]);
const ref = (v:Verse) => `${v.book} ${v.chapter}:${v.n}`;
const mix = <T,>(items:T[]):T[] => { const a=[...items]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]} return a };
const pick = <T,>(items:T[]) => items[Math.floor(Math.random()*items.length)];
const bare = (w:string) => w.toLocaleLowerCase('es').replace(/[^a-záéíóúüñ]/gi,'');
const sameBook = (v:Verse) => allVerses.filter(x=>x.book===v.book);
const verseAt = (book:string, n:number) => allVerses.find(x=>x.book===book && x.n===n);

/** Vecinos más cercanos del mismo libro: son los distractores más difíciles. */
function near(v:Verse, count:number, exclude:number[]=[]):Verse[] {
  return mix(sameBook(v).filter(x=>x.n!==v.n && !exclude.includes(x.n)).sort((a,b)=>Math.abs(a.n-v.n)-Math.abs(b.n-v.n)).slice(0,count+2)).slice(0,count);
}

/* --------- Cobertura: recorre todos los versículos antes de repetir --------- */

let deck: Verse[] = [];
function nextVerse(ok:(v:Verse)=>boolean = ()=>true):Verse {
  if (!deck.some(ok)) deck = mix(allVerses);
  const i = deck.findIndex(ok);
  if (i<0) return pick(allVerses.filter(ok));
  return deck.splice(i,1)[0];
}

/* ------------------------- Preguntas de contenido ------------------------- */

const authored = [
  ...lucasTopics.flatMap(t=>t.questions).map(q=>({ q:q.question.replace(/^(Fácil|Intermedio|Difícil):\s*/,''), options:q.options, answer:q.answer, ref:q.reference })),
];

/* ------------------------------ Constructores ----------------------------- */

const choice = (game:GameId, prompt:string, correct:string, wrong:string[], r:string, limit:number, explain:string, quote?:string):Question => {
  const options = mix([correct, ...wrong]);
  return { kind:'choice', game, prompt, quote, options, answer:options.indexOf(correct), ref:r, limit, explain };
};

export const verseGames: GameId[] = ['cita','cual','numero','termina','cambiada','segun','anterior','ordena','secciones'];

export function buildVerseQuestion(game:GameId):Question {
  if (game==='cita') {
    // Referencia → ¿qué dice?
    const v = nextVerse();
    return choice(game, `¿Qué dice ${ref(v)}?`, v.text, near(v,2).map(x=>x.text), ref(v), 22, `${ref(v)}: ${v.meaning}`);
  }
  if (game==='cual') {
    // Texto → ¿qué referencia es?
    const v = nextVerse(x=>x.text.split(' ').length>=8);
    return choice(game, '¿Qué versículo es este?', ref(v), near(v,2).map(ref), ref(v), 15, v.meaning, v.text);
  }
  if (game==='numero') {
    // Frase → número de versículo
    const v = nextVerse(x=>x.text.split(' ').length>=6);
    const w = v.text.split(' ');
    const len = Math.min(w.length, 8);
    const start = w.length>len ? Math.floor(Math.random()*(w.length-len+1)) : 0;
    const phrase = (start>0?'…':'')+w.slice(start,start+len).join(' ')+(start+len<w.length?'…':'');
    const others = near(v,3).map(x=>String(x.n));
    const options = [String(v.n), ...others].sort((a,b)=>+a-+b);
    return { kind:'choice', game, prompt:`¿En qué versículo de ${v.book} ${v.chapter} dice esto?`, quote:phrase, options:options.map(n=>`Versículo ${n}`), answer:options.indexOf(String(v.n)), ref:ref(v), limit:15, explain:`${ref(v)}: ${v.text}` };
  }
  if (game==='termina') {
    // Arma el final (o el versículo completo si es corto) con palabras en desorden
    const v = nextVerse(x=>x.text.split(' ').length>=5);
    const w = v.text.split(' ');
    const k = w.length<=9 ? w.length : Math.max(5, Math.min(8, Math.ceil(w.length*.5)));
    const words = w.slice(w.length-k);
    const used = new Set(words.map(bare));
    const decoys = mix(near(v,3).flatMap(x=>x.text.split(' ')).filter(x=>bare(x).length>=4 && !used.has(bare(x)))).slice(0,2);
    const prefix = w.slice(0,w.length-k).join(' ');
    return { kind:'build', game, prompt: prefix ? `Termina ${ref(v)}` : `Arma ${ref(v)} completo`, prefix, words, bank:mix([...words,...decoys]), ref:ref(v), limit:Math.round(8+k*2.4), explain:`${ref(v)}: ${v.text}` };
  }
  if (game==='cambiada') {
    // Una palabra del versículo fue cambiada: encuéntrala
    for (let tries=0; tries<20; tries++) {
      const v = nextVerse(x=>x.text.split(' ').length>=7);
      const w = v.text.split(' ');
      const inVerse = new Set(w.map(bare));
      const spots = w.map((x,i)=>i).filter(i=>i>0 && bare(w[i]).length>=4);
      const pool = near(v,6).flatMap(x=>x.text.split(' ')).map(bare).filter(x=>x.length>=4 && !inVerse.has(x));
      if (!spots.length || !pool.length) continue;
      const i = pick(spots);
      const tail = w[i].match(/[^a-záéíóúüñ]+$/i)?.[0] ?? '';
      const lead = w[i].match(/^[^a-záéíóúüñ]+/i)?.[0] ?? '';
      let repl = pick(pool);
      if (/^[A-ZÁÉÍÓÚÑ]/.test(w[i].replace(/^[^a-záéíóúüñ]+/i,''))) repl = repl[0].toLocaleUpperCase('es')+repl.slice(1);
      const words = [...w]; words[i] = lead+repl+tail;
      return { kind:'spot', game, prompt:`Una palabra de ${ref(v)} fue cambiada. ¿Cuál es?`, words, wrong:i, original:w[i], ref:ref(v), limit:Math.round(8+w.length*.45), explain:`${ref(v)}: ${v.text}` };
    }
  }
  if (game==='segun') {
    // Contenido: preguntas escritas a mano (40 %) o "según el versículo, ¿qué ocurre?"
    if (Math.random()<.4 && authored.length) {
      const a = pick(authored);
      return choice(game, `Según ${a.ref}, ${a.q.charAt(0).toLocaleLowerCase('es')+a.q.slice(1)}`, a.options[a.answer], a.options.filter((_,i)=>i!==a.answer).slice(0,3), a.ref, 15, `${a.options[a.answer]} — ${a.ref}`);
    }
    const v = nextVerse();
    return choice(game, `Según ${ref(v)}, ¿qué ocurre?`, v.meaning, near(v,2).map(x=>x.meaning), ref(v), 15, `${ref(v)}: ${v.text}`);
  }
  if (game==='anterior') {
    const v = nextVerse(x=>!!verseAt(x.book,x.n-1) && !!verseAt(x.book,x.n+1));
    const prev = verseAt(v.book,v.n-1)!, next = verseAt(v.book,v.n+1)!;
    const other = near(v,1,[prev.n,next.n])[0];
    return choice(game, `¿Qué versículo va justo antes de ${ref(v)}?`, prev.text, [next.text, other.text], ref(prev), 22, `${ref(prev)}: ${prev.text}`, v.text);
  }
  if (game==='ordena') {
    // Ordena los fragmentos de un versículo largo
    const v = nextVerse(x=>x.text.split(' ').length>=14);
    let pieces = v.text.split(/(?<=[,;:])\s+/).filter(Boolean);
    if (pieces.length<3 || pieces.length>5 || pieces.some(p=>p.split(' ').length>12)) {
      const w = v.text.split(' '); const n = Math.min(5, Math.max(3, Math.round(w.length/6))); const size = Math.ceil(w.length/n);
      pieces = Array.from({length:n},(_,i)=>w.slice(i*size,(i+1)*size).join(' ')).filter(Boolean);
    }
    let shuffled = mix(pieces.map((_,i)=>i));
    while (shuffled.every((x,i)=>x===i)) shuffled = mix(shuffled);
    return { kind:'order', game, prompt:`Ordena ${ref(v)}`, pieces, shuffled, ref:ref(v), limit:Math.round(8+pieces.length*4.5), explain:`${ref(v)}: ${v.text}` };
  }
  // secciones: asigna cada grupo de versículos a su sección
  const book = pick(Object.keys(blocks).filter(b=>blocks[b].length>=3));
  const set = mix(blocks[book]).slice(0,Math.min(4,blocks[book].length)).sort((a,b)=>a.from-b.from);
  const order = mix(set.map((_,i)=>i));
  const range = (b:{from:number;to:number}) => `${book} ${allVerses.find(v=>v.book===book)!.chapter}:${b.from===b.to?b.from:`${b.from}–${b.to}`}`;
  return { kind:'match', game, prompt:'Une cada grupo de versículos con su sección', left:set.map(range), right:order.map(i=>set[i].title), solution:set.map((_,i)=>order.indexOf(i)), ref:`${book} · estructura`, limit:35, explain:set.map(b=>`${range(b)}: ${b.title}`).join(' · ') };
}
