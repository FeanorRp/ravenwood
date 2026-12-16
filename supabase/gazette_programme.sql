-- Ravenwood : gazettes programmees + annonce Discord (a coller une fois dans Supabase > SQL Editor > Run,
-- apres gazette_jeu.sql et gazette_retrait.sql).
-- pg_cron est active par le script (equivaut a Database > Extensions > pg_cron > Enable).
--  * Publier maintenant : inchange (rw_gazette_publish), avec en plus l'annonce Discord si un webhook est enregistre.
--  * Programmer : rw_gazette_schedule garde la gazette en attente ; une tache pg_cron la publie a l'heure dite
--    (verification chaque minute). 10 gazettes en attente au plus, 60 jours a l'avance au plus.
--  * Webhook Discord : enregistre par le Ministere depuis l'Atelier (jamais renvoye au navigateur).

create extension if not exists pg_cron;

-- Qui publie : mot de passe Gazette ou Ministere (pas le code professeur).
create or replace function private.gz_who(p_role text, p_name text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
begin
  if p_role = 'gazette' then
    err := private.check_code('gazette', p_secret);
    if err is null then return jsonb_build_object('who', 'Gazette'); end if;
  elsif p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
    if err is null then return jsonb_build_object('who', btrim(coalesce(p_name, ''))); end if;
  else
    err := 'Publication réservée à la Gazette et au Ministère.';
  end if;
  return jsonb_build_object('error', err);
end;
$$;

-- Verifie le contenu d'une gazette ; renvoie {img, ext, ticker} ou {error}.
create or replace function private.gz_check(p_journal text, p_title text, p_ticker text, p_image text, p_mime text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ext text;
  img text;
  lines jsonb;
begin
  if p_journal not in ('sorcier', 'gothique', 'poudlard') then
    return jsonb_build_object('error', 'Journal inconnu.');
  end if;
  ext := case p_mime when 'image/gif' then 'gif' when 'image/png' then 'png' end;
  if ext is null then
    return jsonb_build_object('error', 'Format d''image refusé (GIF ou PNG).');
  end if;
  img := regexp_replace(coalesce(p_image, ''), '^data:[^,]*,', '');
  if char_length(img) < 100 or char_length(img) > 8000000 then
    return jsonb_build_object('error', 'Image vide ou trop lourde (6 Mo au plus).');
  end if;
  if img !~ '^[A-Za-z0-9+/=\s]+$' then
    return jsonb_build_object('error', 'Image illisible (base64).');
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 200 then
    return jsonb_build_object('error', 'Titre manquant ou trop long.');
  end if;
  select coalesce(jsonb_agg(l), '[]'::jsonb) into lines from (
    select left(btrim(x), 160) as l from regexp_split_to_table(coalesce(p_ticker, ''), E'\n') as x
     where btrim(x) <> '' limit 10) s;
  return jsonb_build_object('img', regexp_replace(img, '\s', '', 'g'), 'ext', ext, 'ticker', lines);
end;
$$;

-- Annonce Discord (ne fait jamais echouer la publication).
create or replace function private.gz_discord(p_entry jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  hook text;
  repo text;
  site text;
  body jsonb;
begin
  select value into hook from private.settings where key = 'discord_webhook';
  if coalesce(hook, '') = '' then return; end if;
  repo := coalesce((select value from private.settings where key = 'gh_repo'), 'FeanorRp/ravenwood');
  site := 'https://' || lower(split_part(repo, '/', 1)) || '.github.io/' || split_part(repo, '/', 2) || '/#/gazette';
  body := jsonb_build_object('username', 'La Gazette', 'embeds', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
    'title', left(coalesce(nullif(p_entry->>'num', '') || ' · ', '') || (p_entry->>'title'), 250),
    'description', nullif(left((select string_agg('• ' || x, E'\n') from jsonb_array_elements_text(p_entry->'ticker') x), 2000), ''),
    'url', site,
    'color', case p_entry->>'journal' when 'poudlard' then 8002845 else 1774864 end,
    'image', jsonb_build_object('url', 'https://raw.githubusercontent.com/' || repo || '/main/content/gazette/' || (p_entry->>'id')),
    'footer', jsonb_build_object('text', case p_entry->>'journal' when 'poudlard' then 'La Gazette de Poudlard' else 'La Gazette du Sorcier' end || ' · aussi en jeu avec /gazette')))));
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '10000');
  perform extensions.http(('POST', hook, array[]::extensions.http_header[], 'application/json', body::text)::extensions.http_request);
exception when others then
  null;
end;
$$;

-- Publication proprement dite : image + editions.json dans le depot, puis annonce Discord.
create or replace function private.gz_publish_now(p_who text, p_journal text, p_num text, p_title text, p_ticker jsonb, p_img text, p_ext text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  fname text;
  r extensions.http_response;
  j jsonb;
  cur jsonb := '[]'::jsonb;
  sha text;
  entry jsonb;
begin
  fname := to_char(now() at time zone 'Europe/Paris', 'YYYYMMDD-HH24MISS') || '-' || p_journal || '.' || p_ext;
  begin
    r := private.gh('PUT', '/contents/content/gazette/' || fname, jsonb_build_object(
      'message', 'Gazette ' || coalesce(nullif(btrim(p_num), ''), '') || ' publiée dans le jeu par ' || p_who,
      'content', p_img, 'branch', 'main'));
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  if r.status not in (200, 201) then
    return jsonb_build_object('error', private.gh_err('image', r.status));
  end if;

  begin
    r := private.gh('GET', '/contents/content/gazette/editions.json?ref=main', null);
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  if r.status = 200 then
    j := r.content::jsonb;
    sha := j->>'sha';
    begin
      cur := private.b64_text(j->>'content')::jsonb;
      if jsonb_typeof(cur) <> 'array' then cur := '[]'::jsonb; end if;
    exception when others then
      cur := '[]'::jsonb;
    end;
  elsif r.status <> 404 then
    return jsonb_build_object('error', private.gh_err('editions', r.status));
  end if;

  entry := jsonb_build_object(
    'id', fname, 'image', 'gazette/' || fname, 'journal', p_journal,
    'num', left(btrim(coalesce(p_num, '')), 20), 'title', left(btrim(p_title), 200),
    'ticker', coalesce(p_ticker, '[]'::jsonb), 'date', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'by', p_who);
  select jsonb_agg(z.e order by z.o) into cur from (
    select s.e, s.o from (select entry as e, 0::bigint as o
                          union all
                          select t.e, t.ord from jsonb_array_elements(cur) with ordinality as t(e, ord)) s
     where s.o = 0 or s.e->>'id' is distinct from entry->>'id'
     order by s.o limit 30) z;

  begin
    r := private.gh('PUT', '/contents/content/gazette/editions.json', jsonb_strip_nulls(jsonb_build_object(
      'message', 'Gazette : nouvelle édition dans le jeu (' || left(btrim(p_title), 60) || ')',
      'content', private.text_b64(jsonb_pretty(cur)), 'sha', sha, 'branch', 'main')));
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  if r.status not in (200, 201) then
    return jsonb_build_object('error', private.gh_err('editions', r.status));
  end if;
  insert into private.settings values ('gz_last_publish', extract(epoch from now())::bigint::text)
    on conflict (key) do update set value = excluded.value;
  perform private.gz_discord(entry);
  return jsonb_build_object('ok', true, 'id', fname);
end;
$$;

-- Publier maintenant (meme signature qu'avant : l'Atelier n'a rien a changer).
create or replace function public.rw_gazette_publish(p_role text, p_name text, p_secret text, p_journal text,
                                                     p_num text, p_title text, p_ticker text,
                                                     p_image text, p_mime text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  w jsonb;
  c jsonb;
  last_pub timestamptz;
begin
  w := private.gz_who(p_role, p_name, p_secret);
  if w ? 'error' then return w; end if;
  c := private.gz_check(p_journal, p_title, p_ticker, p_image, p_mime);
  if c ? 'error' then return c; end if;
  select to_timestamp(value::bigint) into last_pub from private.settings where key = 'gz_last_publish';
  if last_pub is not null and last_pub > now() - interval '60 seconds' then
    return jsonb_build_object('error', 'Une gazette vient d''être publiée : attends une minute.');
  end if;
  return private.gz_publish_now(w->>'who', p_journal, p_num, p_title, c->'ticker', c->>'img', c->>'ext');
end;
$$;

-- File d'attente des gazettes programmees.
create table if not exists private.gz_queue (
  id bigserial primary key,
  run_at timestamptz not null,
  who text not null,
  journal text not null,
  num text,
  title text not null,
  ticker jsonb not null default '[]'::jsonb,
  img text,
  ext text not null,
  status text not null default 'pending',   -- pending, done, error, cancelled
  error text,
  created_at timestamptz not null default now()
);
alter table private.gz_queue enable row level security;

create or replace function public.rw_gazette_schedule(p_role text, p_name text, p_secret text, p_journal text,
                                                      p_num text, p_title text, p_ticker text,
                                                      p_image text, p_mime text, p_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  w jsonb;
  c jsonb;
  nid bigint;
begin
  w := private.gz_who(p_role, p_name, p_secret);
  if w ? 'error' then return w; end if;
  c := private.gz_check(p_journal, p_title, p_ticker, p_image, p_mime);
  if c ? 'error' then return c; end if;
  if p_at is null or p_at < now() + interval '2 minutes' or p_at > now() + interval '60 days' then
    return jsonb_build_object('error', 'Choisis une date entre dans 2 minutes et dans 60 jours.');
  end if;
  if (select count(*) from private.gz_queue where status = 'pending') >= 10 then
    return jsonb_build_object('error', 'Déjà 10 gazettes programmées : attends qu''une paraisse ou annules-en une.');
  end if;
  insert into private.gz_queue (run_at, who, journal, num, title, ticker, img, ext)
    values (p_at, w->>'who', p_journal, left(btrim(coalesce(p_num, '')), 20), left(btrim(p_title), 200), c->'ticker', c->>'img', c->>'ext')
    returning id into nid;
  return jsonb_build_object('ok', true, 'id', nid);
end;
$$;

-- Liste : gazettes en attente + 5 derniers passages (paru ou erreur).
create or replace function public.rw_gazette_queue(p_role text, p_name text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  w jsonb;
begin
  w := private.gz_who(p_role, p_name, p_secret);
  if w ? 'error' then return w; end if;
  return jsonb_build_object(
    'pending', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'at', run_at, 'journal', journal, 'num', num, 'title', title, 'by', who) order by run_at)
                         from private.gz_queue where status = 'pending'), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
                         select jsonb_build_object('id', id, 'at', run_at, 'title', title, 'status', status, 'error', error) as x
                           from private.gz_queue where status in ('done', 'error') order by run_at desc limit 5) s), '[]'::jsonb),
    'webhook', coalesce((select value from private.settings where key = 'discord_webhook'), '') <> '');
end;
$$;

create or replace function public.rw_gazette_unschedule(p_role text, p_name text, p_secret text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  w jsonb;
begin
  w := private.gz_who(p_role, p_name, p_secret);
  if w ? 'error' then return w; end if;
  update private.gz_queue set status = 'cancelled', img = null where id = p_id and status = 'pending';
  if not found then return jsonb_build_object('error', 'Gazette déjà parue ou introuvable.'); end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Webhook Discord (Ministere) : vide = plus d'annonce.
create or replace function public.rw_gazette_set_webhook(p_name text, p_password text, p_url text)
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
  insert into private.settings values ('discord_webhook', u) on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('ok', true);
end;
$$;

-- Tache de fond : publie la plus ancienne gazette arrivee a echeance (une par minute, comme a la main).
create or replace function private.gz_run_queue()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  q private.gz_queue;
  res jsonb;
begin
  select * into q from private.gz_queue where status = 'pending' and run_at <= now() order by run_at limit 1 for update skip locked;
  if not found then return; end if;
  res := private.gz_publish_now(q.who, q.journal, q.num, q.title, q.ticker, q.img, q.ext);
  if res ? 'error' then
    update private.gz_queue set status = 'error', error = left(res->>'error', 300), img = null where id = q.id;
  else
    update private.gz_queue set status = 'done', img = null where id = q.id;
  end if;
end;
$$;

revoke all on function private.gz_run_queue() from public;
revoke all on function public.rw_gazette_publish(text, text, text, text, text, text, text, text, text) from public, authenticated;
revoke all on function public.rw_gazette_schedule(text, text, text, text, text, text, text, text, text, timestamptz) from public, authenticated;
revoke all on function public.rw_gazette_queue(text, text, text) from public, authenticated;
revoke all on function public.rw_gazette_unschedule(text, text, text, bigint) from public, authenticated;
revoke all on function public.rw_gazette_set_webhook(text, text, text) from public, authenticated;
grant execute on function public.rw_gazette_publish(text, text, text, text, text, text, text, text, text) to anon;
grant execute on function public.rw_gazette_schedule(text, text, text, text, text, text, text, text, text, timestamptz) to anon;
grant execute on function public.rw_gazette_queue(text, text, text) to anon;
grant execute on function public.rw_gazette_unschedule(text, text, text, bigint) to anon;
grant execute on function public.rw_gazette_set_webhook(text, text, text) to anon;

-- La tache pg_cron (remplacee si elle existe deja).
select cron.unschedule(jobid) from cron.job where jobname = 'rw-gazette-programmee';
select cron.schedule('rw-gazette-programmee', '* * * * *', 'select private.gz_run_queue()');

notify pgrst, 'reload schema';
