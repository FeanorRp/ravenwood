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
