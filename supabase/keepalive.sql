-- Chiamata usata dal controllo automatico (lunedì e giovedì) per non far andare in pausa il progetto
-- (i progetti gratuiti si fermano dopo una settimana senza attività). Un semplice "select 1" non bastava:
-- Supabase ha messo in pausa il progetto lo stesso. Ora ping() scrive davvero in una tabella.
-- Esegui una volta; si può rilanciare senza errori.
create table if not exists public.keepalive (
  id int primary key,
  ultimo timestamptz not null default now(),
  volte bigint not null default 0
);
alter table public.keepalive enable row level security; -- nessuna policy: si tocca solo da ping()

drop function if exists public.ping();
create function public.ping() returns timestamptz
language sql volatile security definer set search_path = public as
$$
  insert into public.keepalive (id, ultimo, volte) values (1, now(), 1)
  on conflict (id) do update set ultimo = now(), volte = public.keepalive.volte + 1
  returning ultimo;
$$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
