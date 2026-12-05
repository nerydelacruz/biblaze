import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';

/* ------------------------------------------------------------------ */
/*  Conexión en tiempo real (Supabase Realtime: broadcast + presence)  */
/*  No usa tablas: la sala vive en un canal y el anfitrión manda.      */
/* ------------------------------------------------------------------ */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const realtimeReady = Boolean(url && key);

let client: SupabaseClient | null = null;
export function supabase() {
  if (!client) client = createClient(url!, key!, { realtime: { params: { eventsPerSecond: 20 } } });
  return client;
}

export type Presence = { id: string; name: string; role: 'host' | 'player' };

/** Identificador estable por pestaña: si recargas, vuelves a tu lugar en la sala. */
export function myId() {
  const k = 'biblaze.online.id';
  let id = sessionStorage.getItem(k);
  if (!id) { id = crypto.randomUUID(); sessionStorage.setItem(k, id); }
  return id;
}

export const newPin = () => String(Math.floor(100000 + Math.random() * 900000));
export const formatPin = (pin: string) => pin.replace(/(\d{3})(\d{3})/, '$1 $2');

type Handlers = {
  onEvent: (event: string, payload: any) => void;
  onPresence: (people: Presence[]) => void;
  onStatus?: (ok: boolean) => void;
};

const leaving = new Map<string, Promise<unknown>>();

/** Se une al canal de la sala y anuncia su presencia. Devuelve cómo enviar y cómo salir. */
export function joinRoom(pin: string, me: Presence, h: Handlers) {
  const topic = `biblaze:sala:${pin}`;
  let channel: RealtimeChannel | null = null;
  let closed = false;
  // Si la misma sala se está cerrando (p. ej. React StrictMode monta dos veces), espera a que termine.
  const ready = (leaving.get(topic) ?? Promise.resolve()).then(() => {
    if (closed) return;
    const ch = supabase().channel(topic, { config: { broadcast: { self: false }, presence: { key: me.id } } });
    channel = ch;
    ch.on('broadcast', { event: '*' }, ({ event, payload }) => h.onEvent(event, payload));
    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState<Presence>();
      h.onPresence(Object.values(state).map(list => list[0]).filter(Boolean));
    });
    ch.subscribe(async status => {
      if (closed) return;
      if (status === 'SUBSCRIBED') { await ch.track(me); h.onStatus?.(true); }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') h.onStatus?.(false);
    });
  });
  return {
    send: (event: string, payload: unknown) => { if (channel?.state === 'joined') channel.send({ type: 'broadcast', event, payload }); },
    leave: () => {
      closed = true;
      const done = ready.then(() => channel && supabase().removeChannel(channel)).finally(() => {
        if (leaving.get(topic) === done) leaving.delete(topic);
      });
      leaving.set(topic, done);
    },
  };
}
