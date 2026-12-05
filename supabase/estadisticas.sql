-- Biblaze · Estadísticas
-- Ejecuta este script UNA vez en Supabase → SQL Editor.
-- Antes, cambia 'CAMBIA-ESTA-CLAVE' (al final) por la clave del organizador.

create extension if not exists pgcrypto with schema extensions;

-- Cada respuesta de cada jugador (en vivo, práctica y juegos de aventura)
create table if not exists public.respuestas (
  id          bigint generated always as identity primary key,
  creado      timestamptz not null default now(),
  dispositivo uuid        not null,
  apodo       text        not null check (char_length(apodo) between 1 and 24),
  modo        text        not null check (char_length(modo) <= 20),
  sala        text                 check (char_length(sala) <= 12),
  juego       text        not null check (char_length(juego) <= 20),
  libro       text                 check (char_length(libro) <= 20),
  capitulo    int,
  versiculo   int,
  correcto    boolean     not null,
  calidad     real        not null default 0 check (calidad between 0 and 1),
  segundos    real                 check (segundos between 0 and 600)
);
create index if not exists respuestas_dispositivo on public.respuestas (dispositivo);

alter table public.respuestas enable row level security;
-- Cualquiera puede guardar respuestas; nadie puede leerlas directamente.
drop policy if exists "guardar respuestas" on public.respuestas;
create policy "guardar respuestas" on public.respuestas for insert to anon, authenticated with check (true);

-- Clave del organizador (se guarda cifrada)
create table if not exists public.organizador (clave_hash text not null);
alter table public.organizador enable row level security; -- sin políticas: nadie la lee

-- Solo con la clave correcta se pueden leer las respuestas
create or replace function public.estadisticas(clave text)
returns setof public.respuestas
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if not exists (select 1 from public.organizador o where o.clave_hash = crypt(clave, o.clave_hash)) then
    raise exception 'Clave incorrecta' using errcode = '28000';
  end if;
  return query select * from public.respuestas order by creado desc limit 100000;
end $$;
revoke all on function public.estadisticas(text) from public;
grant execute on function public.estadisticas(text) to anon, authenticated;

-- Define (o cambia) la clave del organizador:
delete from public.organizador;
insert into public.organizador (clave_hash) values (extensions.crypt('CAMBIA-ESTA-CLAVE', extensions.gen_salt('bf')));
