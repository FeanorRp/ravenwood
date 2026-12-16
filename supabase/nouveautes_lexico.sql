-- Ravenwood : nouveautes reprises de Lexico Magique, en un seul script.
-- Supabase du projet RAVENWOOD > SQL Editor > coller tout > Run. Peut etre relance sans risque.
-- Ajoute des tables et des fonctions. Ne change ni les mots de passe, ni les professeurs, ni les suggestions.
-- Tout ou rien : en cas d'erreur, rien n'est applique.

begin;

-- ===== gazette_jeu.sql =====
-- Ravenwood : publier une Gazette dans le jeu (a coller une fois dans Supabase > SQL Editor > Run,
-- apres gazette_numeros.sql).
--  * L'Atelier envoie le GIF (ou PNG) de la gazette ; la fonction l'ecrit dans le depot GitHub
--    (content/gazette/<date>-<journal>.gif) et ajoute l'edition en tete de content/gazette/editions.json.
--  * GitHub Pages republie le site (1 a 2 minutes) ; le serveur du jeu lit gazette/editions.json.
--  * Reserve au mot de passe Gazette et au Ministere (pas au code professeur).
--  * Une publication par minute au plus ; 30 editions gardees dans editions.json (les images restent
--    dans l'historique du depot).

create or replace function public.rw_gazette_publish(p_role text, p_name text, p_secret text, p_journal text,
                                                     p_num text, p_title text, p_ticker text,
                                                     p_image text, p_mime text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  ext text;
  fname text;
  img text;
  r extensions.http_response;
  j jsonb;
  cur jsonb := '[]'::jsonb;
  sha text;
  entry jsonb;
  lines jsonb;
  last_pub timestamptz;
begin
  if p_role = 'gazette' then
    err := private.check_code('gazette', p_secret);
    who := 'Gazette';
  elsif p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
    who := btrim(coalesce(p_name, ''));
  else
    err := 'Publication réservée à la Gazette et au Ministère.';
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;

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

  select to_timestamp(value::bigint) into last_pub from private.settings where key = 'gz_last_publish';
  if last_pub is not null and last_pub > now() - interval '60 seconds' then
    return jsonb_build_object('error', 'Une gazette vient d''être publiée : attends une minute.');
  end if;
  -- Bandeau defilant : 10 lignes de 160 caracteres au plus.
  select coalesce(jsonb_agg(l), '[]'::jsonb) into lines from (
    select left(btrim(x), 160) as l from regexp_split_to_table(coalesce(p_ticker, ''), E'\n') as x
     where btrim(x) <> '' limit 10) s;

  fname := to_char(now() at time zone 'Europe/Paris', 'YYYYMMDD-HH24MISS') || '-' || p_journal || '.' || ext;

  -- 1. l'image
  begin
    r := private.gh('PUT', '/contents/content/gazette/' || fname, jsonb_build_object(
      'message', 'Gazette ' || coalesce(nullif(btrim(p_num), ''), '') || ' publiée dans le jeu par ' || who,
      'content', regexp_replace(img, '\s', '', 'g'), 'branch', 'main'));
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  if r.status not in (200, 201) then
    return jsonb_build_object('error', private.gh_err('image', r.status));
  end if;

  -- 2. la liste des editions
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
    'ticker', lines, 'date', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'by', who);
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
  -- Le delai d'une minute ne compte qu'apres une publication reussie.
  insert into private.settings values ('gz_last_publish', extract(epoch from now())::bigint::text)
    on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('ok', true, 'id', fname);
end;
$$;

revoke all on function public.rw_gazette_publish(text, text, text, text, text, text, text, text, text) from public, authenticated;
grant execute on function public.rw_gazette_publish(text, text, text, text, text, text, text, text, text) to anon;
notify pgrst, 'reload schema';

-- ===== gazette_retrait.sql =====
-- Ravenwood : retirer une Gazette publiee (a coller une fois dans Supabase > SQL Editor > Run,
-- apres gazette_jeu.sql).
--  * Reserve au Ministere (staff).
--  * Enleve l'edition de content/gazette/editions.json puis supprime son image du depot.
--    Le jeu et le site ne l'affichent plus apres la republication (1 a 2 minutes).
--  * L'image reste dans l'historique git du depot (seul un nettoyage manuel l'en retire).

create or replace function public.rw_gazette_remove(p_name text, p_password text, p_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  r extensions.http_response;
  j jsonb;
  cur jsonb;
  nxt jsonb;
  sha text;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if coalesce(p_id, '') !~ '^[0-9]{8}-[0-9]{6}-[a-z]+\.(gif|png)$' then
    return jsonb_build_object('error', 'Edition inconnue.');
  end if;

  -- 1. la liste des editions
  begin
    r := private.gh('GET', '/contents/content/gazette/editions.json?ref=main', null);
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  if r.status <> 200 then
    return jsonb_build_object('error', private.gh_err('editions', r.status));
  end if;
  j := r.content::jsonb;
  sha := j->>'sha';
  begin
    cur := private.b64_text(j->>'content')::jsonb;
    if jsonb_typeof(cur) <> 'array' then cur := '[]'::jsonb; end if;
  exception when others then
    cur := '[]'::jsonb;
  end;
  select coalesce(jsonb_agg(t.e order by t.ord), '[]'::jsonb) into nxt
    from jsonb_array_elements(cur) with ordinality as t(e, ord) where t.e->>'id' is distinct from p_id;
  if jsonb_array_length(nxt) <> jsonb_array_length(cur) then
    begin
      r := private.gh('PUT', '/contents/content/gazette/editions.json', jsonb_build_object(
        'message', 'Gazette : edition retiree (' || p_id || ') par ' || btrim(coalesce(p_name, '')),
        'content', private.text_b64(jsonb_pretty(nxt)), 'sha', sha, 'branch', 'main'));
    exception when others then
      return jsonb_build_object('error', SQLERRM);
    end;
    if r.status not in (200, 201) then
      return jsonb_build_object('error', private.gh_err('editions', r.status));
    end if;
  end if;

  -- 2. l'image (absente : deja supprimee, ce n'est pas une erreur)
  begin
    r := private.gh('GET', '/contents/content/gazette/' || p_id || '?ref=main', null);
    if r.status = 200 then
      r := private.gh('DELETE', '/contents/content/gazette/' || p_id, jsonb_build_object(
        'message', 'Gazette : image retiree (' || p_id || ')', 'sha', r.content::jsonb->>'sha', 'branch', 'main'));
      if r.status not in (200, 201) then
        return jsonb_build_object('error', private.gh_err('image', r.status));
      end if;
    end if;
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_gazette_remove(text, text, text) from public, authenticated;
grant execute on function public.rw_gazette_remove(text, text, text) to anon;
notify pgrst, 'reload schema';

-- ===== gazette_programme.sql =====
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

-- ===== gazette_test_webhook.sql =====
-- Ravenwood : tester le webhook Discord depuis l'Atelier (a coller une fois dans Supabase > SQL Editor > Run,
-- apres gazette_programme.sql).
--  * Reserve au Ministere (staff).
--  * Envoie un message d'essai dans le salon du webhook enregistre ; rien n'est publie en jeu.
--  * Un essai toutes les 10 secondes au plus.

create or replace function public.rw_gazette_test_webhook(p_name text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  hook text;
  last_try timestamptz;
  r extensions.http_response;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then return jsonb_build_object('error', err); end if;
  select value into hook from private.settings where key = 'discord_webhook';
  if coalesce(hook, '') = '' then
    return jsonb_build_object('error', 'Aucun webhook enregistré.');
  end if;
  select to_timestamp(value::bigint) into last_try from private.settings where key = 'gz_last_hooktest';
  if last_try is not null and last_try > now() - interval '10 seconds' then
    return jsonb_build_object('error', 'Attends quelques secondes avant un nouvel essai.');
  end if;
  insert into private.settings values ('gz_last_hooktest', extract(epoch from now())::bigint::text)
    on conflict (key) do update set value = excluded.value;
  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '10000');
    r := extensions.http(('POST', hook, array[]::extensions.http_header[], 'application/json',
      jsonb_build_object('username', 'La Gazette',
        'content', 'Message d''essai de l''Atelier (par ' || btrim(coalesce(p_name, '')) || ') : les prochaines gazettes seront annoncées ici.')::text)::extensions.http_request);
  exception when others then
    return jsonb_build_object('error', 'Discord injoignable : ' || SQLERRM);
  end;
  if r.status not between 200 and 299 then
    return jsonb_build_object('error', 'Discord a refusé le message (code ' || r.status ||
      case when r.status in (401, 404) then ' : webhook supprimé ou invalide' else '' end || ').');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_gazette_test_webhook(text, text) from public, authenticated;
grant execute on function public.rw_gazette_test_webhook(text, text) to anon;
notify pgrst, 'reload schema';

-- ===== infos_signalements.sql =====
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

-- ===== lectures_signalements.sql =====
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

-- ===== annonce_discord.sql =====
-- Ravenwood : envoyer l'annonce de l'accueil sur Discord (a coller une fois dans Supabase > SQL Editor > Run,
-- apres infos_signalements.sql et gazette_programme.sql).
--  * Reserve au Ministere (staff).
--  * Envoie l'annonce enregistree dans le salon du webhook de la Gazette, sans mention @everyone / @here.
--  * Un envoi toutes les 30 secondes au plus.

create or replace function public.rw_staff_announce_discord(p_name text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  hook text;
  a jsonb;
  last_try timestamptz;
  txt text;
  r extensions.http_response;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then return jsonb_build_object('error', err); end if;
  select value into hook from private.settings where key = 'discord_webhook';
  if coalesce(hook, '') = '' then
    return jsonb_build_object('error', 'Aucun webhook enregistré (Atelier Gazette).');
  end if;
  select value::jsonb into a from private.settings where key = 'announce';
  if a is null or coalesce(a->>'text', '') = '' then
    return jsonb_build_object('error', 'Aucune annonce enregistrée.');
  end if;
  select to_timestamp(value::bigint) into last_try from private.settings where key = 'an_last_discord';
  if last_try is not null and last_try > now() - interval '30 seconds' then
    return jsonb_build_object('error', 'Attends quelques secondes avant un nouvel envoi.');
  end if;
  insert into private.settings values ('an_last_discord', extract(epoch from now())::bigint::text)
    on conflict (key) do update set value = excluded.value;
  txt := '**Annonce du Ministère**' || E'\n' || (a->>'text') ||
    case when coalesce(a->>'until', '') <> '' then E'\n' || '_(jusqu''au ' || to_char((a->>'until')::date, 'DD/MM/YYYY') || ')_' else '' end;
  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '10000');
    r := extensions.http(('POST', hook, array[]::extensions.http_header[], 'application/json',
      jsonb_build_object('username', 'Ministère de la Magie', 'content', left(txt, 1900),
                         'allowed_mentions', jsonb_build_object('parse', '[]'::jsonb))::text)::extensions.http_request);
  exception when others then
    return jsonb_build_object('error', 'Discord injoignable : ' || SQLERRM);
  end;
  if r.status not between 200 and 299 then
    return jsonb_build_object('error', 'Discord a refusé le message (code ' || r.status ||
      case when r.status in (401, 404) then ' : webhook supprimé ou invalide' else '' end || ').');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_staff_announce_discord(text, text) from public, authenticated;
grant execute on function public.rw_staff_announce_discord(text, text) to anon;
notify pgrst, 'reload schema';

commit;
