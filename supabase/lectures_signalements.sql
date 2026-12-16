-- Ravenwood : cours les plus lus + signalements envoyes sur Discord (a coller une fois dans
-- Supabase > SQL Editor > Run, apres infos_signalements.sql).
--  * rw_read : +1 lecture pour un cours (un appel par cours, par navigateur et par jour, decide par le site).
--    Aucune adresse IP ni identite n'est enregistree : seulement (cours, jour, nombre).
--    Garde-fous : 120 lectures par minute au total, 500 cours distincts au plus.
--  * rw_top_reads : classement des cours (30 derniers jours + total), professeurs et Ministere.
--  * rw_staff_set_reports_webhook : webhook Discord du staff ; chaque nouveau signalement y est envoye.
--  * rw_report / rw_staff_reports : remplacees (envoi Discord, indicateur "webhook enregistre").

create table if not exists private.reads (
  lesson text not null check (lesson ~ '^[a-z0-9][a-z0-9-]{0,99}$'),
  day date not null default current_date,
  n int not null default 0,
  primary key (lesson, day)
);
alter table private.reads enable row level security;

create table if not exists private.read_ticks (
  minute timestamptz primary key,
  n int not null default 0
);
alter table private.read_ticks enable row level security;

create or replace function public.rw_read(p_lesson text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c int;
begin
  if coalesce(p_lesson, '') !~ '^[a-z0-9][a-z0-9-]{0,99}$' then
    return jsonb_build_object('error', 'Cours inconnu.');
  end if;
  insert into private.read_ticks as t (minute, n) values (date_trunc('minute', now()), 1)
    on conflict (minute) do update set n = t.n + 1
    returning t.n into c;
  if c > 120 then return jsonb_build_object('ok', false); end if;
  if not exists (select 1 from private.reads where lesson = p_lesson)
     and (select count(distinct lesson) from private.reads) >= 500 then
    return jsonb_build_object('ok', false);
  end if;
  insert into private.reads as r (lesson, day, n) values (p_lesson, current_date, 1)
    on conflict (lesson, day) do update set n = r.n + 1;
  if random() < 0.02 then
    delete from private.read_ticks where minute < now() - interval '1 day';
    delete from private.reads where day < current_date - 400;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rw_top_reads(p_role text, p_name text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
begin
  if p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
  else
    err := private.check_code('staff', p_secret);
  end if;
  if err is not null then return jsonb_build_object('error', err); end if;
  return jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('lesson', x.lesson, 'n30', x.n30, 'n', x.n) order by x.n30 desc, x.n desc) from (
              select lesson, coalesce(sum(n) filter (where day > current_date - 30), 0) as n30, sum(n) as n
                from private.reads group by lesson order by 2 desc, 3 desc limit 15) x), '[]'::jsonb),
    'total30', coalesce((select sum(n) from private.reads where day > current_date - 30), 0));
end;
$$;

-- Webhook Discord du staff pour les signalements (vide = plus d'envoi).
create or replace function public.rw_staff_set_reports_webhook(p_name text, p_password text, p_url text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  u text := btrim(coalesce(p_url, ''));
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then return jsonb_build_object('error', err); end if;
  if u <> '' and u !~ '^https://(ptb\.|canary\.)?discord(app)?\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$' then
    return jsonb_build_object('error', 'Adresse de webhook Discord invalide.');
  end if;
  if u = '' then
    delete from private.settings where key = 'reports_webhook';
  else
    insert into private.settings values ('reports_webhook', u) on conflict (key) do update set value = excluded.value;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Signaler une erreur dans un cours (+ envoi sur le webhook du staff s'il existe).
create or replace function public.rw_report(p_role text, p_name text, p_secret text, p_target text, p_passage text, p_message text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  me text := private.client_ip();
  mine int;
  total int;
  waiting int;
  who text;
  hook text;
  txt text;
begin
  if p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
  else
    err := private.check_code('staff', p_secret);
  end if;
  if err is not null then return jsonb_build_object('error', err); end if;
  if char_length(btrim(coalesce(p_message, ''))) not between 3 and 1000 then
    return jsonb_build_object('error', 'Décris l''erreur (3 à 1000 caractères).');
  end if;
  if coalesce(p_target, '') !~ '^[a-z0-9][a-z0-9-]{0,99}$' then
    return jsonb_build_object('error', 'Cours inconnu.');
  end if;
  select count(*) filter (where ip = me), count(*) into mine, total from private.attempts
   where kind = 'report' and at > now() - interval '1 hour';
  if mine >= 10 or total >= 60 then
    return jsonb_build_object('error', 'Trop de signalements cette heure-ci, réessaie plus tard.');
  end if;
  select count(*) into waiting from private.reports where status = 'open';
  if waiting >= 200 then
    return jsonb_build_object('error', 'Trop de signalements en attente : le Ministère doit d''abord en traiter.');
  end if;
  who := left(btrim(coalesce(nullif(btrim(coalesce(p_name, '')), ''), case when p_role = 'staff' then 'Ministère' else 'Professeur' end)), 60);
  insert into private.reports (target, passage, message, author)
  values (p_target, left(btrim(coalesce(p_passage, '')), 200), btrim(p_message), who);
  insert into private.attempts (kind, ok, ip) values ('report', true, me);
  select value into hook from private.settings where key = 'reports_webhook';
  if coalesce(hook, '') <> '' then
    txt := '**Signalement d''erreur** sur le cours `' || p_target || '`' ||
      case when btrim(coalesce(p_passage, '')) <> '' then ' (' || left(btrim(p_passage), 200) || ')' else '' end || E'\n' ||
      left(btrim(p_message), 1000) || E'\n' || '_par ' || who || '_' || E'\n' ||
      'https://feanorrp.github.io/ravenwood/#/c/' || p_target;
    begin
      perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '4000');
      perform extensions.http(('POST', hook, array[]::extensions.http_header[], 'application/json',
        jsonb_build_object('username', 'Ravenwood', 'content', left(txt, 1900),
                           'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb))::text)::extensions.http_request);
    exception when others then
      null;  -- le signalement est enregistre meme si Discord ne repond pas
    end;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Liste des signalements (ouverts + 30 derniers traites) + webhook enregistre ou non.
create or replace function public.rw_staff_reports(p_name text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then return jsonb_build_object('error', err); end if;
  return jsonb_build_object(
    'open', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at) from private.reports r where r.status = 'open'), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(to_jsonb(d) order by d.done_at desc) from (
                        select * from private.reports where status = 'done' order by done_at desc limit 30) d), '[]'::jsonb),
    'hook', coalesce((select value from private.settings where key = 'reports_webhook'), '') <> '');
end;
$$;

revoke all on function public.rw_read(text) from public, authenticated;
revoke all on function public.rw_top_reads(text, text, text) from public, authenticated;
revoke all on function public.rw_staff_set_reports_webhook(text, text, text) from public, authenticated;
revoke all on function public.rw_report(text, text, text, text, text, text) from public, authenticated;
revoke all on function public.rw_staff_reports(text, text) from public, authenticated;
grant execute on function public.rw_read(text) to anon;
grant execute on function public.rw_top_reads(text, text, text) to anon;
grant execute on function public.rw_staff_set_reports_webhook(text, text, text) to anon;
grant execute on function public.rw_report(text, text, text, text, text, text) to anon;
grant execute on function public.rw_staff_reports(text, text) to anon;
notify pgrst, 'reload schema';
