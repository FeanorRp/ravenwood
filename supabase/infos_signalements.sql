-- Ravenwood : signalements d'erreurs, bandeau d'annonce, emploi du temps
-- (a coller une fois dans Supabase > SQL Editor > Run, apres ameliorations.sql).
--  * rw_report : un professeur ou le Ministere signale une erreur dans un cours (10 par heure et par adresse).
--  * rw_staff_reports / rw_staff_report_close : liste et cloture des signalements (Ministere).
--  * rw_infos : annonce + emploi du temps, lus par le site.
--  * rw_staff_set_announce / rw_staff_set_timetable : modification par le Ministere.

create table if not exists private.reports (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  target text not null check (char_length(target) between 1 and 100),
  passage text not null default '' check (char_length(passage) <= 200),
  message text not null check (char_length(message) between 3 and 1000),
  author text not null default '' check (char_length(author) <= 60),
  status text not null default 'open',   -- open, done
  done_by text,
  done_at timestamptz
);
alter table private.reports enable row level security;
create index if not exists reports_status on private.reports (status, created_at);

-- Signaler une erreur dans un cours.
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
  insert into private.reports (target, passage, message, author)
  values (p_target, left(btrim(coalesce(p_passage, '')), 200), btrim(p_message),
          left(btrim(coalesce(nullif(btrim(coalesce(p_name, '')), ''), case when p_role = 'staff' then 'Ministère' else 'Professeur' end)), 60));
  insert into private.attempts (kind, ok, ip) values ('report', true, me);
  return jsonb_build_object('ok', true);
end;
$$;

-- Liste des signalements (ouverts + 30 derniers traites).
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
                        select * from private.reports where status = 'done' order by done_at desc limit 30) d), '[]'::jsonb));
end;
$$;

create or replace function public.rw_staff_report_close(p_name text, p_password text, p_id bigint)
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
  update private.reports set status = 'done', done_by = left(btrim(p_name), 60), done_at = now()
   where id = p_id and status = 'open';
  if not found then return jsonb_build_object('error', 'Signalement introuvable ou déjà traité.'); end if;
  delete from private.reports where status = 'done' and done_at < now() - interval '90 days';
  return jsonb_build_object('ok', true);
end;
$$;

-- Annonce + emploi du temps (lecture par le site).
create or replace function public.rw_infos()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'announce', (select value::jsonb from private.settings where key = 'announce'),
    'timetable', coalesce((select value::jsonb from private.settings where key = 'timetable'), '[]'::jsonb));
$$;

-- Bandeau d'annonce : texte vide = pas d'annonce ; p_until = derniere date d'affichage (facultative).
create or replace function public.rw_staff_set_announce(p_name text, p_password text, p_text text, p_until date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  t text := btrim(coalesce(p_text, ''));
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then return jsonb_build_object('error', err); end if;
  if char_length(t) > 500 then return jsonb_build_object('error', 'Annonce trop longue (500 caractères maximum).'); end if;
  if t = '' then
    delete from private.settings where key = 'announce';
    return jsonb_build_object('ok', true);
  end if;
  insert into private.settings values ('announce', jsonb_build_object('text', t, 'until', p_until, 'by', left(btrim(p_name), 40), 'at', now())::text)
    on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('ok', true);
end;
$$;

-- Emploi du temps : liste de creneaux {day 1-7, start "HH:MM", end "HH:MM", subject, year 0-7, prof, room}.
create or replace function public.rw_staff_set_timetable(p_name text, p_password text, p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  x jsonb;
  out jsonb := '[]'::jsonb;
  d int;
  y int;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then return jsonb_build_object('error', err); end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 120 then
    return jsonb_build_object('error', 'Emploi du temps invalide (120 créneaux maximum).');
  end if;
  for x in select * from jsonb_array_elements(p_rows) loop
    begin
      d := (x->>'day')::int;
      y := coalesce((x->>'year')::int, 0);
    exception when others then
      return jsonb_build_object('error', 'Jour ou année invalide.');
    end;
    if d not between 1 and 7 or y not between 0 and 7
       or coalesce(x->>'start', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(x->>'end', '') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$'
       or char_length(btrim(coalesce(x->>'subject', ''))) not between 1 and 60
       or char_length(coalesce(x->>'prof', '')) > 60 or char_length(coalesce(x->>'room', '')) > 60 then
      return jsonb_build_object('error', 'Créneau invalide : jour, heure (HH:MM) et matière sont obligatoires, 60 caractères maximum par champ.');
    end if;
    out := out || jsonb_build_array(jsonb_build_object('day', d, 'start', x->>'start', 'end', coalesce(x->>'end', ''),
      'subject', btrim(x->>'subject'), 'year', y, 'prof', btrim(coalesce(x->>'prof', '')), 'room', btrim(coalesce(x->>'room', ''))));
  end loop;
  insert into private.settings values ('timetable', out::text)
    on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_report(text, text, text, text, text, text) from public, authenticated;
revoke all on function public.rw_staff_reports(text, text) from public, authenticated;
revoke all on function public.rw_staff_report_close(text, text, bigint) from public, authenticated;
revoke all on function public.rw_infos() from public, authenticated;
revoke all on function public.rw_staff_set_announce(text, text, text, date) from public, authenticated;
revoke all on function public.rw_staff_set_timetable(text, text, jsonb) from public, authenticated;
grant execute on function public.rw_report(text, text, text, text, text, text) to anon;
grant execute on function public.rw_staff_reports(text, text) to anon;
grant execute on function public.rw_staff_report_close(text, text, bigint) to anon;
grant execute on function public.rw_infos() to anon;
grant execute on function public.rw_staff_set_announce(text, text, text, date) to anon;
grant execute on function public.rw_staff_set_timetable(text, text, jsonb) to anon;
notify pgrst, 'reload schema';
