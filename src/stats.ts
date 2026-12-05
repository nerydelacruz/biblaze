import { realtimeReady, supabase } from './realtime';

/* ------------------------------------------------------------------ */
/*  Registro de respuestas para las estadísticas del organizador.      */
/*  Se envían en lotes; si no hay Supabase, no pasa nada.              */
/* ------------------------------------------------------------------ */

const DEVICE_KEY = 'biblaze.dispositivo';
const NAME_KEY = 'biblaze.online.name';

/** Identificador del teléfono: une las estadísticas aunque el apodo cambie un poco. */
export function deviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) { id = crypto.randomUUID(); localStorage.setItem(DEVICE_KEY, id); }
  return id;
}
export const savedName = () => (localStorage.getItem(NAME_KEY) ?? '').trim() || 'Anónimo';

export type Answered = { game: string; ref: string; correct: boolean; quality: number; seconds?: number };
type Row = { dispositivo: string; apodo: string; modo: string; sala: string | null; juego: string; libro: string | null; capitulo: number | null; versiculo: number | null; correcto: boolean; calidad: number; segundos: number | null };

/** "Mateo 13:24", "Lucas 10:31–32" → libro, capítulo y primer versículo. */
export function parseRef(ref: string) {
  const m = ref.match(/^(Mateo|Lucas)\s+(\d+)(?::(\d+))?/);
  return m ? { libro: m[1], capitulo: +m[2], versiculo: m[3] ? +m[3] : null } : { libro: ref.match(/^(Mateo|Lucas)/)?.[1] ?? null, capitulo: null, versiculo: null };
}

let queue: Row[] = [];
let timer: number | undefined;
function flush() {
  timer = undefined;
  if (!queue.length || !realtimeReady) { queue = []; return; }
  const rows = queue; queue = [];
  supabase().from('respuestas').insert(rows).then(({ error }) => { if (error) console.warn('No se guardaron estadísticas:', error.message); });
}
addEventListener('pagehide', flush);

export function record(a: Answered, ctx: { modo: string; sala?: string; apodo?: string }) {
  const r = parseRef(a.ref);
  queue.push({ dispositivo: deviceId(), apodo: (ctx.apodo ?? savedName()).slice(0, 24), modo: ctx.modo, sala: ctx.sala ?? null, juego: a.game, ...r,
    correcto: a.correct, calidad: Math.max(0, Math.min(1, a.quality)), segundos: a.seconds == null ? null : Math.max(0, Math.min(600, Math.round(a.seconds * 10) / 10)) });
  if (!timer) timer = window.setTimeout(flush, 4000);
}
