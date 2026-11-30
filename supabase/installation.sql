-- =====================================================================================
-- RAVENWOOD : INSTALLATION COMPLETE DE LA BASE (Supabase > SQL Editor > coller tout > Run)
-- Regroupe, dans l'ordre, tous les fichiers du dossier supabase/. A lancer UNE fois sur un projet neuf.
-- Ensuite : remplir et lancer le bloc CONFIGURATION tout en bas (voir docs/REPRISE.md).
-- Genere a partir de : setup.sql, portail.sql, nouveaux_cours.sql, retrait.sql, ameliorations.sql, gazette.sql, gazette_numeros.sql, gazette_acces.sql
-- =====================================================================================


-- #####################################################################################
-- setup.sql
-- #####################################################################################
-- Ravenwood : suggestions du staff (a coller une fois dans Supabase > SQL Editor > Run).
-- Rien ici ne contient de mot de passe : ils sont definis ensuite avec rw_set_codes (voir README).
--
-- Securite :
--  * les donnees sont dans le schema "private", jamais expose par l'API ;
--  * le site n'appelle que 4 fonctions publiques (rw_submit, rw_admin_list, rw_admin_reject, rw_admin_accept) ;
--  * code staff et mot de passe admin sont stockes hashes (bcrypt), verifies cote serveur,
--    avec blocage apres trop d'echecs ;
--  * le jeton GitHub est dans le Vault et n'est lu que par rw_admin_accept.

create extension if not exists http with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (
  key text primary key,
  value text not null
);

create table if not exists private.attempts (
  at timestamptz not null default now(),
  kind text not null,
  ok boolean not null
);
create index if not exists attempts_at on private.attempts (kind, at);

create table if not exists private.suggestions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('cours', 'reglement')),
  target text not null check (target ~ '^[a-z0-9][a-z0-9-]{0,99}$'),
  author text not null check (char_length(author) between 1 and 60),
  comment text not null default '' check (char_length(comment) <= 1000),
  content text not null check (char_length(content) between 1 and 200000),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  decided_at timestamptz,
  error text
);
alter table private.suggestions enable row level security;
alter table private.settings enable row level security;
alter table private.attempts enable row level security;

-- Verifie un code (kind = 'staff' ou 'admin'). Bloque apres 10 echecs en 15 minutes.
create or replace function private.check_code(p_kind text, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  h text;
  fails int;
begin
  select count(*) into fails from private.attempts
   where kind = p_kind and not ok and at > now() - interval '15 minutes';
  if fails >= 10 then
    return 'Trop de tentatives, réessaie dans 15 minutes.';
  end if;
  select value into h from private.settings where key = p_kind || '_hash';
  if h is null then
    return 'Codes non configurés.';
  end if;
  if p_code is null or extensions.crypt(p_code, h) <> h then
    insert into private.attempts (kind, ok) values (p_kind, false);
    return case p_kind when 'admin' then 'Mot de passe incorrect.' else 'Code staff incorrect.' end;
  end if;
  delete from private.attempts where at < now() - interval '1 day';
  return null;
end;
$$;

-- A lancer par l'administrateur dans le SQL Editor (jamais accessible depuis le site).
create or replace function private.rw_set_codes(p_staff text, p_admin text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if char_length(p_admin) < 12 then
    raise exception 'Mot de passe admin trop court (12 caractères minimum).';
  end if;
  if char_length(p_staff) < 4 then
    raise exception 'Code staff trop court (4 caractères minimum).';
  end if;
  insert into private.settings values ('staff_hash', extensions.crypt(p_staff, extensions.gen_salt('bf', 10)))
    on conflict (key) do update set value = excluded.value;
  insert into private.settings values ('admin_hash', extensions.crypt(p_admin, extensions.gen_salt('bf', 10)))
    on conflict (key) do update set value = excluded.value;
  delete from private.attempts;
  return 'Codes enregistrés.';
end;
$$;

-- Staff : envoyer une suggestion.
create or replace function public.rw_submit(
  p_code text, p_kind text, p_target text, p_author text, p_comment text, p_content text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  recent int;
begin
  err := private.check_code('staff', p_code);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  select count(*) into recent from private.suggestions where created_at > now() - interval '1 hour';
  if recent >= 60 then
    return jsonb_build_object('error', 'Trop de suggestions cette heure-ci, réessaie plus tard.');
  end if;
  begin
    insert into private.suggestions (kind, target, author, comment, content)
    values (p_kind, p_target, trim(p_author), coalesce(trim(p_comment), ''), p_content);
  exception when check_violation or not_null_violation then
    return jsonb_build_object('error', 'Suggestion invalide (champ manquant ou trop long).');
  end;
  return jsonb_build_object('ok', true);
end;
$$;

-- Admin : lister les suggestions en attente et les 30 dernieres traitees.
create or replace function public.rw_admin_list(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
begin
  err := private.check_code('admin', p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  return jsonb_build_object(
    'pending', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at)
                         from private.suggestions s where s.status = 'pending'), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(to_jsonb(d) order by d.decided_at desc) from (
                        select id, created_at, kind, target, author, comment, status, decided_at, error
                        from private.suggestions where status <> 'pending'
                        order by decided_at desc limit 30) d), '[]'::jsonb));
end;
$$;

create or replace function public.rw_admin_reject(p_password text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
begin
  err := private.check_code('admin', p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  update private.suggestions set status = 'rejected', decided_at = now()
   where id = p_id and status = 'pending';
  return jsonb_build_object('ok', found);
end;
$$;

-- Admin : accepter = ecrire le fichier dans le depot GitHub (le site se reconstruit tout seul).
create or replace function public.rw_admin_accept(p_password text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  s private.suggestions;
  token text;
  path text;
  url text;
  hdrs extensions.http_header[];
  r extensions.http_response;
  j jsonb;
  cur text;
  fm text;
  newtext text;
begin
  err := private.check_code('admin', p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  select * into s from private.suggestions where id = p_id and status = 'pending' for update;
  if not found then
    return jsonb_build_object('error', 'Suggestion introuvable ou déjà traitée.');
  end if;
  select decrypted_secret into token from vault.decrypted_secrets where name = 'rw_github_token';
  if token is null then
    return jsonb_build_object('error', 'Jeton GitHub absent du Vault (rw_github_token).');
  end if;

  path := case s.kind when 'cours' then 'content/cours/' || s.target || '.md' else 'content/reglement.json' end;
  url := 'https://api.github.com/repos/FeanorRp/ravenwood/contents/' || path;
  hdrs := array[
    extensions.http_header('Authorization', 'Bearer ' || token),
    extensions.http_header('Accept', 'application/vnd.github+json'),
    extensions.http_header('User-Agent', 'ravenwood-suggestions'),
    extensions.http_header('X-GitHub-Api-Version', '2022-11-28')];
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');

  r := extensions.http(('GET', url || '?ref=main', hdrs, null, null)::extensions.http_request);
  if r.status <> 200 then
    return jsonb_build_object('error', 'GitHub (lecture) : HTTP ' || r.status);
  end if;
  j := r.content::jsonb;
  cur := convert_from(decode(replace(j->>'content', E'\n', ''), 'base64'), 'UTF8');

  if s.kind = 'cours' then
    fm := substring(replace(cur, E'\r\n', E'\n') from '^(---\n.*?\n---)');
    if fm is null then
      return jsonb_build_object('error', 'En-tête du cours introuvable.');
    end if;
    fm := regexp_replace(fm, '\ndate:[^\n]*', '');
    fm := regexp_replace(fm, '\n---$', E'\ndate: ' || to_char(now(), 'YYYY-MM-DD') || E'\n---');
    newtext := fm || E'\n\n' || btrim(replace(s.content, E'\r\n', E'\n'), E' \n') || E'\n';
  else
    begin
      perform s.content::jsonb;
    exception when others then
      return jsonb_build_object('error', 'Règlement invalide (JSON).');
    end;
    newtext := s.content;
  end if;

  r := extensions.http(('PUT', url, hdrs, 'application/json',
         jsonb_build_object(
           'message', 'Suggestion #' || s.id || ' de ' || s.author || ' : ' || path,
           'content', replace(encode(convert_to(newtext, 'UTF8'), 'base64'), E'\n', ''),
           'sha', j->>'sha',
           'branch', 'main')::text)::extensions.http_request);
  if r.status not in (200, 201) then
    update private.suggestions set error = 'GitHub HTTP ' || r.status where id = s.id;
    return jsonb_build_object('error', 'GitHub (écriture) : HTTP ' || r.status);
  end if;

  update private.suggestions set status = 'accepted', decided_at = now(), error = null where id = s.id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Droits : le site (role anon) ne peut appeler que les 4 fonctions publiques.
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.rw_submit(text, text, text, text, text, text) from public, authenticated;
revoke all on function public.rw_admin_list(text) from public, authenticated;
revoke all on function public.rw_admin_reject(text, bigint) from public, authenticated;
revoke all on function public.rw_admin_accept(text, bigint) from public, authenticated;
grant execute on function public.rw_submit(text, text, text, text, text, text) to anon;
grant execute on function public.rw_admin_list(text) to anon;
grant execute on function public.rw_admin_reject(text, bigint) to anon;
grant execute on function public.rw_admin_accept(text, bigint) to anon;

-- L'acceptation appelle GitHub deux fois : le delai par defaut du role anon (3 s) peut etre trop court.
alter role anon set statement_timeout = '20s';
notify pgrst, 'reload config';
notify pgrst, 'reload schema';


-- #####################################################################################
-- portail.sql
-- #####################################################################################
-- Ravenwood : portail (a coller une fois dans Supabase > SQL Editor > Run, apres setup.sql).
--  * Professeurs : code professeur (l'ancien "code staff") -> sommaire des suggestions en lecture + proposer.
--  * Staff : nom + mot de passe admin commun -> accepter / refuser. Le nom saisi est enregistre a chaque decision.

alter table private.suggestions add column if not exists decided_by text;

-- Message du code professeur
create or replace function private.check_code(p_kind text, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  h text;
  fails int;
begin
  select count(*) into fails from private.attempts
   where kind = p_kind and not ok and at > now() - interval '15 minutes';
  if fails >= 10 then
    return 'Trop de tentatives, réessaie dans 15 minutes.';
  end if;
  select value into h from private.settings where key = p_kind || '_hash';
  if h is null then
    return 'Codes non configurés.';
  end if;
  if p_code is null or extensions.crypt(p_code, h) <> h then
    insert into private.attempts (kind, ok) values (p_kind, false);
    return case p_kind when 'admin' then 'Mot de passe staff incorrect.' else 'Code professeur incorrect.' end;
  end if;
  delete from private.attempts where at < now() - interval '1 day';
  return null;
end;
$$;

-- Portail : connexion + sommaire. p_role = 'prof' (p_secret = code professeur) ou 'staff' (nom + mot de passe).
create or replace function public.rw_portal(p_role text, p_name text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
begin
  if p_role = 'staff' then
    if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then
      return jsonb_build_object('error', 'Indique ton nom (2 à 40 caractères).');
    end if;
    err := private.check_code('admin', p_secret);
    who := trim(p_name);
  else
    err := private.check_code('staff', p_secret);
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  return jsonb_build_object(
    'role', case when p_role = 'staff' then 'staff' else 'prof' end,
    'name', who,
    'pending', coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at)
                         from private.suggestions s where s.status = 'pending'), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(to_jsonb(d) order by d.decided_at desc) from (
                        select id, created_at, kind, target, author, comment, status, decided_at, decided_by
                        from private.suggestions where status <> 'pending'
                        order by decided_at desc limit 40) d), '[]'::jsonb));
end;
$$;

create or replace function public.rw_staff_reject(p_name text, p_password text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
begin
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then
    return jsonb_build_object('error', 'Indique ton nom (2 à 40 caractères).');
  end if;
  err := private.check_code('admin', p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  who := trim(p_name);
  update private.suggestions set status = 'rejected', decided_at = now(), decided_by = who
   where id = p_id and status = 'pending';
  return jsonb_build_object('ok', found);
end;
$$;

create or replace function public.rw_staff_accept(p_name text, p_password text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  s private.suggestions;
  token text;
  path text;
  url text;
  hdrs extensions.http_header[];
  r extensions.http_response;
  j jsonb;
  cur text;
  fm text;
  newtext text;
begin
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then
    return jsonb_build_object('error', 'Indique ton nom (2 à 40 caractères).');
  end if;
  err := private.check_code('admin', p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  who := trim(p_name);
  select * into s from private.suggestions where id = p_id and status = 'pending' for update;
  if not found then
    return jsonb_build_object('error', 'Suggestion introuvable ou déjà traitée.');
  end if;
  select decrypted_secret into token from vault.decrypted_secrets where name = 'rw_github_token';
  if token is null then
    return jsonb_build_object('error', 'Jeton GitHub absent du Vault (rw_github_token).');
  end if;

  path := case s.kind when 'cours' then 'content/cours/' || s.target || '.md' else 'content/reglement.json' end;
  url := 'https://api.github.com/repos/FeanorRp/ravenwood/contents/' || path;
  hdrs := array[
    extensions.http_header('Authorization', 'Bearer ' || token),
    extensions.http_header('Accept', 'application/vnd.github+json'),
    extensions.http_header('User-Agent', 'ravenwood-suggestions'),
    extensions.http_header('X-GitHub-Api-Version', '2022-11-28')];
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');

  r := extensions.http(('GET', url || '?ref=main', hdrs, null, null)::extensions.http_request);
  if r.status <> 200 then
    return jsonb_build_object('error', 'GitHub (lecture) : HTTP ' || r.status);
  end if;
  j := r.content::jsonb;
  cur := convert_from(decode(replace(j->>'content', E'\n', ''), 'base64'), 'UTF8');

  if s.kind = 'cours' then
    fm := substring(replace(cur, E'\r\n', E'\n') from '^(---\n.*?\n---)');
    if fm is null then
      return jsonb_build_object('error', 'En-tête du cours introuvable.');
    end if;
    fm := regexp_replace(fm, '\ndate:[^\n]*', '');
    fm := regexp_replace(fm, '\n---$', E'\ndate: ' || to_char(now(), 'YYYY-MM-DD') || E'\n---');
    newtext := fm || E'\n\n' || btrim(replace(s.content, E'\r\n', E'\n'), E' \n') || E'\n';
  else
    begin
      perform s.content::jsonb;
    exception when others then
      return jsonb_build_object('error', 'Règlement invalide (JSON).');
    end;
    newtext := s.content;
  end if;

  r := extensions.http(('PUT', url, hdrs, 'application/json',
         jsonb_build_object(
           'message', 'Suggestion #' || s.id || ' de ' || s.author || ', validée par ' || who || ' : ' || path,
           'content', replace(encode(convert_to(newtext, 'UTF8'), 'base64'), E'\n', ''),
           'sha', j->>'sha',
           'branch', 'main')::text)::extensions.http_request);
  if r.status not in (200, 201) then
    update private.suggestions set error = 'GitHub HTTP ' || r.status where id = s.id;
    return jsonb_build_object('error', 'GitHub (écriture) : HTTP ' || r.status);
  end if;

  update private.suggestions set status = 'accepted', decided_at = now(), decided_by = who, error = null where id = s.id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Anciennes fonctions admin remplacees par rw_portal / rw_staff_*.
drop function if exists public.rw_admin_list(text);
drop function if exists public.rw_admin_reject(text, bigint);
drop function if exists public.rw_admin_accept(text, bigint);

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.rw_portal(text, text, text) from public, authenticated;
revoke all on function public.rw_staff_reject(text, text, bigint) from public, authenticated;
revoke all on function public.rw_staff_accept(text, text, bigint) from public, authenticated;
grant execute on function public.rw_portal(text, text, text) to anon;
grant execute on function public.rw_staff_reject(text, text, bigint) to anon;
grant execute on function public.rw_staff_accept(text, text, bigint) to anon;

notify pgrst, 'reload schema';


-- #####################################################################################
-- nouveaux_cours.sql
-- #####################################################################################
-- Ravenwood : propositions de NOUVEAUX cours (a coller une fois dans Supabase > SQL Editor > Run,
-- apres setup.sql et portail.sql).
--  * kind = 'nouveau' : content = JSON {title, subject, year, summary, body}, target = nom du fichier.
--  * A l'acceptation, le fichier content/cours/<target>.md est CREE ; refuse s'il existe deja.

alter table private.suggestions drop constraint if exists suggestions_kind_check;
alter table private.suggestions add constraint suggestions_kind_check
  check (kind in ('cours', 'reglement', 'nouveau'));

create or replace function public.rw_staff_accept(p_name text, p_password text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  s private.suggestions;
  token text;
  path text;
  url text;
  hdrs extensions.http_header[];
  r extensions.http_response;
  j jsonb;
  c jsonb;
  cur text;
  fm text;
  newtext text;
  yr int;
  body jsonb;
begin
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then
    return jsonb_build_object('error', 'Indique ton nom (2 à 40 caractères).');
  end if;
  err := private.check_code('admin', p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  who := trim(p_name);
  select * into s from private.suggestions where id = p_id and status = 'pending' for update;
  if not found then
    return jsonb_build_object('error', 'Suggestion introuvable ou déjà traitée.');
  end if;
  select decrypted_secret into token from vault.decrypted_secrets where name = 'rw_github_token';
  if token is null then
    return jsonb_build_object('error', 'Jeton GitHub absent du Vault (rw_github_token).');
  end if;

  path := case s.kind when 'reglement' then 'content/reglement.json' else 'content/cours/' || s.target || '.md' end;
  url := 'https://api.github.com/repos/FeanorRp/ravenwood/contents/' || path;
  hdrs := array[
    extensions.http_header('Authorization', 'Bearer ' || token),
    extensions.http_header('Accept', 'application/vnd.github+json'),
    extensions.http_header('User-Agent', 'ravenwood-suggestions'),
    extensions.http_header('X-GitHub-Api-Version', '2022-11-28')];
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');

  r := extensions.http(('GET', url || '?ref=main', hdrs, null, null)::extensions.http_request);

  if s.kind = 'nouveau' then
    if r.status = 200 then
      return jsonb_build_object('error', 'Un cours portant ce nom existe déjà : rien n''a été écrasé.');
    elsif r.status <> 404 then
      return jsonb_build_object('error', 'GitHub (lecture) : HTTP ' || r.status);
    end if;
    begin
      c := s.content::jsonb;
    exception when others then
      return jsonb_build_object('error', 'Proposition invalide (JSON).');
    end;
    if char_length(btrim(coalesce(c->>'title', ''))) not between 2 and 120 then
      return jsonb_build_object('error', 'Titre manquant ou trop long.');
    end if;
    if coalesce(c->>'subject', '') not in ('Métamorphose', 'Sortilège', 'Défense contre les forces du mal', 'Potions',
        'Botanique', 'Histoire de la magie', 'Divination', 'Étude des créatures magiques', 'Étude moldue') then
      return jsonb_build_object('error', 'Discipline inconnue.');
    end if;
    begin
      yr := coalesce((c->>'year')::int, 0);
    exception when others then
      yr := 0;
    end;
    if yr not between 0 and 7 then yr := 0; end if;
    if char_length(btrim(coalesce(c->>'body', ''))) < 1 then
      return jsonb_build_object('error', 'Le contenu du cours est vide.');
    end if;
    -- to_jsonb(texte)::text donne une chaine entre guillemets, valide en YAML
    newtext := '---' || E'\n' ||
      'title: ' || to_jsonb(btrim(c->>'title'))::text || E'\n' ||
      'subject: ' || to_jsonb(c->>'subject')::text || E'\n' ||
      'year: ' || yr || E'\n' ||
      'summary: ' || to_jsonb(btrim(coalesce(c->>'summary', '')))::text || E'\n' ||
      'author: ' || to_jsonb(s.author)::text || E'\n' ||
      'date: ' || to_char(now(), 'YYYY-MM-DD') || E'\n---\n\n' ||
      btrim(replace(c->>'body', E'\r\n', E'\n'), E' \n') || E'\n';
    body := jsonb_build_object(
      'message', 'Nouveau cours #' || s.id || ' de ' || s.author || ', validé par ' || who || ' : ' || path,
      'content', replace(encode(convert_to(newtext, 'UTF8'), 'base64'), E'\n', ''),
      'branch', 'main');
  else
    if r.status <> 200 then
      return jsonb_build_object('error', 'GitHub (lecture) : HTTP ' || r.status);
    end if;
    j := r.content::jsonb;
    cur := convert_from(decode(replace(j->>'content', E'\n', ''), 'base64'), 'UTF8');
    if s.kind = 'cours' then
      fm := substring(replace(cur, E'\r\n', E'\n') from '^(---\n.*?\n---)');
      if fm is null then
        return jsonb_build_object('error', 'En-tête du cours introuvable.');
      end if;
      fm := regexp_replace(fm, '\ndate:[^\n]*', '');
      fm := regexp_replace(fm, '\n---$', E'\ndate: ' || to_char(now(), 'YYYY-MM-DD') || E'\n---');
      newtext := fm || E'\n\n' || btrim(replace(s.content, E'\r\n', E'\n'), E' \n') || E'\n';
    else
      begin
        perform s.content::jsonb;
      exception when others then
        return jsonb_build_object('error', 'Règlement invalide (JSON).');
      end;
      newtext := s.content;
    end if;
    body := jsonb_build_object(
      'message', 'Suggestion #' || s.id || ' de ' || s.author || ', validée par ' || who || ' : ' || path,
      'content', replace(encode(convert_to(newtext, 'UTF8'), 'base64'), E'\n', ''),
      'sha', j->>'sha',
      'branch', 'main');
  end if;

  r := extensions.http(('PUT', url, hdrs, 'application/json', body::text)::extensions.http_request);
  if r.status not in (200, 201) then
    update private.suggestions set error = 'GitHub HTTP ' || r.status where id = s.id;
    return jsonb_build_object('error', 'GitHub (écriture) : HTTP ' || r.status);
  end if;

  update private.suggestions set status = 'accepted', decided_at = now(), decided_by = who, error = null where id = s.id;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_staff_accept(text, text, bigint) from public, authenticated;
grant execute on function public.rw_staff_accept(text, text, bigint) to anon;
notify pgrst, 'reload schema';


-- #####################################################################################
-- retrait.sql
-- #####################################################################################
-- Ravenwood : retrait d'un cours par le staff (a coller une fois dans Supabase > SQL Editor > Run,
-- apres setup.sql, portail.sql et nouveaux_cours.sql).
--  * Le fichier n'est PAS supprime : son en-tete recoit "retire: true" et le site ne l'affiche plus.
--    Pour le restaurer : retirer cette ligne du fichier dans le depot GitHub.
--  * Le retrait est inscrit dans l'historique (kind 'retrait', valide par le nom du staff).
--  * Les suggestions en attente sur ce cours sont refusees automatiquement.

alter table private.suggestions drop constraint if exists suggestions_kind_check;
alter table private.suggestions add constraint suggestions_kind_check
  check (kind in ('cours', 'reglement', 'nouveau', 'retrait'));

create or replace function public.rw_staff_remove(p_name text, p_password text, p_target text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  token text;
  path text;
  url text;
  hdrs extensions.http_header[];
  r extensions.http_response;
  j jsonb;
  cur text;
  fm text;
  rest text;
  newtext text;
begin
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then
    return jsonb_build_object('error', 'Indique ton nom (2 à 40 caractères).');
  end if;
  err := private.check_code('admin', p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  who := trim(p_name);
  if p_target is null or p_target !~ '^[a-z0-9][a-z0-9-]{0,99}$' then
    return jsonb_build_object('error', 'Cours invalide.');
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 1000 then
    return jsonb_build_object('error', 'Indique la raison du retrait.');
  end if;
  select decrypted_secret into token from vault.decrypted_secrets where name = 'rw_github_token';
  if token is null then
    return jsonb_build_object('error', 'Jeton GitHub absent du Vault (rw_github_token).');
  end if;

  path := 'content/cours/' || p_target || '.md';
  url := 'https://api.github.com/repos/FeanorRp/ravenwood/contents/' || path;
  hdrs := array[
    extensions.http_header('Authorization', 'Bearer ' || token),
    extensions.http_header('Accept', 'application/vnd.github+json'),
    extensions.http_header('User-Agent', 'ravenwood-suggestions'),
    extensions.http_header('X-GitHub-Api-Version', '2022-11-28')];
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');

  r := extensions.http(('GET', url || '?ref=main', hdrs, null, null)::extensions.http_request);
  if r.status = 404 then
    return jsonb_build_object('error', 'Cours introuvable.');
  elsif r.status <> 200 then
    return jsonb_build_object('error', 'GitHub (lecture) : HTTP ' || r.status);
  end if;
  j := r.content::jsonb;
  cur := replace(convert_from(decode(replace(j->>'content', E'\n', ''), 'base64'), 'UTF8'), E'\r\n', E'\n');
  fm := substring(cur from '^(---\n.*?\n---)');
  if fm is null then
    return jsonb_build_object('error', 'En-tête du cours introuvable.');
  end if;
  rest := substring(cur from char_length(fm) + 1);
  fm := regexp_replace(fm, '\nretire:[^\n]*', '', 'g');
  fm := regexp_replace(fm, '\n---$', E'\nretire: true\n---');
  newtext := fm || rest;

  r := extensions.http(('PUT', url, hdrs, 'application/json',
         jsonb_build_object(
           'message', 'Cours retiré par ' || who || ' : ' || path || ' (' || btrim(p_reason) || ')',
           'content', replace(encode(convert_to(newtext, 'UTF8'), 'base64'), E'\n', ''),
           'sha', j->>'sha',
           'branch', 'main')::text)::extensions.http_request);
  if r.status not in (200, 201) then
    return jsonb_build_object('error', 'GitHub (écriture) : HTTP ' || r.status);
  end if;

  update private.suggestions set status = 'rejected', decided_at = now(), decided_by = who,
         error = 'Cours retiré'
   where status = 'pending' and kind = 'cours' and target = p_target;
  insert into private.suggestions (kind, target, author, comment, content, status, decided_at, decided_by)
  values ('retrait', p_target, who, btrim(p_reason), '-', 'accepted', now(), who);
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_staff_remove(text, text, text, text) from public, authenticated;
grant execute on function public.rw_staff_remove(text, text, text, text) to anon;
notify pgrst, 'reload schema';


-- #####################################################################################
-- ameliorations.sql
-- #####################################################################################
-- Ravenwood : ameliorations (a coller une fois dans Supabase > SQL Editor > Run,
-- apres setup.sql, portail.sql, nouveaux_cours.sql et retrait.sql).
--  * Conflits : chaque suggestion garde la version de depart ; si le cours a change depuis,
--    l'acceptation est bloquee et le staff voit les deux changements (il peut forcer).
--  * Titre, resume et annee modifiables par suggestion (colonne meta).
--  * Blocage apres 10 erreurs de code : par adresse IP (et 100 erreurs au total en 15 min).
--  * Envois limites a 15 par heure et par adresse IP (60 au total), 100 suggestions en attente maximum.
--  * Note du staff au refus, restauration d'un cours retire, changement des codes depuis le portail.
--  * Messages clairs si le jeton GitHub expire + date d'expiration affichee au staff.
--  * rw_ping : appele chaque jour par GitHub Actions pour que Supabase ne se mette pas en pause.

alter table private.suggestions add column if not exists base text;
alter table private.suggestions add column if not exists meta jsonb;
alter table private.suggestions add column if not exists note text;
alter table private.attempts add column if not exists ip text;
create index if not exists suggestions_created on private.suggestions (created_at);

alter table private.suggestions drop constraint if exists suggestions_kind_check;
alter table private.suggestions add constraint suggestions_kind_check
  check (kind in ('cours', 'reglement', 'nouveau', 'retrait', 'restauration', 'codes'));

-- Adresse du visiteur (transmise par la passerelle Supabase). 'inconnue' si absente.
create or replace function private.client_ip()
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  h json;
  v text;
begin
  begin
    h := current_setting('request.headers', true)::json;
  exception when others then
    h := null;
  end;
  if h is null then
    return 'inconnue';
  end if;
  v := coalesce(h->>'cf-connecting-ip', h->>'x-real-ip', split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1));
  v := btrim(coalesce(v, ''));
  return case when v = '' then 'inconnue' else left(v, 64) end;
end;
$$;

create or replace function private.check_code(p_kind text, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  h text;
  me text := private.client_ip();
  mine int;
  total int;
begin
  select count(*) filter (where ip = me), count(*) into mine, total from private.attempts
   where kind = p_kind and not ok and at > now() - interval '15 minutes';
  if mine >= 10 or total >= 100 then
    return 'Trop de tentatives, réessaie dans 15 minutes.';
  end if;
  select value into h from private.settings where key = p_kind || '_hash';
  if h is null then
    return 'Codes non configurés.';
  end if;
  if p_code is null or extensions.crypt(p_code, h) <> h then
    insert into private.attempts (kind, ok, ip) values (p_kind, false, me);
    return case p_kind when 'admin' then 'Mot de passe staff incorrect.' else 'Code professeur incorrect.' end;
  end if;
  delete from private.attempts where at < now() - interval '1 day';
  return null;
end;
$$;

-- Verification commune aux actions du staff (nom + mot de passe).
create or replace function private.check_staff(p_name text, p_password text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 40 then
    return 'Indique ton nom (2 à 40 caractères).';
  end if;
  return private.check_code('admin', p_password);
end;
$$;

-- Message lisible pour une erreur GitHub.
create or replace function private.gh_err(p_step text, p_status int)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_status
    when 401 then 'Le jeton GitHub a expiré ou a été révoqué : il faut en créer un nouveau (voir README, section Jeton GitHub).'
    when 403 then 'Le jeton GitHub n''a pas le droit d''écrire dans le dépôt (HTTP 403). Vérifie ses permissions (Contents : Read and write).'
    when 409 then 'Le fichier a changé sur GitHub pendant l''envoi : réessaie.'
    else 'GitHub (' || p_step || ') : HTTP ' || p_status
  end;
$$;

-- Appel GitHub (contents API) avec le jeton du Vault. Retient la date d'expiration du jeton.
create or replace function private.gh(p_method text, p_path text, p_body jsonb)
returns extensions.http_response
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text;
  url text;
  hdrs extensions.http_header[];
  r extensions.http_response;
  exp text;
begin
  select decrypted_secret into token from vault.decrypted_secrets where name = 'rw_github_token';
  if token is null then
    raise exception 'Jeton GitHub absent du Vault (rw_github_token).';
  end if;
  -- depot GitHub du site : reglage 'gh_repo' (FeanorRp/ravenwood par defaut)
  url := 'https://api.github.com/repos/' || coalesce((select value from private.settings where key = 'gh_repo'), 'FeanorRp/ravenwood') || p_path;
  hdrs := array[
    extensions.http_header('Authorization', 'Bearer ' || token),
    extensions.http_header('Accept', 'application/vnd.github+json'),
    extensions.http_header('User-Agent', 'ravenwood-suggestions'),
    extensions.http_header('X-GitHub-Api-Version', '2022-11-28')];
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');
  if p_body is null then
    r := extensions.http((p_method, url, hdrs, null, null)::extensions.http_request);
  else
    r := extensions.http((p_method, url, hdrs, 'application/json', p_body::text)::extensions.http_request);
  end if;
  select x.value into exp from unnest(r.headers) x where lower(x.field) = 'github-authentication-token-expiration' limit 1;
  if exp is not null then
    insert into private.settings values ('gh_token_expiry', exp) on conflict (key) do update set value = excluded.value;
  end if;
  insert into private.settings values ('gh_checked', to_char(now(), 'YYYY-MM-DD'))
    on conflict (key) do update set value = excluded.value;
  return r;
end;
$$;

create or replace function private.b64_text(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(convert_from(decode(replace(p, E'\n', ''), 'base64'), 'UTF8'), E'\r\n', E'\n');
$$;

create or replace function private.text_b64(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(encode(convert_to(p, 'UTF8'), 'base64'), E'\n', '');
$$;

-- Remplace (ou ajoute) une ligne "cle: valeur" dans l'en-tete YAML (valeur deja formatee).
create or replace function private.fm_set(p_fm text, p_key text, p_val text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(regexp_replace(p_fm, E'\n' || p_key || E':[^\n]*', '', 'g'),
                        E'\n---$', E'\n' || p_key || ': ' || replace(p_val, '\', '\\') || E'\n---');
$$;

create or replace function private.norm_body(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(replace(coalesce(p, ''), E'\r\n', E'\n'), E' \n\t\r');
$$;

-- Envoyer une suggestion (professeurs).
drop function if exists public.rw_submit(text, text, text, text, text, text);
create or replace function public.rw_submit(
  p_code text, p_kind text, p_target text, p_author text, p_comment text, p_content text,
  p_base text default null, p_meta jsonb default null)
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
  m jsonb;
  yr int;
begin
  err := private.check_code('staff', p_code);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if p_kind not in ('cours', 'reglement', 'nouveau') then
    return jsonb_build_object('error', 'Type de suggestion invalide.');
  end if;
  select count(*) filter (where ip = me), count(*) into mine, total from private.attempts
   where kind = 'submit' and at > now() - interval '1 hour';
  if mine >= 15 or total >= 60 then
    return jsonb_build_object('error', 'Trop de suggestions cette heure-ci, réessaie plus tard.');
  end if;
  select count(*) into waiting from private.suggestions where status = 'pending';
  if waiting >= 100 then
    return jsonb_build_object('error', 'Trop de suggestions en attente : le staff doit d''abord en traiter.');
  end if;
  if p_meta is not null and p_kind = 'cours' and jsonb_typeof(p_meta) = 'object' then
    if char_length(btrim(coalesce(p_meta->>'title', ''))) not between 2 and 120 then
      return jsonb_build_object('error', 'Titre manquant ou trop long (120 caractères maximum).');
    end if;
    if char_length(btrim(coalesce(p_meta->>'summary', ''))) > 300 then
      return jsonb_build_object('error', 'Résumé trop long (300 caractères maximum).');
    end if;
    begin
      yr := coalesce((p_meta->>'year')::int, 0);
    exception when others then
      yr := 0;
    end;
    if yr not between 0 and 7 then yr := 0; end if;
    m := jsonb_build_object('title', btrim(p_meta->>'title'), 'summary', btrim(coalesce(p_meta->>'summary', '')), 'year', yr);
  end if;
  begin
    insert into private.suggestions (kind, target, author, comment, content, base, meta)
    values (p_kind, p_target, trim(p_author), coalesce(trim(p_comment), ''), p_content,
            case when p_kind = 'nouveau' then null else left(p_base, 200000) end, m);
  exception when check_violation or not_null_violation then
    return jsonb_build_object('error', 'Suggestion invalide (champ manquant ou trop long).');
  end;
  insert into private.attempts (kind, ok, ip) values ('submit', true, me);
  return jsonb_build_object('ok', true);
end;
$$;

-- Portail : connexion + sommaire (+ etat du jeton GitHub pour le staff).
create or replace function public.rw_portal(p_role text, p_name text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  r extensions.http_response;
  gh_status int;
begin
  if p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
    who := btrim(p_name);
  else
    err := private.check_code('staff', p_secret);
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if p_role = 'staff' and coalesce((select value from private.settings where key = 'gh_checked'), '') <> to_char(now(), 'YYYY-MM-DD') then
    begin
      r := private.gh('GET', '', null);
      gh_status := r.status;
      insert into private.settings values ('gh_status', r.status::text) on conflict (key) do update set value = excluded.value;
    exception when others then
      null;
    end;
  end if;
  return jsonb_build_object(
    'role', case when p_role = 'staff' then 'staff' else 'prof' end,
    'name', who,
    'token_expiry', case when p_role = 'staff' then (select value from private.settings where key = 'gh_token_expiry') end,
    'token_status', case when p_role = 'staff' then (select value from private.settings where key = 'gh_status') end,
    'pending', coalesce((select jsonb_agg(to_jsonb(s) - 'error' || jsonb_build_object('error', case when p_role = 'staff' then s.error end)
                         order by s.created_at)
                         from private.suggestions s where s.status = 'pending'), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(to_jsonb(d) order by d.decided_at desc) from (
                        select id, created_at, kind, target, author, comment, status, decided_at, decided_by, note, meta
                        from private.suggestions where status <> 'pending'
                        order by decided_at desc limit 60) d), '[]'::jsonb));
end;
$$;

drop function if exists public.rw_staff_reject(text, text, bigint);
create or replace function public.rw_staff_reject(p_name text, p_password text, p_id bigint, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  update private.suggestions set status = 'rejected', decided_at = now(), decided_by = btrim(p_name),
         note = nullif(left(btrim(coalesce(p_note, '')), 1000), '')
   where id = p_id and status = 'pending';
  return jsonb_build_object('ok', found);
end;
$$;

drop function if exists public.rw_staff_accept(text, text, bigint);
create or replace function public.rw_staff_accept(p_name text, p_password text, p_id bigint, p_force boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  s private.suggestions;
  path text;
  r extensions.http_response;
  j jsonb;
  c jsonb;
  cur text;
  fm text;
  curbody text;
  newtext text;
  yr int;
  body jsonb;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  who := btrim(p_name);
  select * into s from private.suggestions where id = p_id and status = 'pending' for update;
  if not found then
    return jsonb_build_object('error', 'Suggestion introuvable ou déjà traitée.');
  end if;

  path := case s.kind when 'reglement' then 'content/reglement.json' else 'content/cours/' || s.target || '.md' end;
  begin
    r := private.gh('GET', '/contents/' || path || '?ref=main', null);
  exception when others then
    return jsonb_build_object('error', SQLERRM);
  end;

  if s.kind = 'nouveau' then
    if r.status = 200 then
      return jsonb_build_object('error', 'Un cours portant ce nom existe déjà : rien n''a été écrasé.');
    elsif r.status <> 404 then
      return jsonb_build_object('error', private.gh_err('lecture', r.status));
    end if;
    begin
      c := s.content::jsonb;
    exception when others then
      return jsonb_build_object('error', 'Proposition invalide (JSON).');
    end;
    if char_length(btrim(coalesce(c->>'title', ''))) not between 2 and 120 then
      return jsonb_build_object('error', 'Titre manquant ou trop long.');
    end if;
    if coalesce(c->>'subject', '') not in ('Métamorphose', 'Sortilège', 'Défense contre les forces du mal', 'Potions',
        'Botanique', 'Histoire de la magie', 'Divination', 'Étude des créatures magiques', 'Étude moldue') then
      return jsonb_build_object('error', 'Discipline inconnue.');
    end if;
    begin
      yr := coalesce((c->>'year')::int, 0);
    exception when others then
      yr := 0;
    end;
    if yr not between 0 and 7 then yr := 0; end if;
    if char_length(btrim(coalesce(c->>'body', ''))) < 1 then
      return jsonb_build_object('error', 'Le contenu du cours est vide.');
    end if;
    newtext := '---' || E'\n' ||
      'title: ' || to_jsonb(btrim(c->>'title'))::text || E'\n' ||
      'subject: ' || to_jsonb(c->>'subject')::text || E'\n' ||
      'year: ' || yr || E'\n' ||
      'summary: ' || to_jsonb(btrim(coalesce(c->>'summary', '')))::text || E'\n' ||
      'author: ' || to_jsonb(s.author)::text || E'\n' ||
      'date: ' || to_char(now(), 'YYYY-MM-DD') || E'\n---\n\n' ||
      private.norm_body(c->>'body') || E'\n';
    body := jsonb_build_object(
      'message', 'Nouveau cours #' || s.id || ' de ' || s.author || ', validé par ' || who || ' : ' || path,
      'content', private.text_b64(newtext),
      'branch', 'main');
  else
    if r.status = 404 then
      return jsonb_build_object('error', 'Ce cours n''existe plus.');
    elsif r.status <> 200 then
      return jsonb_build_object('error', private.gh_err('lecture', r.status));
    end if;
    j := r.content::jsonb;
    cur := private.b64_text(j->>'content');
    if s.kind = 'cours' then
      fm := substring(cur from '^(---\n.*?\n---)');
      if fm is null then
        return jsonb_build_object('error', 'En-tête du cours introuvable.');
      end if;
      if fm ~ '\nretire:\s*true' then
        return jsonb_build_object('error', 'Ce cours a été retiré : restaure-le d''abord.');
      end if;
      curbody := private.norm_body(substring(cur from char_length(fm) + 1));
      if s.base is not null and not p_force and private.norm_body(s.base) <> curbody then
        return jsonb_build_object('error', 'Le cours a été modifié depuis cette proposition.', 'conflict', true, 'current', curbody);
      end if;
      fm := private.fm_set(fm, 'date', to_char(now(), 'YYYY-MM-DD'));
      if s.meta is not null then
        fm := private.fm_set(fm, 'title', to_jsonb(s.meta->>'title')::text);
        fm := private.fm_set(fm, 'summary', to_jsonb(coalesce(s.meta->>'summary', ''))::text);
        fm := private.fm_set(fm, 'year', coalesce((s.meta->>'year')::int, 0)::text);
      end if;
      newtext := fm || E'\n\n' || private.norm_body(s.content) || E'\n';
    else
      begin
        perform s.content::jsonb;
      exception when others then
        return jsonb_build_object('error', 'Règlement invalide (JSON).');
      end;
      begin
        if s.base is not null and not p_force and s.base::jsonb <> cur::jsonb then
          return jsonb_build_object('error', 'Le règlement a été modifié depuis cette proposition.', 'conflict', true, 'current', cur);
        end if;
      exception when invalid_text_representation then
        null;
      end;
      newtext := s.content;
    end if;
    body := jsonb_build_object(
      'message', 'Suggestion #' || s.id || ' de ' || s.author || ', validée par ' || who || ' : ' || path,
      'content', private.text_b64(newtext),
      'sha', j->>'sha',
      'branch', 'main');
  end if;

  r := private.gh('PUT', '/contents/' || path, body);
  if r.status not in (200, 201) then
    update private.suggestions set error = private.gh_err('écriture', r.status) where id = s.id;
    return jsonb_build_object('error', private.gh_err('écriture', r.status));
  end if;

  update private.suggestions set status = 'accepted', decided_at = now(), decided_by = who, error = null where id = s.id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Retirer / restaurer un cours (le fichier reste dans le depot, seule la ligne "retire: true" change).
create or replace function private.set_retired(p_who text, p_target text, p_retire boolean, p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  path text;
  r extensions.http_response;
  j jsonb;
  cur text;
  fm text;
  rest text;
begin
  if p_target is null or p_target !~ '^[a-z0-9][a-z0-9-]{0,99}$' then
    return 'Cours invalide.';
  end if;
  path := 'content/cours/' || p_target || '.md';
  begin
    r := private.gh('GET', '/contents/' || path || '?ref=main', null);
  exception when others then
    return SQLERRM;
  end;
  if r.status = 404 then
    return 'Cours introuvable.';
  elsif r.status <> 200 then
    return private.gh_err('lecture', r.status);
  end if;
  j := r.content::jsonb;
  cur := private.b64_text(j->>'content');
  fm := substring(cur from '^(---\n.*?\n---)');
  if fm is null then
    return 'En-tête du cours introuvable.';
  end if;
  rest := substring(cur from char_length(fm) + 1);
  if not p_retire and fm !~ '\nretire:\s*true' then
    return 'Ce cours n''est pas retiré.';
  end if;
  fm := regexp_replace(fm, '\nretire:[^\n]*', '', 'g');
  if p_retire then
    fm := regexp_replace(fm, '\n---$', E'\nretire: true\n---');
  end if;
  r := private.gh('PUT', '/contents/' || path, jsonb_build_object(
         'message', (case when p_retire then 'Cours retiré par ' else 'Cours restauré par ' end) || p_who || ' : ' || path ||
                    coalesce(' (' || nullif(btrim(p_reason), '') || ')', ''),
         'content', private.text_b64(fm || rest),
         'sha', j->>'sha',
         'branch', 'main'));
  if r.status not in (200, 201) then
    return private.gh_err('écriture', r.status);
  end if;
  return null;
end;
$$;

create or replace function public.rw_staff_remove(p_name text, p_password text, p_target text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text := btrim(coalesce(p_name, ''));
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 1000 then
    return jsonb_build_object('error', 'Indique la raison du retrait.');
  end if;
  err := private.set_retired(who, p_target, true, p_reason);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  update private.suggestions set status = 'rejected', decided_at = now(), decided_by = who, note = 'Cours retiré'
   where status = 'pending' and kind = 'cours' and target = p_target;
  insert into private.suggestions (kind, target, author, comment, content, status, decided_at, decided_by)
  values ('retrait', p_target, who, btrim(p_reason), '-', 'accepted', now(), who);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rw_staff_restore(p_name text, p_password text, p_target text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text := btrim(coalesce(p_name, ''));
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  err := private.set_retired(who, p_target, false, null);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  insert into private.suggestions (kind, target, author, comment, content, status, decided_at, decided_by)
  values ('restauration', p_target, who, '', '-', 'accepted', now(), who);
  return jsonb_build_object('ok', true);
end;
$$;

-- Changer le code professeur et/ou le mot de passe staff (laisser vide = inchange).
create or replace function public.rw_staff_set_codes(p_name text, p_password text, p_prof_code text, p_staff_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text := btrim(coalesce(p_name, ''));
  what text[] := '{}';
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if coalesce(p_prof_code, '') = '' and coalesce(p_staff_password, '') = '' then
    return jsonb_build_object('error', 'Rien à changer.');
  end if;
  if coalesce(p_prof_code, '') <> '' and char_length(p_prof_code) not between 4 and 100 then
    return jsonb_build_object('error', 'Code professeur : 4 caractères minimum.');
  end if;
  if coalesce(p_staff_password, '') <> '' and char_length(p_staff_password) not between 10 and 200 then
    return jsonb_build_object('error', 'Mot de passe staff : 10 caractères minimum.');
  end if;
  if coalesce(p_prof_code, '') <> '' then
    update private.settings set value = extensions.crypt(p_prof_code, extensions.gen_salt('bf', 10)) where key = 'staff_hash';
    what := what || 'code professeur'::text;
  end if;
  if coalesce(p_staff_password, '') <> '' then
    update private.settings set value = extensions.crypt(p_staff_password, extensions.gen_salt('bf', 10)) where key = 'admin_hash';
    what := what || 'mot de passe staff'::text;
  end if;
  delete from private.attempts where not ok;
  insert into private.suggestions (kind, target, author, comment, content, status, decided_at, decided_by)
  values ('codes', 'codes', who, array_to_string(what, ' et ') || ' modifié', '-', 'accepted', now(), who);
  return jsonb_build_object('ok', true);
end;
$$;

-- Garde le projet actif (appele chaque jour par GitHub Actions). Ne renvoie aucune donnee.
create or replace function public.rw_ping()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object('ok', exists (select 1 from private.settings), 'ip', private.client_ip() <> 'inconnue');
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.rw_submit(text, text, text, text, text, text, text, jsonb) from public, authenticated;
revoke all on function public.rw_portal(text, text, text) from public, authenticated;
revoke all on function public.rw_staff_reject(text, text, bigint, text) from public, authenticated;
revoke all on function public.rw_staff_accept(text, text, bigint, boolean) from public, authenticated;
revoke all on function public.rw_staff_remove(text, text, text, text) from public, authenticated;
revoke all on function public.rw_staff_restore(text, text, text) from public, authenticated;
revoke all on function public.rw_staff_set_codes(text, text, text, text) from public, authenticated;
revoke all on function public.rw_ping() from public, authenticated;
grant execute on function public.rw_submit(text, text, text, text, text, text, text, jsonb) to anon;
grant execute on function public.rw_portal(text, text, text) to anon;
grant execute on function public.rw_staff_reject(text, text, bigint, text) to anon;
grant execute on function public.rw_staff_accept(text, text, bigint, boolean) to anon;
grant execute on function public.rw_staff_remove(text, text, text, text) to anon;
grant execute on function public.rw_staff_restore(text, text, text) to anon;
grant execute on function public.rw_staff_set_codes(text, text, text, text) to anon;
grant execute on function public.rw_ping() to anon;
notify pgrst, 'reload schema';


-- #####################################################################################
-- gazette.sql
-- #####################################################################################
-- Ravenwood : acces "Gazette" (a coller une fois dans Supabase > SQL Editor > Run, apres ameliorations.sql).
--  * Troisieme connexion au portail : mot de passe Gazette -> uniquement l'Atelier Gazette.
--  * Le mot de passe Gazette se definit dans le portail (staff > Gestion > Codes d'acces).

create or replace function private.check_code(p_kind text, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  h text;
  me text := private.client_ip();
  mine int;
  total int;
begin
  select count(*) filter (where ip = me), count(*) into mine, total from private.attempts
   where kind = p_kind and not ok and at > now() - interval '15 minutes';
  if mine >= 10 or total >= 100 then
    return 'Trop de tentatives, réessaie dans 15 minutes.';
  end if;
  select value into h from private.settings where key = p_kind || '_hash';
  if h is null then
    return case p_kind when 'gazette' then 'Mot de passe Gazette pas encore défini (staff : Portail > Codes d''accès).'
                       else 'Codes non configurés.' end;
  end if;
  if p_code is null or extensions.crypt(p_code, h) <> h then
    insert into private.attempts (kind, ok, ip) values (p_kind, false, me);
    return case p_kind when 'admin' then 'Mot de passe staff incorrect.'
                       when 'gazette' then 'Mot de passe Gazette incorrect.'
                       else 'Code professeur incorrect.' end;
  end if;
  delete from private.attempts where at < now() - interval '1 day';
  return null;
end;
$$;

-- Portail : connexion Gazette = verification seule, aucune donnee renvoyee.
create or replace function public.rw_portal(p_role text, p_name text, p_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text;
  r extensions.http_response;
begin
  if p_role = 'gazette' then
    err := private.check_code('gazette', p_secret);
    if err is not null then
      return jsonb_build_object('error', err);
    end if;
    return jsonb_build_object('role', 'gazette');
  end if;
  if p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
    who := btrim(p_name);
  else
    err := private.check_code('staff', p_secret);
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if p_role = 'staff' and coalesce((select value from private.settings where key = 'gh_checked'), '') <> to_char(now(), 'YYYY-MM-DD') then
    begin
      r := private.gh('GET', '', null);
      insert into private.settings values ('gh_status', r.status::text) on conflict (key) do update set value = excluded.value;
    exception when others then
      null;
    end;
  end if;
  return jsonb_build_object(
    'role', case when p_role = 'staff' then 'staff' else 'prof' end,
    'name', who,
    'gazette_set', case when p_role = 'staff' then exists (select 1 from private.settings where key = 'gazette_hash') end,
    'token_expiry', case when p_role = 'staff' then (select value from private.settings where key = 'gh_token_expiry') end,
    'token_status', case when p_role = 'staff' then (select value from private.settings where key = 'gh_status') end,
    'pending', coalesce((select jsonb_agg(to_jsonb(s) - 'error' || jsonb_build_object('error', case when p_role = 'staff' then s.error end)
                         order by s.created_at)
                         from private.suggestions s where s.status = 'pending'), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(to_jsonb(d) order by d.decided_at desc) from (
                        select id, created_at, kind, target, author, comment, status, decided_at, decided_by, note, meta
                        from private.suggestions where status <> 'pending'
                        order by decided_at desc limit 60) d), '[]'::jsonb));
end;
$$;

-- Codes : ajout du mot de passe Gazette (laisser vide = inchange).
drop function if exists public.rw_staff_set_codes(text, text, text, text);
create or replace function public.rw_staff_set_codes(p_name text, p_password text, p_prof_code text, p_staff_password text,
                                                     p_gazette_password text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  who text := btrim(coalesce(p_name, ''));
  what text[] := '{}';
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if coalesce(p_prof_code, '') = '' and coalesce(p_staff_password, '') = '' and coalesce(p_gazette_password, '') = '' then
    return jsonb_build_object('error', 'Rien à changer.');
  end if;
  if coalesce(p_prof_code, '') <> '' and char_length(p_prof_code) not between 4 and 100 then
    return jsonb_build_object('error', 'Code professeur : 4 caractères minimum.');
  end if;
  if coalesce(p_staff_password, '') <> '' and char_length(p_staff_password) not between 10 and 200 then
    return jsonb_build_object('error', 'Mot de passe staff : 10 caractères minimum.');
  end if;
  if coalesce(p_gazette_password, '') <> '' and char_length(p_gazette_password) not between 4 and 100 then
    return jsonb_build_object('error', 'Mot de passe Gazette : 4 caractères minimum.');
  end if;
  if coalesce(p_prof_code, '') <> '' then
    update private.settings set value = extensions.crypt(p_prof_code, extensions.gen_salt('bf', 10)) where key = 'staff_hash';
    what := what || 'code professeur'::text;
  end if;
  if coalesce(p_staff_password, '') <> '' then
    update private.settings set value = extensions.crypt(p_staff_password, extensions.gen_salt('bf', 10)) where key = 'admin_hash';
    what := what || 'mot de passe staff'::text;
  end if;
  if coalesce(p_gazette_password, '') <> '' then
    insert into private.settings values ('gazette_hash', extensions.crypt(p_gazette_password, extensions.gen_salt('bf', 10)))
      on conflict (key) do update set value = excluded.value;
    what := what || 'mot de passe Gazette'::text;
  end if;
  delete from private.attempts where not ok;
  insert into private.suggestions (kind, target, author, comment, content, status, decided_at, decided_by)
  values ('codes', 'codes', who, array_to_string(what, ' et ') || ' modifié', '-', 'accepted', now(), who);
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.rw_portal(text, text, text) from public, authenticated;
revoke all on function public.rw_staff_set_codes(text, text, text, text, text) from public, authenticated;
grant execute on function public.rw_portal(text, text, text) to anon;
grant execute on function public.rw_staff_set_codes(text, text, text, text, text) to anon;
notify pgrst, 'reload schema';


-- #####################################################################################
-- gazette_numeros.sql
-- #####################################################################################
-- Ravenwood : numeros de Gazette partages (a coller une fois dans Supabase > SQL Editor > Run, apres gazette.sql).
--  * Un compteur par journal (la Gazette du Sorcier, ses deux styles partagent le meme).
--  * L'atelier lit le dernier numero pour proposer le suivant, et le reserve au telechargement.
--  * Accessible avec le mot de passe Gazette, le code professeur ou le mot de passe du Ministere.

create or replace function public.rw_gazette_number(p_role text, p_name text, p_secret text, p_journal text,
                                                    p_take boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  k text;
  n int;
begin
  if p_role = 'gazette' then
    err := private.check_code('gazette', p_secret);
  elsif p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
  else
    err := private.check_code('staff', p_secret);
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if p_journal not in ('sorcier', 'gothique', 'poudlard') then
    return jsonb_build_object('error', 'Journal inconnu.');
  end if;
  k := 'gz_num_' || case p_journal when 'poudlard' then 'poudlard' else 'sorcier' end;
  if p_take then
    insert into private.settings values (k, '1') on conflict (key) do update set value = (private.settings.value::int + 1)::text
      returning value::int into n;
  else
    select coalesce((select value::int from private.settings where key = k), 0) into n;
  end if;
  return jsonb_build_object('last', n);
end;
$$;

-- Le staff peut fixer le dernier numero (ex. reprendre la numerotation d'une gazette deja commencee).
create or replace function public.rw_gazette_set_number(p_name text, p_password text, p_journal text, p_last int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
begin
  err := private.check_staff(p_name, p_password);
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if p_journal not in ('sorcier', 'poudlard') or p_last not between 0 and 100000 then
    return jsonb_build_object('error', 'Valeur invalide.');
  end if;
  insert into private.settings values ('gz_num_' || p_journal, p_last::text) on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.rw_gazette_number(text, text, text, text, boolean) from public, authenticated;
revoke all on function public.rw_gazette_set_number(text, text, text, int) from public, authenticated;
grant execute on function public.rw_gazette_number(text, text, text, text, boolean) to anon;
grant execute on function public.rw_gazette_set_number(text, text, text, int) to anon;
notify pgrst, 'reload schema';


-- #####################################################################################
-- gazette_acces.sql
-- #####################################################################################
-- Ravenwood : l'Atelier Gazette n'est plus ouvert aux professeurs (a coller une fois dans Supabase > SQL Editor > Run,
-- apres gazette_numeros.sql). Seuls le mot de passe Gazette et le Ministere de la Magie gardent l'acces aux numeros.

create or replace function public.rw_gazette_number(p_role text, p_name text, p_secret text, p_journal text,
                                                    p_take boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  err text;
  k text;
  n int;
begin
  if p_role = 'gazette' then
    err := private.check_code('gazette', p_secret);
  elsif p_role = 'staff' then
    err := private.check_staff(p_name, p_secret);
  else
    return jsonb_build_object('error', 'Accès réservé à la Gazette et au Ministère de la Magie.');
  end if;
  if err is not null then
    return jsonb_build_object('error', err);
  end if;
  if p_journal not in ('sorcier', 'gothique', 'poudlard') then
    return jsonb_build_object('error', 'Journal inconnu.');
  end if;
  k := 'gz_num_' || case p_journal when 'poudlard' then 'poudlard' else 'sorcier' end;
  if p_take then
    insert into private.settings values (k, '1') on conflict (key) do update set value = (private.settings.value::int + 1)::text
      returning value::int into n;
  else
    select coalesce((select value::int from private.settings where key = k), 0) into n;
  end if;
  return jsonb_build_object('last', n);
end;
$$;

revoke all on function public.rw_gazette_number(text, text, text, text, boolean) from public, authenticated;
grant execute on function public.rw_gazette_number(text, text, text, text, boolean) to anon;
notify pgrst, 'reload schema';


-- #####################################################################################
-- CONFIGURATION : a remplir, puis selectionner ces lignes (sans les --) et cliquer Run.
-- #####################################################################################
-- 1) Codes : code professeur (4 caracteres min.) et mot de passe du Ministere (12 caracteres min.)
-- select private.rw_set_codes('CODE_PROFESSEUR', 'MOT_DE_PASSE_DU_MINISTERE');
--
-- 2) Depot GitHub du site (pseudo/nom-du-depot)
-- insert into private.settings values ('gh_repo', 'PSEUDO/ravenwood') on conflict (key) do update set value = excluded.value;
--
-- 3) Jeton GitHub (fine-grained, ce depot uniquement, permission Contents : Read and write)
-- select vault.create_secret('JETON_GITHUB_ICI', 'rw_github_token');
--
-- Le mot de passe Gazette se choisit ensuite sur le site : onglet Ministere de la Magie > Gestion > Codes d'acces.
